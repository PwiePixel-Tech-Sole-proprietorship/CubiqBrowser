/* global CubiqI18n */
// Cubiq Browser – Verlauf (cubiq://history/): Suche, Gruppen nach Tag, Nachladen beim Scrollen, Einträge entfernen.
// Die Seite lädt nichts aus dem Netz. Alles kommt über window.cubiq aus dem Hauptprozess. Titel und Adressen aus dem
// Verlauf sind fremde Daten und werden nur als Text eingesetzt – nie als HTML.

(function () {
  'use strict';

  CubiqI18n.add({
    de: {
      'his.search': 'Verlauf durchsuchen',
      'his.searchClear': 'Suche leeren',
      'his.clear': 'Browserdaten löschen …',
      'his.clearHint': 'Öffnet die Einstellungen – dort lassen sich Verlauf, Cookies und Cache löschen',
      'his.today': 'Heute',
      'his.yesterday': 'Gestern',
      'his.countOne': '1 Eintrag',
      'his.countMany': '{count} Einträge',
      'his.resultsOne': '1 Treffer für „{q}“',
      'his.resultsMany': '{count} Treffer für „{q}“',
      'his.remove': 'Aus dem Verlauf entfernen',
      'his.removeNamed': '„{title}“ aus dem Verlauf entfernen',
      'his.removeFailed': 'Der Eintrag ließ sich nicht entfernen.',
      'his.emptyTitle': 'Noch kein Verlauf',
      'his.emptyText': 'Seiten, die du besuchst, findest du hier wieder. In privaten Fenstern merkt sich Cubiq nichts.',
      'his.noneTitle': 'Nichts gefunden',
      'his.noneText': 'Zu „{q}“ steht nichts im Verlauf. Gesucht wird in Titeln und Adressen.',
      'his.resetSearch': 'Suche zurücksetzen',
      'his.loading': 'Lädt …',
      'his.more': 'Mehr laden',
      'his.loadFailed': 'Der Verlauf ließ sich nicht laden.',
      'his.retry': 'Erneut versuchen',
    },
    en: {
      'his.search': 'Search history',
      'his.searchClear': 'Clear search',
      'his.clear': 'Clear browsing data …',
      'his.clearHint': 'Opens the settings, where you can clear history, cookies and cache',
      'his.today': 'Today',
      'his.yesterday': 'Yesterday',
      'his.countOne': '1 entry',
      'his.countMany': '{count} entries',
      'his.resultsOne': '1 result for “{q}”',
      'his.resultsMany': '{count} results for “{q}”',
      'his.remove': 'Remove from history',
      'his.removeNamed': 'Remove “{title}” from history',
      'his.removeFailed': 'Could not remove the entry.',
      'his.emptyTitle': 'No history yet',
      'his.emptyText': 'Pages you visit show up here. In private windows Cubiq remembers nothing.',
      'his.noneTitle': 'Nothing found',
      'his.noneText': 'Nothing in your history matches “{q}”. Titles and addresses are searched.',
      'his.resetSearch': 'Reset search',
      'his.loading': 'Loading …',
      'his.more': 'Load more',
      'his.loadFailed': 'Could not load the history.',
      'his.retry': 'Try again',
    },
  });

  const $ = (sel, root = document) => root.querySelector(sel);
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const PAGE = 200; // so viele Einträge kommen je Abruf
  const TONES = 8; // Anzahl der Kachel-Farben in lists.css

  const bridge = window.cubiq;
  const call = (method, ...args) => (bridge ? bridge.call(method, ...args) : Promise.reject(new Error('no-bridge')));

  const state = {
    lang: 'de',
    q: '',
    items: [], // bisher geladene Einträge, neueste zuerst
    ids: new Set(),
    total: 0,
    offset: 0, // wie weit der Kern schon gelesen wurde
    done: false,
    loading: false,
    failed: false,
    ready: false,
    seq: 0, // verwirft Antworten auf überholte Abfragen
  };
  const groups = new Map(); // Tag → { section, list }

  const t = (key, vars) => CubiqI18n.t(state.lang, key, vars);

  // ---------------------------------------------------------------- Helfer

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  function icon(name, cls = '') {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('class', `icon ${cls}`.trim());
    svg.setAttribute('aria-hidden', 'true');
    const use = document.createElementNS(SVG_NS, 'use');
    use.setAttribute('href', `#i-${name}`);
    svg.append(use);
    return svg;
  }

  function parseUrl(url) {
    try {
      return new URL(url);
    } catch {
      return null;
    }
  }

  function isWebUrl(url) {
    const u = parseUrl(url);
    return Boolean(u && (u.protocol === 'http:' || u.protocol === 'https:'));
  }

  function hostOf(url) {
    const u = parseUrl(url);
    return u ? u.hostname.replace(/^www\./, '') : '';
  }

  // Farbige Buchstaben-Kachel statt Favicon – die Farbe hängt am Rechnernamen, geladen wird dafür nichts.
  function letterTile(host, fallback) {
    const name = host || fallback || '?';
    let h = 0;
    for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    const tile = el('span', 'lp-tile');
    tile.setAttribute('aria-hidden', 'true');
    tile.append(el('span', `letter lp-tone-${h % TONES}`, Array.from(name)[0] || '?'));
    return tile;
  }

  function prettyUrl(url) {
    const text = String(url || '')
      .replace(/^https:\/\//i, '')
      .replace(/^www\./i, '')
      .replace(/^([^/?#]+)\/$/, '$1');
    return text.length > 240 ? `${text.slice(0, 240)}…` : text;
  }

  function locale() {
    const nav = navigator.language || '';
    return nav.toLowerCase().startsWith(state.lang) ? nav : state.lang;
  }

  function fmtNumber(n) {
    try {
      return new Intl.NumberFormat(locale()).format(n);
    } catch {
      return String(n);
    }
  }

  function dayKey(time) {
    const d = new Date(time);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function dayLabel(time) {
    const d = new Date(time);
    const now = new Date();
    const sameYear = d.getFullYear() === now.getFullYear();
    const full = d.toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'long', ...(sameYear ? {} : { year: 'numeric' }) });
    const key = dayKey(time);
    if (key === dayKey(now.getTime())) return { main: t('his.today'), sub: full };
    const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
    if (key === dayKey(yesterday.getTime())) return { main: t('his.yesterday'), sub: full };
    return { main: full, sub: '' };
  }

  function fmtTime(time) {
    return new Date(time).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' });
  }

  let toastTimer = 0;
  function toast(text, isError = false) {
    const node = $('#toast');
    node.textContent = text;
    node.classList.toggle('is-error', isError);
    node.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => node.classList.remove('show'), isError ? 4500 : 1800);
  }

  // ---------------------------------------------------------------- Anzeige

  function titleOf(item) {
    const title = String(item.title || '').trim();
    if (title && title !== item.url) return title.slice(0, 300);
    return hostOf(item.url) || prettyUrl(item.url);
  }

  function buildRow(item) {
    const li = el('li', 'lp-row');
    li.dataset.id = item.id;

    const time = el('time', 'lp-time', fmtTime(item.time));
    time.dateTime = new Date(item.time).toISOString();

    const title = titleOf(item);
    // Nur echte Webadressen werden zu einem Link; alles andere bleibt ein Knopf ohne Ziel.
    const web = isWebUrl(item.url);
    const main = el(web ? 'a' : 'button', 'lp-main');
    if (web) {
      main.href = item.url;
      main.rel = 'noreferrer noopener';
    } else {
      main.type = 'button';
    }
    main.title = `${title}\n${item.url}`;
    main.append(el('span', 'lp-title', title), el('span', 'lp-sub', prettyUrl(item.url)));

    const actions = el('div', 'lp-actions');
    const remove = el('button', 'btn-icon is-danger');
    remove.type = 'button';
    remove.dataset.remove = '';
    remove.title = t('his.remove');
    remove.setAttribute('aria-label', t('his.removeNamed', { title }));
    remove.append(icon('close', 'icon-sm'));
    actions.append(remove);

    li.append(time, letterTile(hostOf(item.url), title), main, actions);
    return li;
  }

  function groupFor(time) {
    const key = dayKey(time);
    let group = groups.get(key);
    if (!group) {
      const section = el('section', 'lp-group');
      const label = dayLabel(time);
      const heading = el('h2', 'lp-day', label.main);
      heading.id = `day-${key}`;
      if (label.sub) heading.append(el('span', '', label.sub));
      const list = el('ul', 'card lp-list');
      list.setAttribute('aria-labelledby', heading.id);
      section.append(heading, list);
      $('#groups').append(section);
      group = { section, list };
      groups.set(key, group);
    }
    return group;
  }

  function appendRows(items) {
    for (const item of items) groupFor(item.time).list.append(buildRow(item));
  }

  function clearRows() {
    groups.clear();
    $('#groups').replaceChildren();
  }

  function renderAll() {
    clearRows();
    appendRows(state.items);
    renderStatus();
  }

  function renderStatus() {
    const summary = $('#summary');
    if (!state.ready || !state.total) summary.textContent = '';
    else if (state.q) summary.textContent = state.total === 1 ? t('his.resultsOne', { q: state.q }) : t('his.resultsMany', { count: fmtNumber(state.total), q: state.q });
    else summary.textContent = state.total === 1 ? t('his.countOne') : t('his.countMany', { count: fmtNumber(state.total) });

    // Leerer Zustand: entweder gibt es noch gar keinen Verlauf oder die Suche findet nichts.
    const empty = state.ready && !state.loading && !state.failed && state.items.length === 0;
    $('#empty').hidden = !empty;
    if (empty) {
      const searching = Boolean(state.q);
      $('#empty-icon').firstElementChild.setAttribute('href', searching ? '#i-search' : '#i-history');
      $('#empty-title').textContent = t(searching ? 'his.noneTitle' : 'his.emptyTitle');
      $('#empty-text').textContent = searching ? t('his.noneText', { q: state.q }) : t('his.emptyText');
      $('#empty-reset').hidden = !searching;
    }

    // Fußzeile: lädt gerade, Fehler oder „Mehr laden“ als Ausweg, falls das automatische Nachladen nicht greift.
    const more = $('#more');
    more.hidden = !(state.loading || state.failed || (!state.done && state.items.length > 0));
    $('#more-spinner').hidden = !state.loading;
    const text = $('#more-text');
    text.hidden = !(state.loading || state.failed);
    text.textContent = state.failed ? t('his.loadFailed') : t('his.loading');
    const button = $('#more-button');
    button.hidden = state.loading;
    button.textContent = state.failed ? t('his.retry') : t('his.more');
  }

  // ---------------------------------------------------------------- Laden

  let observer = null;

  async function load(reset = false) {
    if (state.loading && !reset) return;
    if (reset) {
      state.seq += 1;
      state.items = [];
      state.ids.clear();
      state.total = 0;
      state.offset = 0;
      state.done = false;
      clearRows();
    }
    const seq = state.seq;
    state.loading = true;
    state.failed = false;
    renderStatus();
    try {
      const res = await call('history.query', state.q, PAGE, state.offset);
      if (seq !== state.seq) return;
      const got = Array.isArray(res && res.items) ? res.items : [];
      // Doppelte überspringen: Kommt während des Blätterns Neues dazu, verschiebt sich die Liste im Kern.
      const fresh = got.filter((item) => item && item.id && typeof item.url === 'string' && !state.ids.has(item.id));
      for (const item of fresh) {
        item.time = Number(item.time) || 0;
        state.ids.add(item.id);
        state.items.push(item);
      }
      state.total = Math.max(Number(res && res.total) || 0, state.items.length);
      state.offset += got.length;
      state.done = got.length < PAGE || state.offset >= state.total;
      state.ready = true;
      appendRows(fresh);
    } catch {
      if (seq !== state.seq) return;
      state.failed = true;
      state.ready = true;
    } finally {
      if (seq === state.seq) {
        state.loading = false;
        renderStatus();
        rearm();
      }
    }
  }

  // Den Beobachter neu ansetzen: Ist das Ende der Liste nach dem Laden noch im Bild, wird gleich weitergeladen.
  function rearm() {
    if (!observer) return;
    const sentinel = $('#sentinel');
    observer.unobserve(sentinel);
    if (!state.done && !state.failed) observer.observe(sentinel);
  }

  // Wurde woanders etwas gelöscht oder ist Neues dazugekommen? Dafür gibt es kein Ereignis – also beim
  // Zurückkehren auf die Seite kurz nachsehen und nur bei einer Änderung neu laden.
  let probing = false;
  async function refreshIfChanged() {
    if (document.hidden || state.loading || !state.ready || probing) return;
    const seq = state.seq;
    probing = true;
    try {
      const probe = await call('history.query', state.q, 1, 0);
      if (seq !== state.seq || state.loading) return;
      const first = probe && probe.items && probe.items[0];
      const known = state.items[0];
      const changed = (Number(probe && probe.total) || 0) !== state.total || (first ? first.id : null) !== (known ? known.id : null);
      if (changed) load(true);
    } catch {
      /* beim nächsten Mal wieder versuchen */
    } finally {
      probing = false;
    }
  }

  // ---------------------------------------------------------------- Aktionen

  function open(id, newTab) {
    const item = state.items.find((x) => x.id === id);
    if (item) call('nav.open', item.url, Boolean(newTab)).catch(() => {});
  }

  function neighbourOf(li) {
    if (li.nextElementSibling) return li.nextElementSibling;
    if (li.previousElementSibling) return li.previousElementSibling;
    const section = li.closest('.lp-group');
    const other = section && (section.nextElementSibling || section.previousElementSibling);
    return other ? $('.lp-row', other) : null;
  }

  async function remove(li) {
    if (!li || li.dataset.busy) return;
    const id = li.dataset.id;
    li.dataset.busy = '1';
    const hadFocus = li.contains(document.activeElement);
    const focusKind = hadFocus && document.activeElement.matches('[data-remove]') ? '[data-remove]' : '.lp-main';
    try {
      await call('history.remove', id);
    } catch {
      delete li.dataset.busy;
      toast(t('his.removeFailed'), true);
      return;
    }
    const index = state.items.findIndex((x) => x.id === id);
    if (index >= 0) state.items.splice(index, 1);
    state.ids.delete(id);
    state.total = Math.max(0, state.total - 1);
    state.offset = Math.max(0, state.offset - 1);

    const next = neighbourOf(li);
    const list = li.parentElement;
    li.remove();
    if (list && !list.children.length) {
      const section = list.closest('.lp-group');
      for (const [key, group] of groups) if (group.section === section) groups.delete(key);
      if (section) section.remove();
    }
    if (hadFocus) {
      const target = next && next.isConnected ? $(focusKind, next) : $('#search');
      if (target) target.focus();
    }
    renderStatus();
    if (!state.items.length && !state.done) load(false);
  }

  // ---------------------------------------------------------------- Ereignisse

  function applyLanguage() {
    document.documentElement.lang = state.lang;
    CubiqI18n.apply(document, state.lang);
  }

  function setQuery(value) {
    const q = value.trim();
    $('#search-clear').hidden = !value;
    if (q === state.q && state.ready) return;
    state.q = q;
    window.scrollTo(0, 0);
    load(true);
  }

  function wire() {
    const search = $('#search');
    let timer = 0;
    search.addEventListener('input', () => {
      $('#search-clear').hidden = !search.value;
      clearTimeout(timer);
      timer = setTimeout(() => setQuery(search.value), 180);
    });
    const resetSearch = () => {
      clearTimeout(timer);
      search.value = '';
      setQuery('');
      search.focus();
    };
    search.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && search.value) {
        e.preventDefault();
        resetSearch();
      } else if (e.key === 'Enter') {
        clearTimeout(timer);
        setQuery(search.value);
      }
    });
    $('#search-clear').addEventListener('click', resetSearch);
    $('#empty-reset').addEventListener('click', resetSearch);

    $('#clear-data').addEventListener('click', () => call('nav.internal', 'settings', 'data').catch(() => {}));
    $('#more-button').addEventListener('click', () => load(false));

    const list = $('#groups');
    list.addEventListener('click', (e) => {
      const li = e.target.closest('.lp-row');
      if (!li) return;
      if (e.target.closest('[data-remove]')) {
        remove(li);
        return;
      }
      if (e.target.closest('.lp-main')) {
        e.preventDefault(); // geöffnet wird immer über den Kern, nie über den Link selbst
        open(li.dataset.id, e.ctrlKey || e.metaKey);
      }
    });
    list.addEventListener('auxclick', (e) => {
      if (e.button !== 1) return;
      const li = e.target.closest('.lp-row');
      if (!li || !e.target.closest('.lp-main')) return;
      e.preventDefault();
      open(li.dataset.id, true);
    });
    list.addEventListener('keydown', (e) => {
      if (e.key !== 'Delete') return;
      const li = e.target.closest('.lp-row');
      if (li) {
        e.preventDefault();
        remove(li);
      }
    });

    // „/“ springt ins Suchfeld, solange man nicht gerade irgendwo tippt.
    document.addEventListener('keydown', (e) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      e.preventDefault();
      search.focus();
      search.select();
    });

    if ('IntersectionObserver' in window) {
      observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting) && !state.loading && !state.done && !state.failed) load(false);
        },
        { rootMargin: '900px 0px' },
      );
    }

    document.addEventListener('visibilitychange', refreshIfChanged);
    window.addEventListener('focus', refreshIfChanged);
  }

  async function init() {
    wire();
    try {
      const s = await call('settings.get');
      state.lang = s && s.language === 'en' ? 'en' : 'de';
    } catch {
      /* ohne Einstellungen bleibt es bei Deutsch */
    }
    applyLanguage();
    if (bridge) {
      bridge.on('settings', (s) => {
        const lang = s && s.language === 'en' ? 'en' : 'de';
        if (lang === state.lang) return;
        state.lang = lang;
        applyLanguage();
        renderAll();
      });
    }
    await load(true);
  }

  init();
})();
