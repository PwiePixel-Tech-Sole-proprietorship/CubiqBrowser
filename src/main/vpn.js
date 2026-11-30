'use strict';
// Cubiq VPN (Client): Der Browser schickt seinen gesamten Verkehr an einen kleinen Proxy auf 127.0.0.1. Der packt jede
// Verbindung in einen verschlüsselten WebSocket-Tunnel (wss://) zum eigenen Cubiq-VPN-Server, und der Server baut die
// Verbindung zur Zielseite auf. Webseiten sehen dadurch die IP des Servers, nicht die eigene. Auch DNS läuft über den
// Server (der Browser löst Namen im Proxy-Modus nicht selbst auf). Fällt der Tunnel aus, gehen keine Anfragen am Tunnel
// vorbei („Kill-Switch“): sie schlagen fehl, bis der Tunnel wieder steht.
//
// Protokoll (ein Tunnel, viele Verbindungen): binäre Nachrichten [Typ 1 Byte][Kanal 4 Byte][Daten].

const net = require('node:net');
const crypto = require('node:crypto');
const { EventEmitter } = require('node:events');
const WebSocket = require('ws');

const T = { OPEN: 1, OPEN_OK: 2, OPEN_FAIL: 3, DATA: 4, END: 5, PAUSE: 6, RESUME: 7 };
const HIGH_WATER = 4 * 1024 * 1024; // ab so viel ungesendeten Daten im Tunnel pausieren die Quellen
const MAX_HEAD = 64 * 1024;

// Name und Standort schickt der Server URI-kodiert in Kopfzeilen. Fremde Server können dort alles hineinschreiben –
// deshalb abgesichert dekodieren und kürzen.
function decodeHeader(value) {
  if (!value) return null;
  let text = String(value);
  try {
    text = decodeURIComponent(text);
  } catch {
    /* so lassen */
  }
  return text.replace(/[\u0000-\u001f]/g, '').slice(0, 80) || null;
}

function frame(type, id, payload) {
  const body = payload ? (Buffer.isBuffer(payload) ? payload : Buffer.from(payload)) : Buffer.alloc(0);
  const buf = Buffer.allocUnsafe(5 + body.length);
  buf[0] = type;
  buf.writeUInt32BE(id, 1);
  body.copy(buf, 5);
  return buf;
}

class Vpn extends EventEmitter {
  constructor() {
    super();
    this.state = 'off'; // off | connecting | connected | error
    this.error = null;
    this.server = null; // { url, token, name }
    this.ws = null;
    this.streams = new Map(); // id -> { socket, onOpen }
    this.nextId = 1;
    this.relay = null;
    this.port = 0;
    this.auth = { user: 'cubiq', pass: crypto.randomBytes(18).toString('base64url') };
    this.stats = { up: 0, down: 0, since: 0, latency: null };
    this.hello = null;
    this.retry = 0;
    this.retryTimer = null;
    this.pingTimer = null;
    this.paused = false;
    this.failures = new Map(); // Host -> { reason, time } – damit die Fehlerseite sagen kann, woran es lag
  }

  // Grund merken, warum ein Ziel über den Tunnel nicht erreichbar war.
  noteFailure(target, message) {
    const host = String(target).replace(/:\d+$/, '').replace(/^\[|\]$/g, '').toLowerCase();
    let reason = 'failed';
    if (message === 'down') reason = 'down';
    else if (/Name nicht gefunden|ENOTFOUND|EAI_AGAIN/i.test(message)) reason = 'dns';
    else if (/Ziel gesperrt/i.test(message)) reason = 'blocked';
    else if (/Port gesperrt/i.test(message)) reason = 'port';
    else if (/ECONNREFUSED/i.test(message)) reason = 'refused';
    else if (/ETIMEDOUT|EHOSTUNREACH|ENETUNREACH/i.test(message)) reason = 'timeout';
    this.failures.delete(host);
    this.failures.set(host, { reason, time: Date.now() });
    if (this.failures.size > 100) this.failures.delete(this.failures.keys().next().value);
  }

  failureFor(host) {
    const f = this.failures.get(String(host).toLowerCase());
    return f && Date.now() - f.time < 15000 ? f.reason : null;
  }

  // Antwort an den Browser, wenn ein Ziel nicht erreichbar ist. Bei https (CONNECT) versteht er die Statuszeile als
  // Tunnel-Fehler; bei http würde er die Antwort als (leere) Seite anzeigen – dort deshalb die Verbindung schließen.
  refuse(socket, plain, status) {
    if (plain) socket.destroy();
    else socket.end(`HTTP/1.1 ${status}\r\nContent-Length: 0\r\n\r\n`);
  }

