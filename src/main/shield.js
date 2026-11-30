'use strict';
// Cubiq Shield: blockt Werbung und Tracker, Drittanbieter-Cookies, rüstet auf HTTPS um und sendet „Global Privacy
// Control“. Pro Seite abschaltbar (Schild-Symbol in der Adressleiste).

const fs = require('node:fs');
const path = require('node:path');
const { EventEmitter } = require('node:events');
const { app } = require('electron');
const data = require('./data');
const builtin = require('./blocklist');

const events = new EventEmitter();
const builtinSet = new Set(builtin);
let listSet = new Set();
const blockedPerTab = new Map(); // webContentsId -> Anzahl
const methodPerTab = new Map(); // webContentsId -> Methode der zuletzt geladenen Hauptseite (GET/POST)
const upgradedPerTab = new Map(); // webContentsId -> Host, der auf HTTPS umgestellt wurde

// Wird von tabs.js gesetzt: liefert die Adresse der Hauptseite eines Tabs.
let topUrlOf = () => null;

// Häufige zweiteilige Endungen, damit „bbc.co.uk“ eine Seite ist und nicht „co.uk“.
const MULTI = new Set([
  'co.uk', 'org.uk', 'ac.uk', 'gov.uk', 'me.uk', 'com.au', 'net.au', 'org.au', 'co.nz', 'co.jp', 'ne.jp', 'or.jp',
  'com.br', 'com.cn', 'com.tr', 'co.in', 'co.za', 'com.mx', 'com.ar', 'co.kr', 'com.tw', 'com.hk', 'com.sg',
  'co.at', 'or.at', 'gv.at', 'com.pl', 'com.ua', 'github.io', 'gitlab.io', 'pages.dev', 'vercel.app', 'netlify.app',
  'herokuapp.com', 'web.app', 'firebaseapp.com', 'blogspot.com', 'azurewebsites.net', 'cloudfront.net',
]);

function siteOf(host) {
  if (!host) return '';
  host = host.toLowerCase().replace(/\.$/, '');
  if (/^[\d.]+$/.test(host) || host.includes(':')) return host;
  const parts = host.split('.');
  if (parts.length <= 2) return host;
  const lastTwo = parts.slice(-2).join('.');
  if (MULTI.has(lastTwo)) return parts.slice(-3).join('.');
  return lastTwo;
}

function hostOf(url) {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return '';
  }
}

function isListed(host) {
  let h = host;
  while (h) {
    if (builtinSet.has(h) || listSet.has(h)) return true;
    const dot = h.indexOf('.');
    if (dot < 0) break;
    h = h.slice(dot + 1);
  }
  return false;
}

// Rechner, die neben Tracking auch echte Funktionen liefern: dort nur die Tracking-Pfade blocken.
const PATH_RULES = { 'connect.facebook.net': /\/(fbevents|signals)\b/ };

function pathListed(host, url) {
  const rule = PATH_RULES[host];
  if (!rule) return false;
  try {
    return rule.test(new URL(url).pathname);
  } catch {
    return false;
  }
}

function isLocalHost(host) {
  return (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    /^127\./.test(host) ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
    /^169\.254\./.test(host) ||
    host === '[::1]' ||
    /^[\d.]+$/.test(host)
  );
}

// Streng: nur Rechner im eigenen Netz bzw. dieser Rechner selbst (für Entscheidungen, bei denen es um Sicherheit geht).
function isPrivateHost(host) {
  const h = String(host || '').toLowerCase();
  return (
    h === 'localhost' ||
    h.endsWith('.localhost') ||
    h.endsWith('.local') ||
    h === '[::1]' ||
    /^(127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)\d+\.\d+(\.\d+)?$/.test(h)
  );
}

// Ausnahmen aus privaten Fenstern gelten nur bis zum Beenden und stehen in keiner Datei.
const tempShieldOff = new Set();
const tempHttp = new Set();

function shieldActiveFor(topHost) {
  const s = data.getSettings();
  if (!s.shield) return false;
  const site = siteOf(topHost);
  return !s.shieldExceptions.includes(site) && !tempShieldOff.has(site);
}

function httpAllowed(host) {
  return data.getSettings().httpExceptions.includes(host) || tempHttp.has(host);
}

// Adresse der Hauptseite, zu der eine Anfrage gehört: zuerst der anfragende Rahmen selbst (stimmt auch mitten in
// einem Seitenwechsel), sonst die Adresse des Tabs.
function topUrlFor(details) {
  try {
    const top = details.frame && details.frame.top;
    if (top && top.url && top.url !== 'about:blank') return top.url;
  } catch {
    /* Rahmen ist schon weg */
  }
  return details.webContentsId != null ? topUrlOf(details.webContentsId) : null;
}

function context(details) {
  const top = topUrlFor(details);
  const topHost = top ? hostOf(top) : '';
  const reqHost = hostOf(details.url);
  const thirdParty = Boolean(topHost && reqHost && siteOf(topHost) !== siteOf(reqHost));
  return { topHost, reqHost, thirdParty };
}

function onBlocked(wcId) {
  blockedPerTab.set(wcId, (blockedPerTab.get(wcId) || 0) + 1);
  data.countBlocked();
  events.emit('blocked', wcId, blockedPerTab.get(wcId));
}

