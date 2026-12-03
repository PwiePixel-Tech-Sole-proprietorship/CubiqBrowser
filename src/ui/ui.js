'use strict';
/* global cubiq, CubiqI18n, CubiqEngines */
// Cubiq Browser – Oberfläche: Tabs, Adressleiste, Menüs, VPN- und Shield-Panel.

const $ = (sel, root = document) => root.querySelector(sel);
const params = new URLSearchParams(location.search);
const state = {
  tabs: new Map(),
  order: [],
  activeId: null,
  settings: {},
  bookmarks: [],
  addons: [],
  vault: { locked: false, hasMaster: false },
  vpn: { state: 'off' },
  downloads: { active: 0, progress: 0, items: [] },
  isPrivate: params.get('private') === '1',
  platform: params.get('platform') || 'win32',
  panel: null,
  editing: false,
  suggestions: [],
  sel: -1,
  typed: '',
};

// Im privaten Fenster ist das Logo lila.
const LOGO = state.isPrivate ? '../pages/res/logo-64-private.png' : '../pages/res/logo-64.png';

let lang = 'de';
const t = (key, vars) => CubiqI18n.t(lang, key, vars);

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

function icon(name, cls = '') {
  return `<svg class="icon ${cls}"><use href="#i-${name}"/></svg>`;
}

function hostOf(url) {
  try {
    return new URL(url).hostname;
  } catch {
    return '';
  }
}

const LETTER_COLORS = ['#71a330', '#b4e46a', '#f0b44c', '#6aa8f0', '#a98cf0', '#f08cae', '#88bb45', '#5fc9b8'];
function letterTile(url, title, cls = 'mini-letter') {
  const host = hostOf(url).replace(/^www\./, '') || title || '?';
  let h = 0;
  for (const c of host) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return `<span class="${cls}"><span class="letter" style="background:${LETTER_COLORS[h % LETTER_COLORS.length]}">${esc(host[0] || '?')}</span></span>`;
}

function formatBytes(n) {
  if (!n) return '0 B';
  const u = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(u.length - 1, Math.floor(Math.log(n) / Math.log(1024)));
  return `${(n / 1024 ** i).toFixed(i ? 1 : 0)} ${u[i]}`;
}

function prettyUrl(url) {
  if (!url) return '';
  return url.replace(/^https:\/\//, '').replace(/^(?=[^/]*$)/, '').replace(/^([^/?#]+)\/$/, '$1');
}

// ---------------------------------------------------------------- Grundaufbau

document.body.classList.toggle('mac', state.platform === 'darwin');
document.body.classList.toggle('private', state.isPrivate);
$('.private-badge').hidden = !state.isPrivate;

function applyLanguage() {
  lang = state.settings.language || 'de';
  document.documentElement.lang = lang;
  CubiqI18n.apply(document, lang);
}

const chromeEl = $('#chrome');
new ResizeObserver(() => {
  const h = chromeEl.getBoundingClientRect().height;
  $('#shot').style.top = `${h}px`;
  cubiq.send('ui:layout', h);
}).observe(chromeEl);

// ---------------------------------------------------------------- Tabs

const tabsEl = $('#tabs');

function renderTab(tab) {
  let el = tabsEl.querySelector(`[data-id="${tab.id}"]`);
  if (!el) {
    el = document.createElement('div');
    el.className = 'tab';
    el.dataset.id = tab.id;
    el.draggable = true;
    el.setAttribute('role', 'tab');
    el.innerHTML = `<span class="tab-icon"></span><span class="tab-title"></span><button class="tab-audio" hidden></button><button class="tab-close">${icon('close')}</button>`;
    tabsEl.append(el);
  }
  el.classList.toggle('active', tab.id === state.activeId);
  el.classList.toggle('loading', Boolean(tab.loading));
  const title = tab.title || (tab.internal ? 'Cubiq' : tab.displayUrl) || t('tab.newTitle');
  el.title = title;
  el.querySelector('.tab-title').textContent = title;
  const iconEl = el.querySelector('.tab-icon');
  const iconKey = tab.favicon ? `img:${tab.favicon}` : tab.internal ? 'cube' : 'globe';
  if (iconEl.dataset.key !== iconKey) {
    iconEl.dataset.key = iconKey;
    if (tab.favicon) {
      const img = new Image();
      img.src = tab.favicon;
      img.onerror = () => {
        iconEl.innerHTML = icon('globe');
      };
      iconEl.replaceChildren(img);
    } else {
      iconEl.innerHTML = icon(tab.internal ? 'cube' : 'globe');
    }
  }
  const audio = el.querySelector('.tab-audio');
  audio.hidden = !(tab.audible || tab.muted);
  audio.innerHTML = icon(tab.muted ? 'mute' : 'volume');
  audio.title = tab.muted ? t('tab.unmute') : t('tab.mute');
  el.querySelector('.tab-close').title = t('tab.close');
}

function sizeTabs() {
  const available = tabsEl.parentElement.clientWidth - 200;
  const per = available / Math.max(1, state.order.length);
  for (const el of tabsEl.children) el.classList.toggle('narrow', per < 76);
}

function reorderTabs() {
  for (const id of state.order) {
    const el = tabsEl.querySelector(`[data-id="${id}"]`);
    if (el) tabsEl.append(el);
  }
  sizeTabs();
}

tabsEl.addEventListener('mousedown', (e) => {
  const el = e.target.closest('.tab');
  if (!el) return;
  const id = Number(el.dataset.id);
  if (e.button === 1) {
    e.preventDefault();
    cubiq.send('tab:close', id);
    return;
  }
  if (e.button === 0 && !e.target.closest('button')) cubiq.send('tab:activate', id);
});
tabsEl.addEventListener('click', (e) => {
  const el = e.target.closest('.tab');
  if (!el) return;
  const id = Number(el.dataset.id);
  if (e.target.closest('.tab-close')) cubiq.send('tab:close', id);
  else if (e.target.closest('.tab-audio')) cubiq.send('tab:mute', id);
});
tabsEl.addEventListener('auxclick', (e) => e.button === 1 && e.preventDefault());
tabsEl.addEventListener('contextmenu', (e) => {
  const el = e.target.closest('.tab');
  if (el) cubiq.send('tab:menu', Number(el.dataset.id));
});
tabsEl.addEventListener('dblclick', (e) => {
  if (!e.target.closest('.tab')) cubiq.send('tab:new');
});

// Ziehen zum Umsortieren
let dragId = null;
tabsEl.addEventListener('dragstart', (e) => {
  const el = e.target.closest('.tab');
  if (!el) return;
  dragId = Number(el.dataset.id);
  el.classList.add('dragging');
  e.dataTransfer.effectAllowed = 'move';
  e.dataTransfer.setData('text/plain', String(dragId));
});
tabsEl.addEventListener('dragover', (e) => {
  if (dragId == null) return;
  e.preventDefault();
  const el = e.target.closest('.tab');
  for (const x of tabsEl.children) x.classList.remove('drop-before');
  if (el && Number(el.dataset.id) !== dragId) el.classList.add('drop-before');
});
tabsEl.addEventListener('drop', (e) => {
  e.preventDefault();
  const el = e.target.closest('.tab');
  if (dragId == null) return;
  let index = state.order.length - 1;
  if (el) {
    index = state.order.indexOf(Number(el.dataset.id));
    if (state.order.indexOf(dragId) < index) index--;
  }
  cubiq.send('tab:move', dragId, index);
});
tabsEl.addEventListener('dragend', () => {
  dragId = null;
  for (const x of tabsEl.children) x.classList.remove('dragging', 'drop-before');
});

$('#new-tab').addEventListener('click', () => cubiq.send('tab:new'));
new ResizeObserver(sizeTabs).observe(tabsEl.parentElement);

// ---------------------------------------------------------------- Werkzeugleiste

const address = $('#address');
const omnibox = $('#omnibox');

function activeTab() {
  return state.tabs.get(state.activeId) || null;
}

function renderToolbar() {
  const tab = activeTab();
  if (!tab) return;
  $('#back').disabled = !tab.canGoBack;
  $('#forward').disabled = !tab.canGoForward;
  const reload = $('#reload');
  reload.querySelector('use').setAttribute('href', tab.loading ? '#i-close' : '#i-reload');
  reload.title = tab.loading ? t('nav.stop') : t('nav.reload');

  if (!state.editing) address.value = prettyUrl(tab.displayUrl);

  const site = $('#site-button');
  site.dataset.secure = tab.displayUrl ? tab.secure : 'none';
  const siteIcon = !tab.displayUrl ? 'search' : tab.secure === 'secure' ? 'lock' : tab.secure === 'internal' ? 'cube' : tab.secure === 'none' ? 'info' : 'warn';
  site.innerHTML = icon(siteIcon, 'icon-sm') + (tab.displayUrl && (tab.secure === 'insecure' || tab.secure === 'error') ? `<span>${esc(t('site.notSecureShort'))}</span>` : '');

  const shieldBtn = $('#shield-button');
  const web = /^https?:/.test(tab.url) && !tab.error;
  shieldBtn.hidden = !web;
  shieldBtn.classList.toggle('off', !tab.shieldActive);
  shieldBtn.querySelector('use').setAttribute('href', tab.shieldActive ? '#i-shieldCheck' : '#i-shieldOff');
  $('#shield-count').textContent = tab.shieldActive && tab.blocked ? String(tab.blocked) : '';

  // Schlüssel: auf jeder Webseite (Passwörter der Seite, Generator, Suche im Tresor). Grün, wenn es für die Seite
  // etwas gibt und der Tresor offen ist; gelb, solange er gesperrt ist. Übersetzen: auf jeder öffentlichen Webseite.
  const keyBtn = $('#key-button');
  keyBtn.hidden = !web;
  keyBtn.classList.toggle('on', !state.vault.locked && tab.pwCount > 0);
  keyBtn.classList.toggle('locked', Boolean(state.vault.locked));
  const trBtn = $('#translate-button');
  trBtn.hidden = !tab.canTranslate;
  trBtn.classList.toggle('on', Boolean(tab.translated));

  const star = $('#star');
  star.hidden = !web;
  star.classList.toggle('on', Boolean(tab.bookmarked));
  star.title = tab.bookmarked ? t('ui.bookmarkRemove') : t('ui.bookmarkPage');

  const zoom = $('#zoom-badge');
  zoom.hidden = Math.abs((tab.zoom || 1) - 1) < 0.001;
  zoom.textContent = `${Math.round((tab.zoom || 1) * 100)} %`;
}

$('#back').addEventListener('click', () => cubiq.send('nav:action', 'back'));
$('#forward').addEventListener('click', () => cubiq.send('nav:action', 'forward'));
$('#reload').addEventListener('click', (e) => {
  const tab = activeTab();
  cubiq.send('nav:action', tab?.loading ? 'stop' : e.shiftKey ? 'hard-reload' : 'reload');
});
$('#star').addEventListener('click', () => cubiq.send('bookmark:toggle'));
$('#zoom-badge').addEventListener('click', () => cubiq.send('zoom', 'reset'));

// ---------------------------------------------------------------- Adressleiste & Vorschläge

let suggestTimer = null;

// Erster Klick markiert die ganze Adresse (wie gewohnt); weitere Klicks setzen normal die Schreibmarke.
address.addEventListener('mousedown', (e) => {
  if (document.activeElement !== address && e.button === 0) {
    e.preventDefault();
    address.focus();
  }
});
address.addEventListener('focus', () => {
  state.editing = true;
  omnibox.classList.add('focused');
  const tab = activeTab();
  if (tab && tab.displayUrl) address.value = tab.displayUrl;
  address.select();
});
address.addEventListener('blur', () => {
  setTimeout(() => {
    if (document.activeElement === address) return;
    state.editing = false;
    omnibox.classList.remove('focused');
    if (state.panel === 'suggest') closePanel();
    renderToolbar();
  }, 120);
});
address.addEventListener('input', () => {
  state.typed = address.value;
  state.sel = -1;
  clearTimeout(suggestTimer);
  if (!address.value.trim()) {
    if (state.panel === 'suggest') closePanel();
    return;
  }
  suggestTimer = setTimeout(updateSuggestions, 70);
});
address.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    // Eine markierte Zeile zählt nur, solange die Liste offen ist.
    const chosen = state.panel === 'suggest' && state.sel >= 0 ? state.suggestions[state.sel] : null;
    const value = chosen ? chosen.value : address.value;
    go(value, e.altKey || (e.ctrlKey && e.shiftKey), Boolean(chosen && chosen.search));
  } else if (e.key === 'Escape') {
    const tab = activeTab();
    address.value = tab?.displayUrl || '';
    if (state.panel === 'suggest') closePanel();
    address.select();
    if (!address.value) cubiq.send('ui:focus-page');
  } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    if (state.panel !== 'suggest' || !state.suggestions.length) return;
    e.preventDefault();
    const n = state.suggestions.length;
    state.sel = e.key === 'ArrowDown' ? (state.sel + 1) % n : (state.sel - 1 + n) % n;
    address.value = state.suggestions[state.sel].fill;
    renderSuggestions();
  }
});

