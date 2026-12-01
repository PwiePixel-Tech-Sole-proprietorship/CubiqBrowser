// Cubiq VPN – Server. Nimmt Tunnel vom Cubiq Browser an (WebSocket, hinter Cloudflare-Tunnel oder Reverse-Proxy mit
// TLS) und baut für jede Verbindung im Tunnel die Verbindung zur Zielseite auf. Die Zielseite sieht die IP dieses
// Servers. Es wird nichts protokolliert außer Fehlern und Anmeldungen (ohne Ziele).
//
//   node server.mjs                     Server starten
//   node server.mjs token add <Name>    Zugangsschlüssel anlegen (wird einmal angezeigt)
//   node server.mjs token list          Schlüssel auflisten
//   node server.mjs token remove <Name> Schlüssel löschen
//   node server.mjs admin-key           Verwaltungsschlüssel für das Server-Verzeichnis neu anlegen (einmal angezeigt)
//   node server.mjs servers             Server-Verzeichnis anzeigen
//
// Öffentlicher Betrieb (PUBLIC_ACCESS=1): Jeder Cubiq Browser darf sich selbst anmelden (POST /enroll) und bekommt
// einen eigenen Geräteschlüssel. Das Server-Verzeichnis (GET /servers) nennt den Browsern die Server, die für alle
// gedacht sind; gepflegt wird es mit dem Verwaltungsschlüssel (POST/DELETE /servers) aus dem Admin-Bereich des Browsers.
// Ebenso die Partner (GET /partners für alle Browser, PUT /partners mit dem Verwaltungsschlüssel).

import http from 'node:http';
import net from 'node:net';
import dns from 'node:dns/promises';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { WebSocketServer } from 'ws';

const VERSION = '1.2.0';
const PORT = Number(process.env.PORT || 8080);
const HOST = process.env.HOST || '0.0.0.0';
const DATA_DIR = process.env.DATA_DIR || '/data';
const TOKENS_FILE = path.join(DATA_DIR, 'tokens.json');
const NAME = process.env.VPN_NAME || 'Cubiq VPN';
const LOCATION = process.env.VPN_LOCATION || '';
const ALLOW_PRIVATE = process.env.ALLOW_PRIVATE === '1';
const BLOCKED_PORTS = new Set(
  (process.env.BLOCKED_PORTS || '25,465,587,2525').split(',').map((p) => Number(p.trim())).filter(Boolean),
);
const MAX_STREAMS = Number(process.env.MAX_STREAMS || 512);
const MAX_CLIENTS_PER_TOKEN = Number(process.env.MAX_CLIENTS_PER_TOKEN || 8);
// Öffentlicher Betrieb: Selbstanmeldung für jeden Browser, mit Grenzen gegen Missbrauch.
const PUBLIC_ACCESS = process.env.PUBLIC_ACCESS === '1';
const PUBLIC_URL = String(process.env.PUBLIC_URL || '').trim(); // eigene Adresse fürs Verzeichnis, z. B. wss://vpn.example.org/tunnel
const MAX_DEVICES = Number(process.env.MAX_DEVICES || 5000);
const ENROLL_PER_IP = Number(process.env.ENROLL_PER_IP || 5); // neue Geräte je IP-Adresse und Tag
const MAX_CLIENTS_PER_DEVICE = Number(process.env.MAX_CLIENTS_PER_DEVICE || 3);
const MAX_TUNNELS = Number(process.env.MAX_TUNNELS || 1000); // gleichzeitige Tunnel aller Geräte (private Schlüssel zählen nicht mit)
const MAX_TUNNELS_PER_IP = Number(process.env.MAX_TUNNELS_PER_IP || 30); // Geräte-Tunnel je Anschluss
const UNUSED_DEVICE_DAYS = 2; // angemeldet, aber nie verbunden: verfällt schnell
const DEVICE_IDLE_DAYS = Number(process.env.DEVICE_IDLE_DAYS || 90); // unbenutzte Geräteschlüssel verfallen
const DEVICES_FILE = path.join(DATA_DIR, 'devices.json');
const SERVERS_FILE = path.join(DATA_DIR, 'servers.json');
const ADMIN_FILE = path.join(DATA_DIR, 'admin.json');
const PARTNERS_FILE = path.join(DATA_DIR, 'partners.json');
const HIGH_WATER = 4 * 1024 * 1024;
const CONNECT_TIMEOUT = 20000;
// Kopfzeilen mit der Browser-Adresse (X-Real-IP, CF-Connecting-IP) gelten nur, wenn die Anfrage von einem Proxy im
// eigenen Netz kommt (Caddy, cloudflared) – sonst könnte sie jeder frei erfinden. TRUST_PROXY=1 erzwingt es.
const TRUST_PROXY = process.env.TRUST_PROXY === '1';
// Welche Kopfzeile der vorgeschaltete Proxy setzt: Caddy und eigene Webserver „x-real-ip“, der Cloudflare-Tunnel
// „cf-connecting-ip“. Es zählt nur diese eine – alle anderen könnte der Browser selbst mitschicken.
const CLIENT_IP_HEADER = String(process.env.CLIENT_IP_HEADER || 'x-real-ip').toLowerCase();

