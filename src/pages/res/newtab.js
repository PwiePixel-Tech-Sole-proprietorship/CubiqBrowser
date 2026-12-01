'use strict';
/* global CubiqI18n, CubiqEngines */
// Cubiq Browser – Startseite („Neuer Tab“): Suche, Schnellzugriff-Kacheln und der Stand von Shield, VPN und HTTPS.
// Die Seite lädt nichts aus dem Netz. Alles kommt über window.cubiq aus dem Hauptprozess, und fremde Daten
// (Titel und Adressen der Kacheln, Servernamen) werden nur als Text eingesetzt – nie als HTML.

CubiqI18n.add({
  de: {
    'nt.shortcuts': 'Schnellzugriff',
    'nt.status': 'Schutz und Verbindung',
    'nt.pages': 'Seiten des Browsers',
    'nt.on': 'An',
    'nt.off': 'Aus',
    'nt.add': 'Hinzufügen',
    'nt.remove': 'Entfernen',
    'nt.removeNamed': '„{title}“ entfernen',
    'nt.removeFailed': 'Die Kachel ließ sich nicht entfernen.',
    'nt.addTitle': 'Kachel hinzufügen',
    'nt.addUrl': 'Adresse',
    'nt.addUrlPlaceholder': 'beispiel.de',
    'nt.addName': 'Name',
    'nt.addNamePlaceholder': 'Optional',
    'nt.cancel': 'Abbrechen',
    'nt.addEmpty': 'Gib die Adresse der Seite ein, zum Beispiel „beispiel.de“.',
    'nt.addBadUrl': 'Das sieht nicht nach einer Webadresse aus. Probier es zum Beispiel mit „beispiel.de“.',
    'nt.addFull': 'Mehr als {max} Kacheln passen nicht. Entferne zuerst eine.',
    'nt.addFailed': 'Die Kachel ließ sich nicht speichern.',
    'nt.shieldCount': 'Tracker und Werbung geblockt',
    'nt.shieldSince': 'Tracker und Werbung geblockt seit {date}',
    'nt.vpnVia': 'Webseiten sehen die IP von {server} – nicht deine.',
    'nt.vpnOffHint': 'Webseiten sehen gerade deine eigene IP-Adresse.',
    'nt.vpnNoServer': 'Für diesen Browser ist noch kein VPN-Server eingerichtet.',
    'nt.vpnConnecting': 'Der Tunnel zu {server} wird aufgebaut.',
    'nt.vpnErrAuth': 'Der Server hat den Zugangsschlüssel abgelehnt. Prüfe ihn in den Einstellungen.',
    'nt.vpnErrRetry': 'Der Server ist gerade nicht erreichbar. Bis der Tunnel steht, geht nichts an ihm vorbei.',
    'nt.vpnFailed': 'Cubiq VPN ließ sich nicht umschalten.',
    'nt.httpsTitle': 'Nur HTTPS',
    'nt.httpsOn': 'Seiten werden automatisch verschlüsselt geladen. Klappt das nicht, fragt Cubiq nach, bevor es unverschlüsselt weitergeht.',
    'nt.httpsOff': 'Ausgeschaltet – unverschlüsselte Seiten (http://) werden ohne Nachfrage geladen.',
    'nt.privTitle': 'Privates Fenster',
    'nt.privDoes': 'Kein Verlauf. Cookies und die Downloads-Liste sind weg, sobald du das Fenster schließt.',
    'nt.privDoesNot': 'Versteckt deine IP-Adresse nicht – dafür ist Cubiq VPN da.',
  },
  en: {
    'nt.shortcuts': 'Shortcuts',
    'nt.status': 'Protection and connection',
    'nt.pages': 'Browser pages',
    'nt.on': 'On',
    'nt.off': 'Off',
    'nt.add': 'Add',
    'nt.remove': 'Remove',
    'nt.removeNamed': 'Remove “{title}”',
    'nt.removeFailed': 'Could not remove the shortcut.',
    'nt.addTitle': 'Add shortcut',
    'nt.addUrl': 'Address',
    'nt.addUrlPlaceholder': 'example.com',
    'nt.addName': 'Name',
    'nt.addNamePlaceholder': 'Optional',
    'nt.cancel': 'Cancel',
    'nt.addEmpty': 'Enter the address of the site, for example “example.com”.',
    'nt.addBadUrl': 'That does not look like a web address. Try something like “example.com”.',
    'nt.addFull': 'There is room for {max} shortcuts. Remove one first.',
    'nt.addFailed': 'Could not save the shortcut.',
    'nt.shieldCount': 'trackers and ads blocked',
    'nt.shieldSince': 'trackers and ads blocked since {date}',
    'nt.vpnVia': 'Websites see the IP of {server} – not yours.',
    'nt.vpnOffHint': 'Websites currently see your own IP address.',
    'nt.vpnNoServer': 'No VPN server has been set up for this browser yet.',
    'nt.vpnConnecting': 'Setting up the tunnel to {server}.',
    'nt.vpnErrAuth': 'The server rejected the access key. Check it in the settings.',
    'nt.vpnErrRetry': 'The server cannot be reached right now. Until the tunnel is up, nothing bypasses it.',
    'nt.vpnFailed': 'Could not switch Cubiq VPN.',
    'nt.httpsTitle': 'HTTPS-Only',
    'nt.httpsOn': 'Pages are loaded encrypted automatically. If that fails, Cubiq asks before continuing unencrypted.',
    'nt.httpsOff': 'Turned off – unencrypted pages (http://) load without asking.',
    'nt.privTitle': 'Private window',
    'nt.privDoes': 'No history. Cookies and the downloads list are gone as soon as you close the window.',
    'nt.privDoesNot': 'Does not hide your IP address – that is what Cubiq VPN is for.',
  },
});