// search = true: ausdrücklich suchen (auch wenn der Begriff wie eine Adresse aussieht, z. B. „node.js“).
function go(value, newTab = false, search = false) {
  if (!value.trim()) return;
  if (state.panel) closePanel();
  state.editing = false;
  address.blur();
  cubiq.send('nav:go', value, newTab, search);
}

function looksLikeUrl(text) {
  return /^[a-z]+:\/\//i.test(text) || (!/\s/.test(text) && /^[^\s/?#]+\.[a-z][a-z0-9-]{1,62}(:\d+)?([/?#].*)?$/i.test(text)) || /^localhost(:\d+)?/i.test(text);
}

async function updateSuggestions() {
  const input = address.value;
  const result = await cubiq.invoke('suggest', input).catch(() => null);
  if (!result || address.value !== input || document.activeElement !== address) return;
  const engine = CubiqEngines[state.settings.searchEngine] || CubiqEngines.duckduckgo;
  const list = [];
  const q = input.trim();
  if (looksLikeUrl(q)) list.push({ kind: 'url', value: q, fill: q, text: q, label: t('sg.open') });
  list.push({ kind: 'search', value: `?${q}`, fill: q, text: q, label: t('sg.searchWith', { engine: engine.name }) });
  for (const s of result.remote) list.push({ kind: 'search', value: `?${s}`, fill: s, text: s });
  for (const l of result.local) list.push({ kind: l.type, value: l.url, fill: l.url, text: l.title, url: l.url });
  // Suche mit „?“ markieren, damit „wort.de“-artige Suchbegriffe nicht als Adresse gelten
  state.suggestions = list.slice(0, 10).map((x) => (x.value.startsWith('?') ? { ...x, value: x.value.slice(1), search: true } : x));
  state.sel = -1;
  if (state.panel !== 'suggest') await openPanel('suggest');
  renderSuggestions();
}

function renderSuggestions() {
  const el = $('#suggest');
  const box = omnibox.getBoundingClientRect();
  el.style.left = `${box.left}px`;
  el.style.top = `${box.bottom + 6}px`;
  el.style.width = `${box.width}px`;
  el.innerHTML = state.suggestions
    .map((s, i) => {
      const ic = s.kind === 'bookmark' ? 'star' : s.kind === 'history' ? 'history' : s.kind === 'url' ? 'globe' : 'search';
      const main = s.url
        ? `<span class="sg-text">${esc(s.text)}</span><span class="sg-sep">–</span><span class="sg-url">${esc(prettyUrl(s.url))}</span>`
        : `<span class="sg-text">${esc(s.text)}</span>`;
      return `<div class="sg ${i === state.sel ? 'sel' : ''}" data-i="${i}">${icon(ic, 'icon-sm')}${main}${s.label ? `<span class="sg-label">${esc(s.label)}</span>` : ''}</div>`;
    })
    .join('');
}

$('#suggest').addEventListener('mousedown', (e) => {
  const row = e.target.closest('.sg');
  if (!row) return;
  e.preventDefault();
  const s = state.suggestions[Number(row.dataset.i)];
  if (!s) return;
  go(s.value, e.button === 1, Boolean(s.search));
});

