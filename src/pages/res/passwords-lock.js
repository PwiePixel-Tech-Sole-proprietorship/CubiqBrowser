/* global CubiqI18n */
// Cubiq Browser – Hauptpasswort auf der Passwort-Seite: Abfrage bei gesperrtem Tresor und die Verwaltung
// (festlegen, ändern, entfernen, sperren, Tresor zurücksetzen). Eigene Datei, damit die Liste (passwords.js)
// davon unberührt bleibt: Ändert sich der Zustand des Tresors, lädt die Seite einfach neu.

(function () {
  'use strict';

  CubiqI18n.add({
    de: {
      'vl.lockedTitle': 'Tresor ist gesperrt',
      'vl.lockedText': 'Deine Passwörter und 2-Faktor-Codes sind mit dem Hauptpasswort geschützt. Gib es ein, um sie zu sehen und zu benutzen.',
      'vl.master': 'Hauptpasswort',
      'vl.unlock': 'Entsperren',
      'vl.wrong': 'Das Hauptpasswort stimmt nicht.',
      'vl.wait': 'Zu viele Versuche – bitte {seconds} Sekunden warten.',
      'vl.forgot': 'Hauptpasswort vergessen?',
      'vl.forgotText': 'Das Hauptpasswort lässt sich nicht wiederherstellen. Du kannst den Tresor nur zurücksetzen – dabei werden alle gespeicherten Passwörter und 2-Faktor-Codes gelöscht.',
      'vl.reset': 'Tresor zurücksetzen und alles löschen',
      'vl.resetAsk': 'Wirklich ALLE gespeicherten Passwörter und 2-Faktor-Codes löschen? Das lässt sich nicht rückgängig machen.',
      'vl.title': 'Hauptpasswort',
      'vl.offText': 'Mit einem Hauptpasswort sind deine Passwörter und 2-Faktor-Codes zusätzlich verschlüsselt. Ohne das Hauptpasswort kommt niemand daran – auch nicht über die Dateien auf diesem Rechner. Nach dem Start des Browsers und nach 15 Minuten ohne Benutzung wird es neu abgefragt.',
      'vl.onText': 'Der Tresor ist mit einem Hauptpasswort geschützt und gerade entsperrt. Er sperrt sich beim Beenden des Browsers und nach 15 Minuten ohne Benutzung.',
      'vl.warn': 'Merke es dir gut: Das Hauptpasswort lässt sich nicht wiederherstellen.',
      'vl.new': 'Neues Hauptpasswort (mindestens 8 Zeichen)',
      'vl.repeat': 'Hauptpasswort wiederholen',
      'vl.current': 'Aktuelles Hauptpasswort',
      'vl.set': 'Hauptpasswort festlegen',
      'vl.change': 'Hauptpasswort ändern',
      'vl.remove': 'Hauptpasswort entfernen',
      'vl.lockNow': 'Jetzt sperren',
      'vl.weak': 'Das Hauptpasswort braucht mindestens 8 Zeichen.',
      'vl.mismatch': 'Die beiden Eingaben stimmen nicht überein.',
      'vl.saved': 'Hauptpasswort gespeichert',
      'vl.removed': 'Hauptpasswort entfernt',
      'vl.failed': 'Das hat nicht geklappt.',
    },
    en: {
      'vl.lockedTitle': 'Vault is locked',
      'vl.lockedText': 'Your passwords and two-factor codes are protected by the master password. Enter it to see and use them.',
      'vl.master': 'Master password',
      'vl.unlock': 'Unlock',
      'vl.wrong': 'The master password is not correct.',
      'vl.wait': 'Too many attempts – please wait {seconds} seconds.',
      'vl.forgot': 'Forgot the master password?',
      'vl.forgotText': 'The master password cannot be recovered. You can only reset the vault – this deletes all saved passwords and two-factor codes.',
      'vl.reset': 'Reset vault and delete everything',
      'vl.resetAsk': 'Really delete ALL saved passwords and two-factor codes? This cannot be undone.',
      'vl.title': 'Master password',
      'vl.offText': 'With a master password your passwords and two-factor codes are additionally encrypted. Without the master password nobody can get at them – not even through the files on this computer. It is asked for again after the browser starts and after 15 minutes without use.',
      'vl.onText': 'The vault is protected by a master password and currently unlocked. It locks when the browser is closed and after 15 minutes without use.',
      'vl.warn': 'Remember it well: the master password cannot be recovered.',
      'vl.new': 'New master password (at least 8 characters)',
      'vl.repeat': 'Repeat master password',
      'vl.current': 'Current master password',
      'vl.set': 'Set master password',
      'vl.change': 'Change master password',
      'vl.remove': 'Remove master password',
      'vl.lockNow': 'Lock now',
      'vl.weak': 'The master password needs at least 8 characters.',
      'vl.mismatch': 'The two entries do not match.',
      'vl.saved': 'Master password saved',
      'vl.removed': 'Master password removed',
      'vl.failed': 'That did not work.',
    },
  });

  const bridge = window.cubiq;
  if (!bridge) return;
  const call = (method, ...args) => bridge.call(method, ...args);
  let lang = 'de';
  let known = null; // zuletzt gesehener Zustand { locked, hasMaster }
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

  function field(label, id) {
    const input = el('input', 'input');
    input.type = 'password';
    input.id = id;
    input.autocomplete = 'off';
    input.placeholder = label;
    input.setAttribute('aria-label', label);
    return input;
  }

  function note(node, text, isError = true) {
    node.textContent = text;
    node.hidden = !text;
    node.classList.toggle('is-ok', !isError);
  }

  // ---------------------------------------------------------------- Gesperrt: nur die Abfrage

  function buildLock() {
    const card = el('section', 'card vl-lock');
    card.id = 'vault-lock';
    const mark = el('div', 'vl-icon');
    mark.append(icon('lock'));
    const form = el('form', 'vl-form');
    const input = field(t('vl.master'), 'vl-unlock');
    const error = el('p', 'vl-note');
    error.hidden = true;
    const submit = el('button', 'btn btn-primary btn-lg', t('vl.unlock'));
    submit.type = 'submit';
    form.append(input, error, submit);
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      submit.disabled = true;
      let res;
      try {
        res = await call('passwords.unlock', input.value);
      } catch {
        res = { ok: false, error: 'wrong' };
      }
      submit.disabled = false;
      if (res.ok) return window.location.reload();
      input.value = '';
      input.focus();
      note(error, res.error === 'locked' ? t('vl.wait', { seconds: res.retryInSeconds || 30 }) : t('vl.wrong'));
    });

    const forgot = el('details', 'vl-forgot');
    forgot.append(el('summary', '', t('vl.forgot')), el('p', '', t('vl.forgotText')));
    const reset = el('button', 'btn btn-danger btn-sm', t('vl.reset'));
    reset.type = 'button';
    reset.addEventListener('click', async () => {
      if (!window.confirm(t('vl.resetAsk'))) return;
      await call('passwords.reset').catch(() => {});
      window.location.reload();
    });
    forgot.append(reset);

    card.append(mark, el('h2', 'vl-title', t('vl.lockedTitle')), el('p', 'vl-text', t('vl.lockedText')), form, forgot);
    return card;
  }

  // ---------------------------------------------------------------- Entsperrt: Verwaltung des Hauptpassworts

  function buildMaster(state) {
    const card = el('section', 'card vl-master');
    card.id = 'vault-master';
    const head = el('div', 'vl-head');
    head.append(icon(state.hasMaster ? 'lock' : 'unlock'), el('h2', 'vl-title', t('vl.title')));
    card.append(head, el('p', 'vl-text', t(state.hasMaster ? 'vl.onText' : 'vl.offText')));
    const message = el('p', 'vl-note');
    message.hidden = true;

    const form = el('form', 'vl-form vl-form-row');
    const current = field(t('vl.current'), 'vl-current');
    const next = field(t('vl.new'), 'vl-new');
    const repeat = field(t('vl.repeat'), 'vl-repeat');
    const submit = el('button', 'btn btn-primary', t(state.hasMaster ? 'vl.change' : 'vl.set'));
    submit.type = 'submit';
    if (state.hasMaster) form.append(current);
    form.append(next, repeat, submit);
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (next.value.length < 8) return note(message, t('vl.weak'));
      if (next.value !== repeat.value) return note(message, t('vl.mismatch'));
      submit.disabled = true;
      let res;
      try {
        res = await call('passwords.setMaster', next.value, state.hasMaster ? current.value : undefined);
      } catch {
        res = { ok: false, error: 'failed' };
      }
      submit.disabled = false;
      if (!res.ok) return note(message, t(res.error === 'wrong' ? 'vl.wrong' : res.error === 'weak' ? 'vl.weak' : 'vl.failed'));
      window.location.reload();
    });
    card.append(el('p', 'vl-warn', t('vl.warn')), form, message);

    if (state.hasMaster) {
      const actions = el('div', 'vl-actions');
      const lockNow = el('button', 'btn', t('vl.lockNow'));
      lockNow.type = 'button';
      lockNow.addEventListener('click', async () => {
        await call('passwords.lock').catch(() => {});
        window.location.reload();
      });
      const remove = el('button', 'btn btn-ghost', t('vl.remove'));
      remove.type = 'button';
      remove.addEventListener('click', async () => {
        if (!current.value) {
          current.focus();
          return note(message, t('vl.current'));
        }
        let res;
        try {
          res = await call('passwords.removeMaster', current.value);
        } catch {
          res = { ok: false };
        }
        if (!res.ok) return note(message, t('vl.wrong'));
        window.location.reload();
      });
      actions.append(lockNow, remove);
      card.append(actions);
    }
    return card;
  }

  async function init() {
    let state;
    try {
      const settings = await call('settings.get');
      lang = settings && settings.language === 'en' ? 'en' : 'de';
      state = await call('passwords.state');
    } catch {
      return;
    }
    if (!state || state.available === false) return;
    known = { locked: Boolean(state.locked), hasMaster: Boolean(state.hasMaster) };
    const main = document.querySelector('main');
    if (!main) return;
    if (state.locked) {
      document.documentElement.classList.add('vault-locked');
      main.prepend(buildLock());
      const input = document.getElementById('vl-unlock');
      if (input) input.focus();
    } else {
      main.append(buildMaster(state));
    }
    // Zustand woanders geändert (anderes Fenster, automatische Sperre): Seite neu laden.
    bridge.on('passwords-state', (now) => {
      if (!known || Boolean(now.locked) !== known.locked || Boolean(now.hasMaster) !== known.hasMaster) window.location.reload();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