const T = { OPEN: 1, OPEN_OK: 2, OPEN_FAIL: 3, DATA: 4, END: 5, PAUSE: 6, RESUME: 7 };

function frame(type, id, payload) {
  const body = payload ? (Buffer.isBuffer(payload) ? payload : Buffer.from(payload)) : Buffer.alloc(0);
  const buf = Buffer.allocUnsafe(5 + body.length);
  buf[0] = type;
  buf.writeUInt32BE(id, 1);
  body.copy(buf, 5);
  return buf;
}

const log = (...args) => console.log(new Date().toISOString(), ...args);

// ------------------------------------------------------------- Zugangsschlüssel (nur als SHA-256 gespeichert)

function readTokens() {
  try {
    return JSON.parse(fs.readFileSync(TOKENS_FILE, 'utf8'));
  } catch {
    return [];
  }
}

function writeTokens(list) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(TOKENS_FILE + '.tmp', JSON.stringify(list, null, 2), { mode: 0o600 });
  fs.renameSync(TOKENS_FILE + '.tmp', TOKENS_FILE);
}

const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');

function writeJson(file, value) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(file + '.tmp', JSON.stringify(value), { mode: 0o600 });
  fs.renameSync(file + '.tmp', file);
}

function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return fallback;
  }
}

// ------------------------------------------------------------- Geräteschlüssel (öffentlicher Betrieb)

// Hash → { created, seen } (Tage seit 1970). Liegt im Speicher und wird verzögert auf die Platte geschrieben.
const devices = new Map();
let devicesDirty = false;
const today = () => Math.floor(Date.now() / 86400000);

function loadDevices() {
  devices.clear();
  const list = readJson(DEVICES_FILE, []);
  if (Array.isArray(list)) for (const d of list) if (d && /^[0-9a-f]{64}$/.test(d.hash)) devices.set(d.hash, { created: d.created || 0, seen: d.seen || 0, used: d.used !== false });
}

function saveDevices() {
  if (!devicesDirty) return;
  try {
    writeJson(DEVICES_FILE, [...devices].map(([hash, d]) => ({ hash, ...d })));
    devicesDirty = false; // erst nach dem Schreiben – schlägt es fehl, wird es beim nächsten Mal wiederholt
  } catch (err) {
    log('Geräteliste ließ sich nicht speichern:', err.message);
  }
}

function pruneDevices() {
  const limit = today() - DEVICE_IDLE_DAYS;
  const unused = today() - UNUSED_DEVICE_DAYS;
  for (const [hash, d] of devices) {
    // Schlüssel, die lange nicht benutzt wurden – und solche, die geholt, aber nie benutzt wurden (z. B. massenhaft
    // angelegte), damit sie die Plätze echter Nutzer nicht wochenlang belegen.
    if (Math.max(d.seen, d.created) < limit || (!d.used && d.created < unused)) {
      devices.delete(hash);
      devicesDirty = true;
    }
  }
}

function deviceEntry(hash) {
  return { name: `gerät-${hash.slice(0, 10)}`, hash, device: true };
}

// ------------------------------------------------------------- Server-Verzeichnis und Verwaltungsschlüssel

function validServerUrl(value) {
  try {
    const u = new URL(String(value));
    // Unverschlüsselt (ws://) nur für den eigenen Rechner – zum Ausprobieren ohne Zertifikat.
    const local = u.protocol === 'ws:' && ['127.0.0.1', 'localhost', '[::1]'].includes(u.hostname);
    if ((u.protocol !== 'wss:' && !local) || !u.hostname || u.username || u.password || u.hash) return '';
    if (u.pathname === '/' || u.pathname === '') u.pathname = '/tunnel';
    return u.toString();
  } catch {
    return '';
  }
}

