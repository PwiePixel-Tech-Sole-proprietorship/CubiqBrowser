'use strict';
// 2-Faktor-Codes (TOTP nach RFC 6238) und das Erkennen des Einrichtungs-QR-Codes auf einer Seite.

const crypto = require('node:crypto');
const jsQR = require('jsqr');

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function base32Decode(text) {
  const clean = String(text || '').toUpperCase().replace(/[\s=-]/g, '');
  if (!clean || /[^A-Z2-7]/.test(clean)) throw new Error('bad-secret');
  let bits = 0;
  let value = 0;
  const out = [];
  for (const ch of clean) {
    value = (value << 5) | ALPHABET.indexOf(ch);
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      out.push((value >>> bits) & 0xff);
    }
  }
  if (!out.length) throw new Error('bad-secret');
  return Buffer.from(out);
}

// Einrichtungs-Adresse („otpauth://totp/Anbieter:konto?secret=…“) oder ein bloßes Geheimnis verstehen.
function parse(input) {
  const text = String(input || '').trim();
  if (/^otpauth:\/\//i.test(text)) {
    let url;
    try {
      url = new URL(text);
    } catch {
      throw new Error('bad-secret');
    }
    if (url.hostname.toLowerCase() !== 'totp') throw new Error('not-totp');
    const label = decodeURIComponent(url.pathname.replace(/^\/+/, ''));
    const secret = (url.searchParams.get('secret') || '').toUpperCase().replace(/[\s=-]/g, '');
    base32Decode(secret);
    const algorithm = (url.searchParams.get('algorithm') || 'SHA1').toUpperCase().replace('-', '');
    const digits = Number(url.searchParams.get('digits') || 6);
    const period = Number(url.searchParams.get('period') || 30);
    return {
      secret,
      issuer: (url.searchParams.get('issuer') || (label.includes(':') ? label.split(':')[0] : '')).trim().slice(0, 80),
      account: (label.includes(':') ? label.split(':').slice(1).join(':') : label).trim().slice(0, 120),
      algorithm: ['SHA1', 'SHA256', 'SHA512'].includes(algorithm) ? algorithm : 'SHA1',
      digits: digits === 8 ? 8 : 6,
      period: period >= 10 && period <= 120 ? Math.round(period) : 30,
    };
  }
  const secret = text.toUpperCase().replace(/[\s=-]/g, '');
  if (secret.length < 16) throw new Error('bad-secret');
  base32Decode(secret);
  return { secret, issuer: '', account: '', algorithm: 'SHA1', digits: 6, period: 30 };
}

function code(params, now = Date.now()) {
  const period = params.period || 30;
  const counter = Math.floor(now / 1000 / period);
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(counter));
  const algo = { SHA1: 'sha1', SHA256: 'sha256', SHA512: 'sha512' }[params.algorithm] || 'sha1';
  const mac = crypto.createHmac(algo, base32Decode(params.secret)).update(msg).digest();
  const offset = mac[mac.length - 1] & 0x0f;
  const bin = ((mac[offset] & 0x7f) << 24) | (mac[offset + 1] << 16) | (mac[offset + 2] << 8) | mac[offset + 3];
  const digits = params.digits || 6;
  return {
    code: String(bin % 10 ** digits).padStart(digits, '0'),
    remaining: period - (Math.floor(now / 1000) % period),
    period,
  };
}

// Zurück zur Einrichtungs-Adresse (für die Ausfuhr – andere Programme lesen sie ein).
function toUri(params) {
  const label = encodeURIComponent(params.issuer ? `${params.issuer}:${params.account || ''}` : params.account || 'Konto');
  const q = new URLSearchParams({ secret: params.secret, algorithm: params.algorithm || 'SHA1', digits: String(params.digits || 6), period: String(params.period || 30) });
  if (params.issuer) q.set('issuer', params.issuer);
  return `otpauth://totp/${label}?${q}`;
}

// QR-Code in einem Bild der Seite suchen (NativeImage aus capturePage). Liefert den Text oder ''.
function readQr(image) {
  if (!image || image.isEmpty()) return '';
  const tryImage = (img) => {
    const { width, height } = img.getSize();
    const bitmap = img.toBitmap({ scaleFactor: 1 });
    if (!width || !height || bitmap.length < width * height * 4) return '';
    // Electron liefert BGRA – der Leser erwartet RGBA.
    const rgba = new Uint8ClampedArray(width * height * 4);
    for (let i = 0; i < rgba.length; i += 4) {
      rgba[i] = bitmap[i + 2];
      rgba[i + 1] = bitmap[i + 1];
      rgba[i + 2] = bitmap[i];
      rgba[i + 3] = 255;
    }
    const hit = jsQR(rgba, width, height, { inversionAttempts: 'attemptBoth' });
    return hit && hit.data ? hit.data : '';
  };
  const size = image.getSize();
  let text = tryImage(image);
  // Sehr große oder sehr kleine Codes: noch einmal verkleinert bzw. vergrößert versuchen.
  if (!text && size.width > 1400) text = tryImage(image.resize({ width: Math.round(size.width / 2) }));
  if (!text && size.width < 2400) text = tryImage(image.resize({ width: Math.round(size.width * 1.5), quality: 'best' }));
  return text;
}

module.exports = { parse, code, toUri, readQr, base32Decode };
