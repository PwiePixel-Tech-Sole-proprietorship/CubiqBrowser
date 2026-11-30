/* global CubiqI18n */
// Cubiq Browser – Lesezeichen (cubiq://bookmarks/): Liste, Suche, Hinzufügen, Bearbeiten und Entfernen.
// Die Seite lädt nichts aus dem Netz. Alles kommt über window.cubiq aus dem Hauptprozess. Titel und Adressen der
// Lesezeichen sind fremde Daten und werden nur als Text eingesetzt – nie als HTML.

(function () {
  'use strict';

  CubiqI18n.add({
    de: {
      'bmk.search': 'Lesezeichen durchsuchen',
      'bmk.searchClear': 'Suche leeren',
      'bmk.add': 'Lesezeichen hinzufügen',
      'bmk.addByHand': 'Adresse von Hand eintragen',
      'bmk.count': '{count} Lesezeichen',
      'bmk.countOne': '1 Lesezeichen',
      'bmk.countOf': '{shown} von {count} Lesezeichen',
      'bmk.edit': 'Bearbeiten',
      'bmk.editNamed': '„{title}“ bearbeiten',
      'bmk.remove': 'Entfernen',
      'bmk.removeNamed': '„{title}“ entfernen',
      'bmk.removed': 'Lesezeichen entfernt',
      'bmk.undo': 'Rückgängig',
      'bmk.restored': 'Lesezeichen ist wieder da',
      'bmk.saved': 'Lesezeichen gespeichert',
      'bmk.changed': 'Änderung gespeichert',
      'bmk.createdOn': 'Hinzugefügt am {date}',
      'bmk.emptyTitle': 'Noch keine Lesezeichen',
      'bmk.emptyBefore': 'Mit dem Stern',
      'bmk.emptyAfter': 'rechts in der Adressleiste merkst du dir die Seite, die du gerade offen hast.',
      'bmk.emptyKeys': 'Noch schneller geht es mit {key}. Deine Lesezeichen stehen dann hier und in der Leiste unter der Adresse.',
      'bmk.noneTitle': 'Nichts gefunden',
      'bmk.noneText': 'Kein Lesezeichen passt zu „{q}“. Gesucht wird in Namen und Adressen.',
      'bmk.resetSearch': 'Suche zurücksetzen',
      'bmk.dialogAdd': 'Lesezeichen hinzufügen',
      'bmk.dialogEdit': 'Lesezeichen bearbeiten',
      'bmk.fieldUrl': 'Adresse',
      'bmk.fieldUrlPlaceholder': 'beispiel.de',
      'bmk.fieldTitle': 'Name',
      'bmk.fieldTitlePlaceholder': 'Optional',
      'bmk.cancel': 'Abbrechen',
      'bmk.save': 'Speichern',
      'bmk.errEmpty': 'Gib die Adresse der Seite ein, zum Beispiel „beispiel.de“.',
      'bmk.errBadUrl': 'Das sieht nicht nach einer Webadresse aus. Probier es zum Beispiel mit „beispiel.de“.',
      'bmk.errExists': 'Für diese Adresse gibt es schon ein Lesezeichen.',
      'bmk.errGone': 'Dieses Lesezeichen gibt es nicht mehr.',
      'bmk.errSave': 'Das Lesezeichen ließ sich nicht speichern.',
      'bmk.errRemove': 'Das Lesezeichen ließ sich nicht entfernen.',
      'bmk.errLoad': 'Die Lesezeichen ließen sich nicht laden.',
    },
    en: {
      'bmk.search': 'Search bookmarks',
      'bmk.searchClear': 'Clear search',
      'bmk.add': 'Add bookmark',
      'bmk.addByHand': 'Enter an address by hand',
      'bmk.count': '{count} bookmarks',
      'bmk.countOne': '1 bookmark',
      'bmk.countOf': '{shown} of {count} bookmarks',
      'bmk.edit': 'Edit',
      'bmk.editNamed': 'Edit “{title}”',
      'bmk.remove': 'Remove',
      'bmk.removeNamed': 'Remove “{title}”',
      'bmk.removed': 'Bookmark removed',
      'bmk.undo': 'Undo',
      'bmk.restored': 'Bookmark is back',
      'bmk.saved': 'Bookmark saved',
      'bmk.changed': 'Change saved',
      'bmk.createdOn': 'Added on {date}',
      'bmk.emptyTitle': 'No bookmarks yet',
      'bmk.emptyBefore': 'Use the star',
      'bmk.emptyAfter': 'on the right of the address bar to keep the page you currently have open.',
      'bmk.emptyKeys': '{key} is even quicker. Your bookmarks then show up here and in the bar below the address.',
      'bmk.noneTitle': 'Nothing found',
      'bmk.noneText': 'No bookmark matches “{q}”. Names and addresses are searched.',
      'bmk.resetSearch': 'Reset search',
      'bmk.dialogAdd': 'Add bookmark',
      'bmk.dialogEdit': 'Edit bookmark',
      'bmk.fieldUrl': 'Address',
      'bmk.fieldUrlPlaceholder': 'example.com',
      'bmk.fieldTitle': 'Name',
      'bmk.fieldTitlePlaceholder': 'Optional',
      'bmk.cancel': 'Cancel',
      'bmk.save': 'Save',
      'bmk.errEmpty': 'Enter the address of the site, for example “example.com”.',
      'bmk.errBadUrl': 'That does not look like a web address. Try something like “example.com”.',
      'bmk.errExists': 'There already is a bookmark for this address.',
      'bmk.errGone': 'This bookmark no longer exists.',
      'bmk.errSave': 'Could not save the bookmark.',
      'bmk.errRemove': 'Could not remove the bookmark.',
      'bmk.errLoad': 'Could not load the bookmarks.',
    },
  });

  const $ = (sel, root = document) => root.querySelector(sel);
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const TONES = 8; // Anzahl der Kachel-Farben in lists.css
  const IS_MAC = /mac/i.test(navigator.platform || navigator.userAgent || '');

  const bridge = window.cubiq;
  const call = (method, ...args) => (bridge ? bridge.call(method, ...args) : Promise.reject(new Error('no-bridge')));

  const state = {
    lang: 'de',
    list: [],
    q: '',
    ready: false,
    failed: false,
    editing: null, // id des Lesezeichens im Dialog, null = neues Lesezeichen
    saving: false,
    focusAfter: null, // { id, sel } oder { index } – wohin der Fokus nach dem nächsten Zeichnen soll
  };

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

  // Wie im Kern: Rechner im eigenen Netz haben meist kein https.
  function isLocalHost(host) {
    return (
      host === 'localhost' ||
      host.endsWith('.localhost') ||
      host.endsWith('.local') ||
      /^127\./.test(host) ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
      /^169\.254\./.test(host) ||
      host === '[::1]' ||
      /^[\d.]+$/.test(host)
    );
  }

  // Eingabe → saubere Webadresse (nur http/https) oder null. Der Kern prüft Lesezeichen-Adressen nicht selbst.
  function normalizeUrl(input) {
    let text = String(input || '').trim();
    if (!text || /\s/.test(text)) return null;
    const hasScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(text);
    if (!hasScheme) {
      const host = text.split(/[/?#]/)[0].replace(/:\d+$/, '').toLowerCase();
      text = `${isLocalHost(host) ? 'http' : 'https'}://${text}`;
    }
    const u = parseUrl(text);
    if (!u || (u.protocol !== 'http:' && u.protocol !== 'https:') || !u.hostname) return null;
    if (!hasScheme) {
      if (u.username || u.password) return null;
      if (!u.hostname.includes('.') && !u.hostname.startsWith('[') && !isLocalHost(u.hostname)) return null;
    }
    return u.href;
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

  function titleOf(bm) {
    const title = String(bm.title || '').trim();
    if (title && title !== bm.url) return title.slice(0, 300);
    return hostOf(bm.url) || prettyUrl(bm.url);
  }

  let toastTimer = 0;
  let toastRun = null;
  function toast(text, { error = false, action = '', run = null } = {}) {
    const node = $('#toast');
    const button = $('#toast-action');
    $('#toast-text').textContent = text;
    button.textContent = action;
    button.hidden = !action;
    toastRun = run;
    node.classList.toggle('is-error', error);
    node.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, action ? 7000 : error ? 4500 : 1800);
  }
  function hideToast() {
    clearTimeout(toastTimer);
    $('#toast').classList.remove('show');
    $('#toast-action').hidden = true;
    toastRun = null;
  }

  // ---------------------------------------------------------------- Anzeige

  function visibleList() {
    const terms = state.q.toLowerCase().split(/\s+/).filter(Boolean);
    if (!terms.length) return state.list;
    return state.list.filter((bm) => {
      const hay = `${bm.title || ''}\n${bm.url || ''}`.toLowerCase();
      return terms.every((term) => hay.includes(term));
    });
  }

  function buildRow(bm) {
    const li = el('li', 'lp-row');
    li.dataset.id = bm.id;
    const title = titleOf(bm);

    // Nur echte Webadressen werden zu einem Link; alles andere bleibt ein Knopf ohne Ziel.
    const web = isWebUrl(bm.url);
    const main = el(web ? 'a' : 'button', 'lp-main');
    if (web) {
      main.href = bm.url;
      main.rel = 'noreferrer noopener';
    } else {
      main.type = 'button';
    }
    main.title = `${title}\n${bm.url}`;
    main.append(el('span', 'lp-title', title), el('span', 'lp-sub', prettyUrl(bm.url)));

    li.append(letterTile(hostOf(bm.url), title), main);

    const created = Number(bm.created);
    if (created) {
      const text = new Date(created).toLocaleDateString(locale(), { day: 'numeric', month: 'short', year: 'numeric' });
      const date = el('time', 'lp-date', text);
      date.dateTime = new Date(created).toISOString();
      date.title = t('bmk.createdOn', { date: new Date(created).toLocaleDateString(locale(), { dateStyle: 'long' }) });
      li.append(date);
    }

    const actions = el('div', 'lp-actions');
    const edit = el('button', 'btn-icon');
    edit.type = 'button';
    edit.dataset.edit = '';
    edit.title = t('bmk.edit');
    edit.setAttribute('aria-label', t('bmk.editNamed', { title }));
    edit.append(icon('edit', 'icon-sm'));
    const remove = el('button', 'btn-icon is-danger');
    remove.type = 'button';
    remove.dataset.remove = '';
    remove.title = t('bmk.remove');
    remove.setAttribute('aria-label', t('bmk.removeNamed', { title }));
    remove.append(icon('trash', 'icon-sm'));
    actions.append(edit, remove);
    li.append(actions);
    return li;
  }

  function render() {
    const list = $('#list');
    const shown = visibleList();

    // Fokus merken, damit er ein Neuzeichnen (z. B. durch das Ereignis „bookmarks“) übersteht.
    let focus = state.focusAfter;
    state.focusAfter = null;
    const active = document.activeElement;
    const activeRow = active && active.closest ? active.closest('#list .lp-row') : null;
    if (!focus && activeRow) {
      focus = { id: activeRow.dataset.id, sel: active.matches('[data-edit]') ? '[data-edit]' : active.matches('[data-remove]') ? '[data-remove]' : '.lp-main' };
    }

    list.replaceChildren(...shown.map(buildRow));
    list.hidden = shown.length === 0;

    const total = state.list.length;
    const summary = $('#summary');
    if (!state.ready || !total) summary.textContent = '';
    else if (state.q) summary.textContent = t('bmk.countOf', { shown: fmtNumber(shown.length), count: fmtNumber(total) });
    else summary.textContent = total === 1 ? t('bmk.countOne') : t('bmk.count', { count: fmtNumber(total) });

    $('#empty').hidden = !(state.ready && !state.failed && total === 0);
    $('#none').hidden = !(state.ready && total > 0 && shown.length === 0);
    $('#none-text').textContent = t('bmk.noneText', { q: state.q });
    $('#empty-keys').textContent = t('bmk.emptyKeys', { key: IS_MAC ? '⌘D' : state.lang === 'en' ? 'Ctrl+D' : 'Strg+D' });

    const alert = $('#alert');
    alert.hidden = !state.failed;
    alert.textContent = state.failed ? t('bmk.errLoad') : '';

    if (focus && !$('#edit-dialog').open) {
      let row = null;
      if (focus.id) row = [...list.children].find((li) => li.dataset.id === focus.id) || null;
      if (!row && focus.index != null) row = list.children[Math.min(focus.index, list.children.length - 1)] || null;
      const target = row ? $(focus.sel || '.lp-main', row) : focus.index != null ? $('#search') : null;
      if (target) target.focus();
    }
  }

  async function refresh() {
    try {
      const list = await call('bookmarks.list');
      state.list = Array.isArray(list) ? list.filter((bm) => bm && bm.id && typeof bm.url === 'string') : [];
      state.failed = false;
    } catch {
      state.failed = true;
    }
    state.ready = true;
    render();
  }

  // ---------------------------------------------------------------- Aktionen

  function open(id, newTab) {
    const bm = state.list.find((x) => x.id === id);
    if (bm) call('nav.open', bm.url, Boolean(newTab)).catch(() => {});
  }

  async function remove(id) {
    const bm = state.list.find((x) => x.id === id);
    if (!bm) return;
    const row = [...$('#list').children].find((li) => li.dataset.id === id);
    const index = row ? [...$('#list').children].indexOf(row) : 0;
    const hadFocus = Boolean(row && row.contains(document.activeElement));
    try {
      await call('bookmarks.remove', id);
    } catch {
      toast(t('bmk.errRemove'), { error: true });
      return;
    }
    state.list = state.list.filter((x) => x.id !== id);
    if (hadFocus) state.focusAfter = { index, sel: '[data-remove]' };
    render();
    toast(t('bmk.removed'), {
      action: t('bmk.undo'),
      run: async () => {
        try {
          await call('bookmarks.add', bm.url, bm.title || '');
          await refresh();
          toast(t('bmk.restored'));
        } catch {
          toast(t('bmk.errSave'), { error: true });
        }
      },
    });
  }

  // ---------------------------------------------------------------- Dialog: Hinzufügen und Bearbeiten

  function showDialogError(text) {
    const error = $('#edit-error');
    error.textContent = text || '';
    error.hidden = !text;
    $('#edit-url').setAttribute('aria-invalid', text ? 'true' : 'false');
  }

  function setDialogTexts() {
    $('#edit-title').textContent = t(state.editing ? 'bmk.dialogEdit' : 'bmk.dialogAdd');
    $('#edit-submit').textContent = t(state.editing ? 'bmk.save' : 'bmk.add');
  }

  function openDialog(id) {
    const bm = id ? state.list.find((x) => x.id === id) : null;
    if (id && !bm) return;
    state.editing = bm ? bm.id : null;
    state.saving = false;
    setDialogTexts();
    $('#edit-url').value = bm ? bm.url : '';
    $('#edit-name').value = bm && bm.title !== bm.url ? bm.title || '' : '';
    $('#edit-submit').disabled = false;
    showDialogError('');
    const dialog = $('#edit-dialog');
    if (!dialog.open) dialog.showModal();
    const first = bm ? $('#edit-name') : $('#edit-url');
    first.focus();
    first.select();
  }

  async function submitDialog() {
    if (state.saving) return;
    const raw = $('#edit-url').value.trim();
    const editing = state.editing ? state.list.find((x) => x.id === state.editing) : null;
    if (state.editing && !editing) return showDialogError(t('bmk.errGone'));
    if (!raw) return showDialogError(t('bmk.errEmpty'));
    // Unveränderte Adresse beim Bearbeiten so lassen, wie sie ist; neue Eingaben prüfen und aufräumen.
    const url = editing && raw === editing.url ? editing.url : normalizeUrl(raw);
    if (!url) return showDialogError(t('bmk.errBadUrl'));
    if (state.list.some((x) => x.url === url && x.id !== state.editing)) return showDialogError(t('bmk.errExists'));
    const title = $('#edit-name').value.trim().slice(0, 300) || hostOf(url) || url;

    state.saving = true;
    $('#edit-submit').disabled = true;
    showDialogError('');
    try {
      let focusId = state.editing;
      if (editing) {
        await call('bookmarks.update', editing.id, { title, url });
      } else {
        const added = await call('bookmarks.add', url, title);
        if (!added) throw new Error('not-saved');
        focusId = added.id;
      }
      $('#edit-dialog').close();
      state.focusAfter = focusId ? { id: focusId, sel: editing ? '[data-edit]' : '.lp-main' } : null;
      await refresh();
      toast(t(editing ? 'bmk.changed' : 'bmk.saved'));
    } catch {
      showDialogError(t('bmk.errSave'));
    } finally {
      state.saving = false;
      $('#edit-submit').disabled = false;
    }
  }

  // ---------------------------------------------------------------- Ereignisse

  function applyLanguage() {
    document.documentElement.lang = state.lang;
    CubiqI18n.apply(document, state.lang);
    setDialogTexts();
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

    $('#add').addEventListener('click', () => openDialog(null));
    $('#empty-add').addEventListener('click', () => openDialog(null));

    const list = $('#list');
    list.addEventListener('click', (e) => {
      const li = e.target.closest('.lp-row');
      if (!li) return;
      if (e.target.closest('[data-edit]')) return openDialog(li.dataset.id);
      if (e.target.closest('[data-remove]')) return remove(li.dataset.id);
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
      const li = e.target.closest('.lp-row');
      if (!li) return;
      if (e.key === 'Delete') {
        e.preventDefault();
        remove(li.dataset.id);
      } else if (e.key === 'F2') {
        e.preventDefault();
        openDialog(li.dataset.id);
      }
    });

    const dialog = $('#edit-dialog');
    $('#edit-form').addEventListener('submit', (e) => {
      e.preventDefault();
      submitDialog();
    });
    $('#edit-close').addEventListener('click', () => dialog.close());
    $('#edit-cancel').addEventListener('click', () => dialog.close());
    $('#edit-url').addEventListener('input', () => showDialogError(''));
    // Klick neben den Dialog schließt ihn – aber nicht, wenn man beim Markieren von Text hinausrutscht.
    let downOnBackdrop = false;
    dialog.addEventListener('mousedown', (e) => {
      downOnBackdrop = e.target === dialog;
    });
    dialog.addEventListener('click', (e) => {
      if (e.target === dialog && downOnBackdrop) dialog.close();
    });

    $('#toast-action').addEventListener('click', () => {
      const run = toastRun;
      hideToast();
      if (run) run();
    });

    // „/“ springt ins Suchfeld, solange man nicht gerade irgendwo tippt.
    document.addEventListener('keydown', (e) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || dialog.open) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      e.preventDefault();
      search.focus();
      search.select();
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
      // Änderungen von überall (Stern in der Adressleiste, Lesezeichenleiste, andere Fenster) kommen live an.
      bridge.on('bookmarks', (list) => {
        if (!Array.isArray(list)) return;
        state.list = list.filter((bm) => bm && bm.id && typeof bm.url === 'string');
        state.ready = true;
        state.failed = false;
        render();
      });
    }
    await refresh();
  }

  init();
})();
