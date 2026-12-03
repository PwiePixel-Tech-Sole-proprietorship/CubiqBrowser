'use strict';
// Einstellungen, Lesezeichen, Verlauf, Startseiten-Kacheln und Statistik – alles lokal, nichts geht ins Netz.

const { EventEmitter } = require('node:events');
const crypto = require('node:crypto');
const store = require('./store');

const events = new EventEmitter();

const DEFAULT_SETTINGS = {
  language: 'de',
  startup: 'newtab', // newtab | restore | url
  startupUrl: '',
  searchEngine: 'duckduckgo',
  searchSuggestions: true,
  shield: true,
  blockThirdPartyCookies: true,
  httpsOnly: true,
  gpc: true,
  clearOnExit: false,
  filterListEnabled: true,
  filterListUrl: 'https://raw.githubusercontent.com/StevenBlack/hosts/master/hosts',
  filterListUpdated: 0,
  filterListCount: 0,
  shieldExceptions: [],
  httpExceptions: [],
  bookmarksBar: true,
  downloadDir: '',
  askDownload: false,
  vpnEnabled: false,
  vpnAutoConnect: false,
  vpnServer: null,
  vpnServers: [], // { id, name, url, token (verschlüsselt, base64), location, shared (aus dem Verzeichnis für alle) }
  vpnDirectoryKey: '', // Verwaltungsschlüssel fürs Server-Verzeichnis (verschlüsselt) – nur im Admin-Bereich benutzt
  passwordSave: true, // Speichern von Passwörtern anbieten
  passwordAutofill: true, // Anmeldedaten automatisch ausfüllen
  vaultRemember: '7d', // wie lange der Tresor nach dem Entsperren offen bleibt: 15m | session | 1d | 7d
  vaultLockOnScreen: false, // Tresor sperren, wenn der Computer gesperrt wird oder in den Ruhezustand geht
  pwGenLength: 20, // Passwort-Generator: Länge
  pwGenDigits: true, // … mit Ziffern
  pwGenSymbols: true, // … mit Sonderzeichen
  translateTo: '', // zuletzt gewählte Zielsprache beim Übersetzen (leer = Sprache des Browsers)
  settingsVersion: 2,
};

const DEFAULT_SHORTCUTS = [
  { title: 'Cubiq Studio', url: 'https://cubiq.studio' },
  { title: 'YouTube', url: 'https://www.youtube.com' },
  { title: 'Wikipedia', url: 'https://de.wikipedia.org' },
  { title: 'GitHub', url: 'https://github.com' },
  { title: 'DuckDuckGo', url: 'https://duckduckgo.com' },
];

const HISTORY_MAX = 15000;

let settings;
let bookmarks;
let history;
let shortcuts;
let stats;

function id() {
  return crypto.randomBytes(6).toString('hex');
}

function init() {
  const stored = store.load('settings', {});
  settings = store.load('settings', DEFAULT_SETTINGS);
  // Ab Version 2 ist die große Filterliste Teil des Werbeblockers und von Haus aus an (einmalig umstellen).
  if (!(Number(stored.settingsVersion) >= 2)) {
    settings.filterListEnabled = true;
    settings.settingsVersion = 2;
    store.save('settings', () => settings);
  }
  // Jede Einstellung muss den Typ ihrer Vorgabe haben – sonst gilt die Vorgabe (beschädigte oder fremde Datei).
  for (const [key, def] of Object.entries(DEFAULT_SETTINGS)) {
    const v = settings[key];
    const ok = Array.isArray(def) ? Array.isArray(v) : def === null ? v === null || typeof v === 'string' : typeof v === typeof def;
    if (!ok) settings[key] = structuredClone(def);
  }
  settings.shieldExceptions = settings.shieldExceptions.filter((x) => typeof x === 'string');
  settings.httpExceptions = settings.httpExceptions.filter((x) => typeof x === 'string');
  settings.vpnServers = settings.vpnServers.filter((x) => x && typeof x === 'object' && typeof x.id === 'string' && typeof x.url === 'string');
  const entries = (list) => list.filter((x) => x && typeof x === 'object' && typeof x.url === 'string').map((x) => ({ ...x, id: String(x.id || id()), title: String(x.title || x.url) }));
  bookmarks = entries(store.load('bookmarks', []));
  history = entries(store.load('history', [])).map((h) => ({ ...h, time: Number(h.time) || 0 }));
  shortcuts = entries(store.load('shortcuts', DEFAULT_SHORTCUTS.map((s) => ({ id: id(), ...s }))));
  stats = store.load('stats', { trackersBlocked: 0, since: Date.now() });
  if (typeof stats.trackersBlocked !== 'number') stats.trackersBlocked = 0;
  if (typeof stats.since !== 'number') stats.since = Date.now();
}