const $ = (sel, root = document) => root.querySelector(sel);
const SVG_NS = 'http://www.w3.org/2000/svg';
const MAX_SHORTCUTS = 12; // mehr nimmt der Kern nicht an
const TONES = 8; // Anzahl der Kachel-Farben in newtab.css
const STATS_INTERVAL = 15000;

const state = {
  lang: 'de',
  settings: {},
  shortcuts: [],
  stats: { trackersBlocked: 0, since: 0, private: false },
  vpn: { state: 'off' },
  partners: [],
  vpnBusy: false,
  adding: false,
};

const t = (key, vars) => CubiqI18n.t(state.lang, key, vars);

function call(method, ...args) {
  if (!window.cubiq) return Promise.reject(new Error('no-bridge'));
  return window.cubiq.call(method, ...args);
}

// ---------------------------------------------------------------- Helfer

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function icon(name, className = '') {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', `icon ${className}`.trim());
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS(SVG_NS, 'use');
  use.setAttribute('href', `#i-${name}`);
  svg.append(use);
  return svg;
}

function hostOf(url) {
  try {
    return new URL(url).hostname;
  } catch {
    return '';
  }
}

function decode(text) {
  try {
    return decodeURIComponent(text);
  } catch {
    return String(text);
  }
}

// Buchstaben-Kachel statt Favicon: Farbe aus dem Hostnamen (gleiche Rechnung wie in der Oberfläche),
// Buchstabe aus dem Namen der Kachel.
function letterTile(url, title) {
  const host = hostOf(url).replace(/^www\./, '');
  const seed = host || title || '?';
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const initial = (String(title || '').match(/[\p{L}\p{N}]/u) || [])[0] || Array.from(host)[0] || '?';
  const box = el('span', 'nt-tile-icon');
  const letter = el('span', 'letter', initial);
  letter.dataset.tone = String(h % TONES);
  letter.setAttribute('aria-hidden', 'true');
  box.append(letter);
  return box;
}

let toastTimer = 0;
function toast(text) {
  const node = $('#toast');
  node.textContent = text;
  node.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => node.classList.remove('show'), 3200);
}

function setBadge(node, kind, text) {
  node.className = `badge ${kind}`;
  node.textContent = text;
}

// ---------------------------------------------------------------- Sprache

function applyLanguage() {
  document.documentElement.lang = state.lang;
  CubiqI18n.apply(document, state.lang);
  document.title = t('page.newtab');
  renderEngine();
  renderShortcuts();
  renderPartners();
  renderStatus();
}

// ---------------------------------------------------------------- Suche

const searchForm = $('#search-form');
const searchInput = $('#search-input');

