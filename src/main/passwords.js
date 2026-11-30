'use strict';
// Passwort-Tresor: Anmeldedaten liegen nur auf diesem Gerät, jedes Passwort einzeln verschlüsselt über den
// Schlüsselbund des Systems (Windows: DPAPI, macOS: Schlüsselbund, Linux: GNOME-Schlüsselbund/KWallet).
// Bietet das System keinen Schlüsselbund (manche Linux-Systeme), wird mit einem zufälligen Schlüssel verschlüsselt,
// der in einer nur für den Benutzer lesbaren Datei im Profil liegt – schwächer, aber nie Klartext.
//
// Hauptpasswort (freiwillig): Ist eines gesetzt, sind alle Passwörter und 2-Faktor-Geheimnisse mit einem
// Tresorschlüssel verschlüsselt, der selbst nur mit dem Hauptpasswort zu öffnen ist (scrypt + AES-256-GCM).
// Nach dem Start, nach dem Sperren und nach 15 Minuten ohne Benutzung ist der Tresor zu – ohne das Hauptpasswort
// kommt dann niemand an die Inhalte, auch nicht über die Dateien im Profil. Das Passwort ist nicht wiederherstellbar.

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { EventEmitter } = require('node:events');
const { app, safeStorage, clipboard } = require('electron');
const store = require('./store');
const totp = require('./totp');

const events = new EventEmitter();
let vault = { entries: [], never: [], master: null };
let vaultKey = null; // Tresorschlüssel im Speicher – nur solange entsperrt
let unlockedUntil = 0;
let lockTimer = null;
let unlockFails = 0;
let unlockBlockedUntil = 0;
const IDLE_MS = 15 * 60 * 1000;
const SCRYPT = { N: 1 << 15, r: 8, p: 1, maxmem: 96 * 1024 * 1024 };

function init() {
  const data = store.load('passwords', { entries: [], never: [] });
  vault = {
    entries: (Array.isArray(data.entries) ? data.entries : []).filter(
      (e) => e && typeof e.id === 'string' && typeof e.origin === 'string' && typeof e.secret === 'string',
    ),
    never: (Array.isArray(data.never) ? data.never : []).filter((o) => typeof o === 'string'),
    master: data.master && typeof data.master.salt === 'string' && typeof data.master.wrapped === 'string' ? { salt: data.master.salt, wrapped: data.master.wrapped } : null,
  };
}

// ------------------------------------------------------------- Hauptpasswort

function hasMaster() {
  return Boolean(vault.master);
}

function isLocked() {
  if (!hasMaster()) return false;
  if (vaultKey && Date.now() > unlockedUntil) lock();
  return !vaultKey;
}

function state() {
  return { available: true, protection: protection(), hasMaster: hasMaster(), locked: isLocked(), count: vault.entries.length };
}

function stateChanged() {
  events.emit('state', state());
  events.emit('change', list());
}

function keepOpen() {
  if (!vaultKey) return;
  unlockedUntil = Date.now() + IDLE_MS;
  clearTimeout(lockTimer);
  lockTimer = setTimeout(() => isLocked(), IDLE_MS + 500);
  lockTimer.unref?.();
}

function lock() {
  if (!vaultKey) return state();
  vaultKey.fill(0);
  vaultKey = null;
  unlockedUntil = 0;
  clearTimeout(lockTimer);
  stateChanged();
  return state();
}

function deriveKey(password, saltHex) {
  return crypto.scryptSync(String(password), Buffer.from(saltHex, 'hex'), 32, SCRYPT);
}

function seal(key, plain) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const body = Buffer.concat([cipher.update(plain), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64');
}

function unseal(key, sealed) {
  const raw = Buffer.from(sealed, 'base64');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, raw.subarray(0, 12));
  decipher.setAuthTag(raw.subarray(12, 28));
  return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]);
}

// Prüft das Hauptpasswort und liefert den Tresorschlüssel (oder null).
function openWith(password) {
  if (!vault.master || typeof password !== 'string' || !password || password.length > 256) return null;
  try {
    const key = unseal(deriveKey(password, vault.master.salt), vault.master.wrapped);
    return key.length === 32 ? key : null;
  } catch {
    return null;
  }
}

function unlock(password) {
  if (!hasMaster()) return { ok: true };
  const wait = unlockBlockedUntil - Date.now();
  if (wait > 0) return { ok: false, error: 'locked', retryInSeconds: Math.ceil(wait / 1000) };
  const key = openWith(password);
  if (!key) {
    unlockFails++;
    if (unlockFails >= 5) {
      unlockBlockedUntil = Date.now() + Math.min(600, 30 * 2 ** (unlockFails - 5)) * 1000;
      return { ok: false, error: 'locked', retryInSeconds: Math.ceil((unlockBlockedUntil - Date.now()) / 1000) };
    }
    return { ok: false, error: 'wrong' };
  }
  unlockFails = 0;
  vaultKey = key;
  keepOpen();
  stateChanged();
  return { ok: true };
}

