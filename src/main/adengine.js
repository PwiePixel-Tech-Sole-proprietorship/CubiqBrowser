'use strict';
// Filter-Engine des Werbeblockers: versteht die großen Filterlisten (EasyList, EasyPrivacy, uBlock-Filter, Cookie-
// Hinweise, EasyList Germany) mit Pfad-Regeln, Ausnahmen, Ersatz-Skripten und Ausblend-Regeln.
// Schnell bleibt es so: Die fertige Engine liegt als Datei im Profil und ist beim Start in Millisekunden geladen;
// gebaut wird sie im Hintergrund in einem eigenen Prozess; eine Anfrage zu prüfen dauert Millionstel Sekunden.

const fs = require('node:fs');
const path = require('node:path');
const { EventEmitter } = require('node:events');
const { app, utilityProcess } = require('electron');
const { FiltersEngine, Request, fullLists } = require('@ghostery/adblocker');

const events = new EventEmitter();
const BASE = 'https://raw.githubusercontent.com/ghostery/adblocker/master/packages/adblocker/assets';
// Die uBlock-Filter kommen als Jahrgänge. Neuere Jahrgänge, die das Paket noch nicht kennt, werden mitgeladen
// (gibt es einen noch nicht, fällt er einfach weg) – dort stehen die jüngsten Regeln, etwa für YouTube.
function lists() {
  const out = new Set(fullLists);
  for (let year = 2025; year <= new Date().getFullYear() + 1; year++) out.add(`${BASE}/ublock-origin/filters-${year}.txt`);
  out.add('https://easylist.to/easylistgermany/easylistgermany.txt');
  return [...out];
}
const RESOURCES = `${BASE}/ublock-origin/resources.json`;
const MAX_AGE = 24 * 3600 * 1000; // täglich – vor allem die YouTube-Regeln ändern sich oft

let engine = null;
let info = { updated: 0, network: 0, cosmetic: 0 };
let updating = null;

const cacheFile = () => path.join(app.getPath('userData'), 'adengine.bin');
const infoFile = () => path.join(app.getPath('userData'), 'adengine.json');

function init() {
  try {
    info = { ...info, ...JSON.parse(fs.readFileSync(infoFile(), 'utf8')) };
    engine = FiltersEngine.deserialize(fs.readFileSync(cacheFile()));
  } catch {
    engine = null; // noch nie geladen oder andere Programmversion – wird im Hintergrund neu gebaut
    info = { updated: 0, network: 0, cosmetic: 0 };
  }
}

function ready() {
  return Boolean(engine);
}

function status() {
  return { ready: ready(), ...info };
}

const TYPES = {
  mainFrame: 'main_frame', subFrame: 'sub_frame', stylesheet: 'stylesheet', script: 'script', image: 'image', font: 'font',
  object: 'object', xhr: 'xhr', ping: 'ping', cspReport: 'csp_report', media: 'media', webSocket: 'websocket', other: 'other',
};

// Soll die Anfrage geblockt werden? Liefert null (keine Regel), { cancel: true } – bei Skripten, ohne die eine Seite
// sonst hängen bliebe, zusätzlich mit „replace“ (harmloser Ersatz) – oder { allow: true } (ausdrückliche Ausnahme).
function check(url, sourceUrl, resourceType) {
  if (!engine) return null;
  try {
    const result = engine.match(Request.fromRawDetails({ url, sourceUrl: sourceUrl || url, type: TYPES[resourceType] || 'other' }));
    if (result.redirect) {
      const r = result.redirect;
      const script = resourceType === 'script' && /javascript/.test(r.contentType || '') && typeof r.body === 'string' && r.body.length < 200000;
      return script ? { cancel: true, replace: r.body } : { cancel: true };
    }
    if (result.match) return { cancel: true };
    if (result.exception) return { allow: true };
  } catch {
    /* im Zweifel durchlassen */
  }
  return null;
}

// Zusätzliche Inhaltsrichtlinie für ein Dokument (oder '').
function csp(url, sourceUrl, resourceType) {
  if (!engine) return '';
  try {
    return engine.getCSPDirectives(Request.fromRawDetails({ url, sourceUrl: sourceUrl || url, type: TYPES[resourceType] || 'main_frame' })) || '';
  } catch {
    return '';
  }
}

function parts(url) {
  try {
    const { hostname } = new URL(url);
    return { hostname, domain: Request.fromRawDetails({ url }).domain || hostname };
  } catch {
    return null;
  }
}

