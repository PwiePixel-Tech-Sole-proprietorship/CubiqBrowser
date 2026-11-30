/* global CubiqI18n */
// Cubiq Browser – Add-ons (cubiq://addons/): Add-ons hochladen, den Stand der Prüfung ansehen und freigegebene
// Add-ons ein- und ausschalten.
// Jeder darf ein Add-on hochladen. Der Browser prüft es automatisch; es läuft erst, nachdem es freigegeben wurde.
// Die Seite lädt nichts aus dem Netz. Alles kommt über window.cubiq aus dem Hauptprozess. Namen, Beschreibungen,
// Berechtigungen und die Funde der Prüfung sind fremde Daten und werden nur als Text eingesetzt – nie als HTML.

(function () {
  'use strict';

  CubiqI18n.add({
    de: {
      'adp.title': 'Add-ons',
      'adp.search': 'Add-ons durchsuchen',
      'adp.searchClear': 'Suche leeren',
      'adp.retry': 'Erneut versuchen',
      'adp.cancel': 'Abbrechen',
      'adp.errLoad': 'Die Add-ons ließen sich nicht laden.',
      'adp.failed': 'Das hat nicht geklappt.',

      'adp.uploadTitle': 'Add-on hochladen',
      'adp.uploadText': 'Jeder kann ein Add-on hochladen. Es wird automatisch geprüft und ist nutzbar, sobald es freigegeben wurde.',
      'adp.uploadFolder': 'Ordner auswählen',
      'adp.uploadFile': 'Datei auswählen (.zip, .crx, .xpi)',
      'adp.uploadHint': 'Ein Add-on ist ein Ordner mit einer Datei manifest.json – oder so ein Ordner, verpackt als .zip, .crx oder .xpi.',
      'adp.uploading': 'Add-on wird hochgeladen und geprüft …',
      'adp.uploaded': '„{name}“ hochgeladen – es wird jetzt geprüft',
      'adp.uploadedApproved': '„{name}“ hochgeladen und freigegeben',
      'adp.err.invalid': 'Das ist kein gültiges Add-on. Im Ordner oder in der Datei muss ganz oben eine lesbare manifest.json liegen.',
      'adp.err.tooLarge': 'Das Add-on ist zu groß. Nimm heraus, was es nicht braucht, und versuch es noch einmal.',
      'adp.err.forbidden':
        'Die automatische Prüfung hat dieses Add-on abgelehnt – zum Beispiel, weil es Berechtigungen verlangt, die im Cubiq Browser nicht erlaubt sind.',
      'adp.err.queueFull': 'Es warten schon zu viele Add-ons auf die Freigabe. Zieh eines zurück oder versuch es später noch einmal.',
      'adp.err.other': 'Das Add-on ließ sich nicht hochladen ({detail}).',
      'adp.err.unknown': 'Das Add-on ließ sich nicht hochladen. Versuch es noch einmal.',

      'adp.approvedTitle': 'Deine Add-ons',
      'adp.approvedEmptyTitle': 'Noch keine Add-ons',
      'adp.approvedEmpty': 'Lade oben ein Add-on hoch. Sobald es geprüft und freigegeben ist, erscheint es hier.',
      'adp.approvedEmptyWaiting': 'Was du hochgeladen hast, wird gerade geprüft. Sobald es freigegeben ist, erscheint es hier.',
      'adp.pendingTitle': 'In Prüfung',
      'adp.pendingDesc': 'Diese Add-ons sind hochgeladen, laufen aber noch nicht. Nach der Freigabe erscheint ein Add-on oben unter „Deine Add-ons“.',
      'adp.pendingEmpty': 'Gerade wartet kein Add-on auf die Freigabe.',
      'adp.noneTitle': 'Nichts gefunden',
      'adp.noneText': 'Kein Add-on passt zu „{q}“. Gesucht wird in Name und Beschreibung.',
      'adp.resetSearch': 'Suche zurücksetzen',
      'adp.sumApprovedOne': '1 Add-on freigegeben',
      'adp.sumApprovedMany': '{count} Add-ons freigegeben',
      'adp.sumPendingOne': '1 in Prüfung',
      'adp.sumPendingMany': '{count} in Prüfung',
      'adp.resultsOne': '1 Treffer für „{q}“',
      'adp.resultsMany': '{count} Treffer für „{q}“',

      'adp.version': 'Version {v}',
      'adp.badgeOn': 'Aktiv',
      'adp.badgeOff': 'Aus',
      'adp.badgeError': 'Fehler',
      'adp.badgePending': 'Wird geprüft',
      'adp.noDesc': 'Keine Beschreibung.',
      'adp.toggle': '„{name}“ ein- oder ausschalten',
      'adp.enabled': '„{name}“ eingeschaltet – lade offene Seiten neu, damit es dort wirkt',
      'adp.disabled': '„{name}“ ausgeschaltet',
      'adp.startFailed': '„{name}“ ließ sich nicht starten',
      'adp.loadError': 'Dieses Add-on ließ sich nicht laden: {error}',
      'adp.open': 'Öffnen',
      'adp.openNamed': 'Popup von „{name}“ öffnen',
      'adp.options': 'Optionen',
      'adp.optionsNamed': 'Optionen von „{name}“ öffnen',
      'adp.openFailed': 'Das ließ sich nicht öffnen.',
      'adp.perms': 'Berechtigungen und Seitenzugriff',
      'adp.permsApi': 'Berechtigungen',
      'adp.permsHosts': 'Zugriff auf Seiten',
      'adp.allSites': 'Alle Webseiten',
      'adp.noPerms': 'Verlangt keine besonderen Berechtigungen.',
      'adp.more': '+ {n} weitere',

      'adp.added': 'Hochgeladen am {date}',
      'adp.report': 'Automatische Prüfung',
      'adp.verdict.ok': 'Unauffällig',
      'adp.verdict.review': 'Wird genauer angesehen',
      'adp.verdict.risky': 'Auffällig',
      'adp.verdict.none': 'Noch kein Ergebnis',
      'adp.level.info': 'Hinweis',
      'adp.level.warn': 'Achtung',
      'adp.level.danger': 'Risiko',
      'adp.noFindings': 'Keine Auffälligkeiten gefunden.',
      'adp.filesOne': '1 Datei',
      'adp.filesMany': '{count} Dateien',
      'adp.withdraw': 'Zurückziehen',
      'adp.withdrawNamed': '„{name}“ zurückziehen',
      'adp.withdrawTitle': '„{name}“ zurückziehen?',
      'adp.withdrawText': 'Das Add-on wird aus der Prüfung genommen und gelöscht. Du kannst es später wieder hochladen.',
      'adp.withdrawn': '„{name}“ zurückgezogen',
      'adp.errWithdraw': 'Das Add-on ließ sich nicht zurückziehen. Vielleicht wurde es inzwischen freigegeben.',
      'adp.nowApproved': '„{name}“ wurde freigegeben',

      'adp.devTitle': 'Eigenes Add-on schreiben',
      'adp.devFormat': 'Ein Add-on ist ein Ordner mit einer Datei manifest.json im WebExtension-Format – demselben Format wie bei Chrome und Firefox.',
      'adp.devSupported': 'Unterstützt werden vor allem Inhaltsskripte, ein Hintergrundskript, ein Popup, eine Optionsseite und der Speicher.',
      'adp.devDocs': 'Eine Anleitung und ein Beispiel zum Abschauen liegen im Projekt des Cubiq Browsers:',
      'adp.devPaths': 'Anleitung und Beispiel im Projekt',
    },
    en: {
      'adp.title': 'Add-ons',
      'adp.search': 'Search add-ons',
      'adp.searchClear': 'Clear search',
      'adp.retry': 'Try again',
      'adp.cancel': 'Cancel',
      'adp.errLoad': 'Could not load the add-ons.',
      'adp.failed': 'That did not work.',

      'adp.uploadTitle': 'Upload an add-on',
      'adp.uploadText': 'Anyone can upload an add-on. It is checked automatically and can be used as soon as it has been approved.',
      'adp.uploadFolder': 'Choose folder',
      'adp.uploadFile': 'Choose file (.zip, .crx, .xpi)',
      'adp.uploadHint': 'An add-on is a folder with a manifest.json file – or such a folder packed as .zip, .crx or .xpi.',
      'adp.uploading': 'Uploading and checking the add-on …',
      'adp.uploaded': '“{name}” uploaded – it is being checked now',
      'adp.uploadedApproved': '“{name}” uploaded and approved',
      'adp.err.invalid': 'This is not a valid add-on. The folder or file must contain a readable manifest.json at the top level.',
      'adp.err.tooLarge': 'The add-on is too large. Take out what it does not need and try again.',
      'adp.err.forbidden':
        'The automatic check rejected this add-on – for example because it asks for permissions that are not allowed in Cubiq Browser.',
      'adp.err.queueFull': 'Too many add-ons are already waiting for approval. Withdraw one or try again later.',
      'adp.err.other': 'The add-on could not be uploaded ({detail}).',
      'adp.err.unknown': 'The add-on could not be uploaded. Please try again.',

      'adp.approvedTitle': 'Your add-ons',
      'adp.approvedEmptyTitle': 'No add-ons yet',
      'adp.approvedEmpty': 'Upload an add-on above. Once it has been checked and approved, it shows up here.',
      'adp.approvedEmptyWaiting': 'What you uploaded is being checked right now. Once it has been approved, it shows up here.',
      'adp.pendingTitle': 'Being checked',
      'adp.pendingDesc': 'These add-ons are uploaded but not running yet. Once approved, an add-on moves up to “Your add-ons”.',
      'adp.pendingEmpty': 'No add-on is waiting for approval right now.',
      'adp.noneTitle': 'Nothing found',
      'adp.noneText': 'No add-on matches “{q}”. Names and descriptions are searched.',
      'adp.resetSearch': 'Reset search',
      'adp.sumApprovedOne': '1 add-on approved',
      'adp.sumApprovedMany': '{count} add-ons approved',
      'adp.sumPendingOne': '1 being checked',
      'adp.sumPendingMany': '{count} being checked',
      'adp.resultsOne': '1 result for “{q}”',
      'adp.resultsMany': '{count} results for “{q}”',

      'adp.version': 'Version {v}',
      'adp.badgeOn': 'Active',
      'adp.badgeOff': 'Off',
      'adp.badgeError': 'Error',
      'adp.badgePending': 'Being checked',
      'adp.noDesc': 'No description.',
      'adp.toggle': 'Turn “{name}” on or off',
      'adp.enabled': '“{name}” turned on – reload open pages so it takes effect there',
      'adp.disabled': '“{name}” turned off',
      'adp.startFailed': '“{name}” could not be started',
      'adp.loadError': 'This add-on could not be loaded: {error}',
      'adp.open': 'Open',
      'adp.openNamed': 'Open the popup of “{name}”',
      'adp.options': 'Options',
      'adp.optionsNamed': 'Open the options of “{name}”',
      'adp.openFailed': 'Could not open that.',
      'adp.perms': 'Permissions and site access',
      'adp.permsApi': 'Permissions',
      'adp.permsHosts': 'Access to sites',
      'adp.allSites': 'All websites',
      'adp.noPerms': 'Asks for no special permissions.',
      'adp.more': '+ {n} more',

      'adp.added': 'Uploaded on {date}',
      'adp.report': 'Automatic check',
      'adp.verdict.ok': 'Nothing unusual',
      'adp.verdict.review': 'Gets a closer look',
      'adp.verdict.risky': 'Conspicuous',
      'adp.verdict.none': 'No result yet',
      'adp.level.info': 'Note',
      'adp.level.warn': 'Caution',
      'adp.level.danger': 'Risk',
      'adp.noFindings': 'Nothing unusual found.',
      'adp.filesOne': '1 file',
      'adp.filesMany': '{count} files',
      'adp.withdraw': 'Withdraw',
      'adp.withdrawNamed': 'Withdraw “{name}”',
      'adp.withdrawTitle': 'Withdraw “{name}”?',
      'adp.withdrawText': 'The add-on is taken out of the check and deleted. You can upload it again later.',
      'adp.withdrawn': '“{name}” withdrawn',
      'adp.errWithdraw': 'The add-on could not be withdrawn. It may have been approved in the meantime.',
      'adp.nowApproved': '“{name}” has been approved',

      'adp.devTitle': 'Write your own add-on',
      'adp.devFormat': 'An add-on is a folder with a manifest.json file in the WebExtension format – the same format Chrome and Firefox use.',
      'adp.devSupported': 'Supported above all: content scripts, a background script, a popup, an options page and storage.',
      'adp.devDocs': 'A guide and an example to learn from are part of the Cubiq Browser project:',
      'adp.devPaths': 'Guide and example in the project',
    },
  });

  const $ = (sel, root = document) => root.querySelector(sel);
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const TONES = 8; // Anzahl der Kachel-Farben in lists.css
  const MAX_CHIPS = 24; // mehr Etiketten je Gruppe werden zusammengefasst
  const MAX_FINDINGS = 40;
  // Muster, die „überall“ bedeuten
  const ALL_SITES = new Set(['<all_urls>', '*://*/*', 'http://*/*', 'https://*/*', '*://*/', 'http://*/', 'https://*/']);
  const LEVELS = ['danger', 'warn', 'info']; // in dieser Reihenfolge stehen die Funde in der Liste
  const LEVEL_TEXT = { info: 'adp.level.info', warn: 'adp.level.warn', danger: 'adp.level.danger' };
  const VERDICT_TEXT = { ok: 'adp.verdict.ok', review: 'adp.verdict.review', risky: 'adp.verdict.risky', none: 'adp.verdict.none' };
  const VERDICT_ICON = { ok: 'shieldCheck', review: 'eye', risky: 'warn', none: 'info' };
  const UPLOAD_ERRORS = { invalid: 'adp.err.invalid', 'too-large': 'adp.err.tooLarge', forbidden: 'adp.err.forbidden', 'queue-full': 'adp.err.queueFull' };
  const SECTION_ALIAS = { hochladen: 'upload', freigegeben: 'approved', pruefung: 'pending', schreiben: 'develop' };

  const bridge = window.cubiq;
  const call = (method, ...args) => (bridge ? bridge.call(method, ...args) : Promise.reject(new Error('no-bridge')));

  const state = {
    lang: 'de',
    loaded: false, // kam schon einmal eine Liste an?
    failed: false,
    list: [],
    q: '',
    uploading: false,
    uploadError: '', // Kennung oder Text des letzten Fehlers beim Hochladen
    busy: new Set(), // Add-ons, die gerade umgeschaltet werden
    open: new Set(), // Add-ons, deren Berechtigungen aufgeklappt sind
    withdrawing: null, // id des Add-ons in der Rückfrage
    focusAfter: null, // Kennung (data-fkey) des Elements, das nach dem nächsten Zeichnen den Fokus bekommt
    sig: '', // womit die Listen zuletzt gezeichnet wurden – spart unnötiges Neuzeichnen
    seq: 0, // verwirft Antworten auf überholte Abrufe
  };

  const t = (key, vars) => CubiqI18n.t(state.lang, key, vars);

  // Text aus dem Grundwörterbuch (Funde und Urteile der Prüfung). Kennt es den Schlüssel nicht, gilt der Ersatz.
  function coreText(key, vars, fallback) {
    return CubiqI18n.has(key) ? CubiqI18n.t(state.lang, key, vars) : fallback;
  }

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

  // Farbige Buchstaben-Kachel – die Farbe hängt am Namen, geladen wird dafür nichts.
  function letterTile(name) {
    let h = 0;
    for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    const tile = el('span', 'ao-tile');
    tile.setAttribute('aria-hidden', 'true');
    tile.append(el('span', `letter lp-tone-${h % TONES}`, Array.from(name.trim())[0] || '?'));
    return tile;
  }

  function locale() {
    const nav = navigator.language || '';
    return nav.toLowerCase().startsWith(state.lang) ? nav : state.lang;
  }

  function fmtNumber(n, digits = 0) {
    try {
      return new Intl.NumberFormat(locale(), { maximumFractionDigits: digits }).format(n);
    } catch {
      return String(n);
    }
  }

  function fmtBytes(n) {
    if (n < 1024) return `${fmtNumber(n)} B`;
    if (n < 1024 * 1024) return `${fmtNumber(n / 1024, n < 10240 ? 1 : 0)} KB`;
    return `${fmtNumber(n / (1024 * 1024), 1)} MB`;
  }

  function fmtDate(time) {
    const d = new Date(time);
    if (!time || Number.isNaN(d.getTime())) return '';
    try {
      return d.toLocaleString(locale(), { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    } catch {
      return d.toISOString().slice(0, 10);
    }
  }

  let toastTimer = 0;
  function toast(text, isError = false) {
    const node = $('#toast');
    node.textContent = text;
    node.classList.toggle('is-error', isError);
    node.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => node.classList.remove('show'), isError ? 4500 : 3200);
  }

  const dialogOpen = () => $('#withdraw-dialog').open;

  // ---------------------------------------------------------------- Daten aufbereiten

  const strings = (value) => (Array.isArray(value) ? value.filter((x) => typeof x === 'string' && x).map((x) => x.slice(0, 200)) : []);
  const count = (value) => (Number.isFinite(Number(value)) && Number(value) >= 0 ? Math.round(Number(value)) : null);

  function cleanReport(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const findings = [];
    for (const f of Array.isArray(raw.findings) ? raw.findings : []) {
      if (!f || typeof f !== 'object') continue;
      const detail = Array.isArray(f.detail) ? f.detail.join(', ') : f.detail == null ? '' : String(f.detail);
      findings.push({
        level: LEVELS.includes(f.level) ? f.level : 'info',
        code: String(f.code || '').slice(0, 60),
        detail: detail.trim().slice(0, 300),
      });
      if (findings.length >= MAX_FINDINGS) break;
    }
    findings.sort((a, b) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level));
    return {
      verdict: ['ok', 'review', 'risky'].includes(raw.verdict) ? raw.verdict : 'none',
      files: count(raw.files),
      bytes: count(raw.bytes),
      findings,
    };
  }

  // Nur die Felder übernehmen, die die Seite braucht – und nur Add-ons mit einem bekannten Stand.
  function cleanList(list) {
    if (!Array.isArray(list)) return [];
    const out = [];
    const seen = new Set();
    for (const raw of list) {
      if (!raw || typeof raw !== 'object' || raw.id == null) continue;
      if (raw.status !== 'approved' && raw.status !== 'pending') continue;
      const id = String(raw.id);
      if (seen.has(id)) continue;
      seen.add(id);
      const pending = raw.status === 'pending';
      out.push({
        id,
        key: raw.id, // so, wie der Kern es geschickt hat
        name: String(raw.name || raw.id).trim().slice(0, 120) || id,
        version: String(raw.version || '').trim().slice(0, 40),
        description: String(raw.description || '').trim().slice(0, 600),
        status: raw.status,
        enabled: !pending && Boolean(raw.enabled),
        permissions: strings(raw.permissions),
        hostPermissions: strings(raw.hostPermissions),
        hasPopup: Boolean(raw.hasPopup),
        hasOptions: Boolean(raw.hasOptions),
        error: pending ? '' : String(raw.error || '').trim().slice(0, 400),
        added: Number(raw.added) || 0,
        report: cleanReport(raw.report),
      });
    }
    // Freigegebene nach Namen, Wartende mit dem neuesten zuerst.
    out.sort((a, b) => {
      if (a.status !== b.status) return a.status === 'approved' ? -1 : 1;
      if (a.status === 'pending' && a.added !== b.added) return b.added - a.added;
      return a.name.localeCompare(b.name) || a.id.localeCompare(b.id);
    });
    return out;
  }

  const find = (id) => state.list.find((x) => x.id === id) || null;

  function visibleList() {
    const terms = state.q.toLowerCase().split(/\s+/).filter(Boolean);
    if (!terms.length) return state.list;
    return state.list.filter((addon) => {
      const hay = `${addon.name}\n${addon.description}`.toLowerCase();
      return terms.every((term) => hay.includes(term));
    });
  }

  // Neue Liste übernehmen. Wird dabei ein wartendes Add-on freigegeben, sagt die Seite das an.
  function setList(raw) {
    const before = new Map(state.list.map((addon) => [addon.id, addon.status]));
    state.list = cleanList(raw);
    const ids = new Set(state.list.map((addon) => addon.id));
    for (const id of [...state.open]) if (!ids.has(id)) state.open.delete(id);
    if (!state.loaded) return;
    const approved = state.list.filter((addon) => addon.status === 'approved' && before.get(addon.id) === 'pending');
    if (approved.length) toast(t('adp.nowApproved', { name: approved[0].name }));
  }

  // ---------------------------------------------------------------- Karten

  function badge(cls, text) {
    return el('span', `badge ${cls}`, text);
  }

  // Etiketten für Berechtigungen. „Alle Webseiten“ fällt in Bernstein auf, lange Listen werden gekürzt.
  function chipList(items) {
    const list = el('ul', 'ao-chips');
    const names = [...new Set(items.filter((item) => !ALL_SITES.has(item)))];
    if (items.some((item) => ALL_SITES.has(item))) list.append(el('li', 'ao-chip ao-chip-warn', t('adp.allSites')));
    for (const name of names.slice(0, MAX_CHIPS)) list.append(el('li', 'ao-chip', name.slice(0, 120)));
    if (names.length > MAX_CHIPS) list.append(el('li', 'ao-chip ao-chip-more', t('adp.more', { n: names.length - MAX_CHIPS })));
    return list;
  }

  // Aufklappbar: Berechtigungen und die Seiten, auf die das Add-on zugreift.
  function buildPerms(addon) {
    // Manche Add-ons (Manifest 2) führen Seitenmuster unter den normalen Berechtigungen – die gehören zu den Seiten.
    const isPattern = (p) => ALL_SITES.has(p) || p.includes('://');
    const api = addon.permissions.filter((p) => !isPattern(p));
    const sites = [...addon.permissions.filter(isPattern), ...addon.hostPermissions];
    if (!api.length && !sites.length) return el('p', 'ao-noperms', t('adp.noPerms'));

    const details = el('details', 'ao-perms');
    details.open = state.open.has(addon.id);
    const summary = el('summary', 'ao-perms-summary');
    summary.dataset.fkey = `perms:${addon.id}`;
    const chevron = el('span', 'ao-perms-chevron');
    chevron.setAttribute('aria-hidden', 'true');
    summary.append(chevron, el('span', 'ao-perms-label', t('adp.perms')), el('span', 'ao-perms-count', fmtNumber(new Set([...api, ...sites]).size)));
    if (sites.some((p) => ALL_SITES.has(p))) summary.append(el('span', 'ao-chip ao-chip-warn', t('adp.allSites')));
    details.append(summary);

    const body = el('div', 'ao-perms-body');
    const group = (label, items) => {
      const box = el('div', 'ao-perms-group');
      box.append(el('span', 'ao-perms-title', label), chipList(items));
      return box;
    };
    if (api.length) body.append(group(t('adp.permsApi'), api));
    if (sites.length) body.append(group(t('adp.permsHosts'), sites));
    details.append(body);
    details.addEventListener('toggle', () => {
      if (details.open) state.open.add(addon.id);
      else state.open.delete(addon.id);
    });
    return details;
  }

  // Text zu einem Fund: aus dem Grundwörterbuch; kennt es die Kennung nicht, steht die Kennung selbst da.
  function findingText(finding) {
    const key = 'chk.' + finding.code;
    if (finding.code && CubiqI18n.has(key)) {
      const text = CubiqI18n.t(state.lang, key, { detail: finding.detail });
      return finding.detail && !text.includes(finding.detail) ? `${text} (${finding.detail})` : text;
    }
    const code = finding.code || '?';
    return finding.detail ? `${code}: ${finding.detail}` : code;
  }

  // Ergebnis der automatischen Prüfung: Urteil, Umfang und die einzelnen Funde.
  function buildReport(addon) {
    const report = addon.report || { verdict: 'none', files: null, bytes: null, findings: [] };
    const box = el('div', `ao-report is-${report.verdict}`);

    const head = el('div', 'ao-report-head');
    const mark = el('span', 'ao-report-icon');
    mark.append(icon(VERDICT_ICON[report.verdict], 'icon-sm'));
    const title = el('div', 'ao-report-title');
    const verdict = report.verdict === 'none' ? t('adp.verdict.none') : coreText('chk.verdict.' + report.verdict, null, t(VERDICT_TEXT[report.verdict]));
    title.append(el('span', 'ao-report-label', t('adp.report')), el('strong', 'ao-report-verdict', verdict));
    head.append(mark, title);
    const figures = [];
    if (report.files != null) figures.push(report.files === 1 ? t('adp.filesOne') : t('adp.filesMany', { count: fmtNumber(report.files) }));
    if (report.bytes != null) figures.push(fmtBytes(report.bytes));
    if (figures.length) head.append(el('span', 'ao-report-figures', figures.join(' · ')));
    box.append(head);

    const shown = report.findings.filter((f) => f.code !== 'no-findings');
    if (!shown.length && report.verdict === 'none') return box;
    const list = el('ul', 'ao-findings');
    for (const finding of shown) {
      const row = el('li', 'ao-finding');
      row.append(el('span', `ao-level is-${finding.level}`, t(LEVEL_TEXT[finding.level])), el('span', 'ao-finding-text', findingText(finding)));
      list.append(row);
    }
    if (!shown.length) {
      const row = el('li', 'ao-finding is-clear');
      row.append(icon('check', 'icon-sm'), el('span', 'ao-finding-text', coreText('chk.no-findings', { detail: '' }, t('adp.noFindings'))));
      list.append(row);
    }
    box.append(list);
    return box;
  }

  function actionButton(act, addon, iconName, label, aria, cls = '') {
    const node = el('button', `btn btn-sm ${cls}`.trim());
    node.type = 'button';
    node.dataset.act = act;
    node.dataset.fkey = `${act}:${addon.id}`;
    node.setAttribute('aria-label', aria);
    node.append(icon(iconName, 'icon-sm'), el('span', '', label));
    return node;
  }

  function buildCard(addon) {
    const pending = addon.status === 'pending';
    const usable = !pending && addon.enabled && !addon.error;
    const mode = pending ? 'is-pending' : addon.error ? 'has-error' : addon.enabled ? 'is-on' : 'is-off';
    const li = el('li', `ao-card ${mode}`);
    li.dataset.id = addon.id;

    const name = el('div', 'ao-name');
    name.append(el('span', 'ao-name-text', addon.name));
    if (addon.version) name.append(badge('badge-plain', t('adp.version', { v: addon.version })));
    if (pending) name.append(badge('badge-caution', t('adp.badgePending')));
    else if (addon.error) name.append(badge('badge-danger', t('adp.badgeError')));
    else if (addon.enabled) name.append(badge('badge-live', t('adp.badgeOn')));
    else name.append(badge('badge-plain', t('adp.badgeOff')));

    const text = el('div', 'ao-text');
    text.append(name, el('p', addon.description ? 'ao-desc' : 'ao-desc is-none', addon.description || t('adp.noDesc')));
    const added = pending ? fmtDate(addon.added) : '';
    if (added) text.append(el('p', 'ao-meta', t('adp.added', { date: added })));

    const top = el('div', 'ao-top');
    top.append(letterTile(addon.name), text);
    if (!pending) {
      const toggle = el('input');
      toggle.type = 'checkbox';
      toggle.checked = addon.enabled;
      toggle.disabled = state.busy.has(addon.id);
      toggle.dataset.act = 'toggle';
      toggle.dataset.fkey = `toggle:${addon.id}`;
      toggle.setAttribute('aria-label', t('adp.toggle', { name: addon.name }));
      const label = el('label', 'switch');
      label.append(toggle, el('span'));
      top.append(label);
    }
    li.append(top);

    if (addon.error) li.append(el('p', 'ao-error', t('adp.loadError', { error: addon.error })));
    if (pending) li.append(buildReport(addon));
    li.append(buildPerms(addon));

    const actions = el('div', 'ao-actions');
    if (usable && addon.hasPopup) actions.append(actionButton('popup', addon, 'external', t('adp.open'), t('adp.openNamed', { name: addon.name })));
    if (usable && addon.hasOptions) actions.append(actionButton('options', addon, 'settings', t('adp.options'), t('adp.optionsNamed', { name: addon.name })));
    if (pending) actions.append(actionButton('withdraw', addon, 'trash', t('adp.withdraw'), t('adp.withdrawNamed', { name: addon.name }), 'btn-ghost ao-withdraw'));
    if (actions.childElementCount) li.append(actions);
    return li;
  }

  function cardOf(id) {
    for (const li of document.querySelectorAll('.ao-card')) if (li.dataset.id === id) return li;
    return null;
  }

  // ---------------------------------------------------------------- Anzeige

  function showAlert(text) {
    $('#alert-text').textContent = text || '';
    $('#alert').hidden = !text;
  }

  function uploadErrorText(code) {
    if (!code) return '';
    if (UPLOAD_ERRORS[code]) return t(UPLOAD_ERRORS[code]);
    // Unbekannte Kennungen und Meldungen, die nichts erklären, bekommen den allgemeinen Text.
    if (code === 'unknown' || code.length > 200 || !/^[\w .,:;()\-/\\'"äöüÄÖÜß]+$/.test(code) || /admin/i.test(code)) return t('adp.err.unknown');
    return t('adp.err.other', { detail: code });
  }

  function renderUpload() {
    for (const button of document.querySelectorAll('[data-upload]')) button.disabled = state.uploading;
    $('#upload-busy').hidden = !state.uploading;
    const error = $('#upload-error');
    const text = state.uploading ? '' : uploadErrorText(state.uploadError);
    if (error.textContent !== text) error.textContent = text;
    error.hidden = !text;
  }

  function fillList(ul, items) {
    ul.replaceChildren(...items.map(buildCard));
    ul.hidden = items.length === 0;
  }

  function render(force = false) {
    const searching = Boolean(state.q);
    $('#tools').hidden = !(state.loaded && (state.list.length > 0 || searching));
    $('#content').hidden = !state.loaded;
    showAlert(state.failed ? t('adp.errLoad') : '');
    renderUpload();
    if (!state.loaded) {
      $('#summary').textContent = '';
      return;
    }

    const items = visibleList();
    const approved = items.filter((addon) => addon.status === 'approved');
    const pending = items.filter((addon) => addon.status === 'pending');
    const totalApproved = state.list.filter((addon) => addon.status === 'approved').length;
    const totalPending = state.list.length - totalApproved;

    $('#approved').hidden = searching && approved.length === 0;
    $('#pending').hidden = searching && pending.length === 0;
    $('#none').hidden = !(searching && items.length === 0);
    $('#none-text').textContent = searching ? t('adp.noneText', { q: state.q }) : '';
    $('#approved-empty').hidden = searching || approved.length > 0;
    $('#approved-empty-text').textContent = t(totalPending ? 'adp.approvedEmptyWaiting' : 'adp.approvedEmpty');
    $('#pending-empty').hidden = searching || pending.length > 0;
    $('#pending-desc').hidden = pending.length === 0;
    $('#approved-count').textContent = approved.length ? fmtNumber(approved.length) : '';
    $('#pending-count').textContent = pending.length ? fmtNumber(pending.length) : '';

    const summary = $('#summary');
    let line = '';
    if (searching) line = items.length === 1 ? t('adp.resultsOne', { q: state.q }) : t('adp.resultsMany', { count: fmtNumber(items.length), q: state.q });
    else {
      const parts = [];
      if (totalApproved) parts.push(totalApproved === 1 ? t('adp.sumApprovedOne') : t('adp.sumApprovedMany', { count: fmtNumber(totalApproved) }));
      if (totalPending) parts.push(totalPending === 1 ? t('adp.sumPendingOne') : t('adp.sumPendingMany', { count: fmtNumber(totalPending) }));
      line = parts.join(' · ');
    }
    if (summary.textContent !== line) summary.textContent = line;

    // Die Karten nur neu bauen, wenn sich etwas geändert hat – sonst bleiben Fokus und Aufgeklapptes unberührt.
    const sig = JSON.stringify([state.lang, items, [...state.busy]]);
    if (!force && sig === state.sig && !state.focusAfter) return;
    state.sig = sig;

    const active = document.activeElement;
    const hadFocus = Boolean(active && active.closest && active.closest('.ao-list'));
    const keep = state.focusAfter || (hadFocus ? active.dataset.fkey || '' : '');
    state.focusAfter = null;

    fillList($('#approved-list'), approved);
    fillList($('#pending-list'), pending);

    if (!keep || dialogOpen()) return;
    const targets = Array.from(document.querySelectorAll('.ao-list [data-fkey]'));
    let target = targets.find((node) => node.dataset.fkey === keep && !node.disabled);
    if (!target) {
      // Das Element gibt es nicht mehr (z. B. freigegeben oder ausgeschaltet): beim selben Add-on bleiben.
      const id = keep.slice(keep.indexOf(':') + 1);
      const card = cardOf(id);
      target = card ? Array.from(card.querySelectorAll('[data-fkey]')).find((node) => !node.disabled) : null;
    }
    if (target) target.focus();
    else if (hadFocus) $('#upload-folder').focus();
  }

  // ---------------------------------------------------------------- Laden

  async function refresh() {
    const seq = ++state.seq;
    try {
      const list = await call('addons.list');
      if (seq !== state.seq) return;
      if (!Array.isArray(list)) throw new Error('bad-list');
      setList(list);
      state.loaded = true;
      state.failed = false;
    } catch {
      if (seq !== state.seq) return;
      state.failed = true;
    }
    render();
  }

  // ---------------------------------------------------------------- Hochladen

  // Der Kern meldet Fehler als abgelehntes Promise; die Kennung steht irgendwo in error.message.
  function errorCode(error) {
    const message = String((error && error.message) || error || '');
    return ['cancelled', ...Object.keys(UPLOAD_ERRORS)].find((code) => message.includes(code)) || 'unknown';
  }

  async function upload(method, button) {
    if (state.uploading) return;
    state.uploading = true;
    state.uploadError = '';
    renderUpload();
    let res;
    try {
      res = await call(method);
    } catch (error) {
      res = { ok: false, error: errorCode(error) };
    }
    state.uploading = false;

    if (res && res.ok) {
      const added = cleanList([res.addon])[0] || null;
      const known = added ? find(added.id) : null;
      // Die Freigabe-Meldung gehört zu Add-ons, die vorher gewartet haben – nicht zu frisch hochgeladenen.
      if (added && !known) state.list = cleanList([...state.list.map((addon) => ({ ...addon, id: addon.key })), res.addon]);
      await refresh();
      renderUpload();
      if (added) {
        toast(t(added.status === 'approved' ? 'adp.uploadedApproved' : 'adp.uploaded', { name: added.name }));
        const card = cardOf(added.id);
        if (card) {
          card.classList.add('is-new');
          card.scrollIntoView({ block: 'nearest', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
        }
      }
    } else {
      const code = String((res && res.error) || 'unknown').trim();
      if (code !== 'cancelled') state.uploadError = code || 'unknown';
      renderUpload();
    }
    if (button && !dialogOpen()) button.focus();
  }

  // ---------------------------------------------------------------- Aktionen an einem Add-on

  async function toggle(id, on) {
    const addon = find(id);
    if (!addon || addon.status !== 'approved' || state.busy.has(id)) {
      render(true); // der Schalter zeigt wieder den echten Stand
      return;
    }
    state.busy.add(id);
    state.focusAfter = `toggle:${id}`;
    let failed = false;
    try {
      const list = await call('addons.setEnabled', addon.key, on);
      if (Array.isArray(list)) {
        state.seq += 1; // ein noch laufender Abruf wäre jetzt veraltet
        setList(list);
      } else await refresh();
    } catch {
      failed = true;
    }
    state.busy.delete(id);
    const now = find(id);
    const moved = document.activeElement && document.activeElement !== document.body && !document.activeElement.closest('.ao-list');
    state.focusAfter = moved ? null : `toggle:${id}`;
    render(true);
    if (failed) toast(t('adp.failed'), true);
    else if (on && now && now.error) toast(t('adp.startFailed', { name: addon.name }), true);
    else if (now) toast(t(now.enabled ? 'adp.enabled' : 'adp.disabled', { name: addon.name }));
  }

  async function openPage(what, id) {
    const addon = find(id);
    if (!addon) return;
    try {
      const res = await call(what === 'popup' ? 'addons.openPopup' : 'addons.openOptions', addon.key);
      if (res === false || (res && res.ok === false)) throw new Error('not-opened');
    } catch {
      toast(t('adp.openFailed'), true);
    }
  }

  function askWithdraw(id) {
    const addon = find(id);
    if (!addon || addon.status !== 'pending') return;
    state.withdrawing = id;
    $('#withdraw-title').textContent = t('adp.withdrawTitle', { name: addon.name });
    $('#withdraw-error').hidden = true;
    $('#withdraw-submit').disabled = false;
    const dialog = $('#withdraw-dialog');
    if (!dialog.open) dialog.showModal();
    $('#withdraw-cancel').focus();
  }

  async function confirmWithdraw() {
    const id = state.withdrawing;
    const addon = id ? find(id) : null;
    const dialog = $('#withdraw-dialog');
    if (!addon) {
      dialog.close();
      return;
    }
    const submit = $('#withdraw-submit');
    submit.disabled = true;
    // Der Fokus soll danach auf dem Nachbarn landen, nicht irgendwo.
    const li = cardOf(id);
    const next = li && (li.nextElementSibling || li.previousElementSibling);
    let list = null;
    try {
      list = await call('addons.withdraw', addon.key);
    } catch {
      list = null;
    }
    const after = Array.isArray(list) ? cleanList(list) : null;
    if (!after || after.some((x) => x.id === id)) {
      submit.disabled = false;
      const error = $('#withdraw-error');
      error.textContent = t('adp.errWithdraw');
      error.hidden = false;
      refresh();
      return;
    }
    state.seq += 1;
    setList(list);
    dialog.close();
    state.focusAfter = next ? `withdraw:${next.dataset.id}` : null;
    render(true);
    if (!next) $('#upload-folder').focus();
    toast(t('adp.withdrawn', { name: addon.name }));
  }

  // ---------------------------------------------------------------- Ereignisse

  function applyLanguage() {
    document.documentElement.lang = state.lang;
    CubiqI18n.apply(document, state.lang);
    document.title = t('adp.title');
    const addon = state.withdrawing ? find(state.withdrawing) : null;
    if (addon) $('#withdraw-title').textContent = t('adp.withdrawTitle', { name: addon.name });
  }

  function setQuery(value) {
    const q = value.trim();
    $('#search-clear').hidden = !value;
    if (q === state.q) return;
    state.q = q;
    render();
  }

  // cubiq://addons/#pending springt direkt zum Abschnitt.
  function goToHash() {
    let raw = window.location.hash.replace(/^#/, '');
    try {
      raw = decodeURIComponent(raw);
    } catch {
      /* dann eben so, wie es dasteht */
    }
    const id = SECTION_ALIAS[raw.toLowerCase()] || raw.toLowerCase();
    if (!['upload', 'approved', 'pending', 'develop'].includes(id)) return;
    const target = document.getElementById(id);
    if (!target || target.hidden) return;
    target.scrollIntoView({ block: 'start' });
    const title = $('h2[tabindex]', target);
    if (title) title.focus({ preventScroll: true });
  }

  // Klick neben den Dialog schließt ihn – aber nicht, wenn man beim Markieren von Text hinausrutscht.
  function closeOnBackdrop(dialog) {
    let downOnBackdrop = false;
    dialog.addEventListener('mousedown', (e) => {
      downOnBackdrop = e.target === dialog;
    });
    dialog.addEventListener('click', (e) => {
      if (e.target === dialog && downOnBackdrop) dialog.close();
    });
  }

  function wire() {
    const search = $('#search');
    let timer = 0;
    search.addEventListener('input', () => {
      $('#search-clear').hidden = !search.value;
      clearTimeout(timer);
      timer = setTimeout(() => setQuery(search.value), 120);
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
    $('#none-reset').addEventListener('click', resetSearch);
    $('#alert-retry').addEventListener('click', refresh);

    for (const button of document.querySelectorAll('[data-upload]')) {
      button.addEventListener('click', () => upload(button.dataset.upload, button));
    }

    const content = $('#content');
    content.addEventListener('change', (e) => {
      const input = e.target.closest('input[data-act="toggle"]');
      const li = input && input.closest('.ao-card');
      if (li) toggle(li.dataset.id, input.checked);
    });
    content.addEventListener('click', (e) => {
      const act = e.target.closest('button[data-act]');
      const li = act && act.closest('.ao-card');
      if (!li) return;
      if (act.dataset.act === 'withdraw') askWithdraw(li.dataset.id);
      else openPage(act.dataset.act, li.dataset.id);
    });
    content.addEventListener('keydown', (e) => {
      const li = e.target.closest('.ao-card.is-pending');
      if (li && e.key === 'Delete') {
        e.preventDefault();
        askWithdraw(li.dataset.id);
      }
    });

    const dialog = $('#withdraw-dialog');
    $('#withdraw-form').addEventListener('submit', (e) => {
      e.preventDefault();
      confirmWithdraw();
    });
    $('#withdraw-close').addEventListener('click', () => dialog.close());
    $('#withdraw-cancel').addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => {
      state.withdrawing = null;
    });
    closeOnBackdrop(dialog);

    // „/“ springt ins Suchfeld, solange man nicht gerade irgendwo tippt.
    document.addEventListener('keydown', (e) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || dialog.open || $('#tools').hidden) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      e.preventDefault();
      search.focus();
      search.select();
    });
    window.addEventListener('hashchange', goToHash);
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
        if (!s) return;
        const lang = s.language === 'en' ? 'en' : 'de';
        if (lang === state.lang) return;
        state.lang = lang;
        applyLanguage();
        render(true);
      });
      // Änderungen von überall (Freigabe, andere Fenster) kommen live an.
      bridge.on('addons', (list) => {
        if (!Array.isArray(list)) {
          refresh();
          return;
        }
        state.seq += 1; // ein noch laufender Abruf wäre jetzt veraltet
        setList(list);
        state.loaded = true;
        state.failed = false;
        render();
      });
    }
    await refresh();
    goToHash();
  }

  init();
})();
