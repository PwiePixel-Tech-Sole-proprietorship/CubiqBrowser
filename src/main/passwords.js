'use strict';
// Passwort-Tresor: Anmeldedaten liegen nur auf diesem Gerät, jedes Passwort einzeln verschlüsselt über den
// Schlüsselbund des Systems (Windows: DPAPI, macOS: Schlüsselbund, Linux: GNOME-Schlüsselbund/KWallet).
// Bietet das System keinen Schlüsselbund (manche Linux-Systeme), wird mit einem zufälligen Schlüssel verschlüsselt,
// der in einer nur für den Benutzer lesbaren Datei im Profil liegt – schwächer, aber nie Klartext.
//
// Tresorpasswort (Pflicht): Alle Passwörter und 2-Faktor-Geheimnisse sind mit einem Tresorschlüssel verschlüsselt,
// der selbst nur mit dem Tresorpasswort zu öffnen ist (scrypt + AES-256-GCM). Ohne Tresorpasswort lässt sich nichts
// ansehen, kopieren, ausfüllen oder speichern – wer noch keines hat, legt es beim ersten Mal fest.
// Entsperrt bleibt der Tresor so lange, wie in den Einstellungen gewählt (Vorgabe: 7 Tage, dann wird wieder gefragt –
// auch über Neustarts hinweg; der Schlüssel liegt dafür, gebunden an den Benutzer, im Schlüsselbund des Systems).
// Ohne Schlüsselbund gilt das Entsperren nur bis zum Beenden des Browsers. Das Passwort ist nicht wiederherstellbar.

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { EventEmitter } = require('node:events');
const { app, safeStorage, clipboard } = require('electron');
const store = require('./store');
const totp = require('./totp');
const data = require('./data');

const events = new EventEmitter();
let vault = { entries: [], never: [], master: null, remember: null };
let vaultKey = null; // Tresorschlüssel im Speicher – nur solange entsperrt
let unlockedUntil = 0;
let lockTimer = null;
let unlockFails = 0;
let unlockBlockedUntil = 0;
// Wie lange der Tresor nach dem Entsperren offen bleibt. „15m“ zählt ab der letzten Benutzung, die anderen ab dem
// Entsperren; „1d“ und „7d“ gelten auch über einen Neustart des Browsers hinweg.
const REMEMBER = { '15m': 15 * 60 * 1000, session: Infinity, '1d': 24 * 3600 * 1000, '7d': 7 * 24 * 3600 * 1000 };
const remembers = () => (Object.hasOwn(REMEMBER, data.getSettings().vaultRemember) ? data.getSettings().vaultRemember : '7d');
const SCRYPT = { N: 1 << 15, r: 8, p: 1, maxmem: 96 * 1024 * 1024 };

function init() {
  const data = store.load('passwords', { entries: [], never: [] });
  vault = {
    entries: (Array.isArray(data.entries) ? data.entries : []).filter(
      (e) => e && typeof e.id === 'string' && typeof e.origin === 'string' && typeof e.secret === 'string',
    ),
    never: (Array.isArray(data.never) ? data.never : []).filter((o) => typeof o === 'string'),
    master: data.master && typeof data.master.salt === 'string' && typeof data.master.wrapped === 'string' ? { salt: data.master.salt, wrapped: data.master.wrapped } : null,
    remember: data.remember && typeof data.remember.key === 'string' && Number(data.remember.until) > 0 ? { key: data.remember.key, until: Number(data.remember.until) } : null,
  };
  restoreRemembered();
}

// Nach einem Neustart: War der Tresor mit „1 Tag“ oder „7 Tage“ entsperrt und ist die Zeit noch nicht um, ist er
// weiter offen. Der Schlüssel dafür ist mit dem Schlüsselbund des Systems verschlüsselt (Windows: an den Benutzer
// gebunden) – ohne Schlüsselbund wird nie etwas gemerkt.
function restoreRemembered() {
  const r = vault.remember;
  if (!r || !vault.master) return;
  const mode = remembers();
  if ((mode !== '1d' && mode !== '7d') || r.until <= Date.now() || !systemStore()) return forget();
  try {
    const key = Buffer.from(safeStorage.decryptString(Buffer.from(r.key, 'base64')), 'hex');
    if (key.length !== 32 || !openCheck(key)) return forget();
    vaultKey = key;
    unlockedUntil = Math.min(r.until, Date.now() + REMEMBER[mode]);
    armTimer();
  } catch {
    forget();
  }
}