// ---------------------------------------------------------------- Menüs über dem Tab

async function openPanel(name) {
  if (state.panel === name) return;
  const wasOpen = Boolean(state.panel);
  if (wasOpen) for (const p of document.querySelectorAll('.panel')) p.hidden = true;
  state.panel = name;
  if (!wasOpen) {
    const shot = await cubiq.invoke('ui:overlay', true).catch(() => null);
    if (state.panel !== name) return;
    $('#shot').style.backgroundImage = shot ? `url("${shot}")` : 'none';
    $('#shot').style.backgroundColor = activeTab()?.internal ? 'var(--color-base-950)' : '#fff';
  }
  $('#overlay').hidden = false;
  const el = $(name === 'suggest' ? '#suggest' : `#panel-${name}`);
  el.hidden = false;
}

async function closePanel() {
  if (!state.panel) return;
  if (state.panel === 'auth') answerAuth(null);
  // Schlüssel-Menü ohne Entsperren geschlossen: Was danach geschehen sollte, entfällt.
  if (state.panel === 'key' && state.vault.locked) keyAfterUnlock = null;
  state.panel = null;
  state.sel = -1;
  state.suggestions = [];
  for (const p of document.querySelectorAll('.panel')) p.hidden = true;
  $('#overlay').hidden = true;
  await cubiq.invoke('ui:overlay', false).catch(() => {});
  $('#shot').style.backgroundImage = 'none';
  $('#shot').style.backgroundColor = 'transparent';
}

$('#overlay').addEventListener('mousedown', (e) => {
  if (e.target.id === 'overlay') {
    closePanel();
    if (document.activeElement === address) address.blur();
  }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && state.panel && state.panel !== 'suggest') closePanel();
});

function placeUnder(el, anchor, align = 'right') {
  const r = anchor.getBoundingClientRect();
  el.style.top = `${r.bottom + 8}px`;
  if (align === 'right') {
    el.style.left = 'auto';
    el.style.right = `${Math.max(8, window.innerWidth - r.right)}px`;
  } else {
    el.style.right = 'auto';
    el.style.left = `${Math.max(8, r.left)}px`;
  }
}

function togglePanel(name, render) {
  if (state.panel === name) {
    closePanel();
    return;
  }
  render();
  openPanel(name);
}

// ---------------------------------------------------------------- Hauptmenü

function renderMenu() {
  const el = $('#panel-menu');
  const tab = activeTab();
  const zoom = Math.round((tab?.zoom || 1) * 100);
  const mod = state.platform === 'darwin' ? '⌘' : 'Strg+';
  const item = (action, ic, label, kbd = '') => `<button class="menu-item" data-action="${action}">${icon(ic)}<span>${esc(label)}</span>${kbd ? `<kbd>${kbd}</kbd>` : ''}</button>`;
  el.innerHTML = `
    <div class="panel-head"><img src="${LOGO}" alt=""><div><strong>Cubiq Browser</strong><small>${esc(t('ui.tagline'))}</small></div></div>
    ${item('new-tab', 'plus', t('tab.new'), `${mod}T`)}
    ${item('new-window', 'window', t('menu.newWindow'), `${mod}N`)}
    ${item('new-private', 'mask', t('menu.newPrivate'), `${mod}⇧N`)}
    <div class="menu-sep"></div>
    ${item('history', 'history', t('page.history'), state.platform === 'darwin' ? '⌘Y' : `${mod}H`)}
    ${item('downloads', 'download', t('page.downloads'), `${mod}J`)}
    ${item('bookmarks', 'bookmark', t('page.bookmarks'), `${mod}⇧O`)}
    ${item('passwords', 'key', t('page.passwords'))}
    ${item('totp', 'shieldCheck', t('totp.add'))}
    ${item('addons', 'puzzle', t('page.addons'))}
    <div class="menu-sep"></div>
    <div class="menu-row"><span>${esc(t('menu.zoom'))}</span>
      <button class="btn-icon" data-action="zoom-out">${icon('minus', 'icon-sm')}</button>
      <span class="zoom-value">${zoom} %</span>
      <button class="btn-icon" data-action="zoom-in">${icon('plus', 'icon-sm')}</button>
      <button class="btn-icon" data-action="fullscreen" title="${esc(t('menu.fullscreen'))}">${icon('fullscreen', 'icon-sm')}</button>
    </div>
    <div class="menu-sep"></div>
    ${item('find', 'find', t('menu.find'), `${mod}F`)}
    ${item('print', 'print', t('menu.print'), `${mod}P`)}
    ${item('save-page', 'download', t('ctx.savePage'))}
    ${item('devtools', 'code', t('menu.devtools'), 'F12')}
    <div class="menu-sep"></div>
    ${item('settings', 'settings', t('page.settings'), `${mod},`)}
    ${item('quit', 'exit', t('menu.quit'))}
  `;
  placeUnder(el, $('#menu-button'));
}

$('#menu-button').addEventListener('click', () => togglePanel('menu', renderMenu));
$('#panel-menu').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-action]');
  if (!btn) return;
  const a = btn.dataset.action;
  const keepOpen = a === 'zoom-in' || a === 'zoom-out';
  if (!keepOpen) closePanel();
  switch (a) {
    case 'new-tab': cubiq.send('tab:new'); break;
    case 'new-window': cubiq.send('window:new', false); break;
    case 'new-private': cubiq.send('window:new', true); break;
    case 'history': case 'downloads': case 'bookmarks': case 'settings': case 'passwords': case 'addons': cubiq.send('nav:internal', a); break;
    case 'totp': scanTotp(); break;
    case 'zoom-in': cubiq.send('zoom', 'in'); break;
    case 'zoom-out': cubiq.send('zoom', 'out'); break;
    case 'fullscreen': cubiq.send('window:control', 'fullscreen'); break;
    case 'find': openFind(); break;
    case 'print': case 'devtools': case 'quit': case 'save-page': cubiq.send('app:action', a); break;
    default: break;
  }
});

// ---------------------------------------------------------------- Seiten-Info & Shield

function renderSite() {
  const tab = activeTab();
  const el = $('#panel-site');
  if (!tab) return;
  const host = hostOf(tab.url);
  const web = /^https?:/.test(tab.url) && !tab.error;
  const secureLine =
    tab.secure === 'secure'
      ? `<div class="site-line good">${icon('lock')}<span>${esc(t('site.secure'))}</span></div>`
      : tab.secure === 'internal'
        ? `<div class="site-line good">${icon('cube')}<span>${esc(t('site.internal'))}</span></div>`
        : tab.error
          ? `<div class="site-line">${icon('info')}<span>${esc(t('site.notLoaded'))}</span></div>`
          : `<div class="site-line bad">${icon('warn')}<span>${esc(t('site.notSecure'))}</span></div>`;
  const vpnLine =
    state.vpn.state === 'connected'
      ? `<div class="site-line good">${icon('vpn')}<span>${esc(t('site.viaVpn', { server: state.vpn.server?.name || 'Cubiq VPN' }))}</span></div>`
      : `<div class="site-line">${icon('vpn')}<span>${esc(t('site.noVpn'))}</span></div>`;
  el.innerHTML = `
    <div class="site-host">${esc(host || tab.title)}</div>
    ${secureLine}
    ${web ? vpnLine : ''}
    ${web ? `
    <div class="shield-box">
      <div class="row">${icon(tab.shieldActive ? 'shieldCheck' : 'shieldOff')}<strong>${esc(t('shield.forSite'))}</strong>
        <label class="switch"><input type="checkbox" id="shield-site-toggle" ${tab.shieldActive ? 'checked' : ''} ${state.settings.shield ? '' : 'disabled'}><span></span></label>
      </div>
      <div class="shield-stat"><b>${tab.shieldActive ? tab.blocked : 0}</b><span class="muted">${esc(t('shield.blockedHere'))}</span></div>
      <p class="muted" style="margin-top:8px;font-size:12px">${esc(state.settings.shield ? (tab.shieldActive ? t('shield.onHint') : t('shield.offHint')) : t('shield.globalOff'))}</p>
    </div>` : ''}
    <button class="menu-item" data-action="settings">${icon('settings')}<span>${esc(t('site.settings'))}</span></button>
  `;
  const r = omnibox.getBoundingClientRect();
  el.style.left = `${r.left}px`;
  el.style.right = 'auto';
  el.style.top = `${r.bottom + 8}px`;
}

