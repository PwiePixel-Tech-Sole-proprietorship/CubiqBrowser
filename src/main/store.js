'use strict';
// Kleiner JSON-Speicher im Benutzerordner der App. Schreibt verzögert und atomar (erst .tmp, dann umbenennen).

const fs = require('node:fs');
const path = require('node:path');
const { app } = require('electron');

const timers = new Map();

function file(name) {
  return path.join(app.getPath('userData'), `${name}.json`);
}

function load(name, fallback) {
  try {
    const raw = fs.readFileSync(file(name), 'utf8');
    const data = JSON.parse(raw);
    if (fallback && typeof fallback === 'object' && !Array.isArray(fallback)) {
      return { ...structuredClone(fallback), ...data };
    }
    return data;
  } catch {
    return structuredClone(fallback);
  }
}

function writeNow(name, data) {
  const target = file(name);
  const tmp = `${target}.tmp`;
  try {
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(tmp, JSON.stringify(data, null, 1));
    fs.renameSync(tmp, target);
  } catch (err) {
    console.error(`[store] ${name} konnte nicht gespeichert werden:`, err.message);
  }
}

function save(name, getData, delay = 400) {
  clearTimeout(timers.get(name)?.timer);
  const timer = setTimeout(() => {
    timers.delete(name);
    writeNow(name, getData());
  }, delay);
  timers.set(name, { timer, getData });
}

function flush() {
  for (const [name, { timer, getData }] of timers) {
    clearTimeout(timer);
    writeNow(name, getData());
  }
  timers.clear();
}

function remove(name) {
  try {
    fs.rmSync(file(name), { force: true });
  } catch {
    /* egal */
  }
}

module.exports = { load, save, flush, remove };