// Passt der Schlüssel zu diesem Tresor? (Probe an einem verschlüsselten Eintrag – oder ohne Einträge: ja.)
function openCheck(key) {
  const probe = vault.entries.find((e) => (e.secret || '').startsWith('mk:')) || vault.entries.find((e) => (e.totp || '').startsWith('mk:'));
  if (!probe) return true;
  try {
    unseal(key, (probe.secret || '').startsWith('mk:') ? probe.secret.slice(3) : probe.totp.slice(3));
    return true;
  } catch {
    return false;
  }
}

function forget() {
  if (!vault.remember) return;
  vault.remember = null;
  store.save('passwords', () => vault, 0);
}

function remember() {
  const mode = remembers();
  if ((mode === '1d' || mode === '7d') && vaultKey && systemStore() && Number.isFinite(unlockedUntil)) {
    vault.remember = { key: safeStorage.encryptString(vaultKey.toString('hex')).toString('base64'), until: unlockedUntil };
    store.save('passwords', () => vault, 0);
  } else {
    forget();
  }
}

function armTimer() {
  clearTimeout(lockTimer);
  if (!vaultKey || !Number.isFinite(unlockedUntil)) return;
  lockTimer = setTimeout(() => isLocked(), Math.min(2147483000, Math.max(0, unlockedUntil - Date.now()) + 500));
  lockTimer.unref?.();
}

// Die Einstellung „Tresor entsperrt lassen“ wurde geändert: Ab sofort gilt die neue Dauer (gerechnet ab jetzt,
// höchstens so lange wie bisher – kürzer wird es sofort, länger erst beim nächsten Entsperren).
function applyRemember() {
  if (!vaultKey) return forget();
  const mode = remembers();
  unlockedUntil = Math.min(unlockedUntil, Date.now() + REMEMBER[mode]);
  armTimer();
  remember();
  stateChanged();
}

// ------------------------------------------------------------- Hauptpasswort

function hasMaster() {
  return Boolean(vault.master);
}

// Noch kein Tresorpasswort festgelegt: Der Tresor gilt als gesperrt, bis eines festgelegt ist.
function needsSetup() {
  return !hasMaster();
}

function isLocked() {
  if (!hasMaster()) return true;
  if (vaultKey && Date.now() > unlockedUntil) lock();
  return !vaultKey;
}

function state() {
  const locked = isLocked();
  return {
    available: true,
    protection: protection(),
    hasMaster: hasMaster(),
    needsSetup: needsSetup(),
    locked,
    count: vault.entries.length,
    remember: remembers(),
    // Bis wann der Tresor offen bleibt (0 = bis zum Beenden bzw. gesperrt); bei „15m“ ab der letzten Benutzung.
    unlockedUntil: !locked && Number.isFinite(unlockedUntil) ? unlockedUntil : 0,
    remembersRestart: systemStore(),
  };
}

function stateChanged() {
  events.emit('state', state());
  events.emit('change', list());
}

// Nur bei „15 Minuten“: Jede Benutzung schiebt die Sperre hinaus. Bei den anderen Dauern zählt das Entsperren.
function keepOpen() {
  if (!vaultKey || remembers() !== '15m') return;
  unlockedUntil = Date.now() + REMEMBER['15m'];
  armTimer();
}

// Öffnet den Tresor mit dem Schlüssel für die eingestellte Dauer.
function openFor(key) {
  vaultKey = key;
  migrateLegacy();
  const mode = remembers();
  unlockedUntil = Date.now() + REMEMBER[mode];
  armTimer();
  remember();
}

