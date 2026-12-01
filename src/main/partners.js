'use strict';
// Partner von Cubiq: Hinweise auf Partner, die der Browser selbst anzeigt – als Kachel auf der Startseite, als Leiste
// unter der Adressleiste und als Einblendung. Festgelegt werden sie im Admin-Bereich; über das Server-Verzeichnis
// erreichen sie alle Nutzer. Die Hinweise sind Teil des Browsers (nicht Teil einer Webseite): Cubiq Shield filtert
// Webseiten und lässt sie deshalb unberührt. Sie sind immer als „Anzeige“ gekennzeichnet und lassen sich schließen.
// Es wird nichts gezählt oder gemeldet – wer was anklickt, erfährt niemand.

const crypto = require('node:crypto');
const { EventEmitter } = require('node:events');
const store = require('./store');
const vpndir = require('./vpndir');

const events = new EventEmitter();
const IMAGE = /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/;
const MAX_PARTNERS = 12;
const MAX_IMAGE = 150000; // Zeichen der eingebetteten Bilddatei (rund 110 KB)
const MAX_SIDE = 2048; // größte Kante eines Bildes in Bildpunkten
const BANNER_EVERY_HOURS = 24;

// local: Arbeitsstand des Admins in diesem Browser (null = nie bearbeitet) · shared: veröffentlichter Stand aus dem
// Verzeichnis · seen: wann welcher Hinweis zuletzt eingeblendet wurde
let state = { local: null, shared: null, seen: {} };