// Hauptpasswort setzen oder ändern. Beim Ändern bleibt der Tresorschlüssel, nur seine Verpackung wechselt.
function setMaster(newPassword, currentPassword) {
  if (typeof newPassword !== 'string' || newPassword.length < 8 || newPassword.length > 256) return { ok: false, error: 'weak' };
  let key;
  if (hasMaster()) {
    key = openWith(currentPassword);
    if (!key) return { ok: false, error: 'wrong' };
  } else {
    key = crypto.randomBytes(32);
    const plain = vault.entries.map((e) => ({ secret: e.secret ? decrypt(e.secret) : '', totp: e.totp ? decrypt(e.totp) : '' }));
    vaultKey = key;
    vault.entries.forEach((e, i) => {
      if (e.secret) e.secret = `mk:${seal(key, Buffer.from(plain[i].secret, 'utf8'))}`;
      if (e.totp) e.totp = `mk:${seal(key, Buffer.from(plain[i].totp, 'utf8'))}`;
    });
  }
  const salt = crypto.randomBytes(16).toString('hex');
  vault.master = { salt, wrapped: seal(deriveKey(newPassword, salt), key) };
  vaultKey = key;
  keepOpen();
  store.save('passwords', () => vault, 0);
  stateChanged();
  return { ok: true };
}

// Hauptpasswort entfernen: zurück zum Schutz über den Schlüsselbund des Systems.
function removeMaster(currentPassword) {
  if (!hasMaster()) return { ok: true };
  const key = openWith(currentPassword);
  if (!key) return { ok: false, error: 'wrong' };
  vaultKey = key;
  const plain = vault.entries.map((e) => ({ secret: e.secret ? decrypt(e.secret) : '', totp: e.totp ? decrypt(e.totp) : '' }));
  vault.master = null;
  vaultKey = null;
  clearTimeout(lockTimer);
  vault.entries.forEach((e, i) => {
    if (e.secret) e.secret = encrypt(plain[i].secret);
    if (e.totp) e.totp = encrypt(plain[i].totp);
  });
  store.save('passwords', () => vault, 0);
  stateChanged();
  return { ok: true };
}

// Hauptpasswort vergessen: Es gibt keinen Weg hinein – nur alles löschen und neu anfangen.
function reset() {
  vault = { entries: [], never: vault.never, master: null };
  if (vaultKey) vaultKey.fill(0);
  vaultKey = null;
  unlockFails = 0;
  unlockBlockedUntil = 0;
  store.save('passwords', () => vault, 0);
  stateChanged();
  return state();
}

function persist() {
  store.save('passwords', () => vault, 100);
  events.emit('change', list());
}

function systemStore() {
  try {
    return safeStorage.isEncryptionAvailable();
  } catch {
    return false;
  }
}

// Ersatz ohne Schlüsselbund: 256-Bit-Schlüssel in einer Datei (Rechte 0600) im Profil.
let fileKey = null;
function keyFile() {
  if (fileKey) return fileKey;
  const file = path.join(app.getPath('userData'), 'vault.key');
  try {
    const raw = fs.readFileSync(file);
    if (raw.length === 32) fileKey = raw;
  } catch {
    /* wird unten angelegt */
  }
  if (!fileKey) {
    fileKey = crypto.randomBytes(32);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, fileKey, { mode: 0o600 });
  }
  return fileKey;
}

function available() {
  return true;
}

// 'system' = Schlüsselbund des Systems, 'file' = Schlüsseldatei im Profil.
function protection() {
  return systemStore() ? 'system' : 'file';
}

function encrypt(text) {
  if (hasMaster()) {
    if (isLocked()) throw new Error('locked');
    keepOpen();
    return `mk:${seal(vaultKey, Buffer.from(String(text), 'utf8'))}`;
  }
  if (systemStore()) return `ss:${safeStorage.encryptString(String(text)).toString('base64')}`;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', keyFile(), iv);
  const body = Buffer.concat([cipher.update(String(text), 'utf8'), cipher.final()]);
  return `kf:${Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64')}`;
}

