'use strict';
// Add-ons im WebExtension-Format (wie bei Chrome und Firefox: ein Ordner mit manifest.json). Installiert wird aus
// einem Ordner oder einer Datei (.zip, .crx, .xpi); der Inhalt wird in den Benutzerordner kopiert und von dort
// geladen. Jeder darf ein Add-on hochladen: Es wird automatisch geprüft (inspect) und wartet dann auf die Freigabe
// durch den Admin – erst danach wird es geladen. Freigeben, ablehnen und entfernen darf nur der Admin (ipc.js).

const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const crypto = require('node:crypto');
const { EventEmitter } = require('node:events');
const { app, BrowserWindow } = require('electron');
const store = require('./store');

const events = new EventEmitter();
const MAX_FILES = 5000;
const MAX_BYTES = 100 * 1024 * 1024;

let ses = null;
let items = []; // { key, dir, status: 'pending' | 'approved', enabled, added, report }
const MAX_PENDING = 20;
const loaded = new Map(); // key -> Extension
const errors = new Map(); // key -> Fehlertext

function baseDir() {
  return path.join(app.getPath('userData'), 'addons');
}

function persist() {
  store.save('addons', () => items, 100);
  events.emit('change', list());
}

function readManifest(dir) {
  const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
  if (!manifest || typeof manifest !== 'object' || typeof manifest.name !== 'string') throw new Error('invalid');
  if (manifest.manifest_version !== 2 && manifest.manifest_version !== 3) throw new Error('invalid');
  return manifest;
}

// Texte wie „__MSG_name__“ aus _locales auflösen (Standard-Sprache des Add-ons).
function localized(dir, manifest, value) {
  const m = /^__MSG_(.+)__$/.exec(String(value || ''));
  if (!m) return String(value || '');
  for (const locale of [manifest.default_locale, 'de', 'en'].filter(Boolean)) {
    try {
      const messages = JSON.parse(fs.readFileSync(path.join(dir, '_locales', locale, 'messages.json'), 'utf8'));
      const hit = Object.keys(messages).find((k) => k.toLowerCase() === m[1].toLowerCase());
      if (hit && messages[hit].message) return String(messages[hit].message);
    } catch {
      /* nächste Sprache */
    }
  }
  return m[1];
}

function describe(item) {
  let manifest = {};
  try {
    manifest = readManifest(item.dir);
  } catch {
    /* unten als Fehler gemeldet */
  }
  const ext = loaded.get(item.key);
  const action = manifest.action || manifest.browser_action || {};
  const hosts = new Set([...(manifest.host_permissions || [])]);
  for (const cs of manifest.content_scripts || []) for (const match of cs.matches || []) hosts.add(match);
  const perms = (manifest.permissions || []).filter((p) => typeof p === 'string');
  for (const p of perms.filter((x) => /[*/:]/.test(x))) hosts.add(p); // Manifest v2: Adressen stehen bei den Berechtigungen
  return {
    id: item.key,
    extensionId: ext ? ext.id : '',
    name: localized(item.dir, manifest, manifest.name).slice(0, 80) || path.basename(item.dir),
    version: String(manifest.version || '').slice(0, 30),
    status: item.status === 'approved' ? 'approved' : 'pending',
    added: item.added || 0,
    report: item.report || { verdict: 'review', files: 0, bytes: 0, findings: [] },
    description: localized(item.dir, manifest, manifest.description).slice(0, 300),
    enabled: item.status === 'approved' && Boolean(item.enabled),
    permissions: perms.filter((x) => !/[*/:]/.test(x)).slice(0, 40),
    hostPermissions: [...hosts].filter((h) => typeof h === 'string').slice(0, 40),
    hasPopup: Boolean(action.default_popup),
    hasOptions: Boolean((manifest.options_ui && manifest.options_ui.page) || manifest.options_page),
    error: errors.get(item.key) || '',
  };
}

function list() {
  return items.map(describe);
}

async function load(item) {
  errors.delete(item.key);
  try {
    readManifest(item.dir);
    const ext = await ses.extensions.loadExtension(item.dir, { allowFileAccess: false });
    loaded.set(item.key, ext);
  } catch (err) {
    loaded.delete(item.key);
    errors.set(item.key, String((err && err.message) || err).slice(0, 300));
  }
}

function unload(item) {
  const ext = loaded.get(item.key);
  if (ext) {
    try {
      ses.extensions.removeExtension(ext.id);
    } catch {
      /* war schon weg */
    }
  }
  loaded.delete(item.key);
}