$('#site-button').addEventListener('click', () => {
  const tab = activeTab();
  if (!tab || !tab.displayUrl) {
    address.focus();
    return;
  }
  togglePanel('site', renderSite);
});
$('#shield-button').addEventListener('click', () => togglePanel('site', renderSite));
$('#panel-site').addEventListener('change', (e) => {
  if (e.target.id === 'shield-site-toggle') {
    cubiq.send('shield:toggle-site');
    closePanel();
  }
});
$('#panel-site').addEventListener('click', (e) => {
  if (e.target.closest('[data-action="settings"]')) {
    closePanel();
    cubiq.send('nav:internal', 'settings', 'shield');
  }
});

// ---------------------------------------------------------------- VPN

function vpnStateLabel(v) {
  if (v.state === 'connected') return t('vpn.connected');
  if (v.state === 'connecting') return t('vpn.connecting');
  if (v.state === 'error') return v.error === 'auth' ? t('vpn.errAuth') : t('vpn.errRetry');
  return t('vpn.off');
}

function renderVpnButton() {
  const btn = $('#vpn-button');
  const enabled = state.settings.vpnEnabled;
  btn.dataset.state = enabled ? state.vpn.state : 'off';
  btn.title = `${t('vpn.title')} – ${vpnStateLabel(enabled ? state.vpn : { state: 'off' })}`;
}

function renderVpn() {
  const el = $('#panel-vpn');
  const v = state.vpn;
  const enabled = state.settings.vpnEnabled;
  const servers = state.settings.vpnServers || [];
  const connected = enabled && v.state === 'connected';
  const busy = enabled && (v.state === 'connecting' || v.state === 'error');
  const uptime = connected && v.stats?.since ? Math.floor((Date.now() - v.stats.since) / 60000) : 0;
  const location = v.hello?.location ? String(v.hello.location).slice(0, 80) : '';
  el.innerHTML = `
    <div class="vpn-hero ${connected ? 'connected' : ''}">
      <div class="vpn-top">
        <img src="${LOGO}" alt="" width="34" height="34">
        <div><strong>Cubiq VPN</strong><span class="badge ${connected ? 'badge-live' : busy ? 'badge-caution' : 'badge-plain'}">${esc(vpnStateLabel(enabled ? v : { state: 'off' }))}</span></div>
        <button class="vpn-power ${connected ? 'on' : busy ? 'busy' : ''}" id="vpn-power" ${servers.length ? '' : 'disabled'} title="${esc(enabled ? t('vpn.disconnect') : t('vpn.connect'))}">${icon('power')}</button>
      </div>
      ${connected ? `
      <div class="vpn-stats">
        <div><small>${esc(t('vpn.ping'))}</small><b>${v.stats.latency != null ? `${v.stats.latency} ms` : '…'}</b></div>
        <div><small>${esc(t('vpn.traffic'))}</small><b>${formatBytes((v.stats.up || 0) + (v.stats.down || 0))}</b></div>
        <div><small>${esc(t('vpn.since'))}</small><b>${uptime < 60 ? `${uptime} min` : `${Math.floor(uptime / 60)} h`}</b></div>
      </div>` : ''}
    </div>
    <div class="vpn-body">
      ${servers.length
        ? servers.map((s) => `<button class="vpn-server ${s.id === state.settings.vpnServer ? 'sel' : ''}" data-server="${esc(s.id)}">${icon('server')}<span><strong>${esc(s.name)}</strong><small>${esc(s.location || (s.id === state.settings.vpnServer && connected && location) || hostOf(s.url.replace(/^ws/, 'http')))}</small></span></button>`).join('')
        : `<div class="vpn-empty">${esc(t('vpn.noServer'))}</div>`}
    </div>
    <div class="vpn-ip" id="vpn-ip">${esc(t('vpn.killSwitch'))}</div>
    <div class="vpn-actions">
      <button class="btn btn-sm" id="vpn-check">${icon('eye', 'icon-sm')}<span>${esc(t('vpn.checkIp'))}</span></button>
      <button class="btn btn-sm" id="vpn-manage">${icon('settings', 'icon-sm')}<span>${esc(t('vpn.manage'))}</span></button>
    </div>
  `;
  placeUnder(el, $('#vpn-button'));
}

$('#vpn-button').addEventListener('click', () => {
  togglePanel('vpn', renderVpn);
  // Gibt es inzwischen (neue) Server für alle? Die Liste zeichnet sich neu, sobald sich etwas ändert.
  if (state.panel === 'vpn') cubiq.invoke('vpn:sync').catch(() => {});
});

// Hat das Verbinden nicht geklappt, weil die Anmeldung am Server scheiterte, steht das im Menü.
function showVpnResult(res) {
  if (!res || res.ok !== false || !String(res.error || '').startsWith('enroll:')) return;
  const out = $('#vpn-ip');
  if (!out) return;
  const code = String(res.error).slice(7);
  out.textContent = t(code === 'rate' ? 'vpn.enrollRate' : code === 'full' ? 'vpn.enrollFull' : code === 'closed' ? 'vpn.enrollClosed' : 'vpn.enrollFailed');
  out.classList.add('is-error');
}

$('#panel-vpn').addEventListener('click', async (e) => {
  if (e.target.closest('#vpn-power')) {
    showVpnResult(await cubiq.invoke('vpn:toggle', !state.settings.vpnEnabled));
    return;
  }
  const server = e.target.closest('[data-server]');
  if (server) {
    showVpnResult(await cubiq.invoke('vpn:select', server.dataset.server));
    return;
  }
  if (e.target.closest('#vpn-manage')) {
    closePanel();
    cubiq.send('nav:internal', 'settings', 'vpn');
    return;
  }
  if (e.target.closest('#vpn-check')) {
    const out = $('#vpn-ip');
    out.textContent = t('vpn.checking');
    const res = await cubiq.invoke('vpn:check-ip');
    out.textContent = res.ok ? t('vpn.yourIp', { ip: res.ip }) : t('vpn.ipFailed');
  }
});

// ---------------------------------------------------------------- Downloads

function renderDownloadsButton() {
  const d = state.downloads;
  const btn = $('#downloads-button');
  btn.hidden = !d.items.length;
  btn.classList.toggle('active', d.active > 0);
  const ring = btn.querySelector('.ring');
  const p = d.progress < 0 ? 0.15 : d.progress;
  ring.style.strokeDashoffset = String(94.25 * (1 - p));
}

function renderDownloads() {
  const el = $('#panel-downloads');
  const items = state.downloads.items.slice(0, 6);
  el.innerHTML = `
    <div class="panel-head"><div><strong>${esc(t('page.downloads'))}</strong></div></div>
    ${items.length ? items.map((d) => {
      const pct = d.total ? Math.round((d.received / d.total) * 100) : 0;
      const meta = d.state === 'progressing'
        ? `${formatBytes(d.received)}${d.total ? ` / ${formatBytes(d.total)}` : ''}${d.paused ? ` · ${t('dl.paused')}` : ''}`
        : d.state === 'completed' ? formatBytes(d.total || d.received) : t(`dl.${d.state}`);
      return `<div class="dl" data-id="${esc(d.id)}" data-state="${esc(d.state)}">${icon(d.state === 'completed' ? 'file' : 'download')}
        <div class="dl-info"><div class="dl-name">${esc(d.filename)}</div><div class="dl-meta">${esc(meta)}</div>
        ${d.state === 'progressing' ? `<div class="dl-bar"><i style="width:${pct}%"></i></div>` : ''}</div>
        ${d.state === 'progressing' ? `<button class="btn-icon" data-dl="cancel" title="${esc(t('dl.cancel'))}">${icon('close', 'icon-sm')}</button>` : d.state === 'completed' ? `<button class="btn-icon" data-dl="show" title="${esc(t('dl.show'))}">${icon('folder', 'icon-sm')}</button>` : ''}
      </div>`;
    }).join('') : `<div class="panel-empty">${esc(t('dl.empty'))}</div>`}
    <div class="menu-sep"></div>
    <button class="menu-item" data-action="all">${icon('download')}<span>${esc(t('dl.all'))}</span></button>
  `;
  placeUnder(el, $('#downloads-button'));
}