const cleanText = (value, max) => String(value || '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);

function listedServers() {
  const list = readJson(SERVERS_FILE, []);
  return Array.isArray(list) ? list.filter((x) => x && validServerUrl(x.url)) : [];
}

// Was die Browser zu sehen bekommen: dieser Server zuerst (wenn öffentlich), dann die eingetragenen.
function directory() {
  const out = [];
  const own = PUBLIC_ACCESS ? validServerUrl(PUBLIC_URL) : '';
  if (own) out.push({ name: NAME, url: own, location: LOCATION });
  for (const x of listedServers()) {
    const url = validServerUrl(x.url);
    if (!out.some((o) => o.url === url)) out.push({ name: cleanText(x.name, 60) || new URL(url).hostname, url, location: cleanText(x.location, 60) });
  }
  return out.slice(0, 50);
}

// ------------------------------------------------------------- Partner (Hinweise auf Partner im Browser)

const IMAGE = /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/;
const MAX_IMAGE = 150000; // Zeichen je eingebettetem Bild (rund 110 KB)
const MAX_SIDE = 2048; // größte Kante in Bildpunkten

// Breite und Höhe aus den Kopfdaten (PNG, GIF, JPEG, WebP), ohne das Bild zu entpacken: Eine kleine Datei kann eine
// riesige Fläche beschreiben und würde beim Anzeigen jeden Browser lahmlegen.
function imageSize(dataUrl) {
  try {
    const b = Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64');
    if (b.length > 24 && b.readUInt32BE(0) === 0x89504e47) return [b.readUInt32BE(16), b.readUInt32BE(20)];
    if (b.length > 10 && b.toString('latin1', 0, 3) === 'GIF') return [b.readUInt16LE(6), b.readUInt16LE(8)];
    if (b.length > 30 && b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') {
      const kind = b.toString('latin1', 12, 16);
      if (kind === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
      if (kind === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
      if (kind === 'VP8L') {
        const bits = b.readUInt32LE(21);
        return [1 + (bits & 0x3fff), 1 + ((bits >> 14) & 0x3fff)];
      }
      return null;
    }
    if (b.length > 4 && b[0] === 0xff && b[1] === 0xd8) {
      let i = 2;
      while (i + 9 < b.length) {
        if (b[i] !== 0xff) return null;
        const marker = b[i + 1];
        if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
        i += 2 + b.readUInt16BE(i + 2);
      }
    }
  } catch {
    /* unlesbar */
  }
  return null;
}

function cleanImage(value) {
  if (typeof value !== 'string' || value.length > MAX_IMAGE || !IMAGE.test(value)) return '';
  const size = imageSize(value);
  return size && size[0] >= 1 && size[1] >= 1 && size[0] <= MAX_SIDE && size[1] <= MAX_SIDE ? value : '';
}

// Nimmt nur, was der Browser auch anzeigt: kurze Texte, eine https-Adresse, ein eingebettetes Bild in fester Größe.
function cleanPartners(input) {
  const out = [];
  for (const x of Array.isArray(input) ? input : []) {
    if (!x || typeof x !== 'object') continue;
    let url;
    try {
      url = new URL(String(x.url));
    } catch {
      continue;
    }
    if (url.protocol !== 'https:' || url.username || url.password) continue;
    const name = cleanText(x.name, 40);
    if (!name) continue;
    const image = cleanImage(x.image);
    const places = x.places && typeof x.places === 'object' ? x.places : {};
    out.push({
      id: typeof x.id === 'string' && /^[a-z0-9-]{4,40}$/i.test(x.id) ? x.id : crypto.randomBytes(8).toString('hex'),
      name,
      text: cleanText(x.text, 140),
      url: url.toString(),
      image,
      places: { tile: places.tile !== false, banner: places.banner === true, popup: places.popup === true },
      active: x.active !== false,
    });
    if (out.length >= 12) break;
  }
  return out;
}

let partnersCache = null; // { version, body, text } – „text“ ist die fertige Antwort, damit sie nicht je Anfrage neu entsteht
let partnersInFlight = 0; // gerade laufende volle Antworten
const MAX_PARTNERS_IN_FLIGHT = 40;

function partnersData() {
  if (partnersCache) return partnersCache;
  const stored = readJson(PARTNERS_FILE, null);
  const body = {
    partners: cleanPartners(stored && stored.partners),
    popupEveryHours: Math.min(720, Math.max(1, Number(stored && stored.popupEveryHours) || 24)),
  };
  const version = sha(JSON.stringify(body)).slice(0, 16);
  partnersCache = { version, body, text: Buffer.from(JSON.stringify({ version, ...body })) };
  return partnersCache;
}

function isAdminKey(key) {
  if (!key || key.length < 20) return false;
  const hash = Buffer.from(sha(key), 'hex');
  const known = [];
  if ((process.env.ADMIN_KEY || '').length >= 20) known.push(sha(process.env.ADMIN_KEY));
  const stored = readJson(ADMIN_FILE, null);
  if (stored && /^[0-9a-f]{64}$/.test(stored.hash)) known.push(stored.hash);
  return known.some((h) => crypto.timingSafeEqual(Buffer.from(h, 'hex'), hash));
}

function envTokens() {
  return (process.env.VPN_TOKENS || '')
    .split(',')
    .map((t) => t.trim())
    .filter((t) => t.length >= 16)
    .map((t, i) => ({ name: `env-${i + 1}`, hash: sha(t) }));
}

function findToken(token) {
  if (!token) return null;
  if (PUBLIC_ACCESS && token.startsWith('cvpd_')) {
    const h = sha(token);
    return devices.has(h) ? deviceEntry(h) : null;
  }
  const hash = Buffer.from(sha(token), 'hex');
  for (const entry of [...readTokens(), ...envTokens()]) {
    const other = Buffer.from(entry.hash, 'hex');
    if (other.length === hash.length && crypto.timingSafeEqual(other, hash)) return entry;
  }
  return null;
}

function tokenStillValid(entry) {
  if (entry.device) return PUBLIC_ACCESS && devices.has(entry.hash);
  return [...readTokens(), ...envTokens()].some((t) => t.hash === entry.hash);
}

if (process.argv[2] === 'admin-key') {
  const key = 'cvpa_' + crypto.randomBytes(24).toString('base64url');
  writeJson(ADMIN_FILE, { hash: sha(key), created: new Date().toISOString() });
  console.log(`\nVerwaltungsschlüssel für das Server-Verzeichnis (wird nur jetzt angezeigt, der alte gilt nicht mehr):\n\n  ${key}\n`);
  console.log('Im Cubiq Browser: Admin-Bereich → VPN-Server → „Für alle Nutzer“.\n');
  process.exit(0);
}

if (process.argv[2] === 'servers') {
  const list = directory();
  if (!list.length) console.log('Das Verzeichnis ist leer. PUBLIC_ACCESS=1 und PUBLIC_URL setzen oder Server im Admin-Bereich des Browsers eintragen.');
  for (const x of list) console.log(`${x.name}\t${x.url}\t${x.location}`);
  process.exit(0);
}

if (process.argv[2] === 'token') {
  const [, , , cmd, name] = process.argv;
  const list = readTokens();
  if (cmd === 'add' && name) {
    if (list.some((t) => t.name === name)) {
      console.error(`Es gibt schon einen Schlüssel „${name}“.`);
      process.exit(1);
    }
    const token = 'cvpn_' + crypto.randomBytes(24).toString('base64url');
    list.push({ name, hash: sha(token), created: new Date().toISOString() });
    writeTokens(list);
    console.log(`\nZugangsschlüssel für „${name}“ (wird nur jetzt angezeigt):\n\n  ${token}\n`);
    console.log('Im Cubiq Browser: Menü → Admin-Bereich → VPN-Server → Server hinzufügen.\n');
  } else if (cmd === 'list') {
    if (!list.length) console.log('Noch keine Schlüssel. Anlegen: node server.mjs token add <Name>');
    for (const t of list) console.log(`${t.name}\t${t.created || ''}`);
  } else if (cmd === 'remove' && name) {
    const next = list.filter((t) => t.name !== name);
    if (next.length === list.length) {
      console.error(`Kein Schlüssel „${name}“.`);
      process.exit(1);
    }
    writeTokens(next);
    console.log(`Schlüssel „${name}“ gelöscht. Verbundene Browser werden innerhalb einer halben Minute getrennt.`);
  } else {
    console.log('Verwendung: node server.mjs token add <Name> | list | remove <Name>');
  }
  process.exit(0);
}

// ------------------------------------------------------------- Ziele prüfen (kein Zugriff aufs interne Netz)

// Alles, was nicht ins öffentliche Internet führt: eigenes Gerät, private Netze, Link-Local (Cloud-Metadaten),
// Multicast, NAT64 und in IPv6 verpackte IPv4-Adressen (die Blockliste prüft „::ffff:a.b.c.d“ gegen die IPv4-Regeln).
const PRIVATE = new net.BlockList();
for (const [addr, prefix] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12],
  ['192.0.0.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['224.0.0.0', 3],
]) PRIVATE.addSubnet(addr, prefix, 'ipv4');
for (const [addr, prefix] of [
  ['::', 127], ['64:ff9b::', 96], ['64:ff9b:1::', 48], ['2002::', 16], ['fc00::', 7], ['fe80::', 10], ['ff00::', 8],
]) PRIVATE.addSubnet(addr, prefix, 'ipv6');

function isPrivateIp(ip) {
  const family = net.isIP(ip);
  if (!family) return true;
  return PRIVATE.check(ip, family === 6 ? 'ipv6' : 'ipv4');
}

async function resolveTarget(target) {
  const m = /^\[?([^\]]+?)\]?:(\d{1,5})$/.exec(target);
  if (!m) throw new Error('Ungueltiges Ziel');
  const host = m[1];
  const port = Number(m[2]);
  if (!port || port > 65535) throw new Error('Ungueltiger Port');
  if (BLOCKED_PORTS.has(port)) throw new Error('Port gesperrt');
  let address = host;
  if (!net.isIP(host)) {
    const results = await dns.lookup(host, { all: true, verbatim: false });
    const usable = results.filter((r) => ALLOW_PRIVATE || !isPrivateIp(r.address));
    if (!usable.length) throw new Error(results.length ? 'Ziel gesperrt' : 'Name nicht gefunden');
    address = usable[0].address;
  } else if (!ALLOW_PRIVATE && isPrivateIp(host)) {
    throw new Error('Ziel gesperrt');
  }
  return { address, port };
}

// ------------------------------------------------------------- Tunnel

const activePerToken = new Map();
const tunnelsPerLine = new Map(); // Anschluss -> offene Geräte-Tunnel
let totalClients = 0;
let deviceTunnels = 0;

function handleTunnel(ws, entry, remote) {
  totalClients++;
  activePerToken.set(entry.name, (activePerToken.get(entry.name) || 0) + 1);
  const line = entry.device ? lineOf(remote) : null;
  if (line) {
    deviceTunnels++;
    tunnelsPerLine.set(line, (tunnelsPerLine.get(line) || 0) + 1);
  }
  log(`verbunden: ${entry.name} (${remote}), aktiv: ${totalClients}`);
  const streams = new Map();
  const pending = new Set();
  let paused = false;

  ws.send(JSON.stringify({ type: 'hello', name: NAME, location: LOCATION, version: VERSION }));

  const send = (buf) => {
    if (ws.readyState !== ws.OPEN) return;
    ws.send(buf);
    if (!paused && ws.bufferedAmount > HIGH_WATER) {
      paused = true;
      for (const s of streams.values()) s.pause();
      const check = setInterval(() => {
        if (ws.readyState !== ws.OPEN || ws.bufferedAmount < HIGH_WATER / 4) {
          clearInterval(check);
          paused = false;
          for (const s of streams.values()) if (!s.__remotePaused) s.resume();
        }
      }, 25);
    }
  };

  const open = async (id, target) => {
    if (streams.size + pending.size >= MAX_STREAMS) return send(frame(T.OPEN_FAIL, id, 'Zu viele Verbindungen'));
    let dest;
    pending.add(id);
    try {
      dest = await resolveTarget(target);
    } catch (err) {
      pending.delete(id);
      return send(frame(T.OPEN_FAIL, id, err.message));
    }
    if (!pending.delete(id) || ws.readyState !== ws.OPEN) return;
    const sock = net.connect({ host: dest.address, port: dest.port });
    sock.setNoDelay(true);
    // Zeitgrenze nur für den Verbindungsaufbau. Danach bleibt die Verbindung offen, solange beide Seiten wollen
    // (Chats, Streams und WebSockets haben oft lange Pausen); Keep-Alive räumt tote Verbindungen ab.
    sock.setTimeout(CONNECT_TIMEOUT);
    streams.set(id, sock);
    let connected = false;
    sock.on('connect', () => {
      connected = true;
      sock.setTimeout(0);
      sock.setKeepAlive(true, 30000);
      send(frame(T.OPEN_OK, id));
    });
    sock.on('data', (chunk) => send(frame(T.DATA, id, chunk)));
    sock.on('drain', () => send(frame(T.RESUME, id)));
    sock.on('timeout', () => {
      if (!connected) {
        streams.delete(id);
        send(frame(T.OPEN_FAIL, id, 'ETIMEDOUT'));
      }
      sock.destroy();
    });
    sock.on('error', (err) => {
      if (!connected) send(frame(T.OPEN_FAIL, id, err.code || 'Verbindung fehlgeschlagen'));
    });
    sock.on('close', () => {
      if (streams.get(id) === sock) {
        streams.delete(id);
        if (connected) send(frame(T.END, id));
      }
    });
  };

  ws.on('message', (buf, isBinary) => {
    if (!isBinary || buf.length < 5) return;
    const type = buf[0];
    const id = buf.readUInt32BE(1);
    const payload = buf.subarray(5);
    const sock = streams.get(id);
    switch (type) {
      case T.OPEN:
        if (!sock && !pending.has(id)) open(id, payload.toString('utf8'));
        break;
      case T.DATA:
        if (sock && !sock.write(payload)) send(frame(T.PAUSE, id));
        break;
      case T.END:
        pending.delete(id);
        if (sock) {
          streams.delete(id);
          sock.end();
          setTimeout(() => sock.destroy(), 5000).unref();
        }
        break;
      case T.PAUSE:
        if (sock) {
          sock.__remotePaused = true;
          sock.pause();
        }
        break;
      case T.RESUME:
        if (sock) {
          sock.__remotePaused = false;
          if (!paused) sock.resume();
        }
        break;
      default:
        break;
    }
  });

  let alive = true;
  ws.on('pong', () => (alive = true));
  const heartbeat = setInterval(() => {
    if (!alive) return ws.terminate();
    // Wurde der Schlüssel inzwischen gelöscht, endet auch der laufende Tunnel.
    if (!tokenStillValid(entry)) {
      log(`getrennt (Schlüssel gelöscht): ${entry.name}`);
      return ws.close(4001, 'token removed');
    }
    alive = false;
    ws.ping();
  }, 30000);

  ws.on('close', () => {
    clearInterval(heartbeat);
    for (const s of streams.values()) s.destroy();
    streams.clear();
    pending.clear();
    totalClients--;
    activePerToken.set(entry.name, Math.max(0, (activePerToken.get(entry.name) || 1) - 1));
    if (line) {
      deviceTunnels--;
      const left = (tunnelsPerLine.get(line) || 1) - 1;
      if (left > 0) tunnelsPerLine.set(line, left);
      else tunnelsPerLine.delete(line);
    }
    log(`getrennt: ${entry.name}, aktiv: ${totalClients}`);
  });
  ws.on('error', () => {});
}

// ------------------------------------------------------------- HTTP + Upgrade

const failed = new Map(); // IP -> { count, until }

function clientIp(req) {
  const peer = (req.socket.remoteAddress || '').replace(/^::ffff:/, '');
  if (!TRUST_PROXY && !(net.isIP(peer) && isPrivateIp(peer))) return peer;
  const given = String(req.headers[CLIENT_IP_HEADER] || '').trim();
  return net.isIP(given) ? given : peer;
}

const enrolled = new Map(); // IP -> { day, count }

function json(res, code, body) {
  res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}

function readBody(req, limit = 4096) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) {
        reject(new Error('zu groß'));
        req.destroy();
      } else chunks.push(c);
    });
    req.on('end', () => {
      try {
        resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {});
      } catch {
        reject(new Error('kein JSON'));
      }
    });
    req.on('error', reject);
  });
}