function decrypt(secret) {
  try {
    if (secret.startsWith('mk:')) {
      if (!vaultKey || isLocked()) return '';
      keepOpen();
      return unseal(vaultKey, secret.slice(3)).toString('utf8');
    }
    if (secret.startsWith('ss:')) return safeStorage.decryptString(Buffer.from(secret.slice(3), 'base64'));
    if (secret.startsWith('kf:')) {
      const raw = Buffer.from(secret.slice(3), 'base64');
      const decipher = crypto.createDecipheriv('aes-256-gcm', keyFile(), raw.subarray(0, 12));
      decipher.setAuthTag(raw.subarray(12, 28));
      return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString('utf8');
    }
  } catch {
    /* nicht lesbar (anderes Gerät/anderer Benutzer) */
  }
  return '';
}

// Nur Seiten mit Verschlüsselung (https) – und der eigene Rechner zum Entwickeln.
function originOf(url) {
  try {
    const u = new URL(url);
    const local = u.hostname === 'localhost' || u.hostname === '127.0.0.1' || u.hostname === '[::1]';
    if (u.protocol === 'https:' || (u.protocol === 'http:' && local)) return u.origin;
  } catch {
    /* keine Adresse */
  }
  return '';
}

function publicEntry(e) {
  let host = e.origin;
  try {
    host = new URL(e.origin).host;
  } catch {
    /* so lassen */
  }
  return {
    id: e.id,
    origin: e.origin,
    host,
    username: e.username || '',
    updated: e.updated || 0,
    used: e.used || 0,
    hasPassword: Boolean(e.secret),
    hasTotp: Boolean(e.totp),
  };
}

// Solange der Tresor gesperrt ist, gibt es keine Liste – die Seite zeigt dann nur die Abfrage des Hauptpassworts.
function list() {
  if (isLocked()) return [];
  return vault.entries.map(publicEntry).sort((a, b) => (b.used || b.updated) - (a.used || a.updated));
}

function count() {
  return vault.entries.length;
}

function find(origin, username) {
  return vault.entries.find((e) => e.origin === origin && (e.username || '') === (username || '')) || null;
}

// Für das automatische Ausfüllen: Anmeldedaten einer Seite, zuletzt benutzte zuerst.
// Was es für eine Seite gibt – ohne Geheimnisse, auch bei gesperrtem Tresor (für das Schlüssel-Symbol).
function siteInfo(origin) {
  const mine = origin ? vault.entries.filter((e) => e.origin === origin) : [];
  return {
    count: mine.length,
    locked: isLocked(),
    hasMaster: hasMaster(),
    logins: isLocked() ? [] : mine
      .sort((a, b) => (b.used || b.updated || 0) - (a.used || a.updated || 0))
      .slice(0, 8)
      .map((e) => ({ id: e.id, username: e.username || '', hasPassword: Boolean(e.secret), hasTotp: Boolean(e.totp) })),
  };
}

function loginsFor(origin) {
  if (!origin || !available() || isLocked()) return [];
  return vault.entries
    .filter((e) => e.origin === origin)
    .sort((a, b) => (b.used || b.updated || 0) - (a.used || a.updated || 0))
    .slice(0, 8)
    .map((e) => ({ id: e.id, username: e.username || '', password: e.secret ? decrypt(e.secret) : '' }))
    .filter((e) => e.password);
}

function save({ origin, username, password }) {
  if (!available()) throw new Error('unavailable');
  if (isLocked()) throw new Error('locked');
  const o = originOf(origin);
  if (!o) throw new Error('bad-url');
  const user = String(username || '').slice(0, 300);
  const pass = String(password || '');
  if (!pass || pass.length > 2000) throw new Error('empty');
  const now = Date.now();
  let entry = find(o, user);
  if (entry) {
    entry.secret = encrypt(pass);
    entry.updated = now;
    entry.used = now;
  } else {
    entry = { id: crypto.randomBytes(8).toString('hex'), origin: o, username: user, secret: encrypt(pass), created: now, updated: now, used: now };
    vault.entries.push(entry);
    if (vault.entries.length > 5000) vault.entries.shift();
  }
  persist();
  return publicEntry(entry);
}

// Was würde ein Speichern bewirken? 'same' (schon so gespeichert), 'update' (anderes Passwort), 'new'.
function compare(origin, username, password) {
  const entry = find(origin, username);
  if (!entry) return 'new';
  return decrypt(entry.secret) === password ? 'same' : 'update';
}

function touch(origin, username) {
  const entry = find(origin, username);
  if (entry) {
    entry.used = Date.now();
    store.save('passwords', () => vault, 2000);
  }
}

function update(id, patch) {
  const entry = vault.entries.find((e) => e.id === id);
  if (!entry) throw new Error('not-found');
  if (!available()) throw new Error('unavailable');
  if (patch && typeof patch.username === 'string') entry.username = patch.username.slice(0, 300);
  if (patch && typeof patch.password === 'string') {
    if (!patch.password || patch.password.length > 2000) throw new Error('empty');
    entry.secret = encrypt(patch.password);
  }
  entry.updated = Date.now();
  persist();
  return publicEntry(entry);
}

