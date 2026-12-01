'use strict';
// Cubiq Shield: blockt Werbung und Tracker, Drittanbieter-Cookies, rüstet auf HTTPS um und sendet „Global Privacy
// Control“. Pro Seite abschaltbar (Schild-Symbol in der Adressleiste).

const fs = require('node:fs');
const path = require('node:path');
const { EventEmitter } = require('node:events');
const { app } = require('electron');
const data = require('./data');
const builtin = require('./blocklist');
const adengine = require('./adengine');

const events = new EventEmitter();
const builtinSet = new Set(builtin);
let listSet = new Set();
let allowSet = new Set();
const blockedPerTab = new Map(); // webContentsId -> Anzahl
const methodPerTab = new Map(); // webContentsId -> Methode der zuletzt geladenen Hauptseite (GET/POST)
const upgradedPerTab = new Map(); // webContentsId -> Host, der auf HTTPS umgestellt wurde
const mainUrlPerTab = new Map(); // webContentsId -> Adresse der Hauptseite, die der Tab zuletzt angefordert hat
// webContentsId -> { url, time }: Hauptseite, deren Antwort gerade eintrifft. In den ersten Augenblicken einer neuen
// Seite nennt Chromium für ihre Anfragen noch die alte Seite als Herkunft – in diesem Zeitfenster gilt die neue.
const arrivingPerTab = new Map();
const ARRIVING_MS = 4000;

// Wird von tabs.js gesetzt: liefert die Adresse der Hauptseite eines Tabs.
let topUrlOf = () => null;
// Ziel einer gerade laufenden Navigation des Tabs (oder null).
let pendingUrlOf = () => null;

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
  // Ausnahmen der Liste („@@||rechner^“) gehen vor.
  for (let a = host; a && allowSet.size; a = a.includes('.') ? a.slice(a.indexOf('.') + 1) : '') {
    if (allowSet.has(a)) return false;
  }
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
  if (details.webContentsId != null) {
    const arriving = arrivingPerTab.get(details.webContentsId);
    if (arriving && Date.now() - arriving.time < ARRIVING_MS) return arriving.url;
  }
  let framed = null;
  try {
    const top = details.frame && details.frame.top;
    if (top && top.url && top.url !== 'about:blank') framed = top.url;
  } catch {
    /* Rahmen ist schon weg */
  }
  if (framed && /^https?:/i.test(framed)) return framed;
  if (details.webContentsId == null) return framed;
  const shown = framed || topUrlOf(details.webContentsId);
  // Ganz am Anfang eines Seitenaufrufs zeigt der Tab noch die alte Adresse (z. B. „Neuer Tab“), die ersten Anfragen
  // der neuen Seite sind aber schon unterwegs. Dann zählt die Seite, die gerade geladen wird – sonst rutschten genau
  // diese frühen Anfragen (oft Werbung) am Blocker vorbei.
  if (!shown || !/^https?:/i.test(shown)) {
    const pending = mainUrlPerTab.get(details.webContentsId) || pendingUrlOf(details.webContentsId);
    if (pending && /^https?:/i.test(pending)) return pending;
  }
  return shown;
}

function context(details) {
  const top = topUrlFor(details);
  const topHost = top ? hostOf(top) : '';
  const reqHost = hostOf(details.url);
  const thirdParty = Boolean(topHost && reqHost && siteOf(topHost) !== siteOf(reqHost));
  return { top, topHost, reqHost, thirdParty };
}