// Verwaltungsschlüssel prüfen – mit derselben Sperre nach Fehlversuchen wie beim Tunnel.
const adminFailed = new Map(); // IP -> { count, until, last } – eigener Zähler, unabhängig von den Tunnel-Anmeldungen

function adminAllowed(req, res) {
  const ip = clientIp(req);
  const now = Date.now();
  const f = adminFailed.get(ip);
  if (f && f.until > now) {
    json(res, 429, { error: 'locked' });
    return false;
  }
  const auth = String(req.headers.authorization || '');
  if (isAdminKey(auth.startsWith('Bearer ') ? auth.slice(7).trim() : '')) {
    adminFailed.delete(ip);
    return true;
  }
  // Fehlversuche zählen über zehn Minuten; nach dem fünften ist zehn Minuten Schluss.
  const count = (f && now - f.last < 10 * 60 * 1000 ? f.count : 0) + 1;
  adminFailed.set(ip, { count, last: now, until: count >= 5 ? now + 10 * 60 * 1000 : 0 });
  if (adminFailed.size > 20000) adminFailed.delete(adminFailed.keys().next().value);
  log(`abgewiesen: falscher Verwaltungsschlüssel von ${ip}`);
  json(res, 401, { error: 'auth' });
  return false;
}

// Für die Grenzen je Anschluss zählt bei IPv6 das Netz (/64), nicht die einzelne Adresse – ein Anschluss hat davon
// beliebig viele.
function lineOf(ip) {
  if (net.isIP(ip) !== 6) return ip;
  const [head, tail = ''] = ip.toLowerCase().split('::');
  const first = head ? head.split(':') : [];
  const last = tail ? tail.split(':') : [];
  const groups = ip.includes('::') ? [...first, ...Array(Math.max(0, 8 - first.length - last.length)).fill('0'), ...last] : first;
  return groups.slice(0, 4).map((g) => g.replace(/^0+(?=.)/, '')).join(':') + '::/64';
}

