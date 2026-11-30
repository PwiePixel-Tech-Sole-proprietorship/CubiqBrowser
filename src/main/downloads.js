'use strict';
// Downloads: Speicherort, Fortschritt (für Leiste und cubiq://downloads), Öffnen, Abbrechen.

const fs = require('node:fs');
const path = require('node:path');
const { EventEmitter } = require('node:events');
const { app, shell } = require('electron');
const data = require('./data');
const store = require('./store');

const events = new EventEmitter();
const items = new Map(); // id -> { item?, info }
let list = []; // gespeicherte Einträge (nur normale Fenster)
let counter = 0;

function init() {
  list = store.load('downloads', []).filter((d) => d && typeof d === 'object' && typeof d.id === 'string' && d.state !== 'progressing');
  for (const info of list) items.set(info.id, { item: null, info });
}

function persist() {
  store.save('downloads', () => [...items.values()].filter((d) => !d.info.private).map((d) => d.info).slice(-200));
}

function uniquePath(dir, filename) {
  const ext = path.extname(filename);
  const base = path.basename(filename, ext);
  let candidate = path.join(dir, filename);
  let n = 1;
  while (fs.existsSync(candidate)) {
    candidate = path.join(dir, `${base} (${n++})${ext}`);
  }
  return candidate;
}

function handle(item, wc, isPrivate, partition = '') {
  const s = data.getSettings();
  const filename = item.getFilename().replace(/[\\/:*?"<>|]/g, '_') || 'download';
  if (!s.askDownload) {
    const dir = s.downloadDir && fs.existsSync(s.downloadDir) ? s.downloadDir : app.getPath('downloads');
    item.setSavePath(uniquePath(dir, filename));
  }
  const id = `${Date.now().toString(36)}-${++counter}`;
  const info = {
    id,
    filename,
    url: item.getURL(),
    path: item.getSavePath(),
    total: item.getTotalBytes(),
    received: 0,
    state: 'progressing',
    paused: false,
    started: Date.now(),
    private: Boolean(isPrivate),
    partition: isPrivate ? partition : '',
  };
  items.set(id, { item, info });
  events.emit('started', info);
  emit();

  item.on('updated', (event, state) => {
    info.path = item.getSavePath() || info.path;
    info.filename = info.path ? path.basename(info.path) : info.filename;
    info.received = item.getReceivedBytes();
    info.total = item.getTotalBytes();
    info.state = state === 'interrupted' ? 'interrupted' : 'progressing';
    info.paused = item.isPaused();
    emit();
  });
  item.once('done', (event, state) => {
    info.state = state; // completed | cancelled | interrupted
    info.received = item.getReceivedBytes();
    info.path = item.getSavePath() || info.path;
    info.filename = info.path ? path.basename(info.path) : info.filename;
    items.get(id).item = null;
    if (state === 'completed' && process.platform === 'darwin') app.dock?.downloadFinished(info.path);
    persist();
    emit();
    events.emit('done', info);
  });
}

let emitTimer = null;
function emit() {
  if (emitTimer) return;
  emitTimer = setTimeout(() => {
    emitTimer = null;
    events.emit('changed');
  }, 200);
}

// Downloads aus privaten Fenstern sind nur in privaten Fenstern zu sehen.
function all(includePrivate = false) {
  return [...items.values()]
    .map((d) => d.info)
    .filter((d) => includePrivate || !d.private)
    .sort((a, b) => b.started - a.started);
}

function summary(includePrivate = false) {
  const list = all(includePrivate);
  const active = list.filter((d) => d.state === 'progressing');
  const total = active.reduce((n, d) => n + (d.total || 0), 0);
  const received = active.reduce((n, d) => n + d.received, 0);
  return { active: active.length, progress: total ? received / total : active.length ? -1 : 0, items: list.slice(0, 50) };
}

function action(id, what) {
  const entry = items.get(id);
  if (!entry) return false;
  const { item, info } = entry;
  switch (what) {
    case 'open':
      if (info.state === 'completed' && fs.existsSync(info.path)) shell.openPath(info.path);
      break;
    case 'show':
      if (fs.existsSync(info.path)) shell.showItemInFolder(info.path);
      break;
    case 'cancel':
      item?.cancel();
      break;
    case 'pause':
      item?.pause();
      break;
    case 'resume':
      if (item?.canResume()) item.resume();
      break;
    case 'remove':
      if (!item) {
        items.delete(id);
        persist();
        emit();
      }
      break;
    default:
      return false;
  }
  return true;
}

// Liste leeren – jeweils nur die Einträge, die das Fenster auch sieht.
function clearFinished(includePrivate = false) {
  for (const [id, d] of items) if (!d.item && (includePrivate || !d.info.private)) items.delete(id);
  persist();
  emit();
}

// Privates Fenster geschlossen: nur dessen eigene Downloads abbrechen und vergessen.
function cancelPrivate(partition) {
  for (const [id, d] of items) {
    if (d.info.private && d.info.partition === partition) {
      d.item?.cancel();
      items.delete(id);
    }
  }
  emit();
}

module.exports = { events, init, handle, all, summary, action, clearFinished, cancelPrivate };