// Ein geblocktes Skript durch seinen harmlosen Ersatz vertreten (leere Funktionen mit denselben Namen), damit Seiten,
// die sich auf das Skript verlassen, weiterlaufen. Läuft in dem Rahmen, der das Skript angefordert hat.
function replaceScript(details, code) {
  try {
    const frame = details.frame;
    if (frame && !frame.isDestroyed()) frame.executeJavaScript(code).catch(() => {});
  } catch {
    /* Rahmen ist schon weg */
  }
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
    // Streng: Rahmen, Tab-Adresse und eine gerade laufende Navigation müssen alle intern sein.
    if (url.startsWith('cubiq:') && details.resourceType !== 'mainFrame') {
      const seen = [];
      try {
        const top = details.frame && details.frame.top;
        if (top && top.url) seen.push(top.url);
      } catch {
        /* Rahmen ist schon weg */
      }
      if (details.webContentsId != null) {
        seen.push(topUrlOf(details.webContentsId) || '');
        const pending = pendingUrlOf(details.webContentsId);
        if (pending) seen.push(pending);
      }
      if (!seen.length || !seen.every((u) => u.startsWith('cubiq:'))) return callback({ cancel: true });
    }

    if (details.resourceType === 'mainFrame' && details.webContentsId != null) {
      methodPerTab.set(details.webContentsId, details.method);
      mainUrlPerTab.set(details.webContentsId, url); // die Seite, die dieser Tab gerade lädt (auch nach Weiterleitungen)
    }

    // HTTPS-Only: Hauptseiten über http:// werden auf https:// umgestellt.
    if (details.resourceType === 'mainFrame' && url.startsWith('http://') && s.httpsOnly) {
      const host = hostOf(url);
      if (host && !isLocalHost(host) && !httpAllowed(host)) {
        if (details.webContentsId != null) upgradedPerTab.set(details.webContentsId, host);
        return callback({ redirectURL: 'https://' + url.slice('http://'.length) });
      }
    }

    if (details.resourceType !== 'mainFrame' && /^(https?|wss?):/.test(url)) {
      const { top, topHost, reqHost, thirdParty } = context(details);
      if (shieldActiveFor(topHost)) {
        // Zuerst die Filter-Engine (große Listen mit Pfad-Regeln, Ausnahmen und Ersatz-Skripten) – sie erkennt auch
        // Werbung vom eigenen Rechner der Seite. Ihre ausdrücklichen Ausnahmen gelten, damit Seiten nicht kaputtgehen.
        let verdict = null;
        if (s.filterListEnabled && top && /^https?:/.test(top)) verdict = adengine.check(url, top, details.resourceType);
        if (verdict && !verdict.allow) {
          if (details.webContentsId != null) onBlocked(details.webContentsId);
          if (verdict.replace) replaceScript(details, verdict.replace);
          return callback({ cancel: true });
        }
        // Danach die einfachen Rechner-Listen (eingebaut und nachgeladen) – sie greifen auch ohne Engine.
        if (!verdict && thirdParty && (isListed(reqHost) || pathListed(reqHost, url))) {
          if (details.webContentsId != null) onBlocked(details.webContentsId);
          return callback({ cancel: true });
        }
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
    // Die Antwort einer neuen Hauptseite trifft ein: Ab jetzt gehören Anfragen dieses Tabs zu ihr. Das gilt nur für
    // Antworten, die die Seite wirklich ersetzen – also eine HTML-Seite, keine Weiterleitung, kein „kein Inhalt“
    // (204/205) und kein Download. Sonst würden Anfragen der offenen Seite kurz der falschen Adresse zugerechnet.
    if (details.resourceType === 'mainFrame' && details.webContentsId != null) {
      const header = (name) => {
        const key = Object.keys(details.responseHeaders || {}).find((k) => k.toLowerCase() === name);
        return key ? String(details.responseHeaders[key][0] || '') : '';
      };
      const code = details.statusCode;
      const page = code >= 200 && code < 300 && code !== 204 && code !== 205 && /^(text\/html|application\/xhtml\+xml)/i.test(header('content-type')) && !/^\s*attachment/i.test(header('content-disposition'));
      if (page) arrivingPerTab.set(details.webContentsId, { url: details.url, time: Date.now() });
      else if (!(code >= 300 && code < 400)) arrivingPerTab.delete(details.webContentsId);
    }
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
    // Manche Filterregeln verschärfen die Inhaltsrichtlinie einer Seite (gegen eingebettete Werbeskripte).
    if (s.filterListEnabled && details.responseHeaders && (details.resourceType === 'mainFrame' || details.resourceType === 'subFrame')) {
      const top = details.resourceType === 'mainFrame' ? details.url : topUrlFor(details);
      if (top && /^https?:/.test(top) && shieldActiveFor(hostOf(top))) {
        const csp = adengine.csp(details.url, top, details.resourceType);
        if (csp) {
          const headers = { ...details.responseHeaders };
          const name = Object.keys(headers).find((k) => k.toLowerCase() === 'content-security-policy') || 'Content-Security-Policy';
          headers[name] = [...(headers[name] || []), csp];
          return callback({ responseHeaders: headers });
        }
      }
    }
    callback({});
  });
}

