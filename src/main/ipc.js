'use strict';
// Verbindung Oberfläche ↔ Hauptprozess und die Schnittstelle für interne Seiten (cubiq://).
// Jede Nachricht wird geprüft: Oberflächen-Befehle nur von der Oberfläche, Seiten-Befehle nur von cubiq://-Seiten.

const { ipcMain, app, dialog, safeStorage, shell, webContents } = require('electron');
const data = require('./data');
const shield = require('./shield');
const vpn = require('./vpn');
const { Vpn } = require('./vpn');
const downloads = require('./downloads');
const sessions = require('./sessions');
const admin = require('./admin');
const passwords = require('./passwords');
const addons = require('./addons');
const totp = require('./totp');
const adengine = require('./adengine');
const vpndir = require('./vpndir');
const partners = require('./partners');
const crypto = require('node:crypto');
const fs = require('node:fs');
const win = require('./window');
const engines = require('../shared/engines');

function fromUi(event) {
  const entry = win.fromWebContents(event.sender);
  return entry && entry.ui && event.senderFrame === event.sender.mainFrame ? entry.win : null;
}

function fromInternal(event) {
  const frame = event.senderFrame;
  if (!frame || frame !== event.sender.mainFrame || !frame.url.startsWith('cubiq://')) return null;
  return win.fromWebContents(event.sender);
}

// ------------------------------------------------------------- Zugangsschlüssel verschlüsselt speichern

function encrypt(token) {
  if (safeStorage.isEncryptionAvailable()) return 'enc:' + safeStorage.encryptString(token).toString('base64');
  return 'raw:' + Buffer.from(token).toString('base64');
}

function decrypt(stored) {
  if (!stored) return '';
  if (stored.startsWith('enc:')) {
    try {
      return safeStorage.decryptString(Buffer.from(stored.slice(4), 'base64'));
    } catch {
      return '';
    }
  }
  if (stored.startsWith('raw:')) return Buffer.from(stored.slice(4), 'base64').toString();
  return '';
}

function serverById(id) {
  const s = data.getSettings().vpnServers.find((x) => x.id === id);
  return s ? { ...s, token: decrypt(s.token) } : null;
}

// ------------------------------------------------------------- VPN für alle (Server-Verzeichnis)

// Server aus dem Verzeichnis brauchen keinen eingetippten Schlüssel: Der Browser meldet sich selbst an und bekommt
// einen eigenen Geräteschlüssel. „fresh“ erzwingt einen neuen (wenn der alte nicht mehr gilt).
async function ensureToken(server, fresh = false) {
  if (!server || !server.shared || (server.token && !fresh)) return server;
  const token = await vpndir.enroll(server.url);
  const list = data.getSettings().vpnServers.map((x) => (x.id === server.id ? { ...x, token: encrypt(token) } : x));
  data.setSetting('vpnServers', list);
  return { ...server, token };
}

// Derselbe Server? Die Adresse kann mit oder ohne „/tunnel“ eingetragen sein.
const serverKey = (url) => String(url).replace(/\/tunnel\/?$/, '').replace(/\/$/, '').toLowerCase();
const sameServer = (a, b) => serverKey(a) === serverKey(b);

// Bei eingeschaltetem VPN geht der Abruf des Verzeichnisses durch den Tunnel.
vpndir.setReader((url, options) => (data.getSettings().vpnEnabled && url.startsWith('https:') ? sessions.fetchText(url, { timeout: (options && options.timeout) || 10000, max: 6 * 1024 * 1024 }) : null));

let syncing = null;
let lastSync = 0;
let vpnSeq = 0; // zählt Umschaltvorgänge: Ein älterer, der noch auf die Anmeldung wartet, gibt auf

// Verzeichnis abfragen und die Server für alle in die Liste übernehmen. Eigene (vom Admin mit Schlüssel eingetragene)
// Server bleiben unberührt. Ist das Verzeichnis nicht erreichbar, bleibt die Liste, wie sie ist.
function vpnSyncDirectory() {
  if (syncing) return syncing;
  syncing = (async () => {
    if (!vpndir.base()) return { ok: false, error: 'no-directory' };
    let listed;
    try {
      listed = await vpndir.list();
    } catch (err) {
      return { ok: false, error: err.message };
    }
    lastSync = Date.now();
    const s = data.getSettings();
    const own = s.vpnServers.filter((x) => !x.shared);
    const before = s.vpnServers.filter((x) => x.shared);
    const shared = [];
    for (const item of listed) {
      if (own.some((x) => sameServer(x.url, item.url))) continue; // der Admin hat ihn hier schon mit eigenem Schlüssel
      const known = before.find((x) => sameServer(x.url, item.url));
      const id = known ? known.id : `shared-${crypto.createHash('sha256').update(item.url).digest('hex').slice(0, 12)}`;
      shared.push({ id, name: item.name, url: item.url, location: item.location, token: known ? known.token : '', shared: true });
    }
    // Läuft das VPN gerade über einen Server, der nicht mehr im Verzeichnis steht, und gibt es keinen anderen, bleibt
    // er vorerst stehen: Das Verzeichnis kann das VPN nicht aus der Ferne abschalten – sonst lägen plötzlich alle
    // offenen Seiten ohne Schutz im Netz. Der Nutzer sieht den Zustand und entscheidet selbst.
    const selectedNow = before.find((x) => x.id === s.vpnServer);
    const delisted = selectedNow && !shared.some((x) => x.id === selectedNow.id);
    if (delisted && s.vpnEnabled && !own.length && !shared.length) shared.push({ ...selectedNow, gone: true });
    const same = shared.length === before.length && shared.every((x, i) => x.id === before[i].id && x.name === before[i].name && x.location === before[i].location && Boolean(x.gone) === Boolean(before[i].gone));
    if (!same) {
      const all = [...own, ...shared];
      data.setSetting('vpnServers', all);
      const selected = data.getSettings().vpnServer;
      if (!all.some((x) => x.id === selected)) {
        // Der gewählte Server wurde aus dem Verzeichnis genommen: Es gibt einen anderen – auf den wechseln, der
        // Tunnel bleibt dabei bestehen. (Gibt es keinen und das VPN ist an, greift der Fall oben.)
        data.setSetting('vpnServer', all[0] ? all[0].id : null);
        if (data.getSettings().vpnEnabled && all[0]) await vpnSetEnabled(true).catch(() => {});
      }
    }
    return { ok: true, count: shared.length };
  })().finally(() => {
    syncing = null;
  });
  return syncing;
}