$('#downloads-button').addEventListener('click', () => togglePanel('downloads', renderDownloads));
$('#panel-downloads').addEventListener('click', (e) => {
  if (e.target.closest('[data-action="all"]')) {
    closePanel();
    cubiq.send('nav:internal', 'downloads');
    return;
  }
  const row = e.target.closest('.dl');
  if (!row) return;
  // Knopf: abbrechen bzw. im Ordner zeigen. Klick auf die Zeile: fertige Datei öffnen.
  const action = e.target.closest('[data-dl]')?.dataset.dl || (row.dataset.state === 'completed' ? 'open' : null);
  if (!action) return;
  cubiq.send('download:action', row.dataset.id, action);
  if (action !== 'cancel') closePanel();
});

// ---------------------------------------------------------------- Anmeldung (Seite oder Proxy verlangt Zugangsdaten)

const authQueue = [];
let authCurrent = null;

function answerAuth(credentials) {
  if (!authCurrent) return;
  const id = authCurrent.id;
  authCurrent = null;
  if (credentials) cubiq.send('auth:reply', id, credentials.user, credentials.pass);
  else cubiq.send('auth:reply', id, null, null);
  setTimeout(nextAuth, 50);
}

async function nextAuth() {
  if (authCurrent || !authQueue.length) return;
  if (state.panel) await closePanel();
  authCurrent = authQueue.shift();
  const el = $('#panel-auth');
  el.innerHTML = `
    <div class="panel-head">${icon('lock')}<div><strong>${esc(t('auth.title'))}</strong><small>${esc(t(authCurrent.isProxy ? 'auth.proxy' : 'auth.text', { host: authCurrent.host }))}</small></div></div>
    <form id="auth-form" class="auth-form">
      <input class="input" id="auth-user" type="text" autocomplete="off" spellcheck="false" placeholder="${esc(t('auth.user'))}">
      <input class="input" id="auth-pass" type="password" autocomplete="off" placeholder="${esc(t('auth.pass'))}">
      <div class="auth-actions"><button type="button" class="btn" id="auth-cancel">${esc(t('auth.cancel'))}</button><button type="submit" class="btn btn-primary">${esc(t('auth.ok'))}</button></div>
    </form>`;
  const r = omnibox.getBoundingClientRect();
  el.style.left = `${Math.max(8, r.left)}px`;
  el.style.right = 'auto';
  el.style.top = `${r.bottom + 8}px`;
  await openPanel('auth');
  $('#auth-user')?.focus();
}

$('#panel-auth').addEventListener('submit', (e) => {
  e.preventDefault();
  const credentials = { user: $('#auth-user').value, pass: $('#auth-pass').value };
  const current = authCurrent;
  authCurrent = null; // closePanel soll nicht „abgebrochen“ melden
  closePanel();
  authCurrent = current;
  answerAuth(credentials);
});
$('#panel-auth').addEventListener('click', (e) => {
  if (e.target.closest('#auth-cancel')) closePanel();
});
cubiq.on('auth-request', (request) => {
  authQueue.push(request);
  nextAuth();
});

// ---------------------------------------------------------------- Schlüssel: Passwörter für diese Seite

let keyAfterUnlock = null; // was nach dem Entsperren geschehen soll (z. B. ein wartendes „Speichern“)
let keyGen = null; // zuletzt erzeugtes Passwort { password, strength, options }
let keySearch = ''; // Suche im Tresor
let keySearchSeq = 0;

function keyPlace() {
  const el = $('#panel-key');
  const anchor = $('#key-button').hidden ? omnibox : $('#key-button');
  const r = anchor.getBoundingClientRect();
  el.style.top = `${omnibox.getBoundingClientRect().bottom + 8}px`;
  el.style.left = 'auto';
  el.style.right = `${Math.max(8, window.innerWidth - r.right)}px`;
}

const STRENGTH = ['key.s0', 'key.s1', 'key.s2', 'key.s3', 'key.s4'];
const strengthBar = (score) =>
  `<span class="key-strength s${score}" title="${esc(t(STRENGTH[score] || 'key.s0'))}"><i></i><i></i><i></i><i></i></span><small class="key-strength-text">${esc(t(STRENGTH[score] || 'key.s0'))}</small>`;

