'use strict';
// Admin-Zugang: Ein Admin-Passwort schützt die Verwaltung (VPN-Server, Add-ons). Gespeichert wird nur ein
// scrypt-Hash. Entsperrt gilt für alle Fenster – bis zum Sperren, Beenden oder 15 Minuten ohne Admin-Aktion.
// Hinweis: Das schützt innerhalb des Browsers. Wer die Profil-Dateien auf der Platte ändern kann, kommt daran vorbei.

const crypto = require('node:crypto');
const { EventEmitter } = require('node:events');
const store = require('./store');

const events = new EventEmitter();
const IDLE_MS = 15 * 60 * 1000;
const SCRYPT = { N: 1 << 15, r: 8, p: 1, maxmem: 96 * 1024 * 1024 };

let record = null; // { salt, hash }
let unlockedUntil = 0;
let fails = 0;
let lockedUntil = 0;
let timer = null;

function init() {
  const data = store.load('admin', {});
  record = data && typeof data.salt === 'string' && typeof data.hash === 'string' ? { salt: data.salt, hash: data.hash } : null;
}

function digest(password, salt) {
  return crypto.scryptSync(String(password), Buffer.from(salt, 'hex'), 32, SCRYPT).toString('hex');
}

function configured() {
  return Boolean(record);
}

function isUnlocked() {
  return configured() && Date.now() < unlockedUntil;
}

function state() {
  return { configured: configured(), unlocked: isUnlocked() };
}

function changed() {
  events.emit('change', state());
}

function arm() {
  clearTimeout(timer);
  if (!isUnlocked()) return;
  timer = setTimeout(() => {
    if (!isUnlocked()) changed();
    else arm();
  }, Math.max(1000, unlockedUntil - Date.now() + 200));
  timer.unref?.();
}

function open() {
  unlockedUntil = Date.now() + IDLE_MS;
  arm();
}

function write(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  record = { salt, hash: digest(password, salt) };
  store.save('admin', () => record, 0);
}

function setup(password) {
  if (configured()) throw new Error('exists');
  if (typeof password !== 'string' || password.length < 8 || password.length > 256) throw new Error('weak');
  write(password);
  open();
  changed();
  return { ok: true };
}

function check(password) {
  if (!record || typeof password !== 'string' || password.length > 256) return false;
  const a = Buffer.from(digest(password, record.salt), 'hex');
  const b = Buffer.from(record.hash, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function unlock(password) {
  if (!configured()) return { ok: false, error: 'wrong' };
  const wait = lockedUntil - Date.now();
  if (wait > 0) return { ok: false, error: 'locked', retryInSeconds: Math.ceil(wait / 1000) };
  if (!check(password)) {
    fails++;
    // Ab dem fünften Fehlversuch wächst die Wartezeit (30 s, 60 s, … höchstens 10 Minuten).
    if (fails >= 5) {
      lockedUntil = Date.now() + Math.min(600, 30 * 2 ** (fails - 5)) * 1000;
      return { ok: false, error: 'locked', retryInSeconds: Math.ceil((lockedUntil - Date.now()) / 1000) };
    }
    return { ok: false, error: 'wrong' };
  }
  fails = 0;
  open();
  changed();
  return { ok: true };
}

function lock() {
  unlockedUntil = 0;
  clearTimeout(timer);
  changed();
  return state();
}

function changePassword(oldPassword, newPassword) {
  if (!check(oldPassword)) return { ok: false, error: 'wrong' };
  if (typeof newPassword !== 'string' || newPassword.length < 8 || newPassword.length > 256) return { ok: false, error: 'weak' };
  write(newPassword);
  open();
  return { ok: true };
}

// Vor jeder Admin-Aktion: wirft, wenn nicht entsperrt; sonst läuft die Frist neu.
function required() {
  if (!isUnlocked()) {
    changed();
    throw new Error('admin-required');
  }
  open();
}

module.exports = { events, init, state, setup, unlock, lock, changePassword, required, isUnlocked, configured };
