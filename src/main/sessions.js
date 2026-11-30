'use strict';
// Richtet jede Browser-Sitzung gleich ein: interne Seiten (cubiq://), Cubiq Shield, VPN-Proxy, Berechtigungen,
// Downloads und eine saubere Browser-Kennung.

const path = require('node:path');
const fs = require('node:fs');
const http = require('node:http');
const https = require('node:https');
const tls = require('node:tls');
const { app, session, dialog, BrowserWindow } = require('electron');
const data = require('./data');
const shield = require('./shield');
const vpn = require('./vpn');
const downloads = require('./downloads');
const i18n = require('../shared/i18n');

const PAGES_DIR = path.join(__dirname, '..', 'pages');
const SHARED_DIR = path.join(__dirname, '..', 'shared');
const PAGES = new Set(['newtab', 'settings', 'history', 'bookmarks', 'downloads', 'error']);
const MAIN_PARTITION = 'persist:cubiq';
const LAN_BYPASS = '<local>;localhost;127.0.0.1;[::1];10.0.0.0/8;172.16.0.0/12;192.168.0.0/16;169.254.0.0/16;*.local';

const configured = new Set();
const proxyApplied = new WeakMap(); // Sitzung -> Promise: Proxy-Einstellung (VPN oder System) ist gesetzt
const permissionMemory = new Map(); // `${partition}|${origin}|${permission}` -> true/false
let privateCounter = 0;

function cleanUserAgent(ua) {
  // Kennung wie ein normales Chrome – ohne „Electron“ und ohne den App-Namen (sonst weisen manche Seiten den Browser ab).
  return ua.replace(/\s?Electron\/\S+/i, '').replace(/\s?cubiq[-\s]?browser\/\S+/i, '');
}

function t(key, vars) {
  return i18n.t(data.getSettings().language, key, vars);
}

// ------------------------------------------------------------- cubiq://

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.ico': 'image/x-icon',
};

const CSP =
  "default-src 'none'; script-src cubiq:; style-src cubiq: 'unsafe-inline'; img-src cubiq: data: https:; " +
  "font-src cubiq:; connect-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";

function resolvePage(url) {
  const u = new URL(url);
  const host = u.hostname;
  const rel = decodeURIComponent(u.pathname).replace(/^\/+/, '');
  let base;
  let file;
  if (host === 'res') {
    base = path.join(PAGES_DIR, 'res');
    file = path.join(base, rel);
  } else if (host === 'shared') {
    base = SHARED_DIR;
    file = path.join(base, rel);
  } else if (PAGES.has(host)) {
    base = PAGES_DIR;
    file = path.join(base, `${host}.html`);
  } else {
    return null;
  }
  if (!file.startsWith(base + path.sep) && file !== base) return null;
  return file;
}

async function handleInternal(request) {
  const file = resolvePage(request.url);
  if (!file || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
    return new Response('Not found', { status: 404, headers: { 'content-type': 'text/plain' } });
  }
  const body = await fs.promises.readFile(file); // funktioniert auch im gepackten Programm (asar)
  const headers = {
    'content-type': MIME[path.extname(file)] || 'application/octet-stream',
    'content-security-policy': CSP,
    'x-content-type-options': 'nosniff',
    'cache-control': 'no-cache',
  };
  // Schrift und Skripte liegen unter cubiq://res – für die anderen internen Seiten (und nur für die) freigeben.
  const origin = request.headers.get('origin');
  if (origin && origin.startsWith('cubiq://')) {
    headers['access-control-allow-origin'] = origin;
    headers.vary = 'Origin';
  }
  return new Response(body, { status: 200, headers });
}

// ------------------------------------------------------------- Berechtigungen

const ALWAYS = new Set(['fullscreen', 'clipboard-sanitized-write', 'pointerLock', 'keyboardLock', 'speaker-selection']);
const ASK = new Set(['media', 'geolocation', 'notifications', 'midi', 'midiSysex', 'display-capture', 'clipboard-read', 'idle-detection', 'window-management']);