function lock() {
  forget();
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
  if (!hasMaster()) return { ok: false, error: 'setup' };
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
  openFor(key);
  stateChanged();
  return { ok: true };
}

// Tresorpasswort noch einmal bestätigen (Export) – unabhängig davon, ob der Tresor gerade offen ist.
function confirmPassword(password) {
  const wait = unlockBlockedUntil - Date.now();
  if (wait > 0) return { ok: false, error: 'locked', retryInSeconds: Math.ceil(wait / 1000) };
  const key = openWith(password);
  if (!key) {
    unlockFails++;
    if (unlockFails >= 5) unlockBlockedUntil = Date.now() + Math.min(600, 30 * 2 ** (unlockFails - 5)) * 1000;
    return { ok: false, error: unlockFails >= 5 ? 'locked' : 'wrong', retryInSeconds: Math.ceil(Math.max(0, unlockBlockedUntil - Date.now()) / 1000) };
  }
  key.fill(0);
  unlockFails = 0;
  return { ok: true };
}

// Hauptpasswort setzen oder ändern. Beim Ändern bleibt der Tresorschlüssel, nur seine Verpackung wechselt.
function setMaster(newPassword, currentPassword) {
  if (typeof newPassword !== 'string' || newPassword.length < 10 || newPassword.length > 256) return { ok: false, error: 'weak' };
  let key;
  if (hasMaster()) {
    key = openWith(currentPassword);
    if (!key) return { ok: false, error: 'wrong' };
  } else {
    // Einträge aus älteren Versionen (Schlüsselbund bzw. Schlüsseldatei) neu verschlüsseln. Was sich gerade nicht
    // lesen lässt (Schlüsselbund nicht erreichbar), bleibt unverändert stehen und wird später nachgeholt – nie wird
    // ein nicht lesbarer Eintrag durch einen leeren ersetzt.
    if (vault.entries.some((e) => (e.secret || '').startsWith('mk:') || (e.totp || '').startsWith('mk:'))) return { ok: false, error: 'orphaned' };
    key = crypto.randomBytes(32);
    for (const e of vault.entries) {
      for (const field of ['secret', 'totp']) {
        if (!e[field]) continue;
        const plain = legacyDecrypt(e[field]);
        if (plain !== null) e[field] = `mk:${seal(key, Buffer.from(plain, 'utf8'))}`;
      }
    }
  }
  const salt = crypto.randomBytes(16).toString('hex');
  vault.master = { salt, wrapped: seal(deriveKey(newPassword, salt), key) };
  openFor(key);
  store.save('passwords', () => vault, 0);
  stateChanged();
  return { ok: true };
}

// Das Tresorpasswort ist Pflicht – entfernen lässt es sich nicht (nur ändern oder den Tresor zurücksetzen).
function removeMaster() {
  return { ok: false, error: 'required' };
}