  status() {
    return {
      state: this.state,
      error: this.error,
      server: this.server ? { name: this.server.name, url: this.server.url, id: this.server.id } : null,
      hello: this.hello,
      stats: { ...this.stats, streams: this.streams.size },
      port: this.port,
    };
  }

  setState(state, error = null) {
    this.state = state;
    this.error = error;
    this.emit('status', this.status());
  }

  // ----------------------------------------------------------- Lokaler Proxy (nur 127.0.0.1, mit Zufalls-Passwort)

  async startRelay() {
    if (this.relay) return this.port;
    this.relay = net.createServer((socket) => this.handleLocal(socket));
    this.relay.on('error', (err) => console.error('[vpn] Relay-Fehler:', err.message));
    await new Promise((resolve) => this.relay.listen(0, '127.0.0.1', resolve));
    this.port = this.relay.address().port;
    return this.port;
  }

  handleLocal(socket) {
    socket.setNoDelay(true);
    let head = Buffer.alloc(0);
    const onData = (chunk) => {
      head = Buffer.concat([head, chunk]);
      const end = head.indexOf('\r\n\r\n');
      if (end < 0) {
        if (head.length > MAX_HEAD) socket.destroy();
        return;
      }
      socket.off('data', onData);
      socket.pause();
      this.handleRequest(socket, head.subarray(0, end).toString('latin1'), head.subarray(end + 4));
    };
    socket.on('data', onData);
    socket.on('error', () => {});
  }

  handleRequest(socket, headText, rest) {
    const lines = headText.split('\r\n');
    const [method, target, version] = lines[0].split(' ');
    const headers = lines.slice(1);
    const authLine = headers.find((l) => /^proxy-authorization:/i.test(l));
    const expected = 'Basic ' + Buffer.from(`${this.auth.user}:${this.auth.pass}`).toString('base64');
    const given = authLine ? authLine.slice(authLine.indexOf(':') + 1).trim() : '';
    if (!given || given.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(given), Buffer.from(expected))) {
      socket.end('HTTP/1.1 407 Proxy Authentication Required\r\nProxy-Authenticate: Basic realm="Cubiq VPN"\r\nContent-Length: 0\r\n\r\n');
      return;
    }

    if (method === 'CONNECT') {
      this.openStream(target, socket, false, () => {
        socket.write(`${version || 'HTTP/1.1'} 200 Connection Established\r\n\r\n`);
        if (rest.length) this.sendData(socket.__cubiqId, rest);
      });
      return;
    }