function permissionLabel(permission, details) {
  if (permission === 'media') {
    const types = details?.mediaTypes || [];
    if (types.includes('video') && types.includes('audio')) return t('perm.camMic');
    if (types.includes('video')) return t('perm.camera');
    return t('perm.microphone');
  }
  return i18n.has(`perm.${permission}`) ? t(`perm.${permission}`) : permission;
}

function setupPermissions(ses, partition) {
  ses.setPermissionRequestHandler(async (wc, permission, callback, details) => {
    const origin = (() => {
      try {
        return new URL(details.requestingUrl || wc.getURL()).origin;
      } catch {
        return '';
      }
    })();
    if (origin.startsWith('cubiq:')) return callback(false);
    if (ALWAYS.has(permission)) return callback(true);
    if (!ASK.has(permission)) return callback(false);
    const key = `${partition}|${origin}|${permission}`;
    if (permissionMemory.has(key)) return callback(permissionMemory.get(key));
    const win = BrowserWindow.fromWebContents(wc) || BrowserWindow.getFocusedWindow();
    const host = origin.replace(/^https?:\/\//, '');
    const { response, checkboxChecked } = await dialog.showMessageBox(win, {
      type: 'question',
      buttons: [t('perm.allow'), t('perm.deny')],
      defaultId: 1,
      cancelId: 1,
      title: 'Cubiq Browser',
      message: t('perm.question', { host, what: permissionLabel(permission, details) }),
      checkboxLabel: t('perm.remember'),
      checkboxChecked: true,
    });
    const allowed = response === 0;
    if (checkboxChecked) permissionMemory.set(key, allowed);
    callback(allowed);
  });

  ses.setPermissionCheckHandler((wc, permission, requestingOrigin) => {
    if (ALWAYS.has(permission)) return true;
    if (!ASK.has(permission)) return true;
    let origin = requestingOrigin;
    try {
      origin = new URL(requestingOrigin).origin;
    } catch {
      /* egal */
    }
    return permissionMemory.get(`${partition}|${origin}|${permission}`) === true;
  });
}

function forgetPermissions() {
  permissionMemory.clear();
}

// ------------------------------------------------------------- VPN-Proxy

async function applyProxy(ses) {
  const s = data.getSettings();
  if (s.vpnEnabled) {
    const port = await vpn.startRelay();
    await ses.setProxy({ proxyRules: `http://127.0.0.1:${port}`, proxyBypassRules: LAN_BYPASS });
  } else {
    await ses.setProxy({ mode: 'system' }); // ohne VPN: Proxy-Einstellungen des Systems
  }
  await ses.forceReloadProxyConfig();
  await ses.closeAllConnections();
}

async function applyProxyAll() {
  const all = Promise.all([...configured].map((ses) => applyProxy(ses)));
  for (const ses of configured) proxyApplied.set(ses, all.catch(() => {}));
  await all;
}

// Anfragen aus dem Hauptprozess (Suchvorschläge, Filterliste, IP-Prüfung) gehen bei aktivem VPN ebenfalls durch den
// Tunnel – sonst würden sie an ihm vorbeilaufen.
function fetchText(url, { timeout = 8000, max = 30 * 1024 * 1024 } = {}) {
  const s = data.getSettings();
  if (!s.vpnEnabled) {
    const ses = session.fromPartition(MAIN_PARTITION);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeout);
    return ses
      .fetch(url, { signal: ctrl.signal, cache: 'no-store', credentials: 'omit' })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.text();
      })
      .finally(() => clearTimeout(timer));
  }
  return tunnelGet(url, timeout, max, 0);
}