const text = (value, max) => String(value || '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);
const hours = (value) => Math.min(720, Math.max(1, Math.round(Number(value)) || 24));

// Breite und Höhe aus den Kopfdaten der Bilddatei (PNG, GIF, JPEG, WebP) – ohne das Bild zu entpacken. Eine kleine
// Datei kann eine riesige Fläche beschreiben; so ein Bild würde beim Anzeigen den Browser lahmlegen.
function imageSize(dataUrl) {
  try {
    const b = Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64');
    if (b.length > 24 && b.readUInt32BE(0) === 0x89504e47) return [b.readUInt32BE(16), b.readUInt32BE(20)]; // PNG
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
      // JPEG: Abschnitte durchgehen bis zu dem, der die Maße nennt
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

// Nimmt nur, was angezeigt werden darf: kurze Texte, eine https-Adresse, ein eingebettetes Bild. Gilt für alles, was
// von außen kommt – aus dem Verzeichnis genauso wie aus dem Formular im Admin-Bereich.
function clean(list) {
  const out = [];
  for (const x of Array.isArray(list) ? list : []) {
    if (!x || typeof x !== 'object') continue;
    let url;
    try {
      url = new URL(String(x.url));
    } catch {
      continue;
    }
    if (url.protocol !== 'https:' || url.username || url.password) continue;
    const name = text(x.name, 40);
    if (!name) continue;
    const places = x.places && typeof x.places === 'object' ? x.places : {};
    out.push({
      id: typeof x.id === 'string' && /^[a-z0-9-]{4,40}$/i.test(x.id) ? x.id : crypto.randomBytes(8).toString('hex'),
      name,
      text: text(x.text, 140),
      url: url.toString(),
      image: cleanImage(x.image),
      places: { tile: places.tile !== false, banner: places.banner === true, popup: places.popup === true },
      active: x.active !== false,
    });
    if (out.length >= MAX_PARTNERS) break;
  }
  return out;
}

function cleanSet(value) {
  if (!value || typeof value !== 'object') return null;
  return { partners: clean(value.partners), popupEveryHours: hours(value.popupEveryHours), version: /^[0-9a-f]{16}$/.test(String(value.version)) ? value.version : '' };
}

function init() {
  const stored = store.load('partners', { local: null, shared: null, seen: {} });
  state = {
    local: cleanSet(stored.local),
    shared: cleanSet(stored.shared),
    seen: stored.seen && typeof stored.seen === 'object' && !Array.isArray(stored.seen) ? stored.seen : {},
  };
}

function persist() {
  store.save('partners', () => state);
}

function changed() {
  persist();
  events.emit('change');
}

// Was dieser Browser anzeigt: der Arbeitsstand des Admins (so sieht er sofort, was er einstellt), sonst der
// veröffentlichte Stand.
function current() {
  return state.local || state.shared || { partners: [], popupEveryHours: 24 };
}

function active() {
  return current().partners.filter((p) => p.active);
}

const view = (p) => ({ id: p.id, name: p.name, text: p.text, image: p.image, host: new URL(p.url).hostname.replace(/^www\./, '') });

// Für die Startseite: Kacheln
function tiles() {
  return active().filter((p) => p.places.tile).map(view);
}

// Welcher Hinweis ist als Nächstes dran? („popup“ oder „banner“) – der, der am längsten nicht gezeigt wurde, und nur,
// wenn die Wartezeit um ist. Das ist nur ein Vorschlag: Als gezeigt gilt er erst, wenn die Oberfläche es mit shown()
// bestätigt – ein Hinweis, den niemand zu sehen bekam, verbraucht seine Wartezeit nicht.
function next(kind) {
  if (kind !== 'popup' && kind !== 'banner') return null;
  const every = (kind === 'popup' ? current().popupEveryHours : BANNER_EVERY_HOURS) * 3600 * 1000;
  const last = (p) => Number(state.seen[`${kind}:${p.id}`]) || 0;
  const candidates = active().filter((p) => p.places[kind]);
  if (!candidates.length) return null;
  // Zwischen zwei Einblendungen derselben Art liegt immer die ganze Wartezeit – egal wie viele Partner es gibt.
  if (Date.now() - (Number(state.seen[`${kind}:*`]) || 0) < every) return null;
  return view(candidates.sort((a, b) => last(a) - last(b))[0]);
}

function shown(kind, id) {
  if (kind !== 'popup' && kind !== 'banner') return;
  const all = current().partners;
  if (!all.some((p) => p.id === String(id))) return;
  const now = Date.now();
  state.seen[`${kind}:${id}`] = now;
  state.seen[`${kind}:*`] = now;
  // Einträge zu Partnern, die es nicht mehr gibt, fliegen dabei raus.
  for (const key of Object.keys(state.seen)) {
    const partner = key.slice(key.indexOf(':') + 1);
    if (partner !== '*' && !all.some((p) => p.id === partner)) delete state.seen[key];
  }
  persist();
}

function urlOf(id) {
  const p = active().find((x) => x.id === String(id));
  return p ? p.url : null;
}

// ------------------------------------------------------------- Verzeichnis

let syncing = null;

function sync() {
  if (syncing) return syncing;
  syncing = (async () => {
    if (!vpndir.base()) return { ok: false, error: 'no-directory' };
    let res;
    try {
      res = await vpndir.partnersGet(state.shared ? state.shared.version : '');
    } catch (err) {
      return { ok: false, error: err.message }; // nicht erreichbar: Der bisherige Stand bleibt.
    }
    if (res && res.unchanged) return { ok: true, unchanged: true };
    // Nur eine echte Liste zählt – eine Wartungsseite oder halbe Antwort darf die Partner nicht löschen.
    if (!res || !Array.isArray(res.partners) || !/^[0-9a-f]{16}$/.test(String(res.version))) return { ok: false, error: 'bad-answer' };
    const next = cleanSet(res);
    state.shared = next;
    changed();
    return { ok: true, count: next.partners.length };
  })().finally(() => {
    syncing = null;
  });
  return syncing;
}

// ------------------------------------------------------------- Admin-Bereich

function editable() {
  if (!state.local) state.local = { partners: structuredClone(state.shared ? state.shared.partners : []), popupEveryHours: state.shared ? state.shared.popupEveryHours : 24, version: '' };
  return state.local;
}

const comparable = (set) => JSON.stringify(set ? { partners: set.partners, popupEveryHours: set.popupEveryHours } : { partners: [], popupEveryHours: 24 });

function adminState() {
  const set = current();
  return {
    partners: set.partners,
    popupEveryHours: set.popupEveryHours,
    directory: vpndir.base(),
    edited: Boolean(state.local),
    published: !state.local || comparable(state.local) === comparable(state.shared),
    hasPublished: Boolean(state.shared && state.shared.partners.length),
    max: MAX_PARTNERS,
  };
}

function save(input) {
  const [partner] = clean([input]);
  if (!partner) throw new Error(input && !text(input.name, 40) ? 'bad-name' : 'bad-url');
  if (input && input.image && !partner.image) throw new Error('bad-image');
  const set = editable();
  const index = set.partners.findIndex((p) => p.id === partner.id);
  if (index >= 0) set.partners[index] = partner;
  else {
    if (set.partners.length >= MAX_PARTNERS) throw new Error('full');
    set.partners.push(partner);
  }
  changed();
  return adminState();
}

function remove(id) {
  const set = editable();
  set.partners = set.partners.filter((p) => p.id !== String(id));
  changed();
  return adminState();
}

function setOptions(options) {
  editable().popupEveryHours = hours(options && options.popupEveryHours);
  changed();
  return adminState();
}

// Arbeitsstand verwerfen: Es gilt wieder, was veröffentlicht ist.
function discard() {
  state.local = null;
  changed();
  return adminState();
}

async function publish(key) {
  const set = editable();
  const res = await vpndir.partnersPut(key, { partners: set.partners, popupEveryHours: set.popupEveryHours });
  state.shared = { partners: structuredClone(set.partners), popupEveryHours: set.popupEveryHours, version: /^[0-9a-f]{16}$/.test(String(res.version)) ? res.version : '' };
  // Der Arbeitsstand ist jetzt der veröffentlichte – ab hier gilt wieder, was im Verzeichnis steht (auch wenn es
  // später von einem anderen Gerät aus geändert wird).
  state.local = null;
  changed();
  return adminState();
}

module.exports = { events, init, tiles, next, shown, urlOf, sync, adminState, save, remove, setOptions, discard, publish };