async function handleHttp(req, res) {
  const route = String(req.url || '').split('?')[0];
  if (route === '/' || route === '/health') {
    return json(res, 200, { service: 'cubiq-vpn', name: NAME, location: LOCATION, version: VERSION, ok: true, public: PUBLIC_ACCESS });
  }

  // Verzeichnis: welche Server sind für alle Browser gedacht?
  if (route === '/servers' && req.method === 'GET') return json(res, 200, { servers: directory() });
  if (route === '/servers' && (req.method === 'POST' || req.method === 'DELETE')) {
    if (!adminAllowed(req, res)) return undefined;
    const body = await readBody(req);
    const url = validServerUrl(body.url);
    if (!url) return json(res, 400, { error: 'bad-url' });
    let list = listedServers().filter((x) => validServerUrl(x.url) !== url);
    if (req.method === 'POST') {
      if (list.length >= 49) return json(res, 400, { error: 'full' });
      list.push({ name: cleanText(body.name, 60), url, location: cleanText(body.location, 60), added: new Date().toISOString() });
    }
    writeJson(SERVERS_FILE, list);
    log(`Verzeichnis: ${req.method === 'POST' ? 'eingetragen' : 'entfernt'} ${url}`);
    return json(res, 200, { ok: true, servers: directory() });
  }
  // Partner: lesen darf jeder Browser (mit „have“ nur, wenn sich etwas geändert hat), ändern nur die Verwaltung.
  if (route === '/partners' && req.method === 'GET') {
    const { version, text } = partnersData();
    const have = /[?&]have=([0-9a-f]{16})(&|$)/.exec(String(req.url || ''));
    if (have && have[1] === version) return json(res, 200, { version, unchanged: true });
    // Die volle Liste kann groß sein (Bilder). Damit niemand den Server mit vielen halb abgeholten Antworten
    // zustopft: nur begrenzt viele gleichzeitig, und wer die Antwort nicht abholt, wird getrennt.
    if (partnersInFlight >= MAX_PARTNERS_IN_FLIGHT) return json(res, 503, { error: 'busy' });
    partnersInFlight++;
    const socket = req.socket;
    const stall = () => socket.destroy();
    socket.setTimeout(20000, stall);
    res.on('close', () => {
      partnersInFlight--;
      socket.setTimeout(0);
      socket.removeListener('timeout', stall);
    });
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Content-Length': text.length });
    return res.end(text);
  }
  if (route === '/partners' && req.method === 'PUT') {
    if (!adminAllowed(req, res)) return undefined;
    const body = await readBody(req, 3 * 1024 * 1024);
    const next = { partners: cleanPartners(body.partners), popupEveryHours: Math.min(720, Math.max(1, Number(body.popupEveryHours) || 24)) };
    writeJson(PARTNERS_FILE, next);
    partnersCache = null;
    log(`Partner: ${next.partners.length} veröffentlicht`);
    return json(res, 200, { ok: true, version: partnersData().version, count: next.partners.length });
  }
  // Verwaltungsschlüssel prüfen (für den Admin-Bereich des Browsers)
  if (route === '/admin' && req.method === 'GET') {
    if (!adminAllowed(req, res)) return undefined;
    return json(res, 200, { ok: true, public: PUBLIC_ACCESS, devices: devices.size, clients: totalClients, servers: directory() });
  }

  // Selbstanmeldung: Der Browser holt sich einen eigenen Geräteschlüssel.
  if (route === '/enroll' && req.method === 'POST') {
    if (!PUBLIC_ACCESS) return json(res, 403, { error: 'closed' });
    // Nur, was ein Cubiq Browser schickt: JSON und keine Herkunfts-Kopfzeile. Eine fremde Webseite kann so keine
    // Anmeldungen im Namen ihrer Besucher auslösen (für JSON müsste sie erst fragen, und darauf antwortet der Server nicht).
    if (req.headers.origin || !/^application\/json\b/i.test(String(req.headers['content-type'] || ''))) return json(res, 415, { error: 'bad-request' });
    const ip = clientIp(req);
    const line = lineOf(ip);
    const e = enrolled.get(line);
    const day = today();
    if (e && e.day === day && e.count >= ENROLL_PER_IP) return json(res, 429, { error: 'rate' });
    if (devices.size >= MAX_DEVICES) pruneDevices();
    if (devices.size >= MAX_DEVICES) return json(res, 503, { error: 'full' });
    enrolled.set(line, { day, count: e && e.day === day ? e.count + 1 : 1 });
    if (enrolled.size > 50000) enrolled.delete(enrolled.keys().next().value);
    const token = 'cvpd_' + crypto.randomBytes(24).toString('base64url');
    devices.set(sha(token), { created: day, seen: day, used: false });
    devicesDirty = true;
    saveDevices();
    log(`neues Gerät angemeldet (${ip}), Geräte: ${devices.size}`);
    return json(res, 200, { token, name: NAME, location: LOCATION });
  }

  res.writeHead(404, { 'Content-Type': 'text/plain' });
  return res.end('Not found');
}