function renderEngine() {
  const engines = typeof CubiqEngines === 'object' && CubiqEngines ? CubiqEngines : {};
  const engine = engines[state.settings.searchEngine] || engines.duckduckgo;
  const name = engine ? engine.name : '';
  $('#engine-name').textContent = name;
  $('#engine').hidden = !name;
  $('#engine').title = name ? t('sg.searchWith', { engine: name }) : '';
}

searchForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const input = searchInput.value.trim();
  if (!input) {
    searchInput.focus();
    return;
  }
  // Ob das eine Adresse oder eine Suche ist, entscheidet der Kern.
  call('nav.open', input, false).catch(() => {});
});

searchInput.addEventListener('input', () => {
  searchForm.classList.toggle('has-text', Boolean(searchInput.value.trim()));
});

// Klick irgendwo ins Feld (auch aufs Etikett) setzt die Schreibmarke.
searchForm.addEventListener('click', (e) => {
  if (!e.target.closest('button')) searchInput.focus();
});

// Wer einfach lostippt, während nichts den Fokus hat, schreibt ins Suchfeld.
document.addEventListener('keydown', (e) => {
  if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
  if (e.key.length !== 1 || e.key === ' ') return;
  if ($('#add-dialog').open) return;
  const active = document.activeElement;
  if (active && active !== document.body && active !== document.documentElement) return;
  searchInput.focus();
});

// ---------------------------------------------------------------- Kacheln (Schnellzugriff)

const tiles = $('#tiles');

function shortcutTile(sc) {
  const title = String(sc.title || '').trim() || hostOf(sc.url).replace(/^www\./, '') || String(sc.url || '');
  const li = el('li', 'nt-tile');
  li.dataset.id = String(sc.id);

  const open = el('button', 'nt-tile-open');
  open.type = 'button';
  open.title = `${title}\n${sc.url}`;
  open.append(letterTile(sc.url, title), el('span', 'nt-tile-title', title));

  const remove = el('button', 'nt-tile-remove');
  remove.type = 'button';
  remove.title = t('nt.remove');
  remove.setAttribute('aria-label', t('nt.removeNamed', { title }));
  remove.append(icon('close'));

  li.append(open, remove);
  return li;
}

function addTile() {
  const li = el('li', 'nt-tile nt-tile-add');
  const open = el('button', 'nt-tile-open');
  open.type = 'button';
  open.id = 'tile-add';
  const box = el('span', 'nt-tile-icon');
  box.append(icon('plus'));
  open.append(box, el('span', 'nt-tile-title', t('nt.add')));
  li.append(open);
  return li;
}

function renderShortcuts() {
  // Fokus merken, damit er beim Neuzeichnen nicht verloren geht (z. B. nach dem Entfernen per Tastatur).
  const focused = tiles.contains(document.activeElement) ? document.activeElement.closest('.nt-tile') : null;
  const focusIndex = focused ? [...tiles.children].indexOf(focused) : -1;

  const list = (Array.isArray(state.shortcuts) ? state.shortcuts : []).filter((sc) => sc && sc.url).slice(0, MAX_SHORTCUTS);
  const nodes = list.map(shortcutTile);
  if (list.length < MAX_SHORTCUTS) nodes.push(addTile());
  tiles.replaceChildren(...nodes);

  if (focusIndex >= 0 && nodes.length) {
    $('.nt-tile-open', nodes[Math.min(focusIndex, nodes.length - 1)]).focus();
  }
}

function shortcutOf(target) {
  const li = target.closest('.nt-tile');
  if (!li || !li.dataset.id) return null;
  return state.shortcuts.find((sc) => String(sc.id) === li.dataset.id) || null;
}

async function removeShortcut(sc) {
  try {
    const list = await call('shortcuts.remove', sc.id);
    if (Array.isArray(list)) {
      state.shortcuts = list;
      renderShortcuts();
    }
  } catch {
    toast(t('nt.removeFailed'));
  }
}

tiles.addEventListener('click', (e) => {
  if (e.target.closest('#tile-add')) {
    openAddDialog();
    return;
  }
  const sc = shortcutOf(e.target);
  if (!sc) return;
  if (e.target.closest('.nt-tile-remove')) {
    removeShortcut(sc);
    return;
  }
  if (e.target.closest('.nt-tile-open')) {
    call('nav.open', sc.url, e.ctrlKey || e.metaKey).catch(() => {});
  }
});

