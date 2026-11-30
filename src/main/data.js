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
  filterListEnabled: false,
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
  vpnServers: [], // { id, name, url, token (verschlüsselt, base64), location }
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
  settings = store.load('settings', DEFAULT_SETTINGS);
  bookmarks = store.load('bookmarks', []);
  history = store.load('history', []);
  shortcuts = store.load('shortcuts', DEFAULT_SHORTCUTS.map((s) => ({ id: id(), ...s })));
  stats = store.load('stats', { trackersBlocked: 0, since: Date.now() });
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
  settings[key] = value;
  store.save('settings', () => settings);
  events.emit('settings', key, value);
}

function publicSettings() {
  // Ohne die verschlüsselten Zugangsschlüssel – die bleiben im Hauptprozess.
  return {
    ...settings,
    vpnServers: settings.vpnServers.map(({ token, ...rest }) => ({ ...rest, hasToken: Boolean(token) })),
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

function addHistory(url, title) {
  if (!/^https?:/i.test(url)) return;
  const last = history[0];
  if (last && last.url === url && Date.now() - last.time < 30 * 60 * 1000) {
    if (title) last.title = title;
    last.time = Date.now();
  } else {
    history.unshift({ id: id(), url, title: title || url, time: Date.now() });
    if (history.length > HISTORY_MAX) history.length = HISTORY_MAX;
  }
  store.save('history', () => history, 1500);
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