const server = http.createServer((req, res) => {
  handleHttp(req, res).catch(() => {
    if (!res.headersSent) json(res, 400, { error: 'bad-request' });
  });
});

const wss = new WebSocketServer({ noServer: true, perMessageDeflate: false, maxPayload: 2 * 1024 * 1024 });

server.on('upgrade', (req, socket, head) => {
  // Bricht die Gegenseite mitten in einer Ablehnung ab, darf das den Server nicht beenden.
  socket.on('error', () => {});
  const reject = (code, text) => {
    socket.end(`HTTP/1.1 ${code} ${text}\r\nContent-Length: 0\r\nConnection: close\r\n\r\n`);
  };
  // Pfad ohne URL-Parser prüfen – kaputte Adressen (z. B. „//[“) würden ihn zum Absturz bringen.
  if (String(req.url || '').split('?')[0] !== '/tunnel') return reject(404, 'Not Found');

  const ip = clientIp(req);
  const auth = String(req.headers.authorization || '');
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  const entry = findToken(token);
  if (!entry) {
    // Sperre nach Fehlversuchen: trifft nur Anfragen mit falschem Schlüssel – wer den richtigen hat, kommt immer durch.
    const f = failed.get(ip);
    if (f && f.until > Date.now()) return reject(429, 'Too Many Requests');
    const count = (f?.count || 0) + 1;
    failed.set(ip, { count, until: count >= 5 ? Date.now() + 10 * 60 * 1000 : 0 });
    if (failed.size > 20000) failed.delete(failed.keys().next().value);
    log(`abgewiesen: falscher Schlüssel von ${ip}`);
    return reject(401, 'Unauthorized');
  }
  failed.delete(ip);
  if ((activePerToken.get(entry.name) || 0) >= (entry.device ? MAX_CLIENTS_PER_DEVICE : MAX_CLIENTS_PER_TOKEN)) return reject(429, 'Too Many Requests');
  if (entry.device) {
    // Grenzen des offenen Betriebs gelten nur für Geräteschlüssel – wer einen eigenen Zugangsschlüssel hat (der
    // Betreiber), kommt auch dann hinein, wenn der Server voll ist.
    if (deviceTunnels >= MAX_TUNNELS) return reject(503, 'Service Unavailable');
    if ((tunnelsPerLine.get(lineOf(ip)) || 0) >= MAX_TUNNELS_PER_IP) return reject(429, 'Too Many Requests');
    const d = devices.get(entry.hash);
    if (d && (d.seen !== today() || !d.used)) {
      d.seen = today();
      d.used = true;
      devicesDirty = true;
    }
  }

  wss.handleUpgrade(req, socket, head, (ws) => handleTunnel(ws, entry, ip));
});