async function init(session) {
  ses = session;
  const stored = store.load('addons', []);
  items = stored.filter((x) => x && typeof x.key === 'string' && typeof x.dir === 'string' && x.dir.startsWith(baseDir()) && fs.existsSync(x.dir));
  // Einträge aus früheren Versionen (ohne Status) hat der Admin selbst installiert – sie gelten als freigegeben.
  for (const item of items) if (item.status !== 'pending' && item.status !== 'approved') item.status = 'approved';
  for (const item of items) if (item.status === 'approved' && item.enabled) await load(item);
  events.emit('change', list());
}

// ------------------------------------------------------------- Automatische Prüfung

const FORBIDDEN = new Set(['nativeMessaging', 'debugger']); // gäben Zugriff über den Browser hinaus
const SENSITIVE = new Set(['cookies', 'history', 'downloads', 'webRequest', 'webRequestBlocking', 'proxy', 'management', 'privacy', 'clipboardRead', 'scripting', 'tabs', 'browsingData', 'declarativeNetRequest']);

// Sieht sich Manifest und Dateien an und liefert einen Bericht: Urteil ('ok' | 'review' | 'risky') und Funde.
// 'forbidden: true' heißt: wird gar nicht erst angenommen.
function inspect(dir) {
  const findings = [];
  const add = (level, code, detail = '') => findings.push({ level, code, detail: String(detail).slice(0, 200) });
  const manifest = readManifest(dir);
  let files = 0;
  let bytes = 0;
  const scripts = [];
  const walk = (folder) => {
    for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
      const full = path.join(folder, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) {
        files++;
        const size = fs.statSync(full).size;
        bytes += size;
        if (/\.(js|mjs|html?)$/i.test(entry.name) && size < 2 * 1024 * 1024 && scripts.length < 400) scripts.push(full);
      }
    }
  };
  walk(dir);

  const perms = (manifest.permissions || []).filter((p) => typeof p === 'string');
  const forbidden = perms.filter((p) => FORBIDDEN.has(p));
  const sensitive = perms.filter((p) => SENSITIVE.has(p));
  if (sensitive.length) add('warn', 'perm-sensitive', sensitive.join(', '));
  const hosts = [...(manifest.host_permissions || []), ...perms.filter((p) => /[*/:]/.test(p))];
  for (const cs of manifest.content_scripts || []) hosts.push(...(cs.matches || []));
  if (hosts.some((h) => /^<all_urls>$|^\*:\/\/\*\/|^https?:\/\/\*\//.test(String(h)))) add('warn', 'broad-hosts');
  const csp = JSON.stringify(manifest.content_security_policy || '');
  if (/unsafe-eval|unsafe-inline|https?:\/\//.test(csp)) add('warn', 'csp-unsafe');
  if (manifest.background) add('info', 'background');
  if (files > 800) add('info', 'many-files', String(files));

  const external = new Set();
  let evalHits = 0;
  let remote = false;
  let obfuscated = false;
  let passwordFields = false;
  for (const file of scripts) {
    let text = '';
    try {
      text = fs.readFileSync(file, 'utf8');
    } catch {
      continue;
    }
    if (/\beval\s*\(|new\s+Function\s*\(|setTimeout\s*\(\s*['"`]/.test(text)) evalHits++;
    if (/importScripts\s*\(\s*['"`]https?:|<script[^>]+src\s*=\s*['"]https?:|createElement\(\s*['"`]script['"`]\s*\)[\s\S]{0,300}\.src\s*=\s*['"`]https?:/i.test(text)) remote = true;
    if (text.split('\n').some((line) => line.length > 20000) || /(\\x[0-9a-f]{2}){40,}|_0x[0-9a-f]{4,}/i.test(text)) obfuscated = true;
    if (/type\s*=\s*\\?['"]password|\[type=["']?password|input\[type=password/i.test(text)) passwordFields = true;
    for (const m of text.matchAll(/https?:\/\/([a-z0-9.-]+\.[a-z]{2,})/gi)) {
      const host = m[1].toLowerCase();
      if (!/(^|\.)(w3\.org|mozilla\.org|example\.(com|org)|github\.com|chromium\.org|google\.com\/chrome)$/.test(host)) external.add(host);
    }
  }
  if (remote) add('danger', 'remote-code');
  if (evalHits) add('warn', 'eval', String(evalHits));
  if (obfuscated) add('warn', 'obfuscated');
  if (passwordFields) add('warn', 'password-fields');
  if (external.size) add('info', 'external-hosts', [...external].slice(0, 8).join(', ') + (external.size > 8 ? ' …' : ''));
  if (!findings.length) add('info', 'no-findings');

  const verdict = findings.some((f) => f.level === 'danger') ? 'risky' : findings.some((f) => f.level === 'warn') ? 'review' : 'ok';
  return { forbidden: forbidden.length > 0, report: { verdict, files, bytes, findings } };
}

// ------------------------------------------------------------- Installieren

function copyTree(src, dest) {
  let files = 0;
  let bytes = 0;
  const walk = (from, to) => {
    fs.mkdirSync(to, { recursive: true });
    for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
      if (entry.name === '.git' || entry.name === 'node_modules' || entry.isSymbolicLink()) continue;
      const a = path.join(from, entry.name);
      const b = path.join(to, entry.name);
      if (entry.isDirectory()) walk(a, b);
      else if (entry.isFile()) {
        bytes += fs.statSync(a).size;
        if (++files > MAX_FILES || bytes > MAX_BYTES) throw new Error('too-large');
        fs.copyFileSync(a, b);
      }
    }
  };
  walk(src, dest);
}

// Kleiner ZIP-Entpacker (gespeichert oder „deflate“), mit Schutz vor Pfad-Ausbruch und zu großen Archiven.
function unzip(buffer, dest) {
  let end = -1;
  for (let i = buffer.length - 22; i >= Math.max(0, buffer.length - 66000); i--) {
    if (buffer.readUInt32LE(i) === 0x06054b50) {
      end = i;
      break;
    }
  }
  if (end < 0) throw new Error('invalid');
  const count = buffer.readUInt16LE(end + 10);
  let offset = buffer.readUInt32LE(end + 16);
  if (count > MAX_FILES || offset === 0xffffffff) throw new Error('too-large');
  let total = 0;
  for (let n = 0; n < count; n++) {
    if (buffer.readUInt32LE(offset) !== 0x02014b50) throw new Error('invalid');
    const method = buffer.readUInt16LE(offset + 10);
    const compressed = buffer.readUInt32LE(offset + 20);
    const size = buffer.readUInt32LE(offset + 24);
    const nameLength = buffer.readUInt16LE(offset + 28);
    const extraLength = buffer.readUInt16LE(offset + 30);
    const commentLength = buffer.readUInt16LE(offset + 32);
    const local = buffer.readUInt32LE(offset + 42);
    const name = buffer.subarray(offset + 46, offset + 46 + nameLength).toString('utf8').replace(/\\/g, '/');
    offset += 46 + nameLength + extraLength + commentLength;
    if (name.endsWith('/')) continue;
    const target = path.join(dest, name);
    if (name.startsWith('/') || name.split('/').includes('..') || !target.startsWith(dest + path.sep)) throw new Error('invalid');
    total += size;
    if (total > MAX_BYTES) throw new Error('too-large');
    if (buffer.readUInt32LE(local) !== 0x04034b50) throw new Error('invalid');
    const start = local + 30 + buffer.readUInt16LE(local + 26) + buffer.readUInt16LE(local + 28);
    const raw = buffer.subarray(start, start + compressed);
    let content;
    if (method === 0) content = raw;
    else if (method === 8) content = zlib.inflateRawSync(raw, { maxOutputLength: MAX_BYTES });
    else throw new Error('invalid');
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content);
  }
}

// .crx ist ein ZIP mit vorangestelltem Kopf (Signatur) – den Kopf überspringen.
function zipPart(buffer) {
  if (buffer.subarray(0, 4).toString('latin1') !== 'Cr24') return buffer;
  const version = buffer.readUInt32LE(4);
  if (version === 2) return buffer.subarray(16 + buffer.readUInt32LE(8) + buffer.readUInt32LE(12));
  if (version === 3) return buffer.subarray(12 + buffer.readUInt32LE(8));
  throw new Error('invalid');
}

// Liegt das Manifest nicht ganz oben, sondern in genau einem Unterordner (häufig bei ZIPs), dort weitermachen.
function manifestRoot(dir) {
  if (fs.existsSync(path.join(dir, 'manifest.json'))) return dir;
  const subs = fs.readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory());
  if (subs.length === 1 && fs.existsSync(path.join(dir, subs[0].name, 'manifest.json'))) return path.join(dir, subs[0].name);
  throw new Error('invalid');
}

// approve = true: der Admin installiert selbst (sofort freigegeben). Sonst wartet das Add-on auf die Freigabe.
async function finish(dir, tmpRoot, approve) {
  let item = null;
  try {
    if (!approve && items.filter((x) => x.status === 'pending').length >= MAX_PENDING) return { ok: false, error: 'queue-full' };
    const root = manifestRoot(dir);
    readManifest(root);
    const key = crypto.randomBytes(6).toString('hex');
    const target = path.join(baseDir(), key);
    fs.mkdirSync(baseDir(), { recursive: true });
    if (root.startsWith(baseDir() + path.sep)) fs.renameSync(root, target);
    else copyTree(root, target);
    const checked = inspect(target);
    if (checked.forbidden) {
      fs.rmSync(target, { recursive: true, force: true });
      return { ok: false, error: 'forbidden' };
    }
    item = { key, dir: target, status: approve ? 'approved' : 'pending', enabled: Boolean(approve), added: Date.now(), report: checked.report };
    items.push(item);
    if (approve) await load(item);
    persist();
    return { ok: true, addon: describe(item) };
  } catch (err) {
    const code = ['invalid', 'too-large'].includes(err.message) ? err.message : String(err.message || err).slice(0, 200);
    return { ok: false, error: err instanceof SyntaxError ? 'invalid' : code };
  } finally {
    if (tmpRoot) fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
}

function installFolder(dir, approve = false) {
  return finish(dir, null, approve);
}

async function installFile(file, approve = false) {
  const tmp = path.join(baseDir(), `tmp-${crypto.randomBytes(4).toString('hex')}`);
  try {
    if (fs.statSync(file).size > MAX_BYTES) return { ok: false, error: 'too-large' };
    fs.mkdirSync(tmp, { recursive: true });
    unzip(zipPart(fs.readFileSync(file)), tmp);
  } catch (err) {
    fs.rmSync(tmp, { recursive: true, force: true });
    return { ok: false, error: ['invalid', 'too-large'].includes(err.message) ? err.message : 'invalid' };
  }
  return finish(tmp, tmp, approve);
}

// Freigabe durch den Admin: ab jetzt wird das Add-on geladen.
async function approveItem(key) {
  const item = items.find((x) => x.key === key);
  if (item && item.status !== 'approved') {
    item.status = 'approved';
    item.enabled = true;
    await load(item);
    persist();
  }
  return list();
}

function statusOf(key) {
  const item = items.find((x) => x.key === key);
  return item ? item.status : null;
}

async function setEnabled(key, enabled) {
  const item = items.find((x) => x.key === key);
  if (!item || item.status !== 'approved') return list();
  item.enabled = Boolean(enabled);
  if (item.enabled) await load(item);
  else unload(item);
  persist();
  return list();
}

function remove(key) {
  const item = items.find((x) => x.key === key);
  if (!item) return list();
  unload(item);
  items = items.filter((x) => x !== item);
  errors.delete(key);
  if (item.dir.startsWith(baseDir() + path.sep)) fs.rmSync(item.dir, { recursive: true, force: true });
  persist();
  return list();
}

// ------------------------------------------------------------- Popup und Optionen

function pageOf(key, kind) {
  const item = items.find((x) => x.key === key);
  const ext = loaded.get(key);
  if (!item || !ext) return null;
  const manifest = ext.manifest || {};
  const action = manifest.action || manifest.browser_action || {};
  const page = kind === 'popup' ? action.default_popup : (manifest.options_ui && manifest.options_ui.page) || manifest.options_page;
  if (typeof page !== 'string' || !page) return null;
  return { url: `chrome-extension://${ext.id}/${page.replace(/^\/+/, '')}`, name: describe(item).name };
}

function openPage(key, kind, parent) {
  const page = pageOf(key, kind);
  if (!page) return false;
  const popup = kind === 'popup';
  const win = new BrowserWindow({
    width: popup ? 380 : 760,
    height: popup ? 520 : 640,
    parent: parent && !parent.isDestroyed() ? parent : undefined,
    autoHideMenuBar: true,
    backgroundColor: '#ffffff',
    title: page.name,
    webPreferences: { session: ses, sandbox: true, contextIsolation: true, nodeIntegration: false },
  });
  win.setMenuBarVisibility(false);
  win.loadURL(page.url).catch(() => {});
  // Ein Popup schließt sich wie gewohnt, sobald man woanders hinklickt.
  if (popup) win.on('blur', () => !win.isDestroyed() && !win.webContents.isDevToolsOpened() && win.close());
  return true;
}

module.exports = { events, init, list, installFolder, installFile, approve: approveItem, statusOf, setEnabled, remove, openPage };