function fmtUntil(time) {
  try {
    return new Date(time).toLocaleString(state.settings.language === 'en' ? 'en-GB' : 'de-DE', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

function rememberText(info) {
  if (info.remember === '15m') return t('key.remember15m');
  if (info.remember === 'session') return t('key.rememberSession');
  return t(info.remember === '1d' ? 'key.remember1d' : 'key.remember7d');
}

function loginRow(l, canFill) {
  return `<div class="key-row" data-id="${esc(l.id)}">${icon('user', 'icon-sm')}<span class="key-user"><b>${esc(l.username || t('key.noUser'))}</b>${l.host ? `<small>${esc(l.host)}</small>` : ''}</span>
      ${l.hasPassword && canFill ? `<button class="btn btn-sm btn-primary" data-key="fill">${esc(t('key.fill'))}</button>` : ''}
      ${l.username ? `<button class="btn-icon" data-key="username" title="${esc(t('key.copyUser'))}">${icon('user', 'icon-sm')}</button>` : ''}
      ${l.hasPassword ? `<button class="btn-icon" data-key="password" title="${esc(t('key.copyPw'))}">${icon('copy', 'icon-sm')}</button>` : ''}
      ${l.hasTotp ? `<button class="btn-icon" data-key="totp" title="${esc(t('key.copyCode'))}">${icon('shieldCheck', 'icon-sm')}</button>` : ''}
    </div>`;
}

async function renderKeyResults() {
  const box = $('#key-results');
  if (!box) return;
  const q = keySearch.trim();
  if (!q) {
    box.innerHTML = '';
    return;
  }
  const seq = ++keySearchSeq;
  const found = await cubiq.invoke('pw:search', q).catch(() => []);
  if (seq !== keySearchSeq || !$('#key-results')) return;
  const site = $('#panel-key').dataset.origin || '';
  box.innerHTML = found.length
    ? found.map((l) => loginRow(l, l.origin === site)).join('')
    : `<p class="key-text key-text-small">${esc(t('key.noResults'))}</p>`;
}

function renderKeyGen() {
  const box = $('#key-gen');
  if (!box || !keyGen) return;
  const o = keyGen.options;
  box.innerHTML = `
    <div class="key-gen-value"><code class="mono">${esc(keyGen.password)}</code>
      <button class="btn-icon" data-gen="again" title="${esc(t('key.genAgain'))}">${icon('reload', 'icon-sm')}</button></div>
    <div class="key-gen-meter">${strengthBar(keyGen.strength)}</div>
    <div class="key-gen-opts">
      <label>${esc(t('key.genLength'))} <b id="key-gen-len">${o.length}</b><input type="range" id="key-gen-range" min="8" max="64" value="${o.length}"></label>
      <label class="key-check"><input type="checkbox" id="key-gen-digits" ${o.digits ? 'checked' : ''}> ${esc(t('key.genDigits'))}</label>
      <label class="key-check"><input type="checkbox" id="key-gen-symbols" ${o.symbols ? 'checked' : ''}> ${esc(t('key.genSymbols'))}</label>
    </div>
    <div class="key-gen-actions">
      ${$('#panel-key').dataset.origin ? `<button class="btn btn-sm btn-primary" data-gen="fill">${esc(t('key.genFill'))}</button>` : ''}
      <button class="btn btn-sm" data-gen="copy">${icon('copy', 'icon-sm')}<span>${esc(t('key.genCopy'))}</span></button>
    </div>`;
}

async function newKeyGen(options) {
  keyGen = await cubiq.invoke('pw:generator', options).catch(() => null);
  renderKeyGen();
}

async function renderKey(error = '') {
  const el = $('#panel-key');
  const info = await cubiq.invoke('pw:site').catch(() => null);
  if (!info) return;
  state.vault = { locked: info.locked, hasMaster: info.hasMaster, needsSetup: info.needsSetup };
  el.dataset.origin = info.origin || '';
  if (info.needsSetup) {
    // Noch kein Tresorpasswort: zuerst festlegen. Ohne geht nichts – so sind die Passwörter immer geschützt.
    el.innerHTML = `
      <div class="panel-head">${icon('lock')}<div><strong>${esc(t('key.setupTitle'))}</strong><small>${esc(t('key.setupSub'))}</small></div></div>
      <p class="key-text">${esc(t('key.setupText'))}</p>
      <form class="key-form" id="key-form" data-mode="setup">
        <input class="input" id="key-new" type="password" autocomplete="new-password" placeholder="${esc(t('key.setupNew'))}">
        <input class="input" id="key-repeat" type="password" autocomplete="new-password" placeholder="${esc(t('key.setupRepeat'))}">
        <p class="key-warn">${esc(t('key.setupWarn'))}</p>
        ${error ? `<span class="key-error">${esc(error)}</span>` : ''}
        <button type="submit" class="btn btn-primary">${esc(t('key.setupSave'))}</button>
      </form>`;
    keyPlace();
    setTimeout(() => $('#key-new')?.focus(), 30);
    return;
  }
  if (info.locked) {
    el.innerHTML = `
      <div class="panel-head">${icon('lock')}<div><strong>${esc(t('key.lockedTitle'))}</strong><small>${esc(rememberText(info))}</small></div></div>
      <p class="key-text">${esc(t('key.lockedText'))}</p>
      <form class="key-form" id="key-form" data-mode="unlock">
        <input class="input" id="key-master" type="password" autocomplete="off" placeholder="${esc(t('key.master'))}">
        ${error ? `<span class="key-error">${esc(error)}</span>` : ''}
        <button type="submit" class="btn btn-primary">${esc(t('key.unlock'))}</button>
      </form>`;
    keyPlace();
    setTimeout(() => $('#key-master')?.focus(), 30);
    return;
  }
  const rows = info.logins.map((l) => loginRow(l, Boolean(info.origin))).join('');
  el.innerHTML = `
    <div class="panel-head">${icon('key')}<div><strong>${esc(t('key.title'))}</strong><small>${esc(info.origin ? info.host : t('key.insecure'))}</small></div></div>
    ${info.origin ? rows || `<p class="key-text">${esc(t('key.none', { host: info.host }))}</p>` : `<p class="key-text">${esc(t('key.insecureText'))}</p>`}
    <div class="key-section">
      <div class="key-section-title">${icon('bolt', 'icon-sm')}<span>${esc(t('key.genTitle'))}</span></div>
      <div id="key-gen" class="key-gen"></div>
    </div>
    <div class="key-section">
      <div class="key-search">${icon('search', 'icon-sm')}<input class="input" id="key-search" type="search" autocomplete="off" spellcheck="false" placeholder="${esc(t('key.search'))}" value="${esc(keySearch)}"></div>
      <div id="key-results"></div>
    </div>
    <div class="menu-sep"></div>
    <button class="menu-item" data-action="all">${icon('key')}<span>${esc(t('key.all'))}</span></button>
    <button class="menu-item" data-action="lock">${icon('lock')}<span>${esc(t('key.lock'))}</span></button>
    <p class="key-until">${esc(info.unlockedUntil ? t('key.until', { date: fmtUntil(info.unlockedUntil) }) : t('key.untilQuit'))}</p>`;
  keyPlace();
  if (keyGen) renderKeyGen();
  else newKeyGen();
  renderKeyResults();
}

async function openKey() {
  if (state.panel === 'key') return closePanel();
  await renderKey();
  openPanel('key');
}

$('#key-button').addEventListener('click', openKey);
// Aus dem Menü am Anmeldefeld („Tresor entsperren“): das Schlüssel-Menü öffnen.
cubiq.on('open-key', () => {
  if (state.panel !== 'key') openKey();
});
$('#panel-key').addEventListener('submit', async (e) => {
  e.preventDefault();
  const mode = e.target.dataset.mode;
  let res;
  if (mode === 'setup') {
    const next = $('#key-new').value;
    if (next.length < 10) return renderKey(t('key.setupWeak'));
    if (next !== $('#key-repeat').value) return renderKey(t('key.setupMismatch'));
    res = await cubiq.invoke('pw:setup', next).catch(() => ({ ok: false, error: 'failed' }));
    if (!res.ok) return renderKey(res.error === 'weak' ? t('key.setupWeak') : t('key.failed'));
  } else {
    res = await cubiq.invoke('pw:unlock', $('#key-master').value).catch(() => ({ ok: false, error: 'wrong' }));
    if (!res.ok) return renderKey(res.error === 'locked' ? t('key.wait', { seconds: res.retryInSeconds || 30 }) : t('key.wrong'));
  }
  state.vault.locked = false;
  state.vault.needsSetup = false;
  renderToolbar();
  const after = keyAfterUnlock;
  keyAfterUnlock = null;
  if (after) {
    closePanel();
    after();
  } else {
    renderKey();
  }
});
$('#panel-key').addEventListener('input', (e) => {
  if (e.target.id === 'key-search') {
    keySearch = e.target.value;
    renderKeyResults();
  } else if (e.target.id === 'key-gen-range') {
    $('#key-gen-len').textContent = e.target.value;
  }
});
$('#panel-key').addEventListener('change', (e) => {
  if (!keyGen || !['key-gen-range', 'key-gen-digits', 'key-gen-symbols'].includes(e.target.id)) return;
  newKeyGen({ length: Number($('#key-gen-range').value), digits: $('#key-gen-digits').checked, symbols: $('#key-gen-symbols').checked });
});
$('#panel-key').addEventListener('click', (e) => {
  const action = e.target.closest('[data-action]')?.dataset.action;
  if (action === 'all') {
    closePanel();
    cubiq.send('nav:internal', 'passwords');
    return;
  }
  if (action === 'lock') {
    cubiq.send('pw:lock');
    keyGen = null;
    keySearch = '';
    closePanel();
    return;
  }
  const gen = e.target.closest('[data-gen]')?.dataset.gen;
  if (gen && keyGen) {
    if (gen === 'again') newKeyGen(keyGen.options);
    else if (gen === 'copy') {
      cubiq.send('pw:copy-generated', keyGen.password);
      e.target.closest('[data-gen]').classList.add('on');
    } else if (gen === 'fill') {
      cubiq.send('pw:fill-generated', keyGen.password);
      keyGen = null; // ein Passwort nur einmal vorschlagen
      closePanel();
    }
    return;
  }
  const btn = e.target.closest('[data-key]');
  const row = e.target.closest('.key-row');
  if (!btn || !row) return;
  if (btn.dataset.key === 'fill') {
    closePanel();
    cubiq.send('pw:fill', row.dataset.id);
  } else {
    cubiq.send('pw:copy', row.dataset.id, btn.dataset.key);
    btn.title = t('key.copied');
    btn.classList.add('on');
  }
});
cubiq.on('pw-state', (v) => {
  state.vault = { locked: Boolean(v.locked), hasMaster: Boolean(v.hasMaster), needsSetup: Boolean(v.needsSetup) };
  if (v.locked) {
    keyGen = null;
    keySearch = '';
  }
  renderToolbar();
  if (state.panel === 'key') renderKey();
});

// ---------------------------------------------------------------- Übersetzen

const TR_LANGS = [
  ['de', 'Deutsch'], ['en', 'English'], ['fr', 'Français'], ['es', 'Español'], ['it', 'Italiano'], ['nl', 'Nederlands'],
  ['pl', 'Polski'], ['tr', 'Türkçe'], ['ru', 'Русский'], ['uk', 'Українська'], ['pt', 'Português'], ['ar', 'العربية'],
  ['zh-CN', '中文'], ['ja', '日本語'],
];

function renderTranslate() {
  const el = $('#panel-translate');
  const tab = activeTab();
  if (!tab) return;
  const current = tab.translated ? tab.translateLang : '';
  const name = (TR_LANGS.find((l) => l[0] === current) || [])[1] || current;
  el.innerHTML = `
    <div class="panel-head">${icon('translate')}<div><strong>${esc(t('tr.title'))}</strong>${current ? `<small>${esc(t('tr.active', { lang: name }))}</small>` : ''}</div></div>
    ${current ? `<button class="menu-item" data-lang="">${icon('back')}<span>${esc(t('tr.original'))}</span></button><div class="menu-sep"></div>` : ''}
    <div class="tr-label">${esc(t('tr.to'))}</div>
    <div class="tr-langs">${TR_LANGS.map(([code, label]) => `<button class="menu-item ${code === current ? 'sel' : ''}" data-lang="${esc(code)}"><span>${esc(label)}</span></button>`).join('')}</div>
    <p class="tr-note">${esc(t('tr.note'))}</p>`;
  placeUnder(el, $('#translate-button'));
}

$('#translate-button').addEventListener('click', () => togglePanel('translate', renderTranslate));
$('#panel-translate').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-lang]');
  if (!btn) return;
  closePanel();
  cubiq.send('translate', btn.dataset.lang);
});