// Mittelklick öffnet im neuen Tab.
tiles.addEventListener('auxclick', (e) => {
  if (e.button !== 1 || !e.target.closest('.nt-tile-open')) return;
  const sc = shortcutOf(e.target);
  if (!sc) return;
  e.preventDefault();
  call('nav.open', sc.url, true).catch(() => {});
});
tiles.addEventListener('mousedown', (e) => {
  if (e.button === 1 && e.target.closest('.nt-tile')) e.preventDefault(); // kein Auto-Scrollen
});

// ---------------------------------------------------------------- Dialog „Kachel hinzufügen“

const addDialog = $('#add-dialog');
const addForm = $('#add-form');
const addUrl = $('#add-url');
const addName = $('#add-name');
const addError = $('#add-error');

function showAddError(text) {
  addError.textContent = text || '';
  addError.hidden = !text;
  if (text) addUrl.setAttribute('aria-invalid', 'true');
  else addUrl.removeAttribute('aria-invalid');
}

function openAddDialog() {
  if (addDialog.open) return;
  addForm.reset();
  showAddError('');
  addDialog.showModal();
  addUrl.focus();
}

function closeAddDialog() {
  if (addDialog.open) addDialog.close();
}

// Gleiche Prüfung wie resolveInput im Kern: Nur was dort als Adresse gilt, wird eine Kachel.
// (Alles andere würde der Kern als Suchanfrage deuten – das ist hier nicht gemeint.)
function looksLikeAddress(text) {
  if (!text || /\s/.test(text)) return false;
  let candidate;
  if (/^https?:\/\//i.test(text)) {
    candidate = text;
  } else if (
    /^localhost(:\d+)?(\/|$)/i.test(text) ||
    (/^\[?[0-9a-f:.]+\]?(:\d+)?(\/|$)/i.test(text) && /[.:]/.test(text)) ||
    /^[^\s/?#]+\.[a-z][a-z0-9-]{1,62}(:\d+)?([/?#].*)?$/i.test(text)
  ) {
    candidate = `https://${text}`;
  } else {
    return false;
  }
  try {
    return Boolean(new URL(candidate).hostname);
  } catch {
    return false;
  }
}

addForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (state.adding) return;
  const url = addUrl.value.trim();
  const name = addName.value.trim();
  if (!url) {
    showAddError(t('nt.addEmpty'));
    addUrl.focus();
    return;
  }
  if (!looksLikeAddress(url)) {
    showAddError(t('nt.addBadUrl'));
    addUrl.focus();
    return;
  }
  if (state.shortcuts.length >= MAX_SHORTCUTS) {
    showAddError(t('nt.addFull', { max: MAX_SHORTCUTS }));
    return;
  }
  state.adding = true;
  try {
    const list = await call('shortcuts.add', url, name);
    if (Array.isArray(list)) state.shortcuts = list;
    closeAddDialog();
    renderShortcuts();
    const add = $('#tile-add');
    const all = tiles.querySelectorAll('.nt-tile:not(.nt-tile-add) .nt-tile-open');
    (add || all[all.length - 1])?.focus();
  } catch (err) {
    // Der Kern meldet unbrauchbare Adressen mit „bad-url“.
    const bad = /bad-url/.test(String(err && err.message));
    showAddError(t(bad ? 'nt.addBadUrl' : 'nt.addFailed'));
    if (bad) addUrl.focus();
  } finally {
    state.adding = false;
  }
});

addUrl.addEventListener('input', () => showAddError(''));
$('#add-cancel').addEventListener('click', closeAddDialog);
$('#add-close').addEventListener('click', closeAddDialog);
// Klick auf den abgedunkelten Hintergrund schließt den Dialog.
addDialog.addEventListener('mousedown', (e) => {
  if (e.target === addDialog) closeAddDialog();
});

// ---------------------------------------------------------------- Status-Karten

function formatNumber(n) {
  try {
    return new Intl.NumberFormat(state.lang).format(n);
  } catch {
    return String(n);
  }
}