wss.on('headers', (headers) => {
  headers.push(`X-Cubiq-Name: ${encodeURIComponent(NAME)}`);
  if (LOCATION) headers.push(`X-Cubiq-Location: ${encodeURIComponent(LOCATION)}`);
});

// Geräteliste: regelmäßig sichern, alte Schlüssel verfallen lassen.
loadDevices();
setInterval(saveDevices, 60000).unref();
setInterval(() => {
  pruneDevices();
  const day = today();
  for (const [ip, e] of enrolled) if (e.day !== day) enrolled.delete(ip);
  const now = Date.now();
  for (const [ip, f] of adminFailed) if (f.until < now && now - f.last > 10 * 60 * 1000) adminFailed.delete(ip);
}, 3600000).unref();

setInterval(() => {
  const now = Date.now();
  for (const [ip, f] of failed) if (f.until < now && f.count < 5) failed.delete(ip);
  for (const [ip, f] of failed) if (f.until && f.until < now) failed.delete(ip);
}, 60000).unref();

server.listen(PORT, HOST, () => {
  const n = readTokens().length + envTokens().length;
  log(`Cubiq VPN ${VERSION} läuft auf ${HOST}:${PORT} – ${n} Zugangsschlüssel${n || PUBLIC_ACCESS ? '' : ' (noch keiner! node server.mjs token add <Name>)'}`);
  if (PUBLIC_ACCESS) log(`Öffentlicher Betrieb: Browser melden sich selbst an (${devices.size} Geräte bekannt, höchstens ${MAX_DEVICES}).`);
});

// Netz unter dem Seil: Ein unerwarteter Fehler in einer einzelnen Verbindung beendet nicht alle Tunnel.
process.on('uncaughtException', (err) => log('Unerwarteter Fehler:', err && err.message));
process.on('unhandledRejection', (err) => log('Unerwarteter Fehler:', err && err.message));

for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => {
    log('fährt herunter …');
    saveDevices();
    for (const ws of wss.clients) ws.terminate();
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 3000).unref();
  });
}