// ---------------------------------------------------------------- Add-ons

function renderAddonsButton() {
  $('#addons-button').hidden = !state.addons.some((a) => a.enabled);
}

function renderAddons() {
  const el = $('#panel-addons');
  const active = state.addons.filter((a) => a.enabled);
  el.innerHTML = `
    <div class="panel-head">${icon('puzzle')}<div><strong>${esc(t('addons.title'))}</strong></div></div>
    ${active.length ? active.map((a) => `<div class="addon-row">
        <button class="menu-item" data-addon="${esc(a.id)}" data-kind="popup" ${a.hasPopup ? '' : 'disabled'} title="${esc(a.description || a.name)}">${icon('puzzle')}<span>${esc(a.name)}</span></button>
        ${a.hasOptions ? `<button class="btn-icon" data-addon="${esc(a.id)}" data-kind="options" title="${esc(t('addons.options'))}">${icon('settings', 'icon-sm')}</button>` : ''}
      </div>`).join('') : `<div class="panel-empty">${esc(t('addons.none'))}</div>`}
    <div class="menu-sep"></div>
    <button class="menu-item" data-action="manage">${icon('puzzle')}<span>${esc(t('addons.manage'))}</span></button>
  `;
  placeUnder(el, $('#addons-button'));
}

$('#addons-button').addEventListener('click', () => togglePanel('addons', renderAddons));
$('#panel-addons').addEventListener('click', (e) => {
  if (e.target.closest('[data-action="manage"]')) {
    closePanel();
    cubiq.send('nav:internal', 'addons');
    return;
  }
  const btn = e.target.closest('[data-addon]');
  if (!btn || btn.disabled) return;
  closePanel();
  cubiq.send('addon:open', btn.dataset.addon, btn.dataset.kind);
});
cubiq.on('addons', (list) => {
  state.addons = list || [];
  renderAddonsButton();
  if (state.panel === 'addons') renderAddons();
});

// ---------------------------------------------------------------- Passwort speichern?

const pwQueue = [];
let pwCurrent = null;

function showPw() {
  if (pwCurrent || !pwQueue.length) return;
  pwCurrent = pwQueue.shift();
  $('#pw-text').textContent = t(pwCurrent.update ? 'pw.update' : 'pw.save', { host: pwCurrent.host });
  $('#pw-user').textContent = pwCurrent.username ? t('pw.user', { user: pwCurrent.username }) : '';
  $('#pw-yes').textContent = t(pwCurrent.update ? 'pw.yesUpdate' : 'pw.yes');
  $('#pw-never').textContent = t('pw.never');
  $('#pw-never').hidden = Boolean(pwCurrent.update);
  $('#pw-no').title = t('pw.no');
  $('#pwbar').hidden = false;
}

function answerPw(answer) {
  if (!pwCurrent) return;
  cubiq.send('pw:answer', pwCurrent.id, answer);
  pwCurrent = null;
  $('#pwbar').hidden = true;
  showPw();
}

$('#pw-yes').addEventListener('click', async () => {
  // Gesperrter Tresor: erst das Hauptpasswort abfragen, dann speichern.
  const info = await cubiq.invoke('pw:site').catch(() => null);
  if (info && info.locked) {
    // Nur genau diese Rückfrage speichern – ist sie bis zum Entsperren erledigt, passiert nichts.
    const id = pwCurrent && pwCurrent.id;
    keyAfterUnlock = () => {
      if (pwCurrent && pwCurrent.id === id) answerPw('save');
    };
    await renderKey();
    openPanel('key');
    return;
  }
  answerPw('save');
});
$('#pw-never').addEventListener('click', () => answerPw('never'));
$('#pw-no').addEventListener('click', () => answerPw('dismiss'));
cubiq.on('pw-prompt', (prompt) => {
  pwQueue.push(prompt);
  showPw();
});

// ---------------------------------------------------------------- Partner von Cubiq (Leiste)

// Hinweise auf Partner zeigt der Browser selbst – nicht die Webseite. Immer als „Anzeige“ gekennzeichnet, immer zu
// schließen; wie oft etwas erscheint, bestimmt der Hauptprozess. Bilder sind eingebettet (data:image/…).
// Hier lebt nur die Leiste; die Einblendung zeigt die Startseite selbst (dort stört sie niemanden beim Tippen).
const partnerImage = (p) => (p && typeof p.image === 'string' && /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(p.image) ? p.image : '');
let barPartner = null;
let lastPartnerMoment = 0;

function showPartnerBar(p) {
  barPartner = p;
  const img = $('#partner-bar-img');
  const src = partnerImage(p);
  img.hidden = !src;
  if (src) img.src = src;
  $('#partner-bar-name').textContent = p.name;
  $('#partner-bar-text').textContent = p.text || p.host || '';
  $('#partner-bar-open').title = t('pt.openTitle', { name: p.name, host: p.host || '' });
  $('#partnerbar').hidden = false;
  cubiq.send('partner:shown', p.id); // erst jetzt gilt sie als gezeigt
}

$('#partner-bar-open').addEventListener('click', () => {
  if (barPartner) cubiq.send('partner:open', barPartner.id);
  $('#partnerbar').hidden = true;
});
$('#partner-bar-close').addEventListener('click', () => ($('#partnerbar').hidden = true));

// Ein passender Moment für die Leiste: nach dem Start und wenn ein neuer Tab aufgeht – nur, solange die Startseite
// zu sehen ist. So verschiebt sie nie den Inhalt einer Webseite, auf der gerade jemand klicken will. Nicht in
// privaten Fenstern.
const onStartPage = () => {
  const tab = activeTab();
  return Boolean(tab && tab.internal && !tab.loading && /^cubiq:\/\/newtab/.test(tab.url || ''));
};

async function partnerMoment() {
  if (state.isPrivate || !$('#partnerbar').hidden || !onStartPage() || Date.now() - lastPartnerMoment < 30000) return;
  lastPartnerMoment = Date.now();
  const bar = await cubiq.invoke('partner:next').catch(() => null);
  if (bar && onStartPage()) showPartnerBar(bar);
}

// ---------------------------------------------------------------- 2-Faktor hinzufügen (QR-Code auf der Seite)

let infoAction = null;

function showInfo(text, { code = '', error = false, actionLabel = '', action = null } = {}) {
  $('#info-text').textContent = text;
  $('#info-code').textContent = code ? ` ${code.replace(/(\d{3})(?=\d)/g, '$1 ')}` : '';
  $('#infobar').classList.toggle('is-error', error);
  const btn = $('#info-action');
  btn.hidden = !actionLabel;
  btn.textContent = actionLabel;
  infoAction = action;
  $('#info-close').title = t('ui.close');
  $('#infobar').hidden = false;
}

$('#info-action').addEventListener('click', () => infoAction && infoAction());
$('#info-close').addEventListener('click', () => ($('#infobar').hidden = true));

