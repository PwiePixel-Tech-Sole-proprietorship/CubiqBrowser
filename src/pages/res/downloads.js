/* global CubiqI18n */
// Cubiq Browser – Downloads (cubiq://downloads/): Liste mit Fortschritt, Öffnen, Anhalten, Abbrechen, Aufräumen.
// Die Seite lädt nichts aus dem Netz. Alles kommt über window.cubiq aus dem Hauptprozess. Dateinamen und Adressen
// sind fremde Daten und werden nur als Text eingesetzt – nie als HTML.

(function () {
  'use strict';

  CubiqI18n.add({
    de: {
      'dlp.search': 'Downloads durchsuchen',
      'dlp.searchClear': 'Suche leeren',
      'dlp.clear': 'Liste leeren',
      'dlp.clearHint': 'Entfernt fertige und abgebrochene Einträge aus der Liste – die Dateien bleiben erhalten',
      'dlp.cleared': 'Liste geleert – die Dateien sind noch da',
      'dlp.emptyText': 'Dateien, die du herunterlädst, erscheinen hier – mit Fortschritt und einem Knopf zum Öffnen.',
      'dlp.noneTitle': 'Nichts gefunden',
      'dlp.noneText': 'Kein Download passt zu „{q}“.',
      'dlp.resetSearch': 'Suche zurücksetzen',
      'dlp.countOne': '1 Download',
      'dlp.count': '{count} Downloads',
      'dlp.activeOne': '1 läuft gerade',
      'dlp.active': '{count} laufen gerade',
      'dlp.open': 'Öffnen',
      'dlp.openNamed': '„{name}“ öffnen',
      'dlp.pause': 'Anhalten',
      'dlp.resume': 'Fortsetzen',
      'dlp.remove': 'Aus der Liste entfernen (die Datei bleibt erhalten)',
      'dlp.of': '{received} von {total}',
      'dlp.perSecond': '{size}/s',
      'dlp.left': 'noch {time}',
      'dlp.seconds': '{n} s',
      'dlp.minutes': '{n} Min.',
      'dlp.hours': '{h} Std. {m} Min.',
      'dlp.today': 'Heute, {time}',
      'dlp.yesterday': 'Gestern, {time}',
      'dlp.progressLabel': 'Fortschritt von {name}',
      'dlp.cantResume': 'Dieser Download lässt sich nicht fortsetzen. Starte ihn auf der Seite noch einmal.',
      'dlp.errAction': 'Das hat nicht geklappt.',
      'dlp.errLoad': 'Die Downloads ließen sich nicht laden.',
    },
    en: {
      'dlp.search': 'Search downloads',
      'dlp.searchClear': 'Clear search',
      'dlp.clear': 'Clear list',
      'dlp.clearHint': 'Removes finished and cancelled entries from the list – the files stay where they are',
      'dlp.cleared': 'List cleared – the files are still there',
      'dlp.emptyText': 'Files you download show up here – with their progress and a button to open them.',
      'dlp.noneTitle': 'Nothing found',
      'dlp.noneText': 'No download matches “{q}”.',
      'dlp.resetSearch': 'Reset search',
      'dlp.countOne': '1 download',
      'dlp.count': '{count} downloads',
      'dlp.activeOne': '1 in progress',
      'dlp.active': '{count} in progress',
      'dlp.open': 'Open',
      'dlp.openNamed': 'Open “{name}”',
      'dlp.pause': 'Pause',
      'dlp.resume': 'Resume',
      'dlp.remove': 'Remove from list (the file stays)',
      'dlp.of': '{received} of {total}',
      'dlp.perSecond': '{size}/s',
      'dlp.left': '{time} left',
      'dlp.seconds': '{n} s',
      'dlp.minutes': '{n} min',
      'dlp.hours': '{h} h {m} min',
      'dlp.today': 'Today, {time}',
      'dlp.yesterday': 'Yesterday, {time}',
      'dlp.progressLabel': 'Progress of {name}',
      'dlp.cantResume': 'This download cannot be resumed. Start it again on the page.',
      'dlp.errAction': 'That did not work.',
      'dlp.errLoad': 'Could not load the downloads.',
    },
  });

  const $ = (sel, root = document) => root.querySelector(sel);
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const EVENT_LIMIT = 50; // so viele Einträge schickt der Kern höchstens mit dem Ereignis „downloads“

  const bridge = window.cubiq;
  const call = (method, ...args) => (bridge ? bridge.call(method, ...args) : Promise.reject(new Error('no-bridge')));

  const state = {
    lang: 'de',
    list: [],
    q: '',
    ready: false,
    failed: false,
  };
  const rows = new Map(); // id → { li, … } – Zeilen bleiben bestehen und werden nur aufgefrischt
  const speeds = new Map(); // id → { time, received, speed } – Tempo aus zwei Messungen

  const t = (key, vars) => CubiqI18n.t(state.lang, key, vars);

  // Knöpfe je Eintrag: Symbol, Text und ob der Knopf „gefährlich“ eingefärbt wird.
  const ACTIONS = {
    open: { icon: 'external', label: 'dlp.open' },
    show: { icon: 'folder', label: 'dl.show' },
    pause: { icon: 'pause', label: 'dlp.pause' },
    resume: { icon: 'play', label: 'dlp.resume' },
    cancel: { icon: 'close', label: 'dl.cancel', danger: true },
    remove: { icon: 'trash', label: 'dlp.remove', danger: true },
  };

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

  function setIcon(svg, name) {
    svg.firstElementChild.setAttribute('href', `#i-${name}`);
  }

  // Woher die Datei kam – nur der Rechnername. Bei blob:-Adressen steckt er in der Herkunft.
  function hostOf(url) {
    try {
      const u = new URL(url);
      if (u.protocol === 'blob:') return new URL(u.origin).hostname.replace(/^www\./, '');
      return u.hostname.replace(/^www\./, '');
    } catch {
      return '';
    }
  }

  function locale() {
    const nav = navigator.language || '';
    return nav.toLowerCase().startsWith(state.lang) ? nav : state.lang;
  }

  function fmtNumber(n, digits = 0) {
    try {
      return new Intl.NumberFormat(locale(), { maximumFractionDigits: digits }).format(n);
    } catch {
      return String(Math.round(n));
    }
  }

  function fmtBytes(n) {
    const value = Number(n) || 0;
    if (value < 1) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.min(units.length - 1, Math.floor(Math.log(value) / Math.log(1024)));
    return `${fmtNumber(value / 1024 ** i, i >= 2 ? 1 : 0)} ${units[i]}`;
  }

  function fmtDuration(seconds) {
    if (seconds < 60) return t('dlp.seconds', { n: Math.max(1, Math.round(seconds)) });
    if (seconds < 3600) return t('dlp.minutes', { n: Math.round(seconds / 60) });
    return t('dlp.hours', { h: Math.floor(seconds / 3600), m: Math.round((seconds % 3600) / 60) });
  }

  function fmtWhen(time) {
    if (!time) return '';
    const d = new Date(time);
    const now = new Date();
    const clock = d.toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' });
    const startOfDay = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
    const days = Math.round((startOfDay(now) - startOfDay(d)) / 86400000);
    if (days === 0) return t('dlp.today', { time: clock });
    if (days === 1) return t('dlp.yesterday', { time: clock });
    return `${d.toLocaleDateString(locale(), { day: 'numeric', month: 'short', year: 'numeric' })}, ${clock}`;
  }

  function capitalize(text) {
    return text ? text.charAt(0).toLocaleUpperCase(locale()) + text.slice(1) : text;
  }

  function nameOf(d) {
    const fromPath = String(d.path || '').split(/[\\/]/).pop();
    return String(d.filename || fromPath || 'download');
  }

  let toastTimer = 0;
  function toast(text, isError = false) {
    const node = $('#toast');
    node.textContent = text;
    node.classList.toggle('is-error', isError);
    node.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => node.classList.remove('show'), isError ? 4500 : 2200);
  }

  // ---------------------------------------------------------------- Zustand eines Eintrags

  function actionsFor(d) {
    if (d.state === 'progressing') return d.paused ? ['resume', 'cancel'] : ['pause', 'cancel'];
    if (d.state === 'interrupted') return ['resume', 'remove'];
    if (d.state === 'completed') return ['open', 'show', 'remove'];
    return ['remove'];
  }

  function badgeFor(d) {
    if (d.state === 'progressing') return d.paused ? { cls: 'badge badge-plain', text: capitalize(t('dl.paused')) } : { cls: 'badge badge-caution', text: t('dl.progressing') };
    if (d.state === 'completed') return { cls: 'badge badge-primary', text: t('dl.completed') };
    if (d.state === 'interrupted') return { cls: 'badge badge-danger', text: t('dl.interrupted') };
    return { cls: 'badge', text: t('dl.cancelled') };
  }

  // Tempo: der Kern meldet nur „bisher geladen“ – aus zwei Meldungen mit etwas Abstand wird Bytes pro Sekunde.
  function speedOf(d) {
    const now = performance.now();
    let s = speeds.get(d.id);
    if (!s) {
      s = { time: now, received: d.received, speed: 0 };
      speeds.set(d.id, s);
      return 0;
    }
    if (d.state !== 'progressing' || d.paused) {
      s.time = now;
      s.received = d.received;
      s.speed = 0;
      return 0;
    }
    const dt = now - s.time;
    if (dt >= 800) {
      const current = (Math.max(0, d.received - s.received) / dt) * 1000;
      s.speed = s.speed ? s.speed * 0.6 + current * 0.4 : current;
      s.time = now;
      s.received = d.received;
    }
    return s.speed;
  }

  function figuresFor(d) {
    const received = Number(d.received) || 0;
    const total = Number(d.total) || 0;
    if (d.state === 'completed') return fmtBytes(total || received);
    const parts = [];
    if (total > 0) parts.push(t('dlp.of', { received: fmtBytes(received), total: fmtBytes(total) }));
    else if (received > 0) parts.push(fmtBytes(received));
    if (d.state === 'progressing') {
      if (total > 0) parts.push(`${fmtNumber(Math.min(100, (received / total) * 100))} %`);
      const speed = speedOf(d);
      if (speed > 0) {
        parts.push(t('dlp.perSecond', { size: fmtBytes(speed) }));
        if (total > received) parts.push(t('dlp.left', { time: fmtDuration((total - received) / speed) }));
      }
    } else {
      speedOf(d);
    }
    return parts.join(' · ');
  }

  // ---------------------------------------------------------------- Anzeige

  function createRow(d) {
    const li = el('li', 'lp-row lp-dl');
    li.dataset.id = d.id;

    const file = el('div', 'lp-file');
    file.setAttribute('aria-hidden', 'true');
    const fileIcon = icon('file');
    file.append(fileIcon);

    const body = el('div', 'lp-dl-body');
    const meta = el('div', 'lp-meta');
    const badge = el('span', 'badge');
    const priv = el('span', 'badge badge-private badge-plain');
    const figures = el('span', 'lp-figures');
    const host = el('span', 'lp-host');
    const when = el('span', 'lp-when');
    meta.append(badge, priv, figures, host, when);

    const progress = el('div', 'lp-progress');
    progress.setAttribute('role', 'progressbar');
    progress.setAttribute('aria-valuemin', '0');
    progress.setAttribute('aria-valuemax', '100');
    const bar = el('span');
    progress.append(bar);

    body.append(meta, progress);
    const actions = el('div', 'lp-actions');
    li.append(file, body, actions);
    return { li, fileIcon, body, name: null, meta, badge, priv, figures, host, when, progress, bar, actions, signature: '', openable: null };
  }

  function updateRow(row, d) {
    const name = nameOf(d);
    const active = d.state === 'progressing';
    const openable = d.state === 'completed';

    row.li.classList.toggle('is-active', active);
    row.li.classList.toggle('is-done', d.state === 'completed');
    row.li.classList.toggle('is-failed', d.state === 'interrupted');
    row.li.classList.toggle('is-gone', d.state === 'cancelled');
    setIcon(row.fileIcon, active ? 'download' : d.state === 'interrupted' ? 'warn' : 'file');

    // Der Dateiname ist nur bei fertigen Downloads ein Knopf (öffnet die Datei).
    if (row.openable !== openable) {
      const hadFocus = row.name && row.name === document.activeElement;
      const node = el(openable ? 'button' : 'span', 'lp-name');
      if (openable) {
        node.type = 'button';
        node.dataset.action = 'open';
      }
      if (row.name) row.name.replaceWith(node);
      else row.body.prepend(node);
      row.name = node;
      row.openable = openable;
      if (hadFocus && openable) node.focus();
    }
    row.name.textContent = name;
    row.name.title = d.path ? String(d.path) : name;
    if (openable) row.name.setAttribute('aria-label', t('dlp.openNamed', { name }));

    const badge = badgeFor(d);
    row.badge.className = badge.cls;
    row.badge.textContent = badge.text;
    row.priv.hidden = !d.private;
    row.priv.textContent = t('ui.private');

    const figures = figuresFor(d);
    row.figures.textContent = figures;
    row.figures.hidden = !figures;
    const host = hostOf(d.url);
    row.host.textContent = host;
    row.host.hidden = !host;
    row.host.title = String(d.url || '').slice(0, 500);
    const when = fmtWhen(Number(d.started) || 0);
    row.when.textContent = when;
    row.when.hidden = !when;

    const total = Number(d.total) || 0;
    const received = Number(d.received) || 0;
    row.progress.hidden = !active;
    row.progress.classList.toggle('is-paused', Boolean(d.paused));
    row.progress.classList.toggle('is-unknown', active && total <= 0);
    row.progress.setAttribute('aria-label', t('dlp.progressLabel', { name }));
    if (active && total > 0) {
      const percent = Math.max(0, Math.min(100, (received / total) * 100));
      row.bar.style.width = `${percent.toFixed(1)}%`;
      row.progress.setAttribute('aria-valuenow', String(Math.round(percent)));
    } else {
      row.bar.style.width = '';
      row.progress.removeAttribute('aria-valuenow');
    }

    // Knöpfe nur neu aufbauen, wenn sich die Auswahl ändert – sonst ginge beim Auffrischen der Fokus verloren.
    const wanted = actionsFor(d);
    const signature = `${state.lang}|${wanted.join(',')}`;
    if (row.signature !== signature) {
      const focused = row.actions.contains(document.activeElement) ? document.activeElement.dataset.action : null;
      row.actions.replaceChildren(
        ...wanted.map((what) => {
          const spec = ACTIONS[what];
          const button = el('button', `btn-icon${spec.danger ? ' is-danger' : ''}`);
          button.type = 'button';
          button.dataset.action = what;
          button.title = t(spec.label);
          button.setAttribute('aria-label', t(spec.label));
          button.append(icon(spec.icon, 'icon-sm'));
          return button;
        }),
      );
      row.signature = signature;
      if (focused) {
        const again = $(`[data-action="${focused}"]`, row.actions) || row.actions.firstElementChild;
        if (again) again.focus();
      }
    }
  }

  function visibleList() {
    const terms = state.q.toLowerCase().split(/\s+/).filter(Boolean);
    if (!terms.length) return state.list;
    return state.list.filter((d) => {
      const hay = `${nameOf(d)}\n${hostOf(d.url)}`.toLowerCase();
      return terms.every((term) => hay.includes(term));
    });
  }

  function render() {
    const list = $('#list');
    const shown = visibleList();
    const keep = new Set(shown.map((d) => d.id));

    for (const [id, row] of rows) {
      if (!keep.has(id)) {
        row.li.remove();
        rows.delete(id);
      }
    }
    const known = new Set(state.list.map((d) => d.id));
    for (const id of speeds.keys()) if (!known.has(id)) speeds.delete(id);

    shown.forEach((d, index) => {
      let row = rows.get(d.id);
      if (!row) {
        row = createRow(d);
        rows.set(d.id, row);
      }
      updateRow(row, d);
      if (list.children[index] !== row.li) list.insertBefore(row.li, list.children[index] || null);
    });
    list.hidden = shown.length === 0;

    const total = state.list.length;
    const active = state.list.filter((d) => d.state === 'progressing').length;
    const parts = [];
    if (state.ready && total) {
      parts.push(total === 1 ? t('dlp.countOne') : t('dlp.count', { count: fmtNumber(total) }));
      if (active) parts.push(active === 1 ? t('dlp.activeOne') : t('dlp.active', { count: fmtNumber(active) }));
    }
    const summary = parts.join(' · ');
    if ($('#summary').textContent !== summary) $('#summary').textContent = summary;

    // „Liste leeren“ nimmt alles, was nicht mehr läuft.
    $('#clear').disabled = !state.list.some((d) => d.state !== 'progressing');

    $('#empty').hidden = !(state.ready && !state.failed && total === 0);
    $('#none').hidden = !(state.ready && total > 0 && shown.length === 0);
    $('#none-text').textContent = t('dlp.noneText', { q: state.q });

    const alert = $('#alert');
    alert.hidden = !state.failed;
    alert.textContent = state.failed ? t('dlp.errLoad') : '';
  }

  function setList(list) {
    state.list = Array.isArray(list) ? list.filter((d) => d && d.id) : [];
    state.ready = true;
    state.failed = false;
    render();
  }

  let refreshSeq = 0;
  async function refresh() {
    const seq = ++refreshSeq;
    try {
      const list = await call('downloads.list');
      if (seq === refreshSeq) setList(list);
    } catch {
      if (seq !== refreshSeq) return;
      state.failed = true;
      state.ready = true;
      render();
    }
  }

  // ---------------------------------------------------------------- Aktionen

  async function act(id, what) {
    const d = state.list.find((x) => x.id === id);
    if (!d || !ACTIONS[what]) return;
    try {
      if (what === 'remove' && d.state === 'interrupted') {
        // Ein unterbrochener Download kann im Kern noch offen sein. Dann entfernt „remove“ ihn nicht –
        // also erst abbrechen, entfernen und kurz danach noch einmal nachfassen.
        await call('downloads.action', id, 'cancel');
        await call('downloads.action', id, 'remove');
        setTimeout(() => {
          call('downloads.action', id, 'remove')
            .catch(() => {})
            .then(refresh);
        }, 400);
      } else {
        await call('downloads.action', id, what);
      }
    } catch {
      toast(t('dlp.errAction'), true);
    }
    await refresh();
    if (what === 'resume' && d.state === 'interrupted') {
      // Ob sich ein unterbrochener Download fortsetzen lässt, verrät der Kern nicht – also nachsehen.
      setTimeout(async () => {
        await refresh();
        const now = state.list.find((x) => x.id === id);
        if (now && now.state === 'interrupted') toast(t('dlp.cantResume'), true);
      }, 1200);
    }
  }

  async function clearList() {
    try {
      await call('downloads.clear');
      await refresh();
      toast(t('dlp.cleared'));
    } catch {
      toast(t('dlp.errAction'), true);
    }
  }

  // ---------------------------------------------------------------- Ereignisse

  function applyLanguage() {
    document.documentElement.lang = state.lang;
    CubiqI18n.apply(document, state.lang);
  }

  function wire() {
    const search = $('#search');
    const setQuery = (value) => {
      state.q = value.trim();
      $('#search-clear').hidden = !value;
      render();
    };
    const resetSearch = () => {
      search.value = '';
      setQuery('');
      search.focus();
    };
    search.addEventListener('input', () => setQuery(search.value));
    search.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && search.value) {
        e.preventDefault();
        resetSearch();
      }
    });
    $('#search-clear').addEventListener('click', resetSearch);
    $('#none-reset').addEventListener('click', resetSearch);
    $('#clear').addEventListener('click', clearList);

    $('#list').addEventListener('click', (e) => {
      const button = e.target.closest('[data-action]');
      const li = e.target.closest('.lp-row');
      if (button && li) act(li.dataset.id, button.dataset.action);
    });

    // „/“ springt ins Suchfeld, solange man nicht gerade irgendwo tippt.
    document.addEventListener('keydown', (e) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      e.preventDefault();
      search.focus();
      search.select();
    });

    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && state.ready) refresh();
    });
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
        render();
      });
      // Fortschritt kommt live. Das Ereignis trägt höchstens die 50 neuesten Einträge – bei längeren Listen
      // wird deshalb die ganze Liste nachgeholt.
      bridge.on('downloads', (items) => {
        if (Array.isArray(items) && items.length < EVENT_LIMIT) setList(items);
        else refresh();
      });
    }
    await refresh();
  }

  init();
})();