function directoryKey() {
  return decrypt(data.getSettings().vpnDirectoryKey);
}

// Stand der Partner für den Admin-Bereich – samt der Auskunft, ob das Verzeichnis schon verbunden ist.
function partnerAdminState() {
  return { ...partners.adminState(), hasKey: Boolean(directoryKey()) };
}

// Gilt der Geräteschlüssel eines Servers für alle nicht mehr (abgelaufen, Server neu aufgesetzt), holt der Browser
// von selbst einen neuen – höchstens einmal pro Minute.
let lastReEnroll = 0;
let reEnrollTimer = null;

function reEnroll() {
  clearTimeout(reEnrollTimer);
  const s = data.getSettings();
  const server = s.vpnEnabled && serverById(s.vpnServer);
  const status = vpn.status();
  if (!server || !server.shared || status.state !== 'error' || status.error !== 'auth') return;
  if (Date.now() - lastReEnroll < 60000) {
    reEnrollTimer = setTimeout(reEnroll, 60000);
    return;
  }
  lastReEnroll = Date.now();
  ensureToken(server, true).then(
    (next) => {
      if (data.getSettings().vpnEnabled && data.getSettings().vpnServer === next.id) vpn.connect(next);
    },
    () => {
      // Anmeldung gerade nicht möglich (Netz weg, Server voll …): in einer Minute noch einmal – das VPN soll nicht
      // „an“ bleiben, ohne dass je wieder ein Tunnel entsteht.
      reEnrollTimer = setTimeout(reEnroll, 60000);
    },
  );
}

vpn.on('status', (status) => {
  if (status.state === 'error' && status.error === 'auth') reEnroll();
});

async function vpnSetEnabled(enabled) {
  const seq = ++vpnSeq;
  const s = data.getSettings();
  if (enabled) {
    const id = s.vpnServer || s.vpnServers[0]?.id;
    const server = id && serverById(id);
    if (!server) {
      // Kein (lesbarer) Server mehr da: VPN sauber ausschalten, statt alles zu blockieren.
      if (s.vpnEnabled) {
        data.setSetting('vpnEnabled', false);
        vpn.disconnect();
        applyResolver();
        await sessions.applyProxyAll();
      }
      return { ok: false, error: 'no-server' };
    }
    let ready;
    try {
      ready = await ensureToken(server);
    } catch (err) {
      // Anmeldung am Server hat nicht geklappt: VPN bleibt aus, der Browser läuft normal weiter.
      if (s.vpnEnabled) {
        data.setSetting('vpnEnabled', false);
        vpn.disconnect();
        applyResolver();
        await sessions.applyProxyAll();
      }
      return { ok: false, error: `enroll:${err.message}` };
    }
    if (seq !== vpnSeq) return { ok: false, error: 'superseded' }; // inzwischen wurde anders entschieden
    data.setSetting('vpnServer', server.id);
    data.setSetting('vpnEnabled', true);
    await vpn.connect(ready);
  } else {
    data.setSetting('vpnEnabled', false);
    vpn.disconnect();
  }
  applyResolver();
  await sessions.applyProxyAll();
  for (const wc of webContents.getAllWebContents()) {
    if (wc.isDestroyed()) continue;
    wc.setWebRTCIPHandlingPolicy(webrtcPolicy());
    // Offene Seiten neu laden: Ihre bestehenden Verbindungen (Chats, Streams, WebSockets) liefen sonst auf dem
    // alten Weg weiter – nach dem Einschalten also noch mit der eigenen IP.
    if (/^https?:/i.test(wc.getURL())) win.reloadContents(wc);
  }
  return { ok: true, status: vpn.status() };
}

// Namensauflösung: Ohne VPN verschlüsselt (DNS-over-HTTPS, mit Rückfall aufs System). Mit VPN löst der Browser
// selbst gar keine Namen auf – das macht der VPN-Server. So verraten auch Dinge wie „dns-prefetch“ einer Seite
// nichts an den Internetanbieter. (Rechner im eigenen Netz sind bei VPN deshalb nur über ihre IP erreichbar.)
function applyResolver() {
  try {
    if (data.getSettings().vpnEnabled) {
      app.configureHostResolver({ secureDnsMode: 'secure', secureDnsServers: ['https://127.0.0.1:9/dns-query'] });
    } else {
      app.configureHostResolver({
        secureDnsMode: 'automatic',
        secureDnsServers: ['https://dns.quad9.net/dns-query', 'https://cloudflare-dns.com/dns-query'],
      });
    }
  } catch (err) {
    console.error('[dns]', err.message);
  }
}

// Mit VPN: WebRTC nur über den Proxy (kein UDP am Tunnel vorbei). Ohne: nur die öffentliche Adresse, keine internen.
function webrtcPolicy() {
  return data.getSettings().vpnEnabled ? 'disable_non_proxied_udp' : 'default_public_interface_only';
}

async function vpnSelect(id) {
  if (!serverById(id)) return { ok: false };
  const seq = ++vpnSeq;
  if (data.getSettings().vpnEnabled) {
    let ready;
    try {
      ready = await ensureToken(serverById(id));
    } catch (err) {
      return { ok: false, error: `enroll:${err.message}` };
    }
    // Während der Anmeldung getrennt oder anders gewählt: nichts mehr verbinden.
    if (seq !== vpnSeq || !data.getSettings().vpnEnabled) return { ok: false, error: 'superseded' };
    data.setSetting('vpnServer', id);
    await vpn.connect(ready);
  } else {
    data.setSetting('vpnServer', id);
  }
  return { ok: true };
}