// ------------------------------------------------------------- Einstellungen

function getSettings() {
  return settings;
}

function setSetting(key, value) {
  if (!(key in DEFAULT_SETTINGS)) throw new Error(`Unbekannte Einstellung: ${key}`);
  const def = DEFAULT_SETTINGS[key];
  if (Array.isArray(def)) {
    if (!Array.isArray(value)) throw new Error(`Falscher Typ für ${key}`);
    // Ausnahme-Listen sind Listen von Rechnernamen.
    if (key !== 'vpnServers' && !value.every((v) => typeof v === 'string' && v.length < 256)) throw new Error(`Falscher Typ für ${key}`);
    value = key === 'vpnServers' ? value : [...new Set(value)].slice(0, 2000);
  } else if (def !== null && typeof def !== typeof value) {
    throw new Error(`Falscher Typ für ${key}`);
  } else if (typeof value === 'string' && value.length > 4096) {
    throw new Error(`Wert zu lang für ${key}`);
  }
  if (key === 'language' && !['de', 'en'].includes(value)) throw new Error('Unbekannte Sprache');
  if (key === 'startup' && !['newtab', 'restore', 'url'].includes(value)) throw new Error('Unbekannter Wert');
  if (key === 'vaultRemember' && !['15m', 'session', '1d', '7d'].includes(value)) throw new Error('Unbekannter Wert');
  if (key === 'pwGenLength' && !(Number.isInteger(value) && value >= 8 && value <= 64)) throw new Error('Unbekannter Wert');
  settings[key] = value;
  store.save('settings', () => settings);
  events.emit('settings', key, value);
}

function publicSettings() {
  // Ohne die verschlüsselten Zugangsschlüssel – die bleiben im Hauptprozess.
  const { vpnDirectoryKey, ...rest } = settings;
  return {
    ...rest,
    vpnServers: settings.vpnServers.map(({ token, ...server }) => ({ ...server, hasToken: Boolean(token) })),
  };
}

// ------------------------------------------------------------- Lesezeichen

function listBookmarks() {
  return bookmarks;
}

function findBookmark(url) {
  return bookmarks.find((b) => b.url === url) || null;
}

function addBookmark(url, title) {
  if (!url || findBookmark(url)) return findBookmark(url);
  const bm = { id: id(), url, title: title || url, created: Date.now() };
  bookmarks.unshift(bm);
  store.save('bookmarks', () => bookmarks);
  events.emit('bookmarks');
  return bm;
}

function updateBookmark(bid, patch) {
  const bm = bookmarks.find((b) => b.id === bid);
  if (!bm) return;
  if (typeof patch.title === 'string') bm.title = patch.title.slice(0, 300);
  if (typeof patch.url === 'string' && patch.url) bm.url = patch.url;
  store.save('bookmarks', () => bookmarks);
  events.emit('bookmarks');
}

function removeBookmark(bid) {
  bookmarks = bookmarks.filter((b) => b.id !== bid && b.url !== bid);
  store.save('bookmarks', () => bookmarks);
  events.emit('bookmarks');
}

function moveBookmark(bid, toIndex) {
  const from = bookmarks.findIndex((b) => b.id === bid);
  if (from < 0) return;
  const [bm] = bookmarks.splice(from, 1);
  bookmarks.splice(Math.max(0, Math.min(toIndex, bookmarks.length)), 0, bm);
  store.save('bookmarks', () => bookmarks);
  events.emit('bookmarks');
}

// ------------------------------------------------------------- Verlauf