    // Unverschlüsseltes http://: Anfrage auf die normale Form umschreiben und durch den Tunnel schicken.
    let url;
    try {
      url = new URL(target);
    } catch {
      socket.end('HTTP/1.1 400 Bad Request\r\nContent-Length: 0\r\n\r\n');
      return;
    }
    if (url.protocol !== 'http:') {
      socket.end('HTTP/1.1 400 Bad Request\r\nContent-Length: 0\r\n\r\n');
      return;
    }
    const kept = headers.filter((l) => !/^(proxy-[a-z-]+|connection|keep-alive):/i.test(l));
    const newHead = [`${method} ${url.pathname}${url.search} ${version || 'HTTP/1.1'}`, ...kept, 'Connection: close', '', ''].join('\r\n');
    const port = url.port || '80';
    // Länge des Anfrage-Körpers merken: Was danach noch auf dieser Verbindung kommt, ist eine neue Anfrage des
    // Browsers in Proxy-Form (mit dem Passwort des lokalen Proxys) – die darf nie roh zur Zielseite.
    const lengthLine = headers.find((l) => /^content-length:/i.test(l));
    socket.__cubiqBody = {
      chunked: headers.some((l) => /^transfer-encoding:.*chunked/i.test(l)),
      remaining: Math.max(0, (lengthLine ? Number(lengthLine.split(':')[1]) || 0 : 0) - rest.length),
    };
    this.openStream(`${url.hostname}:${port}`, socket, true, () => {
      this.sendData(socket.__cubiqId, Buffer.concat([Buffer.from(newHead, 'latin1'), rest]));
    });
  }

  openStream(target, socket, plain, onOpen) {
    if (this.state !== 'connected' || !this.ws || this.ws.readyState !== WebSocket.OPEN) {
      this.noteFailure(target, 'down');
      this.refuse(socket, plain, '503 Cubiq VPN nicht verbunden');
      return;
    }
    if (!/^[^\s:]+:\d{1,5}$|^\[[0-9a-f:.]+\]:\d{1,5}$/i.test(target)) {
      socket.end('HTTP/1.1 400 Bad Request\r\nContent-Length: 0\r\n\r\n');
      return;
    }
    const id = this.nextId++;
    if (this.nextId > 0xfffffff0) this.nextId = 1;
    socket.__cubiqId = id;
    this.streams.set(id, { socket, onOpen, open: false, target, plain });
    this.ws.send(frame(T.OPEN, id, target));

    socket.on('data', (chunk) => {
      const body = plain ? socket.__cubiqBody : null;
      if (body && body.chunked) {
        if (/^[A-Z]+ http:\/\//.test(chunk.subarray(0, 24).toString('latin1'))) return socket.destroy();
      } else if (body) {
        // Körper vollständig übertragen: Verbindung beenden, der Browser stellt die nächste Anfrage neu.
        if (body.remaining <= 0) return socket.destroy();
        if (chunk.length > body.remaining) {
          this.sendData(id, chunk.subarray(0, body.remaining));
          body.remaining = 0;
          return socket.destroy();
        }
        body.remaining -= chunk.length;
      }
      this.sendData(id, chunk);
    });
    socket.on('drain', () => this.ws?.readyState === WebSocket.OPEN && this.ws.send(frame(T.RESUME, id)));
    const close = () => {
      if (!this.streams.has(id)) return;
      this.streams.delete(id);
      if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(frame(T.END, id));
    };
    socket.on('close', close);
    socket.on('end', close);
  }

  sendData(id, chunk) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.stats.up += chunk.length;
    this.ws.send(frame(T.DATA, id, chunk));
    if (!this.paused && this.ws.bufferedAmount > HIGH_WATER) this.pauseAll();
  }

  pauseAll() {
    this.paused = true;
    for (const s of this.streams.values()) s.socket.pause();
    const check = setInterval(() => {
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN || this.ws.bufferedAmount < HIGH_WATER / 4) {
        clearInterval(check);
        this.paused = false;
        for (const s of this.streams.values()) if (s.open) s.socket.resume();
      }
    }, 25);
  }

  onMessage(buf) {
    if (!Buffer.isBuffer(buf) || buf.length < 5) return;
    const type = buf[0];
    const id = buf.readUInt32BE(1);
    const s = this.streams.get(id);
    if (!s) return;
    const payload = buf.subarray(5);
    switch (type) {
      case T.OPEN_OK:
        s.open = true;
        s.onOpen();
        if (!this.paused) s.socket.resume();
        break;
      case T.OPEN_FAIL: {
        this.streams.delete(id);
        const message = payload.toString('utf8');
        this.noteFailure(s.target, message);
        this.refuse(s.socket, s.plain, `502 ${message.replace(/[^\x20-\x7e]/g, '').slice(0, 80) || 'Ziel nicht erreichbar'}`);
        break;
      }
      case T.DATA:
        this.stats.down += payload.length;
        if (!s.socket.write(payload) && this.ws?.readyState === WebSocket.OPEN) this.ws.send(frame(T.PAUSE, id));
        break;
      case T.END:
        this.streams.delete(id);
        s.socket.end();
        break;
      case T.PAUSE:
        s.socket.pause();
        break;
      case T.RESUME:
        if (!this.paused) s.socket.resume();
        break;
      default:
        break;
    }
  }

  // ----------------------------------------------------------- Tunnel zum Server

  async connect(server) {
    this.disconnect(true);
    this.server = server;
    this.retry = 0;
    await this.startRelay();
    this.open();
  }

  open() {
    if (!this.server) return;
    clearTimeout(this.retryTimer);
    this.setState('connecting');
    let url;
    try {
      url = new URL(this.server.url);
      if (!/^wss?:$/.test(url.protocol)) {
        url.protocol = url.protocol === 'http:' ? 'ws:' : 'wss:';
      }
      if (url.pathname === '/' || !url.pathname) url.pathname = '/tunnel';
    } catch {
      this.setState('error', 'bad-url');
      return;
    }
    const ws = new WebSocket(url.toString(), {
      headers: { Authorization: `Bearer ${this.server.token}`, 'User-Agent': 'CubiqBrowser-VPN/1.0' },
      perMessageDeflate: false,
      handshakeTimeout: 12000,
      maxPayload: 2 * 1024 * 1024,
    });
    this.ws = ws;
    ws.binaryType = 'nodebuffer';
    let lastPing = 0;

    ws.on('upgrade', (res) => {
      this.hello = { location: decodeHeader(res.headers['x-cubiq-location']), name: decodeHeader(res.headers['x-cubiq-name']) };
    });
    ws.on('open', () => {
      this.retry = 0;
      this.stats = { up: 0, down: 0, since: Date.now(), latency: null };
      this.setState('connected');
      this.pingTimer = setInterval(() => {
        if (ws.readyState !== WebSocket.OPEN) return;
        if (lastPing && Date.now() - lastPing > 45000) {
          ws.terminate();
          return;
        }
        if (!lastPing) {
          lastPing = Date.now();
          ws.ping();
        }
      }, 10000);
      lastPing = Date.now();
      ws.ping();
    });
    ws.on('pong', () => {
      if (lastPing) this.stats.latency = Date.now() - lastPing;
      lastPing = 0;
      this.emit('status', this.status());
    });
    ws.on('message', (msg, isBinary) => {
      if (isBinary) this.onMessage(msg);
      else {
        try {
          const info = JSON.parse(msg.toString());
          if (info.type === 'hello') {
            const clean = (v) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f]/g, '').slice(0, 80) : null);
            this.hello = { location: clean(info.location) || this.hello?.location || null, name: clean(info.name) || this.hello?.name || null, version: clean(info.version) };
            this.emit('status', this.status());
          }
        } catch {
          /* ignorieren */
        }
      }
    });
    ws.on('unexpected-response', (req, res) => {
      if (this.ws === ws) this.lastHttp = res.statusCode;
      ws.terminate();
    });
    ws.on('error', (err) => {
      if (this.ws === ws) this.lastError = err.code || err.message;
    });
    ws.on('close', () => {
      clearInterval(this.pingTimer);
      if (this.ws !== ws) return;
      this.ws = null;
      for (const s of this.streams.values()) {
        if (!s.open) this.noteFailure(s.target, 'down');
        s.socket.destroy();
      }
      this.streams.clear();
      if (!this.server) return;
      if (this.lastHttp === 401 || this.lastHttp === 403) {
        this.lastHttp = null;
        this.lastError = null;
        this.setState('error', 'auth');
        return; // falscher Schlüssel – nicht endlos neu versuchen
      }
      const reason = this.lastHttp ? `http-${this.lastHttp}` : this.lastError || 'closed';
      this.lastHttp = null;
      this.lastError = null;
      this.retry++;
      const delay = Math.min(30000, 1000 * 2 ** Math.min(this.retry - 1, 5));
      this.setState('error', reason);
      this.retryTimer = setTimeout(() => this.open(), delay);
    });
  }

  disconnect(silent = false) {
    clearTimeout(this.retryTimer);
    clearInterval(this.pingTimer);
    const ws = this.ws;
    this.ws = null;
    this.server = null;
    this.hello = null;
    this.lastHttp = null;
    this.lastError = null;
    for (const s of this.streams.values()) s.socket.destroy();
    this.streams.clear();
    if (ws) ws.terminate();
    if (!silent) this.setState('off');
  }

  // Einmal-Test aus den Einstellungen: baut nur die Verbindung auf und meldet Name/Standort des Servers.
  static test(server) {
    return new Promise((resolve) => {
      let url;
      try {
        url = new URL(server.url);
        if (!/^wss?:$/.test(url.protocol)) url.protocol = url.protocol === 'http:' ? 'ws:' : 'wss:';
        if (url.pathname === '/' || !url.pathname) url.pathname = '/tunnel';
      } catch {
        resolve({ ok: false, error: 'bad-url' });
        return;
      }
      const started = Date.now();
      const ws = new WebSocket(url.toString(), {
        headers: { Authorization: `Bearer ${server.token}`, 'User-Agent': 'CubiqBrowser-VPN/1.0' },
        handshakeTimeout: 10000,
      });
      let hello = {};
      const done = (result) => {
        try {
          ws.terminate();
        } catch {
          /* egal */
        }
        resolve(result);
      };
      ws.on('upgrade', (res) => {
        hello = { location: decodeHeader(res.headers['x-cubiq-location']), name: decodeHeader(res.headers['x-cubiq-name']) };
      });
      ws.on('open', () => done({ ok: true, latency: Date.now() - started, ...hello }));
      ws.on('unexpected-response', (req, res) =>
        done({ ok: false, error: res.statusCode === 401 || res.statusCode === 403 ? 'auth' : `http-${res.statusCode}` }),
      );
      ws.on('error', (err) => done({ ok: false, error: err.code || err.message }));
    });
  }
}

module.exports = new Vpn();
module.exports.Vpn = Vpn;