function formatDate(ms) {
  try {
    return new Intl.DateTimeFormat(state.lang, { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(ms));
  } catch {
    return '';
  }
}

function renderShield() {
  const on = state.settings.shield !== false;
  const count = Math.max(0, Number(state.stats.trackersBlocked) || 0);
  const since = Number(state.stats.since) || 0;
  const date = since ? formatDate(since) : '';
  $('#card-shield').classList.toggle('is-off', !on);
  $('#shield-icon').setAttribute('href', on ? '#i-shieldCheck' : '#i-shieldOff');
  setBadge($('#shield-badge'), on ? 'badge-primary' : 'badge-plain', t(on ? 'nt.on' : 'nt.off'));
  $('#shield-count').textContent = formatNumber(count);
  const label = date ? t('nt.shieldSince', { date }) : t('nt.shieldCount');
  $('#shield-text').textContent = on ? label : `${label}. ${t('shield.globalOff')}`;
}

function renderVpn() {
  const s = state.settings;
  const servers = Array.isArray(s.vpnServers) ? s.vpnServers : [];
  const enabled = Boolean(s.vpnEnabled) && servers.length > 0;
  const v = enabled && state.vpn ? state.vpn : { state: 'off' };
  const selected = servers.find((x) => x.id === s.vpnServer) || servers[0] || null;
  const server = (v.server && v.server.name) || (selected && selected.name) || t('vpn.title');

  const card = $('#card-vpn');
  const badge = $('#vpn-badge');
  const text = $('#vpn-text');
  const meta = $('#vpn-meta');
  const action = $('#vpn-action');
  const manage = $('#vpn-manage');

  let mode = 'is-off';
  let metaText = '';
  if (!servers.length) {
    setBadge(badge, 'badge-plain', t('vpn.off'));
    text.textContent = t('nt.vpnNoServer');
  } else if (v.state === 'connected') {
    mode = 'is-live';
    setBadge(badge, 'badge-live', t('vpn.connected'));
    text.textContent = t('nt.vpnVia', { server });
    const parts = [];
    const location = (v.hello && v.hello.location && decode(v.hello.location)) || (selected && selected.location) || '';
    if (location) parts.push(location);
    if (v.stats && v.stats.latency != null) parts.push(`${t('vpn.ping')} ${v.stats.latency} ms`);
    metaText = parts.join(' · ');
  } else if (v.state === 'connecting') {
    mode = 'is-busy';
    setBadge(badge, 'badge-caution', t('vpn.connecting'));
    text.textContent = t('nt.vpnConnecting', { server });
  } else if (v.state === 'error' && v.error === 'auth') {
    mode = 'is-error';
    setBadge(badge, 'badge-danger', t('vpn.errAuth'));
    text.textContent = t('nt.vpnErrAuth');
  } else if (v.state === 'error') {
    mode = 'is-busy';
    setBadge(badge, 'badge-caution', t('vpn.errRetry'));
    text.textContent = t('nt.vpnErrRetry');
  } else {
    setBadge(badge, 'badge-plain', t('vpn.off'));
    text.textContent = t('nt.vpnOffHint');
  }
  card.classList.remove('is-off', 'is-live', 'is-busy', 'is-error');
  card.classList.add(mode);
  meta.textContent = metaText;
  meta.hidden = !metaText;

  // Ein Knopf, drei Aufgaben: Server hinzufügen, verbinden oder trennen.
  const kind = !servers.length ? 'setup' : enabled ? 'disconnect' : 'connect';
  action.dataset.action = kind;
  action.textContent = t(kind === 'setup' ? 'vpn.manage' : kind === 'connect' ? 'vpn.connect' : 'vpn.disconnect');
  action.classList.toggle('btn-primary', kind === 'connect');
  action.classList.toggle('is-busy', state.vpnBusy);
  action.setAttribute('aria-busy', String(state.vpnBusy));
  manage.hidden = !servers.length;
}

function renderHttps() {
  const priv = Boolean(state.stats.private);
  $('#card-https').hidden = priv;
  $('#card-private').hidden = !priv;
  if (priv) return;
  const on = state.settings.httpsOnly !== false;
  $('#card-https').classList.toggle('is-off', !on);
  $('#https-icon').setAttribute('href', on ? '#i-lock' : '#i-unlock');
  setBadge($('#https-badge'), on ? 'badge-primary' : 'badge-plain', t(on ? 'nt.on' : 'nt.off'));
  $('#https-text').textContent = t(on ? 'nt.httpsOn' : 'nt.httpsOff');
}

function renderStatus() {
  const priv = Boolean(state.stats.private);
  document.documentElement.classList.toggle('private', priv);
  $('#private-badge').hidden = !priv;
  renderShield();
  renderVpn();
  renderHttps();
}

async function toggleVpn(on) {
  if (state.vpnBusy) return;
  state.vpnBusy = true;
  renderVpn();
  try {
    const res = await call('vpn.toggle', on);
    if (res && res.ok === false) {
      // Kein Server (mehr) eingetragen – dann führt der Weg über die Einstellungen.
      if (res.error === 'no-server') call('nav.internal', 'settings', 'vpn').catch(() => {});
      else toast(t('nt.vpnFailed'));
    } else if (res && res.status) {
      state.vpn = res.status;
    }
    const settings = await call('settings.get');
    if (settings) state.settings = settings;
  } catch {
    toast(t('nt.vpnFailed'));
  } finally {
    state.vpnBusy = false;
    renderVpn();
  }
}

$('#vpn-action').addEventListener('click', (e) => {
  const kind = e.currentTarget.dataset.action;
  if (kind === 'setup') call('nav.internal', 'settings', 'vpn').catch(() => {});
  else if (kind === 'connect') toggleVpn(true);
  else if (kind === 'disconnect') toggleVpn(false);
});
$('#vpn-manage').addEventListener('click', () => call('nav.internal', 'settings', 'vpn').catch(() => {}));

// Der Zähler hat kein eigenes Ereignis – deshalb ab und zu nachfragen, solange die Seite zu sehen ist.
async function refreshStats() {
  if (document.hidden) return;
  try {
    const stats = await call('stats.get');
    if (stats) {
      state.stats = stats;
      renderStatus();
    }
  } catch {
    /* beim nächsten Mal */
  }
}

// ---------------------------------------------------------------- Partner von Cubiq

const MAX_PARTNER_TILES = 3;
const partnerList = $('#partner-list');
// Gibt es mehr Partner als Plätze, beginnt jede neue Seite bei einem anderen – so kommt jeder einmal dran.
const partnerOffset = Math.floor(Math.random() * 1000);

function renderPartners() {
  const all = (Array.isArray(state.partners) ? state.partners : []).filter((p) => p && p.id && p.name);
  $('#partners').hidden = all.length === 0;
  const start = all.length > MAX_PARTNER_TILES ? partnerOffset % all.length : 0;
  const shown = all.slice(start).concat(all.slice(0, start)).slice(0, MAX_PARTNER_TILES);
  partnerList.replaceChildren(
    ...shown.map((p) => {
      const li = el('li', 'nt-partner');
      const open = el('button', 'nt-partner-open');
      open.type = 'button';
      open.dataset.id = p.id;
      open.title = t('pt.openTitle', { name: p.name, host: p.host || '' });
      // Bilder sind in die Liste eingebettet (data:image/…) – es wird nichts von fremden Servern nachgeladen.
      if (typeof p.image === 'string' && /^data:image\/(png|jpeg|webp|gif);base64,/.test(p.image)) {
        const img = el('img', 'nt-partner-img');
        img.src = p.image;
        img.alt = '';
        open.append(img);
      } else {
        const box = el('span', 'nt-partner-img nt-partner-letter', (p.name.trim()[0] || '?').toUpperCase());
        open.append(box);
      }
      const body = el('span', 'nt-partner-body');
      body.append(el('strong', 'nt-partner-name', p.name));
      if (p.text) body.append(el('span', 'nt-partner-text', p.text));
      if (p.host) body.append(el('span', 'nt-partner-host', p.host));
      open.append(body);
      li.append(open);
      return li;
    }),
  );
}

partnerList.addEventListener('click', (e) => {
  const open = e.target.closest('.nt-partner-open');
  if (open) call('partners.open', open.dataset.id, e.ctrlKey || e.metaKey).catch(() => {});
});
partnerList.addEventListener('auxclick', (e) => {
  const open = e.target.closest('.nt-partner-open');
  if (e.button !== 1 || !open) return;
  e.preventDefault();
  call('partners.open', open.dataset.id, true).catch(() => {});
});

// ---- Einblendung: eine Karte in der Ecke der Startseite. Sie nimmt niemandem das Tippen weg (kein Fokus, keine
// Überlagerung) und gilt erst als gezeigt, wenn sie eine Weile wirklich zu sehen war.

const popupEl = $('#partner-popup');
let popupPartner = null;

function closePartnerPopup() {
  popupEl.hidden = true;
  popupPartner = null;
}

async function offerPartnerPopup() {
  if (popupPartner || document.hidden) return;
  let p = null;
  try {
    p = await call('partners.popup');
  } catch {
    return;
  }
  if (!p || !p.id || !p.name || document.hidden || popupPartner) return;
  popupPartner = p;
  const img = $('#partner-popup-img');
  const hasImage = typeof p.image === 'string' && /^data:image\/(png|jpeg|webp|gif);base64,/.test(p.image);
  img.hidden = !hasImage;
  if (hasImage) img.src = p.image;
  $('#partner-popup-name').textContent = p.name;
  $('#partner-popup-text').textContent = p.text || '';
  $('#partner-popup-text').hidden = !p.text;
  $('#partner-popup-host').textContent = p.host || '';
  $('#partner-popup-host').hidden = !p.host;
  popupEl.hidden = false;
  // Erst nach anderthalb sichtbaren Sekunden zählt sie als gezeigt.
  setTimeout(() => {
    if (popupPartner === p && !document.hidden) call('partners.shown', p.id).catch(() => {});
  }, 1500);
}

$('#partner-popup-close').addEventListener('click', closePartnerPopup);
$('#partner-popup-later').addEventListener('click', closePartnerPopup);
$('#partner-popup-open').addEventListener('click', (e) => {
  if (!popupPartner) return;
  const id = popupPartner.id;
  call('partners.shown', id).catch(() => {});
  closePartnerPopup();
  call('partners.open', id, e.ctrlKey || e.metaKey).catch(() => {});
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && popupPartner) closePartnerPopup();
});