// Hauptpasswort vergessen: Es gibt keinen Weg hinein – nur alles löschen und neu anfangen.
function reset() {
  vault = { entries: [], never: vault.never, master: null, remember: null };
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
function keyFile(create = true) {
  if (fileKey) return fileKey;
  const file = path.join(app.getPath('userData'), 'vault.key');
  try {
    const raw = fs.readFileSync(file);
    if (raw.length === 32) fileKey = raw;
  } catch {
    /* wird unten angelegt */
  }
  if (!fileKey) {
    // Nur zum Lesen alter Einträge: Fehlt die Datei, gibt es nichts zu lesen – keinen neuen Schlüssel erfinden.
    if (!create) throw new Error('no-key-file');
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

// Verschlüsseln geht nur noch mit dem Tresorschlüssel (Tresorpasswort ist Pflicht).
function encrypt(text) {
  if (isLocked()) throw new Error('locked');
  keepOpen();
  return `mk:${seal(vaultKey, Buffer.from(String(text), 'utf8'))}`;
}

function decrypt(secret) {
  if (!secret || isLocked()) return '';
  try {
    if (secret.startsWith('mk:')) {
      keepOpen();
      return unseal(vaultKey, secret.slice(3)).toString('utf8');
    }
  } catch {
    return '';
  }
  // Altdaten (noch nicht umgeschlüsselt): nur bei offenem Tresor lesbar.
  return legacyDecrypt(secret) || '';
}

// Einträge aus älteren Versionen lesen: Schlüsselbund (ss:) oder Schlüsseldatei (kf:). null = nicht lesbar.
function legacyDecrypt(secret) {
  try {
    if (secret.startsWith('ss:')) return safeStorage.decryptString(Buffer.from(secret.slice(3), 'base64'));
    if (secret.startsWith('kf:')) {
      const raw = Buffer.from(secret.slice(3), 'base64');
      const decipher = crypto.createDecipheriv('aes-256-gcm', keyFile(false), raw.subarray(0, 12));
      decipher.setAuthTag(raw.subarray(12, 28));
      return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString('utf8');
    }
  } catch {
    /* nicht lesbar (anderes Gerät/anderer Benutzer, Schlüsselbund gerade nicht erreichbar) */
  }
  return null;
}

// Nach dem Entsperren: Altdaten, die beim Festlegen nicht lesbar waren, jetzt umschlüsseln.
function migrateLegacy() {
  if (!vaultKey) return;
  let changed = false;
  for (const e of vault.entries) {
    for (const field of ['secret', 'totp']) {
      if (!e[field] || e[field].startsWith('mk:')) continue;
      const plain = legacyDecrypt(e[field]);
      if (plain !== null) {
        e[field] = `mk:${seal(vaultKey, Buffer.from(plain, 'utf8'))}`;
        changed = true;
      }
    }
  }
  if (changed) store.save('passwords', () => vault, 0);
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
    needsSetup: needsSetup(),
    unlockedUntil: state().unlockedUntil,
    remember: remembers(),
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

function save(login) {
  const entry = upsert(login);
  persist();
  return publicEntry(entry);
}

const MAX_ENTRIES = 5000;

// Anlegen oder ändern – ohne Speichern und ohne Ereignis (der Import ruft das tausendfach auf).
function upsert({ origin, username, password }) {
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
    // Voll: nie still alte Einträge verdrängen.
    if (vault.entries.length >= MAX_ENTRIES) throw new Error('full');
    entry = { id: crypto.randomBytes(8).toString('hex'), origin: o, username: user, secret: encrypt(pass), created: now, updated: now, used: now };
    vault.entries.push(entry);
  }
  return entry;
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
  if (isLocked()) throw new Error('locked');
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
  if (isLocked()) return '';
  const entry = vault.entries.find((e) => e.id === id);
  return entry && entry.secret ? decrypt(entry.secret) : '';
}

// ------------------------------------------------------------- 2-Faktor-Codes

function totpParams(entry) {
  if (!entry || !entry.totp || isLocked()) return null;
  try {
    return JSON.parse(decrypt(entry.totp));
  } catch {
    return null;
  }
}

// Einrichtung speichern: am passenden Eintrag der Seite – oder als eigener Eintrag, wenn es noch keinen gibt.
function totpSave(origin, params) {
  if (isLocked()) throw new Error('locked');
  const o = originOf(origin);
  if (!o) throw new Error('bad-url');
  const sealed = encrypt(JSON.stringify(params)); // zuerst verschlüsseln – scheitert das, entsteht kein leerer Eintrag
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
  entry.totp = sealed;
  entry.updated = now;
  persist();
  return publicEntry(entry);
}

function totpSet(id, text) {
  if (isLocked()) throw new Error('locked');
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
  // Nach 30 Sekunden wieder aus der Zwischenablage nehmen – aber nur, wenn noch das Passwort darin steht.
  clearLater(password);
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

// Passwort erzeugen. Ohne leicht verwechselbare Zeichen (l, I, O, 0, 1). Aus jeder gewählten Gruppe mindestens ein
// Zeichen, der Rest zufällig; danach gemischt. Zufall aus dem Betriebssystem (crypto.randomInt).
function generate(options = {}) {
  const o = typeof options === 'object' && options ? options : { length: options };
  const n = Math.max(8, Math.min(64, Math.round(Number(o.length) || 20)));
  const sets = ['abcdefghijkmnopqrstuvwxyz', 'ABCDEFGHJKLMNPQRSTUVWXYZ'];
  if (o.digits !== false) sets.push('23456789');
  if (o.symbols !== false) sets.push('!#$%&*+-=?@_');
  const all = sets.join('');
  const pick = (chars) => chars[crypto.randomInt(chars.length)];
  const out = sets.map(pick);
  while (out.length < n) out.push(pick(all));
  for (let i = out.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out.join('');
}

// Wie stark ist ein Passwort? 0 (sehr schwach) bis 4 (sehr stark) – eine grobe Schätzung aus Länge, Zeichenvielfalt
// und typischen Mustern (Wiederholungen, Folgen wie „1234“/„abcd“, Tastaturreihen, bekannte Allerwelts-Passwörter).
const COMMON = new Set(['123456', '123456789', '12345678', 'password', 'passwort', 'qwertz', 'qwerty', 'hallo', 'hallo123', 'passwort1', 'password1', '111111', '123123', 'abc123', 'iloveyou', 'admin', 'welcome', 'letmein', 'dragon', 'monkey', 'football', 'fussball', 'schatz', 'master', 'sommer', 'killer', 'ficken', 'internet', 'computer', 'login']);
function strength(password) {
  const pw = String(password || '');
  if (!pw) return 0;
  const lower = pw.toLowerCase();
  if (COMMON.has(lower) || COMMON.has(lower.replace(/[0-9!.]+$/, ''))) return 0;
  let pool = 0;
  if (/[a-z]/.test(pw)) pool += 26;
  if (/[A-Z]/.test(pw)) pool += 26;
  if (/[0-9]/.test(pw)) pool += 10;
  if (/[^A-Za-z0-9]/.test(pw)) pool += 30;
  // Muster kosten Stärke: gleiche Zeichen hintereinander, Folgen, Tastaturreihen
  let effective = pw.length;
  effective -= (pw.match(/(.)\1{2,}/g) || []).reduce((n, m) => n + m.length - 1, 0);
  for (const run of ['abcdefghijklmnopqrstuvwxyz', '0123456789', 'qwertzuiop', 'asdfghjkl', 'yxcvbnm', 'qwertyuiop']) {
    for (let i = 0; i + 4 <= run.length; i++) if (lower.includes(run.slice(i, i + 4))) effective -= 2;
  }
  const bits = Math.max(0, effective) * Math.log2(Math.max(pool, 1));
  if (bits < 28) return 0;
  if (bits < 40) return 1;
  if (bits < 60) return 2;
  if (bits < 80) return 3;
  return 4;
}

// Sicherheits-Check des Tresors: schwache, mehrfach benutzte und alte Passwörter (nur bei offenem Tresor).
const OLD_MS = 365 * 24 * 3600 * 1000;
function health() {
  if (isLocked()) return null;
  const byId = {};
  const seen = new Map();
  for (const e of vault.entries) {
    if (!e.secret) continue;
    const pw = decrypt(e.secret);
    if (!pw) continue;
    const hash = crypto.createHash('sha256').update(pw).digest('hex');
    seen.set(hash, [...(seen.get(hash) || []), e.id]);
    byId[e.id] = { score: strength(pw), weak: false, reused: 0, old: Date.now() - (e.updated || e.created || Date.now()) > OLD_MS };
    byId[e.id].weak = byId[e.id].score <= 1;
  }
  for (const ids of seen.values()) if (ids.length > 1) for (const id of ids) byId[id].reused = ids.length;
  const list = Object.values(byId);
  return {
    byId,
    summary: { total: list.length, weak: list.filter((x) => x.weak).length, reused: list.filter((x) => x.reused).length, old: list.filter((x) => x.old).length },
  };
}

// Datenleck-Prüfung (nur auf Knopfdruck): Für jedes Passwort geht nur der Anfang seines SHA-1-Fingerabdrucks
// (5 Zeichen) an den Dienst „Have I Been Pwned“; der vergleicht nichts selbst, sondern liefert alle bekannten
// Fingerabdrücke mit diesem Anfang – verglichen wird hier. Das Passwort selbst verlässt den Rechner nie.
async function breaches(fetchText) {
  if (isLocked()) return null;
  const groups = new Map(); // SHA-1 -> [ids]
  for (const e of vault.entries) {
    if (!e.secret) continue;
    const pw = decrypt(e.secret);
    if (!pw) continue;
    const sha = crypto.createHash('sha1').update(pw).digest('hex').toUpperCase();
    groups.set(sha, [...(groups.get(sha) || []), e.id]);
  }
  const byId = {};
  let failed = 0;
  const shas = [...groups.keys()];
  for (let i = 0; i < shas.length; i += 4) {
    await Promise.all(
      shas.slice(i, i + 4).map(async (sha) => {
        try {
          const text = await fetchText(`https://api.pwnedpasswords.com/range/${sha.slice(0, 5)}`);
          const line = text.split(/\r?\n/).find((l) => l.slice(0, 35).toUpperCase() === sha.slice(5));
          const count = line ? Number(line.split(':')[1]) || 1 : 0;
          for (const id of groups.get(sha)) byId[id] = count;
        } catch {
          failed++;
        }
      }),
    );
  }
  return { byId, failed, checked: shas.length - failed, found: Object.values(byId).filter((n) => n > 0).length };
}

// Suche im ganzen Tresor (für das Schlüssel-Symbol): nur Seite und Benutzername, keine Geheimnisse.
function search(query) {
  if (isLocked()) return [];
  const q = String(query || '').trim().toLowerCase().slice(0, 200);
  if (!q) return [];
  return vault.entries
    .filter((e) => e.origin.toLowerCase().includes(q) || (e.username || '').toLowerCase().includes(q))
    .sort((a, b) => (b.used || b.updated || 0) - (a.used || a.updated || 0))
    .slice(0, 12)
    .map(publicEntry);
}

// In die Zwischenablage: Benutzername, Passwort oder 2-Faktor-Code eines Eintrags. Passwort und Code werden nach
// 30 Sekunden wieder entfernt (wenn bis dahin nichts anderes kopiert wurde).
function copyField(id, kind) {
  if (isLocked()) return false;
  const entry = vault.entries.find((e) => e.id === String(id));
  if (!entry) return false;
  if (kind === 'username') {
    if (!entry.username) return false;
    clipboard.writeText(entry.username);
    return true;
  }
  if (kind === 'totp') {
    const now = totpCode(entry.id);
    if (!now) return false;
    clipboard.writeText(now.code);
    clearLater(now.code);
    return true;
  }
  return copy(entry.id);
}

function copyText(text) {
  clipboard.writeText(String(text));
  clearLater(String(text));
}

function clearLater(text) {
  clearTimeout(clipboardTimer);
  clipboardTimer = setTimeout(() => {
    if (clipboard.readText() === text) clipboard.clear();
  }, 30000);
}

// ------------------------------------------------------------- Import und Export (CSV)

// CSV lesen (mit Anführungszeichen, Kommas und Zeilenumbrüchen in Feldern; Trenner , oder ;).
function parseCsv(text) {
  const src = String(text || '').replace(/^\uFEFF/, '');
  const first = src.split(/\r?\n/, 1)[0] || '';
  const sep = (first.match(/;/g) || []).length > (first.match(/,/g) || []).length ? ';' : ',';
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === sep) {
      row.push(field);
      field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++;
      row.push(field);
      if (row.some((v) => v !== '')) rows.push(row);
      row = [];
      field = '';
    } else field += c;
  }
  row.push(field);
  if (row.some((v) => v !== '')) rows.push(row);
  return rows;
}

// Versteht die Ausfuhr von Chrome/Edge/Brave, Firefox, 1Password, Bitwarden und dem Cubiq Browser selbst.
function importCsv(text) {
  if (isLocked()) throw new Error('locked');
  const rows = parseCsv(text);
  if (rows.length < 2) throw new Error('empty');
  const head = rows[0].map((h) => h.trim().toLowerCase());
  const col = (...names) => head.findIndex((h) => names.includes(h));
  const iUrl = col('url', 'login_uri', 'website', 'origin', 'web site', 'login url', 'urls');
  const iUser = col('username', 'login_username', 'user', 'login', 'email', 'benutzername', 'e-mail');
  const iPass = col('password', 'login_password', 'passwort', 'pass');
  const iTotp = col('totp', 'login_totp', 'otpauth', 'one-time password', 'otp');
  if (iUrl < 0 || iPass < 0) throw new Error('format');
  const result = { added: 0, updated: 0, skipped: 0, full: 0 };
  for (const r of rows.slice(1)) {
    const raw = String(r[iUrl] || '').trim().split(/[\s,]+/)[0];
    const origin = originOf(/^[a-z]+:\/\//i.test(raw) ? raw : `https://${raw}`);
    const password = String(r[iPass] || '');
    const username = iUser >= 0 ? String(r[iUser] || '').trim().slice(0, 300) : '';
    const otpText = iTotp >= 0 ? String(r[iTotp] || '').trim() : '';
    let otp = null;
    if (otpText) {
      try {
        otp = totp.parse(otpText);
      } catch {
        otp = null; // unbrauchbarer 2-Faktor-Eintrag: das Passwort bleibt trotzdem
      }
    }
    if (!origin || password.length > 2000 || (!password && !otp)) {
      result.skipped++;
      continue;
    }
    const before = find(origin, username);
    if (!before && vault.entries.length >= MAX_ENTRIES) {
      result.full++;
      continue;
    }
    let entry = before;
    let changed = false;
    if (password && (!before || decrypt(before.secret) !== password)) {
      entry = upsert({ origin, username, password });
      changed = true;
    } else if (!before) {
      // Nur 2-Faktor, kein Passwort (wie beim Einrichten über den QR-Code)
      const now = Date.now();
      entry = { id: crypto.randomBytes(8).toString('hex'), origin, username, secret: '', created: now, updated: now, used: now };
      vault.entries.push(entry);
      changed = true;
    }
    if (otp) {
      const sealed = encrypt(JSON.stringify(otp));
      if (!entry.totp || JSON.stringify(totpParams(entry)) !== JSON.stringify(otp)) {
        entry.totp = sealed;
        changed = true;
      }
    }
    if (!changed) result.skipped++;
    else result[before ? 'updated' : 'added']++;
  }
  // Einmal speichern und einmal Bescheid geben – nicht je Zeile.
  persist();
  return result;
}

// Ausfuhr als CSV (Spalten wie bei Chrome, dazu der 2-Faktor als otpauth://-Adresse). Unverschlüsselt!
function exportCsv() {
  if (isLocked()) throw new Error('locked');
  const q = (v) => (/[",;\r\n]/.test(v) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
  const lines = ['name,url,username,password,totp'];
  for (const e of vault.entries) {
    const params = totpParams(e);
    const otp = params ? totp.toUri(params) : '';
    let host = e.origin;
    try {
      host = new URL(e.origin).hostname;
    } catch {
      /* so lassen */
    }
    lines.push([host, e.origin, e.username || '', e.secret ? decrypt(e.secret) : '', otp].map(q).join(','));
  }
  return { text: `${lines.join('\r\n')}\r\n`, count: vault.entries.length };
}

module.exports = {
  events, init, available, protection, originOf, state, hasMaster, needsSetup, isLocked, unlock, lock, confirmPassword, setMaster, removeMaster, reset, applyRemember,
  siteInfo, list, count, loginsFor, save, compare, touch, update, remove, reveal, copy, copyField, copyText, search,
  neverList, neverAdd, neverRemove, isNever, generate, strength, health, breaches, importCsv, exportCsv, parseCsv, totpSave, totpSet, totpRemove, totpCode, totpFor,
};