// ------------------------------------------------------------- Zusätzliche Filterliste (Hosts-Format)

function listFile() {
  return path.join(app.getPath('userData'), 'filterlist.txt');
}

// Versteht zwei übliche Formate: Hosts-Dateien („0.0.0.0 werbung.example“) und Werbeblocker-Listen, soweit sie ganze
// Rechner sperren („||werbung.example^“) oder ausnehmen („@@||gut.example^“). Feinere Regeln werden übersprungen.
function parseList(text) {
  const block = new Set();
  const allow = new Set();
  const valid = (host) => host.includes('.') && host.length < 254 && /^[a-z0-9.-]+$/.test(host);
  for (let line of text.split(/\r?\n/)) {
    line = line.trim();
    if (!line || line[0] === '!' || line[0] === '[' || line[0] === '#') continue;
    const rule = /^(@@)?\|\|([a-z0-9.-]+)\^(\$third-party|\$3p|\$all|\$document)?$/i.exec(line);
    if (rule) {
      const host = rule[2].toLowerCase();
      if (valid(host)) (rule[1] ? allow : block).add(host);
      continue;
    }
    if (line.includes('|') || line.includes('$') || line.includes('##')) continue;
    const parts = line.replace(/#.*/, '').trim().split(/\s+/);
    if (!parts[0]) continue;
    const host = (parts.length > 1 ? parts[1] : parts[0]).toLowerCase();
    if (host === 'localhost' || host === '0.0.0.0' || host.endsWith('.localdomain') || host === 'broadcasthost') continue;
    if (valid(host)) block.add(host);
  }
  return { block, allow };
}

function useList(parsed) {
  listSet = parsed.block;
  allowSet = parsed.allow;
}

function loadList() {
  if (!data.getSettings().filterListEnabled) {
    useList({ block: new Set(), allow: new Set() });
    return 0;
  }
  try {
    useList(parseList(fs.readFileSync(listFile(), 'utf8')));
  } catch {
    useList({ block: new Set(), allow: new Set() });
  }
  return listSet.size;
}

let updating = null;
function updateList(session) {
  if (updating) return updating;
  updating = (async () => {
    const url = data.getSettings().filterListUrl;
    if (!/^https:\/\//.test(url) && !/^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(url)) throw new Error('Die Filterliste braucht eine https://-Adresse.');
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 60000);
    let text;
    try {
      const res = await session.fetch(url, { cache: 'no-store', credentials: 'omit', signal: ctrl.signal });
      if (!res.ok) throw new Error(`Filterliste: HTTP ${res.status}`);
      text = await res.text();
    } finally {
      clearTimeout(timer);
    }
    if (text.length > 40 * 1024 * 1024) throw new Error('Die Filterliste ist zu groß.');
    const parsed = parseList(text);
    if (parsed.block.size < 10) throw new Error('Die Filterliste sieht leer oder ungültig aus.');
    fs.writeFileSync(listFile(), text);
    if (data.getSettings().filterListEnabled) useList(parsed);
    data.setSetting('filterListUpdated', Date.now());
    data.setSetting('filterListCount', parsed.block.size);
    return parsed.block.size;
  })().finally(() => {
    updating = null;
  });
  return updating;
}

// Hält die Liste von selbst aktuell: fehlt sie oder ist sie älter als drei Tage, wird sie im Hintergrund geholt.
const LIST_MAX_AGE = 3 * 24 * 3600 * 1000;
function autoUpdate(session) {
  const s = data.getSettings();
  if (!s.shield || !s.filterListEnabled) return Promise.resolve(false);
  const missing = !fs.existsSync(listFile());
  if (!missing && Date.now() - s.filterListUpdated < LIST_MAX_AGE) return Promise.resolve(false);
  return updateList(session).then(
    () => true,
    (err) => {
      console.error('[shield] Filterliste:', err.message);
      return false;
    },
  );
}

// Werbeflächen, die nach dem Blocken leer auf der Seite stehen bleiben würden, werden ausgeblendet. Bewusst nur
// eindeutige Kennzeichen der großen Werbenetzwerke – keine allgemeinen Namen, die auch echte Inhalte tragen.
const COSMETIC_CSS = `
ins.adsbygoogle, .adsbygoogle, [id^="google_ads_iframe"], [id^="google_ads_frame"], [id^="div-gpt-ad"],
iframe[id^="aswift_"], iframe[src*="doubleclick.net"], iframe[src*="googlesyndication.com"],
iframe[src*="amazon-adsystem.com"], [data-ad-slot], [data-ad-client], [data-google-query-id], amp-ad, amp-sticky-ad,
[id^="taboola-"], .trc_related_container, .trc_rbox_container, .OUTBRAIN, .ob-widget, [data-widget-id^="AR_"],
[id^="criteo-"], [class^="adsbox"], [id^="adngin-"], [id^="ezoic-pub-ad"], .ezoic-ad, [id^="sas_"][id$="_container"]
{ display: none !important; }
`;

function activeOn(url) {
  const host = hostOf(url);
  return Boolean(/^https?:/i.test(url) && host && shieldActiveFor(host));
}

function cosmeticCssFor(url) {
  if (!activeOn(url)) return '';
  const extra = data.getSettings().filterListEnabled ? adengine.cosmetics(url).styles : '';
  return `${COSMETIC_CSS}\n${extra}`;
}

// Skripte, die Werbung schon beim Laden der Seite abklemmen (laufen vor den Skripten der Seite).
function scriptsFor(url) {
  if (!activeOn(url) || !data.getSettings().filterListEnabled) return [];
  return adengine.cosmetics(url).scripts;
}

// Alles, was eine Seite gleich beim Start braucht: Ausblend-Regeln und Skripte in einem Rutsch.
function startFor(url) {
  const on = activeOn(url) && data.getSettings().filterListEnabled;
  // „watch“: ob die Seite laufend nach neuen Werbeflächen abgesucht werden soll (nur wo es dafür Regeln gibt).
  return { css: cosmeticCssFor(url), scripts: scriptsFor(url), watch: on ? adengine.cosmetics(url).watch : false };
}

// Ausblend-Regeln passend zu den Klassen und Kennungen, die auf der Seite vorkommen.
function domCssFor(url, classes, ids) {
  if (!activeOn(url) || !data.getSettings().filterListEnabled) return '';
  return adengine.domStyles(url, classes, ids);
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
  mainUrlPerTab.delete(wcId);
  arrivingPerTab.delete(wcId);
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
  setPendingResolver: (fn) => (pendingUrlOf = fn),
  siteOf,
  hostOf,
  isLocalHost,
  httpAllowed,
  mainMethod,
  isPrivateHost,
  shieldActiveFor,
  loadList,
  updateList,
  autoUpdate,
  cosmeticCssFor,
  scriptsFor,
  startFor,
  domCssFor,
  resetTab,
  blockedIn,
  forgetTab,
  upgradedHost,
  clearUpgrade,
  toggleSite,
  allowHttp,
};
