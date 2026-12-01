'use strict';
// Filter-Engine des Werbeblockers: versteht die großen Filterlisten (EasyList, EasyPrivacy, uBlock-Filter, Cookie-
// Hinweise, EasyList Germany) mit Pfad-Regeln, Ausnahmen, Ersatz-Skripten und Ausblend-Regeln.
// Schnell bleibt es so: Die fertige Engine liegt als Datei im Profil und ist beim Start in Millisekunden geladen;
// gebaut wird sie im Hintergrund in einem eigenen Prozess; eine Anfrage zu prüfen dauert Millionstel Sekunden.

const fs = require('node:fs');
const path = require('node:path');
const { EventEmitter } = require('node:events');
const { app, utilityProcess } = require('electron');
const { FiltersEngine, Request } = require('@ghostery/adblocker');

const events = new EventEmitter();
// Woher die Listen kommen: direkt von ihren Herausgebern, damit sie tagesaktuell sind – jede mit Ausweich-Adressen,
// falls ein Server gerade nicht antwortet. Die uBlock-Listen sind die „min“-Fassungen, in denen alle Teile (auch die
// Jahrgänge) schon zusammengefügt sind. „must“: Ohne diese Liste wird keine neue Engine gebaut.
const UBO = ['https://ublockorigin.github.io/uAssetsCDN', 'https://ublockorigin.pages.dev', 'https://cdn.jsdelivr.net/gh/uBlockOrigin/uAssetsCDN@main'];
const ubo = (file) => UBO.map((base) => `${base}/${file}`);
const LISTS = [
  // „trusted“: Nur die uBlock-Listen dürfen Skripte mit erweiterten Rechten benutzen (so hält es auch uBlock selbst).
  { name: 'EasyList', must: true, urls: ['https://easylist.to/easylist/easylist.txt', ...ubo('thirdparties/easylist.txt')] },
  { name: 'EasyPrivacy', must: true, urls: ['https://easylist.to/easylist/easyprivacy.txt', ...ubo('thirdparties/easyprivacy.txt')] },
  { name: 'uBlock-Filter', trusted: true, must: true, urls: ubo('filters/filters.min.txt') },
  { name: 'uBlock-Schnellkorrekturen', trusted: true, must: true, urls: ubo('filters/quick-fixes.min.txt') }, // u. a. YouTube, oft mehrmals pro Woche neu
  { name: 'uBlock-Ausnahmen', trusted: true, must: true, urls: ubo('filters/unbreak.min.txt') }, // hält Seiten heil
  { name: 'uBlock-Privatsphäre', trusted: true, urls: ubo('filters/privacy.min.txt') },
  { name: 'uBlock-Schadseiten', trusted: true, urls: ubo('filters/badware.min.txt') },
  { name: 'uBlock-Störendes', trusted: true, urls: ubo('filters/annoyances.min.txt') },
  { name: 'EasyList Germany', urls: ['https://easylist.to/easylistgermany/easylistgermany.txt'] },
  { name: 'Cookie-Hinweise', urls: ['https://secure.fanboy.co.nz/fanboy-cookiemonster.txt', ...ubo('thirdparties/easylist-cookies.txt')] },
  { name: 'Peter Lowe', urls: ['https://pgl.yoyo.org/adservers/serverlist.php?hostformat=adblockplus&showintro=1&mimetype=plaintext'] },
];
// Die Skripte, die die Listen benutzen (Ersatz-Skripte und „Scriptlets“), als fertiges Paket: zuerst der jeweils
// neueste Stand, sonst die Fassung, die beim Erscheinen dieser Programmversion aktuell war.
const RESOURCES_INDEX = 'https://cdn.ghostery.com/adblocker/resources/ublock-resources-json/metadata.json';
const RESOURCES_FALLBACK = 'https://raw.githubusercontent.com/ghostery/adblocker/master/packages/adblocker/assets/ublock-origin/resources.json';
const MAX_AGE = 8 * 3600 * 1000; // alle acht Stunden – so oft erscheinen die Schnellkorrekturen (YouTube ändert sich laufend)
// Die Listen haben Abschnitte „nur für Firefox“, „nur für Mobilgeräte“ usw. Damit nur gilt, was zu diesem Browser
// passt, bekommt die Engine gesagt, was er ist: ein Chromium-Browser am Schreibtisch mit einem vollwertigen Blocker.
const ENV = new Map([['ext_ublock', true], ['env_chromium', true], ['cap_user_stylesheet', true]]);
const SOURCES = 3; // Stand der Quellenliste: Ändert sie sich, wird eine gespeicherte Engine sofort neu gebaut

let engine = null;
let info = { updated: 0, network: 0, cosmetic: 0 };
let updating = null;

const cacheFile = () => path.join(app.getPath('userData'), 'adengine.bin');
const infoFile = () => path.join(app.getPath('userData'), 'adengine.json');