function remove(id) {
  vault.entries = vault.entries.filter((e) => e.id !== id);
  persist();
}

function reveal(id) {
  const entry = vault.entries.find((e) => e.id === id);
  return entry && entry.secret ? decrypt(entry.secret) : '';
}

// ------------------------------------------------------------- 2-Faktor-Codes

function totpParams(entry) {
  if (!entry || !entry.totp) return null;
  try {
    return JSON.parse(decrypt(entry.totp));
  } catch {
    return null;
  }
}

// Einrichtung speichern: am passenden Eintrag der Seite – oder als eigener Eintrag, wenn es noch keinen gibt.
function totpSave(origin, params) {
  const o = originOf(origin);
  if (!o) throw new Error('bad-url');
  const mine = vault.entries.filter((e) => e.origin === o);
  const account = String(params.account || '').toLowerCase();
  let entry =
    mine.find((e) => e.username && account && (account.includes(e.username.toLowerCase()) || e.username.toLowerCase().includes(account))) ||
    (mine.length === 1 ? mine[0] : null) ||
    mine.find((e) => !e.totp) ||
    null;
  const now = Date.now();
  if (!entry) {
    entry = { id: crypto.randomBytes(8).toString('hex'), origin: o, username: String(params.account || params.issuer || '').slice(0, 300), secret: '', created: now, updated: now, used: now };
    vault.entries.push(entry);
  }
  entry.totp = encrypt(JSON.stringify(params));
  entry.updated = now;
  persist();
  return publicEntry(entry);
}

function totpSet(id, text) {
  const entry = vault.entries.find((e) => e.id === id);
  if (!entry) throw new Error('not-found');
  entry.totp = encrypt(JSON.stringify(totp.parse(text)));
  entry.updated = Date.now();
  persist();
  return publicEntry(entry);
}

function totpRemove(id) {
  const entry = vault.entries.find((e) => e.id === id);
  if (!entry) return;
  delete entry.totp;
  // Ein Eintrag, der nur aus dem 2-Faktor bestand, verschwindet ganz.
  if (!entry.secret) vault.entries = vault.entries.filter((e) => e !== entry);
  persist();
}

function totpCode(id) {
  const params = totpParams(vault.entries.find((e) => e.id === id));
  return params ? totp.code(params) : null;
}

// Für das Ausfüllen auf der Seite: der Code des (zuletzt benutzten) Eintrags dieser Seite.
function totpFor(origin) {
  const entry = vault.entries
    .filter((e) => e.origin === origin && e.totp)
    .sort((a, b) => (b.used || b.updated || 0) - (a.used || a.updated || 0))[0];
  const params = totpParams(entry);
  return params ? totp.code(params).code : '';
}

let clipboardTimer = null;
function copy(id) {
  const password = reveal(id);
  if (!password) return false;
  clipboard.writeText(password);
  clearTimeout(clipboardTimer);
  // Nach 30 Sekunden wieder aus der Zwischenablage nehmen – aber nur, wenn noch das Passwort darin steht.
  clipboardTimer = setTimeout(() => {
    if (clipboard.readText() === password) clipboard.clear();
  }, 30000);
  return true;
}

function neverList() {
  return vault.never.slice();
}

function neverAdd(origin) {
  const o = originOf(origin);
  if (o && !vault.never.includes(o)) vault.never.push(o);
  persist();
}

function neverRemove(origin) {
  vault.never = vault.never.filter((o) => o !== origin);
  persist();
}

function isNever(origin) {
  return vault.never.includes(origin);
}

function generate(length = 20) {
  const n = Math.max(12, Math.min(64, Math.round(Number(length) || 20)));
  const sets = ['abcdefghijkmnopqrstuvwxyz', 'ABCDEFGHJKLMNPQRSTUVWXYZ', '23456789', '!#$%&*+-=?@_'];
  const all = sets.join('');
  const pick = (chars) => chars[crypto.randomInt(chars.length)];
  // Aus jeder Gruppe mindestens ein Zeichen, der Rest zufällig; danach mischen.
  const out = sets.map(pick);
  while (out.length < n) out.push(pick(all));
  for (let i = out.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out.join('');
}

module.exports = {
  events, init, available, protection, originOf, state, hasMaster, isLocked, unlock, lock, setMaster, removeMaster, reset, siteInfo, list, count, loginsFor, save, compare, touch, update, remove, reveal, copy,
  neverList, neverAdd, neverRemove, isNever, generate, totpSave, totpSet, totpRemove, totpCode, totpFor,
};
