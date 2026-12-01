'use strict';
// Cubiq VPN für alle: das Server-Verzeichnis und die Selbstanmeldung.
//
// Ein Admin trägt einen VPN-Server einmal im Verzeichnis ein (Admin-Bereich). Jeder Cubiq Browser fragt das
// Verzeichnis ab, zeigt die Server im VPN-Menü und holt sich beim ersten Verbinden einen eigenen Geräteschlüssel
// (POST /enroll am jeweiligen Server). Nichts davon hält den Browser auf: Ist das Verzeichnis nicht erreichbar,
// bleibt alles, wie es ist – der Browser funktioniert ohne VPN ganz normal.
//
// Die Abrufe gehen direkt an die Cubiq-VPN-Server (wie der Tunnel selbst), nicht über Webseiten-Sitzungen.

const http = require('node:http');
const https = require('node:https');
const pkg = require('../../package.json');

const isLocal = (host) => host === 'localhost' || host === '127.0.0.1' || host === '[::1]';

// Adresse des Verzeichnisses: beim Bauen in package.json festgelegt („cubiq.vpnDirectory“); für eigene Tests lässt
// sie sich mit der Umgebungsvariablen CUBIQ_VPN_DIRECTORY übersteuern. Leer = kein Verzeichnis.
function base() {
  const raw = String(process.env.CUBIQ_VPN_DIRECTORY || (pkg.cubiq && pkg.cubiq.vpnDirectory) || '').trim();
  if (!raw) return '';
  try {
    const u = new URL(/^[a-z]+:\/\//i.test(raw) ? raw : `https://${raw}`);
    if (u.protocol !== 'https:' && !(u.protocol === 'http:' && isLocal(u.hostname))) return '';
    return `${u.protocol}//${u.host}`;
  } catch {
    return '';
  }
}

// Aus der Tunnel-Adresse (wss://rechner/tunnel) die Web-Adresse desselben Servers (https://rechner).
function httpBase(serverUrl) {
  const u = new URL(serverUrl);
  const secure = u.protocol === 'wss:' || u.protocol === 'https:';
  if (!secure && !isLocal(u.hostname)) throw new Error('insecure');
  return `${secure ? 'https:' : 'http:'}//${u.host}`;
}

function request(method, url, { body, key, timeout = 8000, max = 256 * 1024 } = {}) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const lib = u.protocol === 'https:' ? https : http;
    const payload = body ? Buffer.from(JSON.stringify(body)) : null;
    const headers = { Accept: 'application/json', 'User-Agent': 'CubiqBrowser-VPN/1.0' };
    if (payload) {
      headers['Content-Type'] = 'application/json';
      headers['Content-Length'] = payload.length;
    }
    if (key) headers.Authorization = `Bearer ${key}`;
    const req = lib.request(u, { method, headers, timeout }, (res) => {
      const chunks = [];
      let size = 0;
      res.on('data', (c) => {
        size += c.length;
        if (size > max) req.destroy(new Error('too-large'));
        else chunks.push(c);
      });
      res.on('end', () => {
        let json = null;
        try {
          json = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        } catch {
          /* keine JSON-Antwort */
        }
        if (res.statusCode >= 200 && res.statusCode < 300 && json) return resolve(json);
        const err = new Error((json && json.error) || `http-${res.statusCode}`);
        err.status = res.statusCode;
        reject(err);
      });
      res.on('error', reject);
    });
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', (err) => reject(err.code ? Object.assign(new Error(err.code), { code: err.code }) : err));
    req.end(payload || undefined);
  });
}

const clean = (value, max) => String(value || '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);

function cleanList(list) {
  const out = [];
  for (const x of Array.isArray(list) ? list : []) {
    if (!x || typeof x.url !== 'string') continue;
    let u;
    try {
      u = new URL(x.url);
    } catch {
      continue;
    }
    if (u.protocol !== 'wss:' && !(u.protocol === 'ws:' && isLocal(u.hostname))) continue;
    const url = u.toString().replace(/\/$/, '');
    if (out.some((o) => o.url === url)) continue;
    out.push({ url, name: clean(x.name, 60) || u.hostname, location: clean(x.location, 60) });
    if (out.length >= 50) break;
  }
  return out;
}

// Öffentliche Abrufe (Server-Liste) gehen bei eingeschaltetem VPN durch den Tunnel: Der Browser gibt dafür seinen
// eigenen Abruf mit („reader“ liefert den Text einer Adresse oder null, wenn direkt abgerufen werden soll).
let reader = () => null;

async function publicGet(url, options) {
  const viaTunnel = reader(url, options || {});
  if (viaTunnel) return JSON.parse(await viaTunnel);
  return request('GET', url, options);
}

// Die Server, die für alle Nutzer gedacht sind.
async function list() {
  const b = base();
  if (!b) throw new Error('no-directory');
  const res = await publicGet(`${b}/servers`);
  // Nur eine echte Liste zählt – eine Wartungsseite oder halbe Antwort darf die bekannten Server nicht löschen.
  if (!res || !Array.isArray(res.servers)) throw new Error('bad-answer');
  return cleanList(res.servers);
}

// Eigenen Geräteschlüssel für einen Server holen.
async function enroll(serverUrl) {
  const res = await request('POST', `${httpBase(serverUrl)}/enroll`, { body: {} });
  // Der Schlüssel wandert in eine Kopfzeile – nur Zeichen, die dort sicher sind.
  if (!res || typeof res.token !== 'string' || !/^[A-Za-z0-9_.~-]{16,200}$/.test(res.token)) throw new Error('enroll-failed');
  return res.token;
}

// Läuft unter der Adresse ein Cubiq-VPN-Server, und nimmt er Selbstanmeldungen an?
async function health(serverUrl) {
  const res = await request('GET', `${httpBase(serverUrl)}/health`);
  return { ok: res.service === 'cubiq-vpn', public: res.public === true, name: clean(res.name, 60), location: clean(res.location, 60) };
}

// Verwaltung (Admin-Bereich, mit Verwaltungsschlüssel)
async function adminInfo(key) {
  const res = await request('GET', `${base()}/admin`, { key });
  return { public: res.public === true, devices: Number(res.devices) || 0, clients: Number(res.clients) || 0, servers: cleanList(res.servers) };
}

async function adminAdd(key, server) {
  const res = await request('POST', `${base()}/servers`, { key, body: { url: server.url, name: server.name, location: server.location } });
  return cleanList(res.servers);
}

async function adminRemove(key, url) {
  const res = await request('DELETE', `${base()}/servers`, { key, body: { url } });
  return cleanList(res.servers);
}

// Partner: Liste für alle Browser holen („have“ = Stand, den der Browser schon hat) bzw. als Verwaltung veröffentlichen.
function partnersGet(have) {
  const b = base();
  if (!b) return Promise.reject(new Error('no-directory'));
  const query = /^[0-9a-f]{16}$/.test(String(have || '')) ? `?have=${have}` : '';
  return publicGet(`${b}/partners${query}`, { max: 5 * 1024 * 1024, timeout: 15000 });
}

function partnersPut(key, payload) {
  return request('PUT', `${base()}/partners`, { key, body: payload, timeout: 20000 });
}

module.exports = { setReader: (fn) => (reader = fn), base, list, enroll, health, adminInfo, adminAdd, adminRemove, partnersGet, partnersPut };