function init() {
  try {
    info = { ...info, ...JSON.parse(fs.readFileSync(infoFile(), 'utf8')) };
    engine = FiltersEngine.deserialize(fs.readFileSync(cacheFile()));
    engine.updateEnv(ENV);
    // Engine aus älteren Quellen: weiter benutzen, aber gleich im Hintergrund neu bauen.
    if (info.sources !== SOURCES) info.updated = 0;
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

// Ein paar allgemein bekannte Kennzeichen von Werbeflächen: Liefert die Engine dafür auf einer Seite keine Regel,
// sind die allgemeinen Ausblend-Regeln dort abgeschaltet (so legen es die Listen z. B. für YouTube fest) – dann
// braucht die Seite auch nicht laufend beobachtet zu werden.
const PROBE = { classes: ['ad_unit', 'werbung', 'adsbox', 'ad-banner', 'banner-ads', 'textads'], ids: ['ad_banner', 'google_ads', 'sidebar-ad', 'werbung', 'ad-top'] };

function cosmetics(url) {
  const p = engine && parts(url);
  if (!p) return { styles: '', scripts: [], watch: false };
  const hit = cosmeticCache.get(url);
  if (hit) return hit;
  let out = { styles: '', scripts: [], watch: false };
  try {
    const r = engine.getCosmeticsFilters({ url, ...p, getBaseRules: true, getInjectionRules: true, getExtendedRules: false, getRulesFromDOM: false, getRulesFromHostname: true });
    // Jedes Skript bekommt seinen eigenen Namensraum – sonst überschreiben sich gleichnamige Hilfsfunktionen
    // gegenseitig und legen die Seite lahm.
    out = {
      styles: r.styles || '',
      scripts: (r.scripts || []).map((code) => `(() => { try {\n${code}\n} catch (e) {} })();`),
      watch: domStyles(url, PROBE.classes, PROBE.ids) !== '',
    };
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

// Die erste Adresse, die eine brauchbare Liste liefert (null, wenn keine antwortet).
async function firstOf(urls, fetchText) {
  for (const url of urls) {
    try {
      const body = await fetchText(url);
      if (body && body.length > 200 && !/^\s*</.test(body)) return body; // keine Fehlerseite
    } catch {
      /* nächste Adresse */
    }
  }
  return null;
}

async function latestResources(fetchText) {
  try {
    const index = JSON.parse(await fetchText(RESOURCES_INDEX));
    const revision = index.revisions[index.revisions.length - 1];
    if (/^[0-9a-f]{64}$/.test(revision)) {
      const body = await fetchText(RESOURCES_INDEX.replace('metadata.json', `${revision}/list.txt`));
      if (Array.isArray(JSON.parse(body).scriptlets)) return body;
    }
  } catch {
    /* dann die mitgelieferte Fassung */
  }
  return fetchText(RESOURCES_FALLBACK).catch(() => null);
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

// Listen holen, Engine im Hintergrund bauen, speichern, einsetzen. „fetchText(url)“ liefert den Text einer Adresse –
// der Browser gibt hier seinen eigenen Abruf mit, der bei eingeschaltetem VPN durch den Tunnel geht.
function update(fetchText) {
  if (updating) return updating;
  updating = (async () => {
    const results = await Promise.all(LISTS.map((list) => firstOf(list.urls, fetchText)));
    const missing = LISTS.filter((list, i) => list.must && !results[i]).map((list) => list.name);
    if (missing.length) throw new Error(`Filterlisten nicht erreichbar: ${missing.join(', ')}`);
    const texts = [];
    results.forEach((text, i) => {
      if (!text) return;
      // Aus fremden Listen fliegen Regeln, die Skripte mit erweiterten Rechten verlangen.
      texts.push(LISTS[i].trusted ? text : text.split('\n').filter((line) => !/#@?#\+js\(\s*trusted-/.test(line)).join('\n'));
    });
    const resources = await latestResources(fetchText);
    // Ohne die Skripte der Listen wäre eine neue Engine schlechter als die vorhandene (z. B. YouTube) – dann bleibt
    // die alte, und es wird bald noch einmal versucht.
    if (!resources && engine) throw new Error('Skripte der Filterlisten nicht erreichbar');
    const built = await build(texts, resources);
    const bytes = Buffer.from(built.bytes);
    const next = FiltersEngine.deserialize(bytes);
    next.updateEnv(ENV);
    await fs.promises.writeFile(cacheFile(), bytes);
    // Unvollständig gebaut (ohne Skripte): gilt als fällig, damit es beim nächsten Nachsehen noch einmal versucht wird.
    info = { updated: resources ? Date.now() : 0, network: built.network, cosmetic: built.cosmetic, sources: SOURCES, lists: texts.length };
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

// Liefert 'fresh' (noch aktuell), 'updated' oder 'failed'.
function autoUpdate(fetchText) {
  if (engine && Date.now() - info.updated < MAX_AGE) return Promise.resolve('fresh');
  return update(fetchText).then(
    () => 'updated',
    (err) => {
      console.error('[shield] Filter-Engine:', err.message);
      return 'failed';
    },
  );
}

module.exports = { events, init, ready, status, check, csp, cosmetics, domStyles, update, autoUpdate };