// ---------------------------------------------------------------- Links unten

$('.nt-footer').addEventListener('click', (e) => {
  const link = e.target.closest('[data-page]');
  if (link) call('nav.internal', link.dataset.page).catch(() => {});
});

// ---------------------------------------------------------------- Ereignisse aus dem Hauptprozess

function listen() {
  if (!window.cubiq) return;
  window.cubiq.on('settings', (settings) => {
    if (!settings) return;
    const langChanged = settings.language !== state.settings.language;
    state.settings = settings;
    if (langChanged) {
      state.lang = settings.language === 'en' ? 'en' : 'de';
      applyLanguage();
    } else {
      renderEngine();
      renderStatus();
    }
  });
  window.cubiq.on('shortcuts', (list) => {
    if (!Array.isArray(list)) return;
    state.shortcuts = list;
    renderShortcuts();
  });
  window.cubiq.on('vpn', (status) => {
    if (!status) return;
    state.vpn = status;
    renderVpn();
  });
  window.cubiq.on('partners', (list) => {
    state.partners = Array.isArray(list) ? list : [];
    renderPartners();
    // Die Liste ist gerade erst angekommen (z. B. beim allerersten Start): Vielleicht ist jetzt eine Einblendung dran.
    setTimeout(offerPartnerPopup, 600);
  });
}