function addHistory(url, title, { inPage = false } = {}) {
  if (!/^https?:/i.test(url)) return;
  const last = history[0];
  // Seiten, die ihre Adresse laufend selbst ändern (Karten, Endlos-Listen), füllen den Verlauf nicht:
  // innerhalb weniger Sekunden wird der letzte Eintrag derselben Seite nur fortgeschrieben.
  if (inPage && last && Date.now() - last.time < 5000 && sameOrigin(last.url, url)) {
    last.url = url;
    if (title) last.title = title;
    last.time = Date.now();
  } else if (last && last.url === url && Date.now() - last.time < 30 * 60 * 1000) {
    if (title) last.title = title;
    last.time = Date.now();
  } else {
    history.unshift({ id: id(), url, title: title || url, time: Date.now() });
    if (history.length > HISTORY_MAX) history.length = HISTORY_MAX;
  }
  store.save('history', () => history, 1500);
}

function sameOrigin(a, b) {
  try {
    return new URL(a).origin === new URL(b).origin;
  } catch {
    return false;
  }
}

function updateHistoryTitle(url, title) {
  const entry = history.find((h) => h.url === url);
  if (entry && title) {
    entry.title = title;
    store.save('history', () => history, 1500);
  }
}

function queryHistory(query = '', limit = 300, offset = 0) {
  const q = query.trim().toLowerCase();
  const list = q ? history.filter((h) => h.url.toLowerCase().includes(q) || h.title.toLowerCase().includes(q)) : history;
  return { total: list.length, items: list.slice(offset, offset + limit) };
}

function removeHistory(hid) {
  history = history.filter((h) => h.id !== hid);
  store.save('history', () => history);
}

function clearHistory(sinceMs = 0) {
  history = sinceMs ? history.filter((h) => h.time < sinceMs) : [];
  store.save('history', () => history);
}

// Vorschläge aus Lesezeichen und Verlauf für die Adressleiste.
function localSuggestions(input, limit = 5) {
  const q = input.trim().toLowerCase();
  if (!q) return [];
  const seen = new Set();
  const out = [];
  const score = (item) => {
    const url = item.url.toLowerCase().replace(/^https?:\/\/(www\.)?/, '');
    if (url.startsWith(q)) return 3;
    if (item.title.toLowerCase().startsWith(q)) return 2;
    return 1;
  };
  const matches = (item) => item.url.toLowerCase().includes(q) || (item.title || '').toLowerCase().includes(q);
  for (const bm of bookmarks) {
    if (matches(bm) && !seen.has(bm.url)) {
      seen.add(bm.url);
      out.push({ type: 'bookmark', url: bm.url, title: bm.title, score: score(bm) + 1 });
    }
  }
  for (const h of history) {
    if (out.length > 60) break;
    if (matches(h) && !seen.has(h.url)) {
      seen.add(h.url);
      out.push({ type: 'history', url: h.url, title: h.title, score: score(h) });
    }
  }
  return out.sort((a, b) => b.score - a.score).slice(0, limit);
}

// ------------------------------------------------------------- Kacheln auf der Startseite

function listShortcuts() {
  return shortcuts;
}

function addShortcut(url, title) {
  if (shortcuts.length >= 12) return;
  shortcuts.push({ id: id(), url, title: title || url });
  store.save('shortcuts', () => shortcuts);
  events.emit('shortcuts');
}

function removeShortcut(sid) {
  shortcuts = shortcuts.filter((s) => s.id !== sid);
  store.save('shortcuts', () => shortcuts);
  events.emit('shortcuts');
}

// ------------------------------------------------------------- Statistik

function countBlocked(n = 1) {
  stats.trackersBlocked += n;
  store.save('stats', () => stats, 3000);
}

function getStats() {
  return stats;
}

module.exports = {
  events,
  init,
  id,
  DEFAULT_SETTINGS,
  getSettings,
  setSetting,
  publicSettings,
  listBookmarks,
  findBookmark,
  addBookmark,
  updateBookmark,
  removeBookmark,
  moveBookmark,
  addHistory,
  updateHistoryTitle,
  queryHistory,
  removeHistory,
  clearHistory,
  localSuggestions,
  listShortcuts,
  addShortcut,
  removeShortcut,
  countBlocked,
  getStats,
};