// Eingabe zu einer Webadresse machen (http/https). Suchbegriffe und alles andere (javascript:, file: …) → 'bad-url'.
function webUrl(input) {
  const text = String(input || '').trim();
  const resolved = win.resolveInput(text);
  if (!text || !resolved || !/^https?:\/\//i.test(resolved) || resolved === win.searchUrl(text)) throw new Error('bad-url');
  return resolved;
}

function normalizeServerUrl(url) {
  let u = (url || '').trim();
  if (!u) throw new Error('bad-url');
  if (!/^[a-z]+:\/\//i.test(u)) u = `wss://${u}`;
  const parsed = new URL(u);
  if (parsed.protocol === 'https:') parsed.protocol = 'wss:';
  if (parsed.protocol === 'http:') parsed.protocol = 'ws:';
  if (!/^wss?:$/.test(parsed.protocol)) throw new Error('bad-url');
  if (parsed.protocol === 'ws:' && !shield.isPrivateHost(parsed.hostname)) throw new Error('insecure');
  return parsed.toString().replace(/\/$/, '');
}

async function checkIp() {
  const text = await sessions.fetchText('https://api.ipify.org?format=json', { timeout: 10000 });
  return JSON.parse(text).ip;
}

// ------------------------------------------------------------- Suchvorschläge

let suggestSeq = 0;
// Was an die Suchmaschine geht: nur Suchbegriffe. Adressen (mit Schema, Pfad, Port oder Abfrage – darin stehen oft
// vertrauliche Dinge), sehr lange Eingaben und alles aus privaten Fenstern bleiben im Browser.
function looksLikeAddress(q) {
  return /^[a-z][a-z0-9+.-]*:/i.test(q) || /[/?#@]/.test(q) || /^[^\s]+\.[a-z0-9-]{2,}(:\d+)?$/i.test(q) || /^localhost\b/i.test(q);
}

async function suggestions(input, isPrivate = false) {
  const q = (input || '').trim();
  const local = isPrivate ? data.localSuggestions(q, 4).filter((x) => x.type === 'bookmark') : data.localSuggestions(q, 4);
  const s = data.getSettings();
  const seq = ++suggestSeq;
  let remote = [];
  if (q && s.searchSuggestions && !isPrivate && !looksLikeAddress(q) && q.length < 80) {
    const engine = engines[s.searchEngine] || engines.duckduckgo;
    try {
      const text = await sessions.fetchText(engine.suggest.replace('{q}', encodeURIComponent(q)), { timeout: 2500 });
      if (seq !== suggestSeq) return null;
      const parsed = JSON.parse(text);
      const list = Array.isArray(parsed) && Array.isArray(parsed[1]) ? parsed[1] : Array.isArray(parsed) ? parsed.map((x) => x.phrase || x) : [];
      remote = list.filter((x) => typeof x === 'string' && x.toLowerCase() !== q.toLowerCase()).slice(0, 6);
    } catch {
      remote = [];
    }
  }
  return { input: q, local, remote };
}

// ------------------------------------------------------------- Interne Seiten

// Der Admin-Bereich fehlt hier mit Absicht: Er ist nur über seine Adresse erreichbar, nichts im Browser führt hin.
const INTERNAL_PAGES = ['settings', 'history', 'bookmarks', 'downloads', 'passwords', 'addons'];

// Passwort speichern? – Rückfragen, die gerade in einem Fenster angezeigt werden.
const pendingLogins = new Map(); // id -> { origin, username, password, winRef }
let pendingCounter = 0;

// Einstellungen des Passwort-Generators – was übergeben wird, gilt und wird für das nächste Mal gemerkt.
function generatorOptions(options) {
  const s = data.getSettings();
  // Eine bloße Zahl (Bearbeiten-Dialog der Passwort-Seite) ist die Länge – sie gilt nur für dieses eine Passwort.
  if (typeof options === 'number') return { length: Math.max(8, Math.min(64, Math.round(options) || s.pwGenLength)), digits: s.pwGenDigits, symbols: s.pwGenSymbols };
  const o = options && typeof options === 'object' ? options : {};
  const length = Number.isInteger(o.length) && o.length >= 8 && o.length <= 64 ? o.length : s.pwGenLength;
  const digits = typeof o.digits === 'boolean' ? o.digits : s.pwGenDigits;
  const symbols = typeof o.symbols === 'boolean' ? o.symbols : s.pwGenSymbols;
  if (length !== s.pwGenLength) data.setSetting('pwGenLength', length);
  if (digits !== s.pwGenDigits) data.setSetting('pwGenDigits', digits);
  if (symbols !== s.pwGenSymbols) data.setSetting('pwGenSymbols', symbols);
  return { length, digits, symbols };
}

function passwordContext(event) {
  const entry = win.fromWebContents(event.sender);
  const frame = event.senderFrame;
  if (!entry || !entry.tab || !frame || frame !== event.sender.mainFrame) return null;
  const origin = passwords.originOf(frame.url);
  if (!origin || !passwords.available()) return null;
  return { entry, origin };
}

const internalApi = {
  'settings.get': () => data.publicSettings(),
  'settings.set': (w, key, value) => {
    const allowed = Object.keys(data.DEFAULT_SETTINGS).filter((k) => !['vpnServers', 'vpnEnabled', 'vpnServer', 'vpnDirectoryKey', 'filterListUpdated', 'filterListCount', 'settingsVersion'].includes(k));
    if (!allowed.includes(key)) throw new Error('not-allowed');
    data.setSetting(key, value);
    if (key === 'filterListEnabled') shield.loadList();
    return data.publicSettings();
  },
  'engines.list': () => Object.entries(engines).map(([id, e]) => ({ id, name: e.name })),
  'history.query': (w, q, limit, offset) => data.queryHistory(String(q || ''), Math.min(Number(limit) || 200, 1000), Number(offset) || 0),
  'history.remove': (w, id) => data.removeHistory(String(id)),
  'bookmarks.list': () => data.listBookmarks(),
  'bookmarks.remove': (w, id) => data.removeBookmark(String(id)),
  'bookmarks.update': (w, id, patch) => {
    const next = { ...(patch || {}) };
    if (next.url != null) next.url = webUrl(next.url);
    return data.updateBookmark(String(id), next);
  },
  'bookmarks.add': (w, url, title) => data.addBookmark(webUrl(url), String(title || '').slice(0, 300)),
  'shortcuts.list': () => data.listShortcuts(),
  'shortcuts.add': (w, url, title) => {
    const resolved = webUrl(url);
    if (data.listShortcuts().length >= 12) throw new Error('full');
    data.addShortcut(resolved, String(title || '').slice(0, 60) || shield.hostOf(resolved).replace(/^www\./, ''));
    return data.listShortcuts();
  },
  'shortcuts.remove': (w, id) => {
    data.removeShortcut(String(id));
    return data.listShortcuts();
  },
  'stats.get': (w) => ({ ...data.getStats(), private: w.isPrivate }),
  'vpn.status': () => vpn.status(),
  'vpn.toggle': (w, on) => vpnSetEnabled(Boolean(on)),
  'vpn.select': (w, id) => vpnSelect(String(id)),
  'vpn.add': async (w, server) => {
    admin.required(); // VPN-Server trägt nur der Admin ein
    const url = normalizeServerUrl(server?.url);
    const token = String(server?.token || '').trim();
    if (token.length < 16) throw new Error('bad-token');
    const test = await Vpn.test({ url, token });
    if (!test.ok) return { ok: false, error: test.error };
    const entry = {
      id: data.id(),
      name: String(server?.name || '').trim().slice(0, 60) || test.name || new URL(url).hostname,
      url,
      token: encrypt(token),
      location: test.location || '',
    };
    data.setSetting('vpnServers', [...data.getSettings().vpnServers, entry]);
    if (!data.getSettings().vpnServer) data.setSetting('vpnServer', entry.id);
    return { ok: true, latency: test.latency };
  },
  'vpn.remove': async (w, id) => {
    admin.required();
    const s = data.getSettings();
    if (s.vpnServers.some((x) => x.id === id && x.shared)) throw new Error('shared-server'); // dafür gibt es vpn.share.remove
    data.setSetting('vpnServers', s.vpnServers.filter((x) => x.id !== id));
    if (s.vpnServer === id) {
      data.setSetting('vpnServer', data.getSettings().vpnServers[0]?.id || null);
      if (s.vpnEnabled) await vpnSetEnabled(false);
    }
    return data.publicSettings();
  },
  'vpn.test': async (w, id) => {
    let server = serverById(String(id));
    if (!server) return { ok: false, error: 'no-server' };
    try {
      server = await ensureToken(server);
    } catch (err) {
      return { ok: false, error: `enroll:${err.message}` };
    }
    const first = await Vpn.test(server);
    if (first.ok || first.error !== 'auth' || !server.shared) return first;
    // Geräteschlüssel gilt nicht mehr: neuen holen und noch einmal prüfen.
    try {
      return await Vpn.test(await ensureToken(server, true));
    } catch (err) {
      return { ok: false, error: `enroll:${err.message}` };
    }
  },
  // ---- VPN für alle: Verzeichnis (lesen darf jeder Browser, ändern nur der Admin mit dem Verwaltungsschlüssel)
  'vpn.share.sync': async () => {
    if (Date.now() - lastSync < 60000) return { ok: true, cached: true };
    return vpnSyncDirectory();
  },
  'vpn.share.state': async () => {
    admin.required();
    const key = directoryKey();
    const out = { directory: vpndir.base(), hasKey: Boolean(key), info: null, error: null };
    if (!out.directory || !key) return out;
    try {
      out.info = await vpndir.adminInfo(key);
    } catch (err) {
      out.error = err.message;
    }
    return out;
  },
  'vpn.share.setKey': async (w, key) => {
    admin.required();
    const value = String(key || '').trim();
    if (!value) {
      data.setSetting('vpnDirectoryKey', '');
      return { ok: true };
    }
    if (!vpndir.base()) return { ok: false, error: 'no-directory' };
    try {
      const info = await vpndir.adminInfo(value);
      data.setSetting('vpnDirectoryKey', encrypt(value));
      return { ok: true, info };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  },
  'vpn.share.add': async (w, server) => {
    admin.required();
    const key = directoryKey();
    if (!key) return { ok: false, error: 'no-key' };
    const url = normalizeServerUrl(server?.url);
    const withPath = new URL(url);
    if (withPath.pathname === '/' || !withPath.pathname) withPath.pathname = '/tunnel';
    let health;
    try {
      health = await vpndir.health(withPath.toString());
    } catch (err) {
      return { ok: false, error: err.message };
    }
    if (!health.ok) return { ok: false, error: 'not-cubiq' };
    if (!health.public) return { ok: false, error: 'not-public' };
    try {
      await vpndir.adminAdd(key, { url: withPath.toString(), name: String(server?.name || '').trim().slice(0, 60) || health.name, location: health.location });
    } catch (err) {
      return { ok: false, error: err.message };
    }
    await vpnSyncDirectory();
    return { ok: true };
  },
  'vpn.share.remove': async (w, url) => {
    admin.required();
    const key = directoryKey();
    if (!key) return { ok: false, error: 'no-key' };
    try {
      await vpndir.adminRemove(key, String(url));
    } catch (err) {
      return { ok: false, error: err.message };
    }
    await vpnSyncDirectory();
    return { ok: true };
  },
  'vpn.autoConnect': (w, on) => data.setSetting('vpnAutoConnect', Boolean(on)),
  'vpn.checkIp': async () => {
    try {
      return { ok: true, ip: await checkIp(), vpn: data.getSettings().vpnEnabled };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  },
  // ---- Admin
  'admin.state': () => admin.state(),
  'admin.setup': (w, password) => admin.setup(password),
  'admin.unlock': (w, password) => admin.unlock(password),
  'admin.lock': () => admin.lock(),
  'admin.changePassword': (w, oldPassword, newPassword) => admin.changePassword(oldPassword, newPassword),
  // ---- Add-ons
  'addons.list': () => addons.list(),
  // Hochladen darf jeder – das Add-on wird geprüft und wartet auf die Freigabe.
  'addons.submitFolder': async (w) => {
    const res = await dialog.showOpenDialog(w.win, { properties: ['openDirectory'] });
    if (res.canceled || !res.filePaths[0]) return { ok: false, error: 'cancelled' };
    return addons.installFolder(res.filePaths[0], false);
  },
  'addons.submitFile': async (w) => {
    const res = await dialog.showOpenDialog(w.win, { properties: ['openFile'], filters: [{ name: 'Add-ons', extensions: ['zip', 'crx', 'xpi'] }] });
    if (res.canceled || !res.filePaths[0]) return { ok: false, error: 'cancelled' };
    return addons.installFile(res.filePaths[0], false);
  },
  'addons.withdraw': (w, id) => (addons.statusOf(String(id)) === 'pending' ? addons.remove(String(id)) : addons.list()),
  'addons.setEnabled': (w, id, enabled) => addons.setEnabled(String(id), Boolean(enabled)),
  // Nur der Admin: freigeben, ablehnen, entfernen – oder selbst installieren (sofort freigegeben).
  'addons.approve': (w, id) => {
    admin.required();
    return addons.approve(String(id));
  },
  'addons.reject': (w, id) => {
    admin.required();
    return addons.statusOf(String(id)) === 'pending' ? addons.remove(String(id)) : addons.list();
  },
  'addons.installFolder': async (w) => {
    admin.required();
    const res = await dialog.showOpenDialog(w.win, { properties: ['openDirectory'] });
    if (res.canceled || !res.filePaths[0]) return { ok: false, error: 'cancelled' };
    return addons.installFolder(res.filePaths[0], true);
  },
  'addons.installFile': async (w) => {
    admin.required();
    const res = await dialog.showOpenDialog(w.win, { properties: ['openFile'], filters: [{ name: 'Add-ons', extensions: ['zip', 'crx', 'xpi'] }] });
    if (res.canceled || !res.filePaths[0]) return { ok: false, error: 'cancelled' };
    return addons.installFile(res.filePaths[0], true);
  },
  'addons.remove': (w, id) => {
    admin.required();
    return addons.remove(String(id));
  },
  'addons.openPopup': (w, id) => addons.openPage(String(id), 'popup', w.win),
  'addons.openOptions': (w, id) => addons.openPage(String(id), 'options', w.win),
  // ---- Passwörter
  'passwords.state': () => ({
    ...passwords.state(),
    saveEnabled: data.getSettings().passwordSave,
    autofillEnabled: data.getSettings().passwordAutofill,
  }),
  // Hauptpasswort: entsperren, sperren, setzen/ändern, entfernen, Tresor zurücksetzen (alles löschen)
  'passwords.unlock': (w, password) => passwords.unlock(String(password || '')),
  'passwords.lock': () => passwords.lock(),
  'passwords.setMaster': (w, next, current) => passwords.setMaster(next, current),
  'passwords.removeMaster': () => passwords.removeMaster(), // Tresorpasswort ist Pflicht – liefert immer „required“
  'passwords.reset': () => passwords.reset(),
  'passwords.list': () => passwords.list(),
  'passwords.reveal': (w, id) => passwords.reveal(String(id)),
  'passwords.copy': (w, id) => passwords.copy(String(id)),
  'passwords.add': (w, entry) => {
    const url = String(entry?.url || '').trim();
    const origin = passwords.originOf(/^[a-z]+:\/\//i.test(url) ? url : `https://${url}`);
    if (!origin) throw new Error('bad-url');
    return passwords.save({ origin, username: entry?.username, password: entry?.password });
  },
  'passwords.update': (w, id, patch) => passwords.update(String(id), patch || {}),
  'passwords.remove': (w, id) => passwords.remove(String(id)),
  'passwords.never.list': () => passwords.neverList(),
  'passwords.never.remove': (w, origin) => passwords.neverRemove(String(origin)),
  'passwords.generate': (w, options) => passwords.generate(generatorOptions(options)),
  'passwords.strength': (w, password) => passwords.strength(String(password || '').slice(0, 2000)),
  // Sicherheits-Check (schwach, mehrfach benutzt, alt) und – nur auf Knopfdruck – die Datenleck-Prüfung
  'passwords.health': () => passwords.health(),
  'passwords.breaches': () => passwords.breaches((url) => sessions.fetchText(url, { timeout: 15000, max: 2 * 1024 * 1024 })),
  // Einlesen aus anderen Programmen (CSV) und Ausfuhr (CSV, nur nach erneuter Eingabe des Tresorpassworts)
  'passwords.import': async (w) => {
    if (passwords.isLocked()) return { ok: false, error: 'locked' };
    const res = await dialog.showOpenDialog(w.win, { properties: ['openFile'], filters: [{ name: 'CSV', extensions: ['csv', 'txt'] }] });
    if (res.canceled || !res.filePaths[0]) return { ok: false, error: 'cancelled' };
    const stat = await fs.promises.stat(res.filePaths[0]);
    if (stat.size > 20 * 1024 * 1024) return { ok: false, error: 'too-large' };
    try {
      return { ok: true, ...passwords.importCsv(await fs.promises.readFile(res.filePaths[0], 'utf8')) };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  },
  'passwords.export': async (w, password) => {
    const check = passwords.confirmPassword(String(password || ''));
    if (!check.ok) return check;
    if (passwords.isLocked()) return { ok: false, error: 'locked' };
    const res = await dialog.showSaveDialog(w.win, { defaultPath: `cubiq-passwoerter-${new Date().toISOString().slice(0, 10)}.csv`, filters: [{ name: 'CSV', extensions: ['csv'] }] });
    if (res.canceled || !res.filePath) return { ok: false, error: 'cancelled' };
    const out = passwords.exportCsv();
    await fs.promises.writeFile(res.filePath, out.text, { mode: 0o600 });
    return { ok: true, count: out.count };
  },
  // 2-Faktor: aktueller Code { code, remaining, period }, von Hand setzen (Geheimnis oder otpauth://-Adresse), entfernen
  'passwords.totp.code': (w, id) => passwords.totpCode(String(id)),
  'passwords.totp.set': (w, id, text) => passwords.totpSet(String(id), String(text || '')),
  'passwords.totp.remove': (w, id) => passwords.totpRemove(String(id)),
  'passwords.totp.copy': (w, id) => {
    const now = passwords.totpCode(String(id));
    if (!now) return false;
    require('electron').clipboard.writeText(now.code);
    return true;
  },
  'downloads.list': (w) => downloads.all(w.isPrivate),
  'downloads.action': (w, id, what) => downloads.all(w.isPrivate).some((d) => d.id === id) && downloads.action(String(id), String(what)),
  'downloads.clear': (w) => downloads.clearFinished(w.isPrivate),
  'downloads.chooseDir': async (w) => {
    const res = await dialog.showOpenDialog(w.win, { properties: ['openDirectory', 'createDirectory'] });
    if (res.canceled || !res.filePaths[0]) return null;
    data.setSetting('downloadDir', res.filePaths[0]);
    return res.filePaths[0];
  },
  'browsing.clear': async (w, opts) => {
    const range = { hour: 3600e3, day: 86400e3, week: 7 * 86400e3 }[opts?.range];
    await sessions.clearBrowsingData({
      history: Boolean(opts?.history),
      cookies: Boolean(opts?.cookies),
      cache: Boolean(opts?.cache),
      sinceMs: range ? Date.now() - range : 0,
    });
    return true;
  },
  'filterlist.update': async () => {
    // Beides zugleich: die großen Filterlisten (Engine) und die Rechner-Liste. Fehler der Rechner-Liste (z. B. eine
    // falsche Adresse) werden wie bisher gemeldet.
    const enginePromise = adengine.update((url) => sessions.fetchText(url, { timeout: 45000 })).catch(() => null);
    const count = await shield.updateList(sessions.mainSession());
    const engine = await enginePromise;
    if (!engine) throw new Error('Die großen Filterlisten ließen sich nicht laden.');
    return { count: count + (engine.network || 0) + (engine.cosmetic || 0), updated: Date.now() };
  },
  'shield.engine': () => adengine.status(),
  'app.info': () => ({
    version: app.getVersion(),
    chrome: process.versions.chrome,
    electron: process.versions.electron,
    node: process.versions.node,
    platform: process.platform,
    arch: process.arch,
    isDefault: app.isDefaultProtocolClient('https'),
  }),
  'app.setDefault': () => {
    app.setAsDefaultProtocolClient('http');
    app.setAsDefaultProtocolClient('https');
    // Windows lässt sich den Standardbrowser nicht von Programmen setzen – dort die passende Einstellungsseite öffnen.
    if (process.platform === 'win32') shell.openExternal('ms-settings:defaultapps').catch(() => {});
    return app.isDefaultProtocolClient('https');
  },
  'error.allowHttp': (w, host, url) => {
    shield.allowHttp(String(host), w.win.isPrivate);
    const tab = w.tab;
    if (tab && /^http:\/\//.test(String(url))) {
      tab.errorUrl = null;
      tab.view.webContents.loadURL(String(url));
    }
  },
  'error.retry': (w) => {
    const tab = w.tab;
    if (tab?.errorUrl) {
      const url = tab.errorUrl;
      tab.errorUrl = null;
      tab.view.webContents.loadURL(url).catch(() => {});
    }
  },
  'nav.open': (w, url, newTab) => {
    const resolved = win.resolveInput(String(url));
    if (!resolved) return;
    const guess = win.guessedHttps(String(url), resolved);
    if (newTab) {
      w.win.createTab(resolved, { active: false }).schemeGuess = guess;
    } else {
      w.tab.errorUrl = null;
      w.tab.schemeGuess = guess;
      w.tab.view.webContents.loadURL(resolved).catch(() => {});
    }
  },
  // ---- Partner: Kacheln für die Startseite (jeder) und die Verwaltung (nur Admin)
  'partners.tiles': () => partners.tiles(),
  'partners.open': (w, id, newTab) => {
    const url = partners.urlOf(id); // die Adresse kommt aus der Liste, nicht von der Seite
    if (!url) return;
    if (newTab) w.createTab(url, { active: false });
    else w.navigate(url); // im Tab, in dem die Kachel angeklickt wurde (das ist der aktive)
  },
  // Einblendung auf der Startseite: Vorschlag holen (nicht in privaten Fenstern) und bestätigen, wenn sie zu sehen war.
  'partners.popup': (w) => (w.isPrivate ? null : partners.next('popup')),
  'partners.shown': (w, id) => {
    if (!w.isPrivate) partners.shown('popup', String(id));
  },
  'partners.admin': () => {
    admin.required();
    return partnerAdminState();
  },
  'partners.save': (w, partner) => {
    admin.required();
    partners.save(partner);
    return partnerAdminState();
  },
  'partners.remove': (w, id) => {
    admin.required();
    partners.remove(String(id));
    return partnerAdminState();
  },
  'partners.options': (w, options) => {
    admin.required();
    partners.setOptions(options);
    return partnerAdminState();
  },
  'partners.discard': () => {
    admin.required();
    partners.discard();
    return partnerAdminState();
  },
  'partners.publish': async () => {
    admin.required();
    const key = directoryKey();
    if (!vpndir.base()) return { ok: false, error: 'no-directory' };
    if (!key) return { ok: false, error: 'no-key' };
    try {
      await partners.publish(key);
      return { ok: true, state: partnerAdminState() };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  },
  'nav.internal': (w, page, section) => {
    if (INTERNAL_PAGES.includes(page)) w.win.openInternal(page, String(section || ''));
  },
};

// Aus dem Tab (Preload, nicht von der Webseite erreichbar): Anmeldedaten zum Ausfüllen bzw. ein abgeschicktes Formular.
// Aus dem Tab (Preload): Skripte des Werbeblockers für diese Seite – und Ausblend-Regeln passend zum Seiteninhalt.
function registerShieldChannels() {
  const started = new WeakMap(); // Tab → Adresse, für die die Regeln schon beim Start gesetzt wurden
  ipcMain.on('shield:start', (event) => {
    let out = { css: '', scripts: [], watch: false };
    try {
      const frame = event.senderFrame;
      if (frame && frame === event.sender.mainFrame) {
        out = shield.startFor(frame.url);
        started.set(event.sender, frame.url);
      }
    } catch {
      /* Rahmen ist schon weg */
    }
    event.returnValue = out;
  });
  shield.startedFor = (wc) => started.get(wc) || '';
  ipcMain.on('shield:dom', (event, found) => {
    const frame = event.senderFrame;
    if (!frame || frame !== event.sender.mainFrame || !found) return;
    const list = (x) => (Array.isArray(x) ? x.filter((v) => typeof v === 'string' && v.length < 120).slice(0, 4000) : []);
    const css = shield.domCssFor(frame.url, list(found.classes), list(found.ids));
    if (css && !event.sender.isDestroyed()) event.sender.insertCSS(css, { cssOrigin: 'user' }).catch(() => {});
  });
}

function registerPasswordChannels() {
  // Für das automatische Ausfüllen beim Laden: nur bei offenem Tresor und eingeschaltetem Ausfüllen.
  ipcMain.handle('pw:query', (event) => {
    const ctx = passwordContext(event);
    if (!ctx || !data.getSettings().passwordAutofill) return [];
    return passwords.loginsFor(ctx.origin).map(({ username, password }) => ({ username, password }));
  });
  // Für das kleine Menü am Anmeldefeld: Zustand des Tresors und die Konten der Seite – ohne Passwörter.
  ipcMain.handle('pw:status', (event) => {
    const ctx = passwordContext(event);
    if (!ctx) return null;
    const info = passwords.siteInfo(ctx.origin);
    return {
      locked: info.locked,
      needsSetup: info.needsSetup,
      count: info.count,
      enabled: data.getSettings().passwordAutofill,
      accounts: info.locked ? [] : info.logins.filter((l) => l.hasPassword).map((l) => ({ id: l.id, username: l.username })),
    };
  });
  // Ein bestimmtes Konto ausfüllen (aus dem Menü am Feld): nur Einträge genau dieser Seite.
  ipcMain.handle('pw:fill-id', (event, id) => {
    const ctx = passwordContext(event);
    if (!ctx) return null;
    const login = passwords.loginsFor(ctx.origin).find((l) => l.id === String(id));
    if (!login) return null;
    passwords.touch(ctx.origin, login.username);
    return { username: login.username, password: login.password };
  });
  // Sicheres Passwort für ein Registrierungs-/Änderungsformular vorschlagen.
  ipcMain.handle('pw:generate', (event) => (passwordContext(event) ? passwords.generate(generatorOptions()) : ''));
  // Gesperrter Tresor: Klick im Menü am Feld öffnet das Schlüssel-Menü der Adressleiste.
  ipcMain.on('pw:open-key', (event) => {
    const ctx = passwordContext(event);
    if (ctx && ctx.entry.win.activeTab() === ctx.entry.tab) ctx.entry.win.send('open-key');
  });
  ipcMain.handle('pw:totp', (event) => {
    const ctx = passwordContext(event);
    if (!ctx || !data.getSettings().passwordAutofill) return '';
    return passwords.totpFor(ctx.origin);
  });
  ipcMain.on('pw:used', (event, username) => {
    const ctx = passwordContext(event);
    if (ctx) passwords.touch(ctx.origin, String(username || ''));
  });
  ipcMain.on('pw:submit', (event, login) => {
    const ctx = passwordContext(event);
    if (!ctx || !data.getSettings().passwordSave || ctx.entry.win.isPrivate) return;
    const username = String(login?.username || '').slice(0, 300);
    const password = String(login?.password || '');
    if (!password || password.length > 2000 || passwords.isNever(ctx.origin)) return;
    // Bei gesperrtem Tresor lässt sich nicht vergleichen – dann wird wie bei einem neuen Eintrag gefragt.
    const kind = passwords.isLocked() ? 'new' : passwords.compare(ctx.origin, username, password);
    if (kind === 'same') return passwords.touch(ctx.origin, username);
    // Gleiche Rückfrage nicht doppelt zeigen.
    for (const p of pendingLogins.values()) if (p.origin === ctx.origin && p.username === username && p.password === password) return;
    const id = ++pendingCounter;
    pendingLogins.set(id, { origin: ctx.origin, username, password });
    setTimeout(() => pendingLogins.delete(id), 5 * 60 * 1000).unref?.();
    ctx.entry.win.send('pw-prompt', { id, host: ctx.origin.replace(/^https?:\/\//, ''), username, update: kind === 'update' });
  });
}

function register() {
  registerPasswordChannels();
  registerShieldChannels();
  ipcMain.handle('internal', async (event, method, ...args) => {
    const entry = fromInternal(event);
    if (!entry || !internalApi[method]) throw new Error('not-allowed');
    const ctx = method.startsWith('error.') || method.startsWith('nav.') ? entry : entry.win;
    return internalApi[method](ctx, ...args);
  });

  // ----------------------------------------------------------- Oberfläche

  const on = (channel, fn) =>
    ipcMain.on(channel, (event, ...args) => {
      const w = fromUi(event);
      if (w) fn(w, ...args);
    });
  const handle = (channel, fn) =>
    ipcMain.handle(channel, (event, ...args) => {
      const w = fromUi(event);
      if (!w) throw new Error('not-allowed');
      return fn(w, ...args);
    });

  on('tab:new', (w, url) => w.createTab(url ? win.resolveInput(url) || win.NEWTAB : win.NEWTAB));
  on('tab:close', (w, id) => w.closeTab(id));
  on('tab:activate', (w, id) => w.activate(id));
  on('tab:move', (w, id, index) => w.moveTab(id, index));
  on('tab:menu', (w, id) => w.tabMenu(id));
  on('tab:mute', (w, id) => w.toggleMute(id));
  on('nav:go', (w, input, newTab, search) => w.navigate(String(input || ''), { newTab: Boolean(newTab), search: Boolean(search) }));
  on('addon:open', (w, id, kind) => addons.openPage(String(id), kind === 'options' ? 'options' : 'popup', w.win));
  on('pw:answer', (w, id, answer) => {
    const pending = pendingLogins.get(Number(id));
    if (!pending) return;
    // Gesperrter Tresor: Die Oberfläche fragt erst das Hauptpasswort ab und schickt die Antwort dann noch einmal.
    if (answer === 'save' && passwords.isLocked()) return;
    pendingLogins.delete(Number(id));
    try {
      if (answer === 'save') passwords.save(pending);
      else if (answer === 'never') passwords.neverAdd(pending.origin);
    } catch (err) {
      console.error('[passwords]', err.message);
    }
  });

  // Schlüssel-Symbol in der Adressleiste: Was gibt es im Tresor für die Seite im aktiven Tab?
  const activeOrigin = (w) => {
    const tab = w.activeTab();
    const wc = tab && tab.view.webContents;
    return wc && !wc.isDestroyed() && !tab.errorUrl ? passwords.originOf(wc.getURL()) : '';
  };
  handle('pw:site', (w) => {
    const origin = activeOrigin(w);
    return { origin, host: origin.replace(/^https?:\/\//, ''), ...passwords.siteInfo(origin) };
  });
  handle('pw:unlock', (w, password) => passwords.unlock(String(password || '')));
  // Erstes Mal: Tresorpasswort festlegen (ändern geht nur auf der Passwort-Seite mit dem alten Passwort).
  handle('pw:setup', (w, password) => (passwords.needsSetup() ? passwords.setMaster(String(password || '')) : { ok: false, error: 'exists' }));
  handle('pw:generator', (w, options) => {
    const password = passwords.generate(generatorOptions(options));
    return { password, strength: passwords.strength(password), options: generatorOptions() };
  });
  handle('pw:search', (w, query) => passwords.search(String(query || '')));
  // Erzeugtes Passwort in die Seite eintragen (Felder für ein neues Passwort bzw. das gerade benutzte Passwortfeld).
  on('pw:fill-generated', (w, password) => {
    const tab = w.activeTab();
    const value = String(password || '');
    if (!tab || !activeOrigin(w) || !value || value.length > 64) return;
    tab.view.webContents.send('pw:fill-new', value);
    tab.view.webContents.focus();
  });
  on('pw:lock', () => passwords.lock());
  // Ausfüllen auf Wunsch: Die Anmeldedaten gehen nur an den Tab, dessen Seite zum Eintrag gehört.
  on('pw:fill', (w, id) => {
    const tab = w.activeTab();
    const origin = activeOrigin(w);
    const login = origin && passwords.loginsFor(origin).find((l) => l.id === String(id));
    if (!tab || !login) return;
    tab.view.webContents.send('pw:fill-now', { username: login.username, password: login.password });
    tab.view.webContents.focus();
  });
  // Erzeugtes Passwort kopieren – auch das verschwindet nach 30 Sekunden wieder aus der Zwischenablage.
  on('pw:copy-generated', (w, password) => {
    const value = String(password || '');
    if (value && value.length <= 64) passwords.copyText(value);
  });
  // Kopieren aus dem Schlüssel-Menü (Konten der Seite oder Suchergebnis): Benutzername, Passwort oder 2-Faktor-Code.
  on('pw:copy', (w, id, kind) => {
    passwords.copyField(String(id), kind === 'username' ? 'username' : kind === 'totp' ? 'totp' : 'password');
  });

  // Übersetzen: lädt die Seite über Google Übersetzer bzw. wieder das Original.
  on('translate', (w, lang) => w.translate(lang ? String(lang) : ''));
  on('auth:reply', (w, id, user, pass) => w.answerCredentials(Number(id), user == null ? null : { user: String(user), pass: String(pass || '') }));
  on('nav:action', (w, action) => w.nav(action));
  on('nav:internal', (w, page, section) => INTERNAL_PAGES.includes(page) && w.openInternal(page, String(section || '')));
  on('ui:layout', (w, height) => w.setChromeHeight(Number(height) || 0));
  handle('ui:overlay', (w, open) => w.setOverlay(Boolean(open)));
  on('ui:focus-page', (w) => w.activeTab()?.view.webContents.focus());
  on('find:query', (w, text, options) => w.find(String(text || ''), options || {}));
  on('find:stop', (w) => w.stopFind());
  on('zoom', (w, dir) => w.zoom(dir));
  on('bookmark:toggle', (w) => w.toggleBookmark());
  on('bookmark:open', (w, url, newTab) => w.navigate(String(url), { newTab: Boolean(newTab) }));
  on('bookmark:remove', (w, id) => data.removeBookmark(String(id)));
  on('bookmark:move', (w, id, index) => data.moveBookmark(String(id), Number(index)));
  on('shield:toggle-site', (w) => {
    const tab = w.activeTab();
    const host = tab && shield.hostOf(tab.view.webContents.getURL());
    if (!host) return;
    shield.toggleSite(host, w.isPrivate);
    w.nav('reload');
  });
  handle('suggest', (w, input) => suggestions(String(input || ''), w.isPrivate));
  handle('vpn:toggle', (w, on) => vpnSetEnabled(Boolean(on)));
  handle('vpn:select', (w, id) => vpnSelect(String(id)));
  // Partner-Hinweis, der als Nächstes dran ist ('popup' oder 'banner') – in privaten Fenstern keiner.
  // Nur die Leiste: Die Einblendung zeigt die Startseite selbst (siehe partners.popup).
  handle('partner:next', (w) => (w.isPrivate ? null : partners.next('banner')));
  on('partner:shown', (w, id) => {
    if (!w.isPrivate) partners.shown('banner', String(id));
  });
  on('partner:open', (w, id) => {
    const url = partners.urlOf(id);
    if (url) w.navigate(url, { newTab: true });
  });
  // Beim Öffnen des VPN-Menüs: nachsehen, ob es neue Server für alle gibt (höchstens einmal pro Minute).
  handle('vpn:sync', () => (Date.now() - lastSync < 60000 ? { ok: true, cached: true } : vpnSyncDirectory()));
  // „2-Faktor hinzufügen“: sucht auf der gerade sichtbaren Seite den Einrichtungs-QR-Code und legt ihn im Tresor ab.
  handle('totp:scan', async (w) => {
    const tab = w.activeTab();
    const wc = tab && tab.view.webContents;
    const origin = wc && !wc.isDestroyed() ? passwords.originOf(wc.getURL()) : '';
    if (!origin) return { ok: false, error: 'bad-page' };
    // Gespeichert wird im Tresor – also erst entsperren bzw. einrichten (die Oberfläche fragt dann nach).
    if (passwords.isLocked()) return { ok: false, error: passwords.needsSetup() ? 'setup' : 'locked' };
    let text = '';
    try {
      // Manche Seiten bieten die Einrichtung auch als Link an – der ist zuverlässiger als das Bild.
      text = await wc.executeJavaScript(
        `(() => { const a = document.querySelector('a[href^="otpauth://"]'); if (a) return a.href; const m = document.body && document.body.innerText.match(/otpauth:\\/\\/totp\\/[^\\s"'<>]+/); return m ? m[0] : ''; })()`,
        true,
      );
    } catch {
      text = '';
    }
    if (!/^otpauth:\/\//i.test(String(text))) {
      try {
        text = totp.readQr(await wc.capturePage());
      } catch {
        text = '';
      }
    }
    if (!text) return { ok: false, error: 'no-qr' };
    let params;
    try {
      params = totp.parse(text);
    } catch (err) {
      return { ok: false, error: /^otpauth:/i.test(text) ? err.message : 'not-totp' };
    }
    const entry = passwords.totpSave(origin, params);
    return { ok: true, id: entry.id, host: entry.host, account: params.account || entry.username, issuer: params.issuer, code: totp.code(params).code };
  });
  on('totp:copy', (w, id) => {
    const now = passwords.totpCode(String(id));
    if (now) require('electron').clipboard.writeText(now.code);
  });
  handle('vpn:check-ip', async () => {
    try {
      return { ok: true, ip: await checkIp() };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  });
  on('download:action', (w, id, what) => {
    if (!['open', 'show', 'cancel'].includes(what)) return;
    if (downloads.all(w.isPrivate).some((d) => d.id === id)) downloads.action(String(id), what);
  });
  on('window:new', (w, isPrivate) => win.openWindow({ isPrivate: Boolean(isPrivate) }));
  on('window:control', (w, action) => {
    if (action === 'minimize') w.win.minimize();
    else if (action === 'maximize') (w.win.isMaximized() ? w.win.unmaximize() : w.win.maximize());
    else if (action === 'close') w.win.close();
    else if (action === 'fullscreen') w.win.setFullScreen(!w.win.isFullScreen());
  });
  on('app:action', (w, action) => {
    const tab = w.activeTab();
    if (action === 'print') tab?.view.webContents.print();
    else if (action === 'devtools') tab?.view.webContents.toggleDevTools();
    else if (action === 'quit') app.quit();
    else if (action === 'save-page' && tab && /^https?:/.test(tab.view.webContents.getURL())) tab.view.webContents.downloadURL(tab.view.webContents.getURL());
  });
}

module.exports = { register, vpnSetEnabled, vpnSyncDirectory, applyResolver, webrtcPolicy, serverById, decrypt };