async function scanTotp() {
  // Erst das Menü schließen – gescannt wird, was auf der Seite wirklich zu sehen ist.
  await closePanel();
  await new Promise((resolve) => setTimeout(resolve, 250));
  const res = await cubiq.invoke('totp:scan').catch(() => ({ ok: false, error: 'failed' }));
  if (!res.ok && (res.error === 'locked' || res.error === 'setup')) {
    // Tresor zu: erst das Tresorpasswort, danach wird gleich gescannt.
    keyAfterUnlock = scanTotp;
    await renderKey();
    openPanel('key');
    return;
  }
  if (!res.ok) {
    const key = { 'no-qr': 'totp.noQr', 'bad-page': 'totp.badPage', 'not-totp': 'totp.notTotp' }[res.error] || 'totp.failed';
    showInfo(t(key), { error: true });
    return;
  }
  showInfo(t('totp.saved', { host: res.host, account: res.account || res.issuer || '' }).replace(/\s+\(\)/, ''), {
    code: res.code,
    actionLabel: t('totp.copy'),
    action: () => cubiq.send('totp:copy', res.id),
  });
}

// ---------------------------------------------------------------- Lesezeichenleiste

function renderBookmarksBar() {
  const bar = $('#bookmarksbar');
  bar.hidden = !state.settings.bookmarksBar;
  if (bar.hidden) return;
  if (!state.bookmarks.length) {
    bar.innerHTML = `<span class="bm-empty">${esc(t('bm.barEmpty'))}</span>`;
    return;
  }
  bar.innerHTML = state.bookmarks
    .slice(0, 40)
    .map((b) => `<button class="bm" data-url="${esc(b.url)}" title="${esc(b.title)}\n${esc(b.url)}">${letterTile(b.url, b.title)}<span>${esc(b.title || hostOf(b.url))}</span></button>`)
    .join('');
}

$('#bookmarksbar').addEventListener('click', (e) => {
  const b = e.target.closest('.bm');
  if (b) cubiq.send('bookmark:open', b.dataset.url, e.ctrlKey || e.metaKey);
});
$('#bookmarksbar').addEventListener('auxclick', (e) => {
  const b = e.target.closest('.bm');
  if (b && e.button === 1) cubiq.send('bookmark:open', b.dataset.url, true);
});

// ---------------------------------------------------------------- Suche auf der Seite

const findInput = $('#find-input');

function openFind() {
  $('#findbar').hidden = false;
  findInput.focus();
  findInput.select();
  if (findInput.value) cubiq.send('find:query', findInput.value, {});
}

function closeFind() {
  $('#findbar').hidden = true;
  cubiq.send('find:stop');
  $('#find-count').textContent = '';
  cubiq.send('ui:focus-page');
}

findInput.addEventListener('input', () => cubiq.send('find:query', findInput.value, {}));
findInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') cubiq.send('find:query', findInput.value, { forward: !e.shiftKey, findNext: true });
  if (e.key === 'Escape') closeFind();
});
$('#find-next').addEventListener('click', () => cubiq.send('find:query', findInput.value, { forward: true, findNext: true }));
$('#find-prev').addEventListener('click', () => cubiq.send('find:query', findInput.value, { forward: false, findNext: true }));
$('#find-close').addEventListener('click', closeFind);

// ---------------------------------------------------------------- Fenster

document.querySelectorAll('[data-win]').forEach((b) => b.addEventListener('click', () => cubiq.send('window:control', b.dataset.win)));
$('#tabbar').addEventListener('dblclick', (e) => {
  if (e.target.closest('.drag-space') && state.platform !== 'darwin') cubiq.send('window:control', 'maximize');
});

// ---------------------------------------------------------------- Nachrichten vom Hauptprozess

function rerenderOpenPanel() {
  if (state.panel === 'vpn') renderVpn();
  if (state.panel === 'menu') renderMenu();
  if (state.panel === 'downloads') renderDownloads();
}

cubiq.on('init', (d) => {
  state.settings = d.settings;
  state.bookmarks = d.bookmarks;
  state.addons = d.addons || [];
  if (d.vault) state.vault = { locked: Boolean(d.vault.locked), hasMaster: Boolean(d.vault.hasMaster) };
  state.vpn = d.vpn;
  applyLanguage();
  for (const tab of d.tabs) {
    state.tabs.set(tab.id, tab);
    if (!state.order.includes(tab.id)) state.order.push(tab.id);
    renderTab(tab);
  }
  if (d.activeId) state.activeId = d.activeId;
  for (const tab of state.tabs.values()) renderTab(tab);
  reorderTabs();
  renderToolbar();
  renderVpnButton();
  renderBookmarksBar();
  renderAddonsButton();
  setTimeout(partnerMoment, 4000);
});
cubiq.on('tab-added', ({ tab, index }) => {
  state.tabs.set(tab.id, tab);
  state.order = state.order.filter((id) => id !== tab.id);
  state.order.splice(index, 0, tab.id);
  renderTab(tab);
  reorderTabs();
});
cubiq.on('tab-update', (tab) => {
  state.tabs.set(tab.id, tab);
  renderTab(tab);
  if (tab.id === state.activeId) {
    renderToolbar();
    if (state.panel === 'site') renderSite();
    if (state.panel === 'menu') $('#panel-menu .zoom-value').textContent = `${Math.round((tab.zoom || 1) * 100)} %`;
  }
});
cubiq.on('tab-removed', (id) => {
  state.tabs.delete(id);
  state.order = state.order.filter((x) => x !== id);
  tabsEl.querySelector(`[data-id="${id}"]`)?.remove();
  sizeTabs();
});
cubiq.on('tab-active', (id) => {
  state.activeId = id;
  if (state.panel) closePanel();
  state.editing = false;
  for (const tab of state.tabs.values()) renderTab(tab);
  renderToolbar();
  // Hat die Adressleiste den Fokus behalten (z. B. Strg+T aus der Adressleiste), gilt sie weiter als „in Arbeit“.
  state.editing = document.activeElement === address && document.hasFocus();
  if (!$('#findbar').hidden) closeFind();
  tabsEl.querySelector(`[data-id="${id}"]`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  setTimeout(partnerMoment, 1500);
});
cubiq.on('tabs-order', (order) => {
  state.order = order;
  reorderTabs();
});
cubiq.on('settings', (s) => {
  const langChanged = s.language !== state.settings.language;
  state.settings = s;
  if (langChanged) applyLanguage();
  renderVpnButton();
  renderBookmarksBar();
  renderToolbar();
  for (const tab of state.tabs.values()) renderTab(tab);
  rerenderOpenPanel();
});
cubiq.on('bookmarks', (list) => {
  state.bookmarks = list;
  renderBookmarksBar();
});
cubiq.on('vpn', (v) => {
  state.vpn = v;
  renderVpnButton();
  if (state.panel === 'vpn') renderVpn();
});
cubiq.on('downloads', (d) => {
  state.downloads = d;
  renderDownloadsButton();
  if (state.panel === 'downloads') renderDownloads();
});
cubiq.on('download-started', () => {
  const btn = $('#downloads-button');
  btn.hidden = false;
  btn.animate([{ transform: 'translateY(-6px)' }, { transform: 'none' }], { duration: 400, easing: 'cubic-bezier(.3,.7,.4,1.4)' });
});
cubiq.on('focus-omnibox', () => {
  if (state.panel && state.panel !== 'suggest') closePanel();
  address.focus();
  address.select();
  // focus() löst kein Ereignis aus, wenn die Leiste den Fokus schon hat – Zustand deshalb hier setzen.
  state.editing = true;
  omnibox.classList.add('focused');
});
cubiq.on('find-open', openFind);
cubiq.on('find-next', (o) => {
  if ($('#findbar').hidden) openFind();
  else cubiq.send('find:query', findInput.value, { forward: o?.forward !== false, findNext: true });
});
cubiq.on('find-result', (r) => {
  $('#find-count').textContent = findInput.value ? t('find.count', { active: r.active || 0, total: r.matches || 0 }) : '';
});
cubiq.on('win-state', (w) => {
  document.body.classList.toggle('maximized', w.maximized);
  chromeEl.hidden = Boolean(w.htmlFullscreen);
});

window.addEventListener('resize', () => {
  if (state.panel === 'suggest') renderSuggestions();
  else if (state.panel) closePanel();
});