// ---------------------------------------------------------------- Start

async function init() {
  listen();
  const [settings, shortcuts, stats, vpn, partners] = await Promise.allSettled([
    call('settings.get'),
    call('shortcuts.list'),
    call('stats.get'),
    call('vpn.status'),
    call('partners.tiles'),
  ]);
  if (partners.status === 'fulfilled' && Array.isArray(partners.value)) state.partners = partners.value;
  if (settings.status === 'fulfilled' && settings.value) state.settings = settings.value;
  if (shortcuts.status === 'fulfilled' && Array.isArray(shortcuts.value)) state.shortcuts = shortcuts.value;
  if (stats.status === 'fulfilled' && stats.value) state.stats = stats.value;
  if (vpn.status === 'fulfilled' && vpn.value) state.vpn = vpn.value;
  state.lang = state.settings.language === 'en' ? 'en' : 'de';
  try {
    applyLanguage();
  } finally {
    document.documentElement.classList.add('ready');
  }
  // Kurz nach dem Öffnen der Startseite – wenn die Seite dann noch zu sehen ist.
  setTimeout(offerPartnerPopup, 1200);
  document.addEventListener('visibilitychange', refreshStats);
  window.addEventListener('focus', refreshStats);
  setInterval(refreshStats, STATS_INTERVAL);
}

init();