// Für eine Seite: Ausblend-Regeln (CSS) und Skripte, die Werbung schon beim Laden abklemmen.
// Die letzten Ergebnisse bleiben im Speicher – Zurück/Vor und Neuladen kosten dann nichts.
const cosmeticCache = new Map();

function cosmetics(url) {
  const p = engine && parts(url);
  if (!p) return { styles: '', scripts: [] };
  const hit = cosmeticCache.get(url);
  if (hit) return hit;
  let out = { styles: '', scripts: [] };
  try {
    const r = engine.getCosmeticsFilters({ url, ...p, getBaseRules: true, getInjectionRules: true, getExtendedRules: false, getRulesFromDOM: false, getRulesFromHostname: true });
    // Jedes Skript bekommt seinen eigenen Namensraum – sonst überschreiben sich gleichnamige Hilfsfunktionen
    // gegenseitig und legen die Seite lahm.
    out = { styles: r.styles || '', scripts: (r.scripts || []).map((code) => `(() => { try {\n${code}\n} catch (e) {} })();`) };
  } catch {
    /* dann eben ohne */
  }
  if (cosmeticCache.size >= 40) cosmeticCache.delete(cosmeticCache.keys().next().value);
  cosmeticCache.set(url, out);
  return out;
}

// Weitere Ausblend-Regeln passend zu dem, was auf der Seite wirklich vorkommt (Klassen und Kennungen).
function domStyles(url, classes, ids) {
  const p = engine && parts(url);
  if (!p) return '';
  try {
    const r = engine.getCosmeticsFilters({ url, ...p, classes, ids, hrefs: [], getBaseRules: false, getInjectionRules: false, getExtendedRules: false, getRulesFromDOM: true, getRulesFromHostname: false });
    return r.styles || '';
  } catch {
    return '';
  }
}

async function fetchText(session, url) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 45000);
  try {
    const res = await session.fetch(url, { cache: 'no-store', credentials: 'omit', signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

function build(texts, resources) {
  return new Promise((resolve, reject) => {
    const child = utilityProcess.fork(path.join(__dirname, 'adengine-worker.js'), [], { serviceName: 'Cubiq Shield' });
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error('Zeitüberschreitung'));
    }, 120000);
    child.once('message', (msg) => {
      clearTimeout(timer);
      child.kill();
      if (msg && msg.bytes) resolve(msg);
      else reject(new Error((msg && msg.error) || 'Bau fehlgeschlagen'));
    });
    child.once('exit', () => {
      clearTimeout(timer);
      reject(new Error('Bau abgebrochen'));
    });
    child.once('spawn', () => child.postMessage({ texts, resources }));
  });
}

// Listen holen (über die Sitzung – mit VPN also durch den Tunnel), Engine im Hintergrund bauen, speichern, einsetzen.
function update(session) {
  if (updating) return updating;
  updating = (async () => {
    const urls = lists();
    const results = await Promise.allSettled(urls.map((url) => fetchText(session, url)));
    const texts = results.filter((r) => r.status === 'fulfilled' && r.value.length > 50).map((r) => r.value);
    // Die wichtigsten Listen müssen dabei sein – eine halbe Engine wäre schlechter als die bisherige.
    if (texts.length < Math.ceil(fullLists.length * 0.8)) throw new Error('Die Filterlisten ließen sich nicht laden.');
    const resources = await fetchText(session, RESOURCES).catch(() => null);
    const built = await build(texts, resources);
    const bytes = Buffer.from(built.bytes);
    const next = FiltersEngine.deserialize(bytes);
    await fs.promises.writeFile(cacheFile(), bytes);
    info = { updated: Date.now(), network: built.network, cosmetic: built.cosmetic };
    await fs.promises.writeFile(infoFile(), JSON.stringify(info));
    engine = next;
    cosmeticCache.clear();
    events.emit('updated', status());
    return status();
  })().finally(() => {
    updating = null;
  });
  return updating;
}

function autoUpdate(session) {
  if (engine && Date.now() - info.updated < MAX_AGE) return Promise.resolve(false);
  return update(session).then(
    () => true,
    (err) => {
      console.error('[shield] Filter-Engine:', err.message);
      return false;
    },
  );
}

module.exports = { events, init, ready, status, check, csp, cosmetics, domStyles, update, autoUpdate };
