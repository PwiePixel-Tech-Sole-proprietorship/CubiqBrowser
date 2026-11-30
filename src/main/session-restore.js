'use strict';
// Merkt sich offene Fenster und Tabs (nur normale Fenster), damit sie beim nächsten Start wieder da sind.

const store = require('./store');

let timer = null;
let frozen = false;

function normalWindows() {
  const { windows } = require('./window');
  return [...windows].filter((w) => !w.isPrivate && !w.closing && !w.win.isDestroyed());
}

function snapshot() {
  return normalWindows().map((w) => w.sessionData()).filter((s) => s.tabs.length);
}

function schedule() {
  if (frozen) return;
  clearTimeout(timer);
  timer = setTimeout(() => {
    const snap = snapshot();
    if (snap.length) store.save('session', () => snap, 0);
  }, 800);
}

// Ein normales Fenster wird geschlossen: Ist es das letzte, bleibt sein Stand gespeichert.
function windowClosing(w) {
  clearTimeout(timer);
  if (frozen) return;
  if (normalWindows().length === 0) {
    const snap = w.sessionData();
    if (snap.tabs.length) store.save('session', () => [snap], 0);
    frozen = true;
  } else {
    schedule();
  }
}

function unfreeze() {
  frozen = false;
}

// Beim Beenden: alle offenen Fenster sichern und danach nichts mehr überschreiben.
function saveNow() {
  clearTimeout(timer);
  if (!frozen) {
    const snap = snapshot();
    if (snap.length) store.save('session', () => snap, 0);
  }
  frozen = true;
}

function load() {
  const list = store.load('session', []);
  if (!Array.isArray(list)) return [];
  return list
    .filter((s) => s && typeof s === 'object' && Array.isArray(s.tabs))
    .map((s) => ({ ...s, tabs: s.tabs.filter((u) => typeof u === 'string' && /^(https?|cubiq):/i.test(u)).slice(0, 200), active: Number(s.active) || 0 }))
    .filter((s) => s.tabs.length);
}

module.exports = { schedule, windowClosing, unfreeze, saveNow, load };