function tunnelGet(url, timeout, max, redirects) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    if (u.protocol !== 'https:') return reject(new Error('Nur https'));
    const auth = 'Basic ' + Buffer.from(`${vpn.auth.user}:${vpn.auth.pass}`).toString('base64');
    const target = `${u.hostname}:${u.port || 443}`;
    const req = http.request({ host: '127.0.0.1', port: vpn.port, method: 'CONNECT', path: target, headers: { 'Proxy-Authorization': auth, Host: target } });
    const timer = setTimeout(() => {
      req.destroy(new Error('Zeitüberschreitung'));
    }, timeout);
    req.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
    req.on('connect', (res, socket) => {
      if (res.statusCode !== 200) {
        clearTimeout(timer);
        socket.destroy();
        return reject(new Error(`VPN: ${res.statusCode}`));
      }
      const secure = tls.connect({ socket, servername: u.hostname });
      const r = https.request(
        {
          host: u.hostname,
          path: u.pathname + u.search,
          method: 'GET',
          createConnection: () => secure,
          headers: { 'User-Agent': app.userAgentFallback, Accept: '*/*', 'Accept-Encoding': 'identity', Connection: 'close' },
        },
        (resp) => {
          if (resp.statusCode >= 300 && resp.statusCode < 400 && resp.headers.location && redirects < 4) {
            clearTimeout(timer);
            resp.resume();
            secure.destroy();
            return resolve(tunnelGet(new URL(resp.headers.location, url).toString(), timeout, max, redirects + 1));
          }
          const chunks = [];
          let size = 0;
          resp.on('data', (c) => {
            size += c.length;
            if (size > max) resp.destroy(new Error('Zu groß'));
            else chunks.push(c);
          });
          resp.on('end', () => {
            clearTimeout(timer);
            secure.destroy();
            if (resp.statusCode >= 400) reject(new Error(`HTTP ${resp.statusCode}`));
            else resolve(Buffer.concat(chunks).toString('utf8'));
          });
          resp.on('error', (err) => {
            clearTimeout(timer);
            reject(err);
          });
        },
      );
      r.on('error', (err) => {
        clearTimeout(timer);
        reject(err);
      });
      r.end();
    });
    req.end();
  });
}

// ------------------------------------------------------------- Einrichten

function configure(ses, partition) {
  if (configured.has(ses)) return ses;
  configured.add(ses);
  ses.setUserAgent(cleanUserAgent(ses.getUserAgent()));
  ses.protocol.handle('cubiq', handleInternal);
  shield.attach(ses);
  setupPermissions(ses, partition);
  ses.on('will-download', (event, item, wc) => downloads.handle(item, wc, partition.startsWith('persist:') === false));
  ses.setSpellCheckerLanguages(data.getSettings().language === 'en' ? ['en-US'] : ['de-DE', 'en-US']);
  proxyApplied.set(
    ses,
    applyProxy(ses).catch((err) => console.error('[proxy]', err.message)),
  );
  return ses;
}

// Tabs laden erst, wenn die Sitzung weiß, wohin ihr Verkehr geht – sonst könnte beim Start mit eingeschaltetem VPN
// die erste Anfrage am Tunnel vorbeilaufen.
function proxyReady(ses) {
  return proxyApplied.get(ses) || Promise.resolve();
}

function mainSession() {
  return configure(session.fromPartition(MAIN_PARTITION), MAIN_PARTITION);
}

function privateSession() {
  const partition = `cubiq-private-${++privateCounter}`; // ohne „persist:“ – lebt nur im Arbeitsspeicher
  return { ses: configure(session.fromPartition(partition), partition), partition };
}

function releaseSession(ses) {
  configured.delete(ses);
  ses.clearStorageData().catch(() => {});
  ses.clearCache().catch(() => {});
}

async function clearBrowsingData({ history = false, cookies = false, cache = false, sinceMs = 0 } = {}) {
  const ses = mainSession();
  if (history) data.clearHistory(sinceMs);
  if (cookies) {
    await ses.clearStorageData({
      storages: ['cookies', 'localstorage', 'indexdb', 'websql', 'serviceworkers', 'cachestorage', 'filesystem', 'shadercache'],
    });
    forgetPermissions();
  }
  if (cache) {
    await ses.clearCache();
    await ses.clearCodeCaches({});
    await ses.clearHostResolverCache();
  }
}

module.exports = {
  MAIN_PARTITION,
  cleanUserAgent,
  mainSession,
  privateSession,
  releaseSession,
  applyProxyAll,
  proxyReady,
  fetchText,
  clearBrowsingData,
  configured,
};