function attach(session) {
  session.webRequest.onBeforeRequest((details, callback) => {
    const s = data.getSettings();
    const url = details.url;

    // Interne Dateien (cubiq://) gibt es nur für interne Seiten – Webseiten können sie weder laden noch einbetten.
    if (url.startsWith('cubiq:') && details.resourceType !== 'mainFrame') {
      const top = topUrlFor(details);
      if (!top || !top.startsWith('cubiq:')) return callback({ cancel: true });
    }

    if (details.resourceType === 'mainFrame' && details.webContentsId != null) methodPerTab.set(details.webContentsId, details.method);

    // HTTPS-Only: Hauptseiten über http:// werden auf https:// umgestellt.
    if (details.resourceType === 'mainFrame' && url.startsWith('http://') && s.httpsOnly) {
      const host = hostOf(url);
      if (host && !isLocalHost(host) && !httpAllowed(host)) {
        if (details.webContentsId != null) upgradedPerTab.set(details.webContentsId, host);
        return callback({ redirectURL: 'https://' + url.slice('http://'.length) });
      }
    }

    if (details.resourceType !== 'mainFrame' && /^(https?|wss?):/.test(url)) {
      const { topHost, reqHost, thirdParty } = context(details);
      if (thirdParty && shieldActiveFor(topHost) && (isListed(reqHost) || pathListed(reqHost, url))) {
        if (details.webContentsId != null) onBlocked(details.webContentsId);
        return callback({ cancel: true });
      }
    }
    callback({});
  });

  session.webRequest.onBeforeSendHeaders((details, callback) => {
    const s = data.getSettings();
    const headers = details.requestHeaders;
    if (s.gpc) {
      headers['Sec-GPC'] = '1';
      headers.DNT = '1';
    }
    if (s.blockThirdPartyCookies && details.resourceType !== 'mainFrame') {
      const { topHost, thirdParty } = context(details);
      if (thirdParty && shieldActiveFor(topHost)) {
        delete headers.Cookie;
        delete headers.cookie;
      }
    }
    callback({ requestHeaders: headers });
  });

  session.webRequest.onHeadersReceived((details, callback) => {
    const s = data.getSettings();
    if (s.blockThirdPartyCookies && details.resourceType !== 'mainFrame' && details.responseHeaders) {
      const { topHost, thirdParty } = context(details);
      if (thirdParty && shieldActiveFor(topHost)) {
        const headers = { ...details.responseHeaders };
        for (const key of Object.keys(headers)) {
          if (key.toLowerCase() === 'set-cookie') delete headers[key];
        }
        return callback({ responseHeaders: headers });
      }
    }
    callback({});
  });
}

// ------------------------------------------------------------- Zusätzliche Filterliste (Hosts-Format)

function listFile() {
  return path.join(app.getPath('userData'), 'filterlist.txt');
}

function parseList(text) {
  const set = new Set();
  for (let line of text.split(/\r?\n/)) {
    line = line.replace(/#.*/, '').trim();
    if (!line) continue;
    const parts = line.split(/\s+/);
    const host = (parts.length > 1 ? parts[1] : parts[0]).toLowerCase();
    if (!host || host === 'localhost' || host === '0.0.0.0' || host.endsWith('.localdomain') || !host.includes('.')) continue;
    if (/^[a-z0-9.-]+$/.test(host)) set.add(host);
  }
  return set;
}

function loadList() {
  if (!data.getSettings().filterListEnabled) {
    listSet = new Set();
    return 0;
  }
  try {
    listSet = parseList(fs.readFileSync(listFile(), 'utf8'));
  } catch {
    listSet = new Set();
  }
  return listSet.size;
}

async function updateList(session) {
  const url = data.getSettings().filterListUrl;
  if (!/^https:\/\//.test(url)) throw new Error('Die Filterliste braucht eine https://-Adresse.');
  const res = await session.fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new Error(`Filterliste: HTTP ${res.status}`);
  const text = await res.text();
  const set = parseList(text);
  if (set.size < 10) throw new Error('Die Filterliste sieht leer oder ungültig aus.');
  fs.writeFileSync(listFile(), text);
  listSet = set;
  data.setSetting('filterListUpdated', Date.now());
  data.setSetting('filterListCount', set.size);
  return set.size;
}

// ------------------------------------------------------------- Pro Tab

function resetTab(wcId) {
  blockedPerTab.set(wcId, 0);
}

function blockedIn(wcId) {
  return blockedPerTab.get(wcId) || 0;
}

function forgetTab(wcId) {
  methodPerTab.delete(wcId);
  blockedPerTab.delete(wcId);
  upgradedPerTab.delete(wcId);
}

function clearUpgrade(wcId) {
  upgradedPerTab.delete(wcId);
}

function upgradedHost(wcId) {
  return upgradedPerTab.get(wcId) || null;
}

function toggleSite(host, temporary = false) {
  const site = siteOf(host);
  if (temporary) {
    if (!tempShieldOff.delete(site)) tempShieldOff.add(site);
    events.emit('exceptions');
    return !tempShieldOff.has(site);
  }
  const list = data.getSettings().shieldExceptions.slice();
  const i = list.indexOf(site);
  if (i >= 0) list.splice(i, 1);
  else list.push(site);
  data.setSetting('shieldExceptions', list);
  return !list.includes(site);
}

function allowHttp(host, temporary = false) {
  if (temporary) {
    tempHttp.add(host);
    return;
  }
  const list = data.getSettings().httpExceptions.slice();
  if (!list.includes(host)) list.push(host);
  data.setSetting('httpExceptions', list);
}

function mainMethod(wcId) {
  return methodPerTab.get(wcId) || 'GET';
}

module.exports = {
  events,
  attach,
  setTopUrlResolver: (fn) => (topUrlOf = fn),
  siteOf,
  hostOf,
  isLocalHost,
  httpAllowed,
  mainMethod,
  isPrivateHost,
  shieldActiveFor,
  loadList,
  updateList,
  resetTab,
  blockedIn,
  forgetTab,
  upgradedHost,
  clearUpgrade,
  toggleSite,
  allowHttp,
};
