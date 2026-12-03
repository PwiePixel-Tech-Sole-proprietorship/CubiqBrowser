/* global CubiqI18n */
// Cubiq Browser – der Tresor auf der Passwort-Seite: Tresorpasswort festlegen (beim ersten Mal), entsperren, ändern,
// wie lange er offen bleibt, Sicherheits-Check, Import und Export. Eigene Datei, damit die Liste (passwords.js)
// davon unberührt bleibt: Ändert sich der Zustand des Tresors, lädt die Seite einfach neu.

(function () {
  'use strict';

  CubiqI18n.add({
    de: {
      'vl.setupTitle': 'Tresorpasswort festlegen',
      'vl.setupText': 'Deine Passwörter und 2-Faktor-Codes werden mit dem Tresorpasswort verschlüsselt. Ohne es kann niemand sie ansehen, kopieren oder ausfüllen – auch nicht über die Dateien auf diesem Rechner. Leg es einmal fest; danach fragt der Browser es nur in Abständen wieder ab (Vorgabe: alle 7 Tage).',
      'vl.lockedTitle': 'Tresor ist gesperrt',
      'vl.lockedText': 'Deine Passwörter und 2-Faktor-Codes sind mit dem Tresorpasswort geschützt. Gib es ein, um sie zu sehen und zu benutzen.',
      'vl.master': 'Tresorpasswort',
      'vl.unlock': 'Entsperren',
      'vl.wrong': 'Das Tresorpasswort stimmt nicht.',
      'vl.wait': 'Zu viele Versuche – bitte {seconds} Sekunden warten.',
      'vl.forgot': 'Tresorpasswort vergessen?',
      'vl.forgotText': 'Das Tresorpasswort lässt sich nicht wiederherstellen. Du kannst den Tresor nur zurücksetzen – dabei werden alle gespeicherten Passwörter und 2-Faktor-Codes gelöscht.',
      'vl.reset': 'Tresor zurücksetzen und alles löschen',
      'vl.resetAsk': 'Wirklich ALLE gespeicherten Passwörter und 2-Faktor-Codes löschen? Das lässt sich nicht rückgängig machen.',
      'vl.title': 'Tresor',
      'vl.onText': 'Der Tresor ist mit deinem Tresorpasswort verschlüsselt und gerade entsperrt.',
      'vl.until': 'Entsperrt bis {date}. Danach fragt der Browser das Tresorpasswort wieder ab.',
      'vl.untilQuit': 'Entsperrt, bis du den Browser beendest.',
      'vl.untilIdle': 'Sperrt sich nach 15 Minuten ohne Benutzung.',
      'vl.warn': 'Merke es dir gut: Das Tresorpasswort lässt sich nicht wiederherstellen.',
      'vl.new': 'Neues Tresorpasswort (mindestens 10 Zeichen)',
      'vl.repeat': 'Tresorpasswort wiederholen',
      'vl.current': 'Aktuelles Tresorpasswort',
      'vl.set': 'Festlegen und Tresor öffnen',
      'vl.change': 'Tresorpasswort ändern',
      'vl.changeTitle': 'Tresorpasswort ändern',
      'vl.lockNow': 'Jetzt sperren',
      'vl.weak': 'Das Tresorpasswort braucht mindestens 10 Zeichen.',
      'vl.mismatch': 'Die beiden Eingaben stimmen nicht überein.',
      'vl.failed': 'Das hat nicht geklappt.',
      'vl.changed': 'Tresorpasswort geändert',
      'vl.rememberTitle': 'Entsperrt lassen',
      'vl.rememberDesc': 'Wie lange der Tresor nach dem Entsperren offen bleibt, bevor das Tresorpasswort wieder abgefragt wird.',
      'vl.r7d': '7 Tage',
      'vl.r1d': '1 Tag',
      'vl.rSession': 'Bis zum Beenden des Browsers',
      'vl.r15m': '15 Minuten ohne Benutzung',
      'vl.rememberFile': 'Auf diesem System gibt es keinen Schlüsselbund – deshalb gilt das Entsperren höchstens bis zum Beenden des Browsers.',
      'vl.screenTitle': 'Mit dem Computer sperren',
      'vl.screenDesc': 'Sperrt den Tresor, sobald der Computer gesperrt wird oder in den Ruhezustand geht.',
      'vl.healthTitle': 'Sicherheits-Check',
      'vl.healthText': 'Schwache, mehrfach benutzte und alte Passwörter – geprüft nur hier auf diesem Rechner.',
      'vl.weakCount': 'schwach',
      'vl.reusedCount': 'mehrfach benutzt',
      'vl.oldCount': 'älter als ein Jahr',
      'vl.allGood': 'Alles in Ordnung – keine schwachen, doppelten oder alten Passwörter.',
      'vl.healthEmpty': 'Noch keine Passwörter zum Prüfen.',
      'vl.breachTitle': 'Datenlecks prüfen',
      'vl.breachText': 'Vergleicht deine Passwörter mit bekannten Datenlecks („Have I Been Pwned“). Dabei geht nur der Anfang eines Fingerabdrucks jedes Passworts (5 Zeichen) hinaus – das Passwort selbst verlässt nie den Rechner.',
      'vl.breachRun': 'Jetzt prüfen',
      'vl.breachBusy': 'Wird geprüft …',
      'vl.breachNone': 'Keines deiner Passwörter taucht in bekannten Datenlecks auf.',
      'vl.breachFound': '{count} Passwörter tauchen in bekannten Datenlecks auf – ändere sie bald.',
      'vl.breachFailed': 'Die Prüfung hat nicht geklappt. Bist du online?',
      'vl.breachPartly': '{count} Passwörter ließen sich nicht prüfen.',
      'vl.inBreach': 'in Datenleck',
      'vl.change1': 'Ändern',
      'vl.transferTitle': 'Importieren und Exportieren',
      'vl.transferText': 'Übernimm Passwörter aus Chrome, Edge, Firefox, 1Password oder Bitwarden (deren CSV-Export) – oder sichere deine eigenen als CSV-Datei.',
      'vl.import': 'Aus CSV-Datei importieren',
      'vl.imported': 'Importiert: {added} neu, {updated} aktualisiert, {skipped} übersprungen',
      'vl.importFull': '{full} Einträge passten nicht mehr in den Tresor (höchstens 5000).',
      'vl.orphaned': 'Im Tresor liegen Einträge, die mit einem früheren Tresorpasswort verschlüsselt sind. Setze den Tresor zurück, um neu anzufangen.',
      'vl.importFormat': 'In dieser Datei fehlen die Spalten für Adresse und Passwort.',
      'vl.importEmpty': 'Die Datei enthält keine Passwörter.',
      'vl.export': 'Als CSV-Datei exportieren',
      'vl.exportWarn': 'Achtung: Die Datei ist NICHT verschlüsselt – jeder, der sie öffnen kann, sieht alle Passwörter. Bestätige mit deinem Tresorpasswort.',
      'vl.exported': '{count} Einträge exportiert',
    },
    en: {
      'vl.setupTitle': 'Set a vault password',
      'vl.setupText': 'Your passwords and two-factor codes are encrypted with the vault password. Without it nobody can view, copy or fill them in – not even through the files on this computer. Set it once; afterwards the browser only asks for it at intervals (default: every 7 days).',
      'vl.lockedTitle': 'Vault is locked',
      'vl.lockedText': 'Your passwords and two-factor codes are protected by the vault password. Enter it to see and use them.',
      'vl.master': 'Vault password',
      'vl.unlock': 'Unlock',
      'vl.wrong': 'The vault password is not correct.',
      'vl.wait': 'Too many attempts – please wait {seconds} seconds.',
      'vl.forgot': 'Forgot the vault password?',
      'vl.forgotText': 'The vault password cannot be recovered. You can only reset the vault – this deletes all saved passwords and two-factor codes.',
      'vl.reset': 'Reset vault and delete everything',
      'vl.resetAsk': 'Really delete ALL saved passwords and two-factor codes? This cannot be undone.',
      'vl.title': 'Vault',
      'vl.onText': 'The vault is encrypted with your vault password and currently unlocked.',
      'vl.until': 'Unlocked until {date}. After that the browser asks for the vault password again.',
      'vl.untilQuit': 'Unlocked until you close the browser.',
      'vl.untilIdle': 'Locks after 15 minutes without use.',
      'vl.warn': 'Remember it well: the vault password cannot be recovered.',
      'vl.new': 'New vault password (at least 10 characters)',
      'vl.repeat': 'Repeat vault password',
      'vl.current': 'Current vault password',
      'vl.set': 'Set and open vault',
      'vl.change': 'Change vault password',
      'vl.changeTitle': 'Change vault password',
      'vl.lockNow': 'Lock now',
      'vl.weak': 'The vault password needs at least 10 characters.',
      'vl.mismatch': 'The two entries do not match.',
      'vl.failed': 'That did not work.',
      'vl.changed': 'Vault password changed',
      'vl.rememberTitle': 'Keep unlocked',
      'vl.rememberDesc': 'How long the vault stays open after unlocking before the vault password is asked for again.',
      'vl.r7d': '7 days',
      'vl.r1d': '1 day',
      'vl.rSession': 'Until the browser is closed',
      'vl.r15m': '15 minutes without use',
      'vl.rememberFile': 'This system has no keyring – so unlocking lasts at most until the browser is closed.',
      'vl.screenTitle': 'Lock with the computer',
      'vl.screenDesc': 'Locks the vault as soon as the computer is locked or goes to sleep.',
      'vl.healthTitle': 'Security check',
      'vl.healthText': 'Weak, reused and old passwords – checked only here on this computer.',
      'vl.weakCount': 'weak',
      'vl.reusedCount': 'reused',
      'vl.oldCount': 'older than a year',
      'vl.allGood': 'All good – no weak, reused or old passwords.',
      'vl.healthEmpty': 'No passwords to check yet.',
      'vl.breachTitle': 'Check for data breaches',
      'vl.breachText': 'Compares your passwords with known data breaches (“Have I Been Pwned”). Only the start of a fingerprint of each password (5 characters) is sent – the password itself never leaves this computer.',
      'vl.breachRun': 'Check now',
      'vl.breachBusy': 'Checking …',
      'vl.breachNone': 'None of your passwords appears in known data breaches.',
      'vl.breachFound': '{count} passwords appear in known data breaches – change them soon.',
      'vl.breachFailed': 'The check did not work. Are you online?',
      'vl.breachPartly': '{count} passwords could not be checked.',
      'vl.inBreach': 'in a breach',
      'vl.change1': 'Change',
      'vl.transferTitle': 'Import and export',
      'vl.transferText': 'Bring over passwords from Chrome, Edge, Firefox, 1Password or Bitwarden (their CSV export) – or back up your own as a CSV file.',
      'vl.import': 'Import from CSV file',
      'vl.imported': 'Imported: {added} new, {updated} updated, {skipped} skipped',
      'vl.importFull': '{full} entries did not fit into the vault any more (5000 at most).',
      'vl.orphaned': 'The vault contains entries encrypted with an earlier vault password. Reset the vault to start over.',
      'vl.importFormat': 'This file lacks the columns for address and password.',
      'vl.importEmpty': 'The file contains no passwords.',
      'vl.export': 'Export as CSV file',
      'vl.exportWarn': 'Caution: the file is NOT encrypted – anyone who can open it sees all passwords. Confirm with your vault password.',
      'vl.exported': '{count} entries exported',
    },
  });

  const bridge = window.cubiq;
  if (!bridge) return;
  const call = (method, ...args) => bridge.call(method, ...args);
  let lang = 'de';
  let known = null; // zuletzt gesehener Zustand { locked, needsSetup }
  const t = (key, vars) => CubiqI18n.t(lang, key, vars);

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  function icon(name) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'icon');
    svg.setAttribute('aria-hidden', 'true');
    const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', `#i-${name}`);
    svg.append(use);
    return svg;
  }

  function field(label, id, autocomplete = 'off') {
    const input = el('input', 'input');
    input.type = 'password';
    input.id = id;
    input.autocomplete = autocomplete;
    input.placeholder = label;
    input.setAttribute('aria-label', label);
    return input;
  }

  function note(node, text, isError = true) {
    node.textContent = text;
    node.hidden = !text;
    node.classList.toggle('is-ok', !isError);
  }

  function button(label, cls = 'btn') {
    const b = el('button', cls, label);
    b.type = 'button';
    return b;
  }

  function fmtDate(time) {
    try {
      return new Date(time).toLocaleString(lang === 'en' ? 'en-GB' : 'de-DE', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
    } catch {
      return '';
    }
  }

  // ---------------------------------------------------------------- Gesperrt bzw. noch nicht eingerichtet

  function buildGate(state) {
    const setup = state.needsSetup;
    const card = el('section', 'card vl-lock');
    card.id = 'vault-lock';
    const mark = el('div', 'vl-icon');
    mark.append(icon('lock'));
    const form = el('form', 'vl-form');
    const first = field(t(setup ? 'vl.new' : 'vl.master'), 'vl-unlock', setup ? 'new-password' : 'off');
    const repeat = setup ? field(t('vl.repeat'), 'vl-repeat', 'new-password') : null;
    const error = el('p', 'vl-note');
    error.hidden = true;
    const submit = el('button', 'btn btn-primary btn-lg', t(setup ? 'vl.set' : 'vl.unlock'));
    submit.type = 'submit';
    form.append(first);
    if (repeat) form.append(repeat, el('p', 'vl-warn', t('vl.warn')));
    form.append(error, submit);
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (setup) {
        if (first.value.length < 10) return note(error, t('vl.weak'));
        if (first.value !== repeat.value) return note(error, t('vl.mismatch'));
      }
      submit.disabled = true;
      let res;
      try {
        res = setup ? await call('passwords.setMaster', first.value) : await call('passwords.unlock', first.value);
      } catch {
        res = { ok: false, error: 'failed' };
      }
      submit.disabled = false;
      if (res.ok) return window.location.reload();
      if (!setup) first.value = '';
      first.focus();
      return note(error, res.error === 'locked' ? t('vl.wait', { seconds: res.retryInSeconds || 30 }) : res.error === 'weak' ? t('vl.weak') : res.error === 'orphaned' ? t('vl.orphaned') : setup ? t('vl.failed') : t('vl.wrong'));
    });

    card.append(mark, el('h2', 'vl-title', t(setup ? 'vl.setupTitle' : 'vl.lockedTitle')), el('p', 'vl-text', t(setup ? 'vl.setupText' : 'vl.lockedText')), form);
    if (!setup) {
      const forgot = el('details', 'vl-forgot');
      forgot.append(el('summary', '', t('vl.forgot')), el('p', '', t('vl.forgotText')));
      const reset = button(t('vl.reset'), 'btn btn-danger btn-sm');
      reset.addEventListener('click', async () => {
        if (!window.confirm(t('vl.resetAsk'))) return;
        await call('passwords.reset').catch(() => {});
        window.location.reload();
      });
      forgot.append(reset);
      card.append(forgot);
    }
    return card;
  }

  // ---------------------------------------------------------------- Entsperrt: Tresor verwalten

  function optionRow(title, desc, control) {
    const row = el('div', 'vl-option');
    const text = el('div', 'vl-option-text');
    text.append(el('span', 'vl-option-title', title), el('span', 'vl-option-desc', desc));
    row.append(text, control);
    return row;
  }

  function buildVault(state, settings) {
    const card = el('section', 'card vl-master');
    card.id = 'vault-master';
    const head = el('div', 'vl-head');
    head.append(icon('lock'), el('h2', 'vl-title', t('vl.title')));
    const until = state.remember === '15m' ? t('vl.untilIdle') : state.unlockedUntil ? t('vl.until', { date: fmtDate(state.unlockedUntil) }) : t('vl.untilQuit');
    card.append(head, el('p', 'vl-text', `${t('vl.onText')} ${until}`));

    // Wie lange entsperrt
    const select = el('select', 'input vl-select');
    select.id = 'vl-remember';
    for (const [value, label] of [['7d', 'vl.r7d'], ['1d', 'vl.r1d'], ['session', 'vl.rSession'], ['15m', 'vl.r15m']]) {
      const o = el('option', '', t(label));
      o.value = value;
      o.selected = state.remember === value;
      select.append(o);
    }
    select.addEventListener('change', async () => {
      await call('settings.set', 'vaultRemember', select.value).catch(() => {});
      window.location.reload();
    });
    card.append(optionRow(t('vl.rememberTitle'), state.remembersRestart ? t('vl.rememberDesc') : `${t('vl.rememberDesc')} ${t('vl.rememberFile')}`, select));
    const screen = el('label', 'switch');
    const box = el('input');
    box.type = 'checkbox';
    box.id = 'vl-screen';
    box.checked = Boolean(settings && settings.vaultLockOnScreen);
    box.addEventListener('change', () => call('settings.set', 'vaultLockOnScreen', box.checked).catch(() => {}));
    screen.append(box, el('span'));
    card.append(optionRow(t('vl.screenTitle'), t('vl.screenDesc'), screen));

    // Tresorpasswort ändern
    const change = el('details', 'vl-change');
    change.append(el('summary', '', t('vl.changeTitle')));
    const message = el('p', 'vl-note');
    message.hidden = true;
    const form = el('form', 'vl-form vl-form-row');
    const current = field(t('vl.current'), 'vl-current', 'current-password');
    const next = field(t('vl.new'), 'vl-new', 'new-password');
    const repeat = field(t('vl.repeat'), 'vl-repeat', 'new-password');
    const submit = el('button', 'btn btn-primary', t('vl.change'));
    submit.type = 'submit';
    form.append(current, next, repeat, submit);
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (next.value.length < 10) return note(message, t('vl.weak'));
      if (next.value !== repeat.value) return note(message, t('vl.mismatch'));
      submit.disabled = true;
      let res;
      try {
        res = await call('passwords.setMaster', next.value, current.value);
      } catch {
        res = { ok: false, error: 'failed' };
      }
      submit.disabled = false;
      if (!res.ok) return note(message, t(res.error === 'wrong' ? 'vl.wrong' : res.error === 'weak' ? 'vl.weak' : 'vl.failed'));
      form.reset();
      return note(message, t('vl.changed'), false);
    });
    change.append(el('p', 'vl-warn', t('vl.warn')), form, message);
    card.append(change);

    const actions = el('div', 'vl-actions');
    const lockNow = button(t('vl.lockNow'));
    lockNow.addEventListener('click', async () => {
      await call('passwords.lock').catch(() => {});
      window.location.reload();
    });
    actions.append(lockNow);
    card.append(actions);
    return card;
  }

  // ---------------------------------------------------------------- Sicherheits-Check

  function buildHealth() {
    const card = el('section', 'card vl-master vl-health');
    card.id = 'vault-health';
    const head = el('div', 'vl-head');
    head.append(icon('shieldCheck'), el('h2', 'vl-title', t('vl.healthTitle')));
    const counts = el('div', 'vl-counts');
    const list = el('ul', 'vl-issues');
    const summary = el('p', 'vl-text');
    card.append(head, el('p', 'vl-text vl-sub', t('vl.healthText')), counts, summary, list);

    const breach = el('div', 'vl-breach');
    const breachNote = el('p', 'vl-note');
    breachNote.hidden = true;
    const run = button(t('vl.breachRun'), 'btn btn-sm');
    breach.append(el('strong', '', t('vl.breachTitle')), el('p', 'vl-option-desc', t('vl.breachText')), run, breachNote);
    card.append(breach);

    let breaches = {};
    let entries = [];
    let health = null;

    const site = (item) => (item ? item.host || item.origin : '');
    function paint() {
      counts.replaceChildren();
      list.replaceChildren();
      if (!health || !health.summary.total) {
        summary.textContent = t('vl.healthEmpty');
        return;
      }
      const s = health.summary;
      const leaked = Object.values(breaches).filter((n) => n > 0).length;
      for (const [n, label, cls] of [[leaked, 'vl.inBreach', 'is-bad'], [s.weak, 'vl.weakCount', 'is-bad'], [s.reused, 'vl.reusedCount', 'is-warn'], [s.old, 'vl.oldCount', 'is-warn']]) {
        if (label === 'vl.inBreach' && !Object.keys(breaches).length) continue;
        const chip = el('span', `vl-count ${n ? cls : 'is-ok'}`);
        chip.append(el('b', '', String(n)), el('span', '', t(label)));
        counts.append(chip);
      }
      summary.textContent = !s.weak && !s.reused && !s.old && !leaked ? t('vl.allGood') : '';
      const bad = entries
        .filter((e) => health.byId[e.id] && (health.byId[e.id].weak || health.byId[e.id].reused || health.byId[e.id].old || breaches[e.id] > 0))
        .sort((a, b) => (breaches[b.id] > 0) - (breaches[a.id] > 0) || health.byId[a.id].score - health.byId[b.id].score);
      for (const e of bad.slice(0, 50)) {
        const h = health.byId[e.id];
        const li = el('li', 'vl-issue');
        const text = el('div', 'vl-issue-text');
        text.append(el('b', '', site(e)), el('span', '', e.username || ''));
        const tags = el('div', 'vl-tags');
        if (breaches[e.id] > 0) tags.append(el('span', 'vl-tag is-bad', t('vl.inBreach')));
        if (h.weak) tags.append(el('span', 'vl-tag is-bad', t('vl.weakCount')));
        if (h.reused) tags.append(el('span', 'vl-tag is-warn', `${t('vl.reusedCount')} (${h.reused}×)`));
        if (h.old) tags.append(el('span', 'vl-tag is-warn', t('vl.oldCount')));
        li.append(text, tags);
        if (/^https:\/\//.test(e.origin)) {
          const open = button(t('vl.change1'), 'btn btn-sm btn-ghost');
          open.addEventListener('click', () => call('nav.open', e.origin, true).catch(() => {}));
          li.append(open);
        }
        list.append(li);
      }
    }

    async function load() {
      try {
        [health, entries] = await Promise.all([call('passwords.health'), call('passwords.list')]);
      } catch {
        health = null;
      }
      paint();
    }

    run.addEventListener('click', async () => {
      run.disabled = true;
      run.textContent = t('vl.breachBusy');
      let res = null;
      try {
        res = await call('passwords.breaches');
      } catch {
        res = null;
      }
      run.disabled = false;
      run.textContent = t('vl.breachRun');
      if (!res || (!res.checked && res.failed)) return note(breachNote, t('vl.breachFailed'));
      breaches = res.byId || {};
      const text = res.found ? t('vl.breachFound', { count: res.found }) : t('vl.breachNone');
      note(breachNote, res.failed ? `${text} ${t('vl.breachPartly', { count: res.failed })}` : text, Boolean(res.found));
      paint();
    });

    load();
    // Viele Änderungen kurz hintereinander (z. B. beim Import): nur einmal neu prüfen.
    let again = 0;
    bridge.on('passwords', () => {
      clearTimeout(again);
      again = setTimeout(load, 400);
    });
    return card;
  }

  // ---------------------------------------------------------------- Import und Export

  function buildTransfer() {
    const card = el('section', 'card vl-master');
    card.id = 'vault-transfer';
    const head = el('div', 'vl-head');
    head.append(icon('file'), el('h2', 'vl-title', t('vl.transferTitle')));
    const message = el('p', 'vl-note');
    message.hidden = true;
    const actions = el('div', 'vl-actions');
    const importBtn = button(t('vl.import'));
    importBtn.addEventListener('click', async () => {
      let res;
      try {
        res = await call('passwords.import');
      } catch {
        res = { ok: false, error: 'failed' };
      }
      if (res.ok) return note(message, `${t('vl.imported', res)}${res.full ? ` ${t('vl.importFull', res)}` : ''}`, false);
      if (res.error === 'cancelled') return undefined;
      return note(message, res.error === 'format' ? t('vl.importFormat') : res.error === 'empty' ? t('vl.importEmpty') : t('vl.failed'));
    });
    actions.append(importBtn);

    const exp = el('details', 'vl-change');
    exp.append(el('summary', '', t('vl.export')));
    const form = el('form', 'vl-form vl-form-row');
    const pass = field(t('vl.master'), 'vl-export-pass', 'current-password');
    const submit = el('button', 'btn', t('vl.export'));
    submit.type = 'submit';
    form.append(pass, submit);
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      submit.disabled = true;
      let res;
      try {
        res = await call('passwords.export', pass.value);
      } catch {
        res = { ok: false, error: 'failed' };
      }
      submit.disabled = false;
      pass.value = '';
      if (res.ok) return note(message, t('vl.exported', { count: res.count }), false);
      if (res.error === 'cancelled') return undefined;
      return note(message, res.error === 'locked' ? t('vl.wait', { seconds: res.retryInSeconds || 30 }) : res.error === 'wrong' ? t('vl.wrong') : t('vl.failed'));
    });
    exp.append(el('p', 'vl-warn', t('vl.exportWarn')), form);
    card.append(head, el('p', 'vl-text', t('vl.transferText')), actions, exp, message);
    return card;
  }

  async function init() {
    let state;
    let settings;
    try {
      settings = await call('settings.get');
      lang = settings && settings.language === 'en' ? 'en' : 'de';
      state = await call('passwords.state');
    } catch {
      return;
    }
    if (!state || state.available === false) return;
    known = { locked: Boolean(state.locked), needsSetup: Boolean(state.needsSetup) };
    const main = document.querySelector('main');
    if (!main) return;
    if (state.locked) {
      document.documentElement.classList.add('vault-locked');
      main.prepend(buildGate(state));
      const input = document.getElementById('vl-unlock');
      if (input) input.focus();
    } else {
      main.append(buildHealth(), buildVault(state, settings), buildTransfer());
    }
    // Zustand woanders geändert (anderes Fenster, automatische Sperre): Seite neu laden.
    bridge.on('passwords-state', (now) => {
      if (!known || Boolean(now.locked) !== known.locked || Boolean(now.needsSetup) !== known.needsSetup) window.location.reload();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
