'use strict';
// Läuft in jedem Tab, getrennt von der Webseite (eigene Welt – die Seite kann nichts davon aufrufen).
// 1) Interne Seiten (cubiq://) bekommen ihre Schnittstelle.
// 2) Auf Webseiten: Passwort-Manager (Anmeldedaten ausfüllen, abgeschickte Anmeldungen melden).
const { contextBridge, ipcRenderer, webFrame } = require('electron');

if (window.location.protocol === 'cubiq:') {
  contextBridge.exposeInMainWorld('cubiq', {
    call: (method, ...args) => ipcRenderer.invoke('internal', method, ...args),
    on: (name, fn) => {
      const listener = (event, eventName, payload) => {
        if (eventName === name) fn(payload);
      };
      ipcRenderer.on('internal-event', listener);
      return () => ipcRenderer.off('internal-event', listener);
    },
  });
} else if ((window.location.protocol === 'https:' || window.location.protocol === 'http:') && window.top === window) {
  adBlocker();
  passwordManager();
}

// 3) Werbeblocker auf der Seite: Skripte, die Werbung schon beim Laden abklemmen, und Ausblend-Regeln, die zu den
//    Bausteinen der Seite passen. Die Regeln selbst kennt nur der Browser – hier werden sie nur angewandt.
function adBlocker() {
  let observe = false;
  try {
    // Muss vor den Skripten der Seite laufen – deshalb hier eine direkte (sehr kurze) Rückfrage.
    const start = ipcRenderer.sendSync('shield:start') || {};
    observe = start.watch === true;
    if (start.css) webFrame.insertCSS(String(start.css), { cssOrigin: 'user' });
    if (Array.isArray(start.scripts)) for (const code of start.scripts) webFrame.executeJavaScript(String(code)).catch(() => {});
  } catch {
    /* ohne Skripte geht es auch */
  }

  // Auf Seiten, für die es keine solchen Regeln gibt (z. B. YouTube), wird gar nicht erst beobachtet – das spart dort
  // jede Arbeit neben dem Abspielen.
  if (!observe) return;

  // Ausblend-Regeln passend zu dem, was auf der Seite vorkommt: Klassen und Kennungen werden gemeldet, sobald sie
  // auftauchen – auch bei Teilen, die erst später nachgeladen werden (Scrollen, eingeblendete Werbung).
  const seenClasses = new Set();
  const seenIds = new Set();
  let queue = []; // neu eingefügte Teile
  let changed = new Set(); // Elemente, an denen sich Klasse oder Kennung geändert hat
  let timer = null;

  function collect(el, classes, ids) {
    const id = el.id;
    if (id && typeof id === 'string' && !seenIds.has(id)) {
      seenIds.add(id);
      ids.push(id);
    }
    const list = el.classList;
    if (list) {
      for (let i = 0; i < list.length; i++) {
        const name = list[i];
        if (!seenClasses.has(name)) {
          seenClasses.add(name);
          classes.push(name);
        }
      }
    }
  }

  // Neu eingefügte Teile werden samt Inhalt durchgesehen; bei Elementen, an denen sich nur Klasse oder Kennung
  // geändert hat, reicht das Element selbst (sonst würde bei jedem Wechsel die halbe Seite neu abgesucht).
  // Sehr große Seiten werden in Etappen abgearbeitet: Was in einem Durchgang nicht mehr drankommt, bleibt in der
  // Warteschlange und ist im nächsten an der Reihe.
  function flush() {
    timer = null;
    const classes = [];
    const ids = [];
    for (const node of changed) if (node.isConnected) collect(node, classes, ids);
    changed = new Set();
    let budget = 20000;
    while (queue.length && budget > 0) {
      const job = queue[0];
      if (job.list === undefined) {
        // noch nicht angefangen: das Element selbst, dann seinen Inhalt
        if (!job.root.isConnected) {
          queue.shift();
          continue;
        }
        collect(job.root, classes, ids);
        job.list = job.root.firstElementChild ? job.root.querySelectorAll('[class],[id]') : [];
        job.index = 0;
      }
      while (job.index < job.list.length && budget > 0) {
        collect(job.list[job.index++], classes, ids);
        budget--;
      }
      if (job.index >= job.list.length) queue.shift();
    }
    for (let from = 0; from < Math.max(classes.length, ids.length); from += 4000) {
      ipcRenderer.send('shield:dom', { classes: classes.slice(from, from + 4000), ids: ids.slice(from, from + 4000) });
    }
    if (queue.length) timer = setTimeout(flush, 60);
  }

  function schedule(el, subtree) {
    if (subtree) queue.push({ root: el });
    else changed.add(el);
    if (!timer) timer = setTimeout(flush, 300);
  }

  function watch() {
    schedule(document.documentElement, true);
    new MutationObserver((records) => {
      for (const record of records) {
        if (record.type === 'attributes') schedule(record.target, false);
        else for (const node of record.addedNodes) if (node.nodeType === 1) schedule(node, true);
      }
    }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'id'] });
  }
  if (document.documentElement) watch();
  else document.addEventListener('DOMContentLoaded', watch, { once: true });
}

function passwordManager() {
  const visible = (el) => el && el.offsetParent !== null && !el.disabled && el.type !== 'hidden';
  const passwordFields = () => [...document.querySelectorAll('input[type="password"]')].filter(visible);

  // Das Feld für den Benutzernamen: im selben Formular das letzte Text-/E-Mail-Feld vor dem Passwortfeld.
  function usernameField(pass) {
    const scope = pass.form || document;
    const fields = [...scope.querySelectorAll('input')].filter(
      (el) => visible(el) && ['text', 'email', 'tel', ''].includes((el.getAttribute('type') || '').toLowerCase()),
    );
    const named = fields.find((el) => /user|login|email|mail|name|konto|account|kennung/i.test(`${el.autocomplete} ${el.name} ${el.id}`));
    const before = fields.filter((el) => el.compareDocumentPosition(pass) & Node.DOCUMENT_POSITION_FOLLOWING);
    return before[before.length - 1] || named || null;
  }

  // Wert so setzen, dass auch Seiten mit eigenem Formular-Zustand (React & Co.) ihn mitbekommen.
  function setValue(el, value) {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    setter.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }

  // ----------------------------------------------------------- Ausfüllen

  let logins = null;
  let asked = false;

  function fill(login, pass) {
    const user = usernameField(pass);
    if (user && login.username) setValue(user, login.username);
    setValue(pass, login.password);
    ipcRenderer.send('pw:used', login.username);
  }

  const describe = (el) => `${el.getAttribute('autocomplete') || ''} ${el.name} ${el.id} ${el.placeholder || ''} ${el.getAttribute('aria-label') || ''}`;
  // Das Feld für das bisherige Passwort (beim Ändern) – das darf nie überschrieben werden.
  const isCurrentPassword = (el) => /current|old|bisherig|aktuell|existing|derzeit|alte?s?[-_ ]?(pass|kenn)/i.test(describe(el));

  // Sieht das Feld nach „neues Passwort“ aus (Registrierung, Passwort ändern)?
  function isNewPassword(pass) {
    if (!pass || pass.type !== 'password' || isCurrentPassword(pass)) return false;
    if (/new-password/i.test(pass.getAttribute('autocomplete') || '')) return true;
    if (/new|neu|confirm|repeat|wiederhol|bestätig|register|signup|sign.?up|create|erstell/i.test(describe(pass))) return true;
    // Zwei Passwortfelder im selben Formular (Passwort + Wiederholung) – nur innerhalb eines echten Formulars, sonst
    // gälte das Anmeldefeld als „neu“, sobald daneben ein Registrierungsformular steht.
    if (!pass.form) return false;
    return [...pass.form.querySelectorAll('input[type="password"]')].filter((el) => visible(el) && !isCurrentPassword(el)).length >= 2;
  }

  // Felder für das neue Passwort (samt Wiederholung) im Formular des Feldes – nie das Feld mit dem bisherigen.
  function newPasswordFields(pass) {
    const scope = (pass && pass.form) || null;
    const all = scope ? [...scope.querySelectorAll('input[type="password"]')].filter(visible) : pass ? [pass] : passwordFields().slice(0, 1);
    const fresh = all.filter((el) => !isCurrentPassword(el) && isNewPassword(el));
    if (fresh.length) return fresh;
    return pass && !isCurrentPassword(pass) ? [pass] : [];
  }

  async function fillGenerated(password, anchor) {
    const fields = newPasswordFields(anchor && anchor.type === 'password' ? anchor : passwordFields().find(isNewPassword) || passwordFields()[0]);
    for (const el of fields) setValue(el, password);
    return fields.length > 0;
  }

  // ----------------------------------------------------------- Menü am Feld (wie bei Passwort-Managern üblich)

  // Abgeschottet in einem geschlossenen Schattenbaum: Die Seite sieht nur einen leeren Rahmen, nicht den Inhalt.
  let menu = null;
  let menuFor = null;
  let menuSeq = 0;

  let menuShownAt = 0;

  function hideMenu() {
    if (menu) menu.remove();
    menu = null;
    menuFor = null;
    menuSeq++;
  }

  function placeMenu() {
    if (!menu) return undefined; // Menü entsteht gerade (oder gibt es nicht) – nichts abbrechen
    if (!menuFor || !menuFor.isConnected) return hideMenu();
    const r = menuFor.getBoundingClientRect();
    menu.style.setProperty('left', `${Math.max(4, r.left + window.scrollX)}px`, 'important');
    menu.style.setProperty('top', `${r.bottom + window.scrollY + 4}px`, 'important');
  }

  function row(root, label, sub, onPick, accent) {
    const b = document.createElement('button');
    b.type = 'button';
    b.style.cssText = 'display:flex;flex-direction:column;gap:2px;width:100%;text-align:left;border:0;border-radius:7px;background:transparent;color:inherit;padding:8px 10px;cursor:pointer;font:inherit';
    const main = document.createElement('span');
    main.textContent = label;
    main.style.cssText = `overflow:hidden;text-overflow:ellipsis;white-space:nowrap;${accent ? 'color:#a6d27a;font-weight:600' : ''}`;
    b.append(main);
    if (sub) {
      const small = document.createElement('span');
      small.textContent = sub;
      small.style.cssText = 'font:12px ui-monospace,Consolas,monospace;color:#9aa69d;overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
      b.append(small);
    }
    b.addEventListener('mouseenter', () => (b.style.background = '#1d2520'));
    b.addEventListener('mouseleave', () => (b.style.background = 'transparent'));
    // mousedown statt click: Das Feld behält den Fokus, die Seite bemerkt keinen Klick.
    b.addEventListener('mousedown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      // Nur echte Klicks auf ein sichtbares Menü: nicht durch Skripte ausgelöst, nicht unsichtbar gemacht, und nicht
      // in den ersten Augenblicken (gegen untergeschobene Klicks).
      if (!e.isTrusted || !menu || Date.now() - menuShownAt < 300) return;
      const style = getComputedStyle(menu);
      if (style.visibility !== 'visible' || Number(style.opacity) < 1 || style.display === 'none' || menu.parentNode !== document.documentElement) return;
      onPick();
    });
    root.append(b);
  }

  async function showMenu(field) {
    if (menuFor === field) return;
    hideMenu();
    const seq = ++menuSeq;
    const status = await ipcRenderer.invoke('pw:status').catch(() => null);
    if (seq !== menuSeq || !status || !status.enabled || document.activeElement !== field) return;
    // Das Passwortfeld zum Benutzerfeld: nur im selben Formular (ohne Formular: das erste auf der Seite).
    const pass = field.type === 'password' ? field : field.form ? passwordFields().find((el) => el.form === field.form) : passwordFields()[0];
    const offerNew = Boolean(pass && field.type === 'password' && isNewPassword(field));
    const items = [];
    if (status.needsSetup || status.locked) {
      if (status.count > 0 || offerNew) items.push(['open', status.needsSetup ? 'Tresor einrichten' : 'Tresor entsperren', status.needsSetup ? 'Tresorpasswort festlegen, dann geht es weiter' : 'Mit dem Tresorpasswort']);
    } else {
      if (!offerNew) for (const acc of status.accounts.slice(0, 6)) items.push(['acc', acc.username || '(ohne Benutzername)', '', acc.id]);
      if (offerNew) {
        const generated = await ipcRenderer.invoke('pw:generate').catch(() => '');
        if (seq !== menuSeq) return;
        if (generated) items.push(['gen', 'Sicheres Passwort vorschlagen', generated]);
      }
    }
    if (!items.length || document.activeElement !== field) return;

    const host = document.createElement('div');
    // !important: Stylesheets der Seite sollen das Menü weder verstecken noch durchsichtig machen können.
    host.style.cssText = 'all:initial !important;position:absolute !important;z-index:2147483647 !important;display:block !important;opacity:1 !important;visibility:visible !important;pointer-events:auto !important;';
    const root = host.attachShadow({ mode: 'closed' });
    const box = document.createElement('div');
    box.style.cssText = 'font:13px system-ui,"Segoe UI",sans-serif;background:#111613;color:#eef4ef;border:1px solid #29332c;border-radius:10px;padding:5px;box-shadow:0 12px 32px rgba(0,0,0,.45);min-width:220px;max-width:340px';
    const head = document.createElement('div');
    head.textContent = 'Cubiq Passwörter';
    head.style.cssText = 'font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:#7f8c83;padding:4px 10px 6px';
    box.append(head);
    for (const [kind, label, sub, id] of items) {
      row(box, label, sub, async () => {
        if (kind === 'open') {
          ipcRenderer.send('pw:open-key');
        } else if (kind === 'acc') {
          const login = await ipcRenderer.invoke('pw:fill-id', id).catch(() => null);
          if (login && pass && field.type === 'password') fill(login, pass);
          else if (login && pass) {
            setValue(field, login.username);
            setValue(pass, login.password);
            ipcRenderer.send('pw:used', login.username);
          } else if (login) setValue(field, login.username); // zweistufige Anmeldung: erst nur der Benutzername
        } else if (kind === 'gen') {
          await fillGenerated(sub, field);
        }
        hideMenu();
      }, kind === 'gen');
    }
    root.append(box);
    document.documentElement.append(host);
    menu = host;
    menuFor = field;
    menuShownAt = Date.now();
    placeMenu();
  }

  // Welche Felder bekommen das Menü? Passwortfelder und das Benutzerfeld davor.
  function loginField(el) {
    if (!(el instanceof HTMLInputElement) || !visible(el) || el.readOnly) return false;
    if (el.type === 'password') return true;
    if (!['text', 'email', 'tel', ''].includes((el.getAttribute('type') || '').toLowerCase())) return false;
    const pass = passwordFields().find((p) => !el.form || p.form === el.form);
    if (pass) return usernameField(pass) === el;
    // Zweistufige Anmeldung (erst nur der Benutzername): am Namen des Feldes erkennen.
    return /user|login|email|e-mail|konto|account|kennung/i.test(`${el.autocomplete} ${el.name} ${el.id} ${el.type}`);
  }

  document.addEventListener('focusin', (e) => {
    if (loginField(e.target)) showMenu(e.target).catch(() => {});
    else if (menu && e.target !== menuFor) hideMenu();
  }, true);
  document.addEventListener('focusout', (e) => {
    const left = e.target;
    if (left !== menuFor) return;
    setTimeout(() => {
      if (menuFor === left && document.activeElement !== left) hideMenu();
    }, 120);
  }, true);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && menu) hideMenu();
  }, true);
  window.addEventListener('scroll', placeMenu, { passive: true, capture: true });
  window.addEventListener('resize', placeMenu, { passive: true });

  async function tryFill() {
    const fields = passwordFields();
    if (!fields.length) return;
    if (!asked) {
      asked = true;
      logins = await ipcRenderer.invoke('pw:query').catch(() => []);
    }
    if (!logins || !logins.length) return;
    const pass = fields[0];
    // Nur ausfüllen, wenn es nach einer Anmeldung aussieht (ein Passwortfeld) und noch nichts eingetragen ist.
    if (fields.length === 1 && !pass.value && !pass.dataset.cubiqFilled && !isNewPassword(pass)) {
      pass.dataset.cubiqFilled = '1';
      fill(logins[0], pass);
    }
  }

  // Ausfüllen auf Wunsch (Klick auf „Ausfüllen“ beim Schlüssel-Symbol): der Browser schickt die Anmeldedaten.
  ipcRenderer.on('pw:fill-now', (event, login) => {
    const pass = passwordFields()[0];
    if (pass && login && typeof login.password === 'string') {
      fill(login, pass);
      return;
    }
    // Erst nur das Benutzerfeld da (zweistufige Anmeldung): wenigstens den Benutzernamen eintragen.
    const user = [...document.querySelectorAll('input')].find((el) => visible(el) && ['text', 'email'].includes((el.getAttribute('type') || 'text').toLowerCase()) && !el.value);
    if (user && login && login.username) setValue(user, login.username);
  });

  // Erzeugtes Passwort aus dem Schlüssel-Menü eintragen – in das gerade benutzte Passwortfeld bzw. die Felder für ein
  // neues Passwort.
  ipcRenderer.on('pw:fill-new', (event, password) => {
    if (typeof password !== 'string' || !password) return;
    const active = document.activeElement instanceof HTMLInputElement && document.activeElement.type === 'password' ? document.activeElement : null;
    fillGenerated(password, active);
  });

  // ----------------------------------------------------------- Abgeschickte Anmeldung melden

  let lastSent = '';

  function report() {
    const filled = passwordFields().filter((el) => el.value);
    if (!filled.length) return;
    // Bei „neues Passwort + Wiederholung“ zählt das neue (beide gleich), sonst das erste ausgefüllte Feld.
    const last = filled[filled.length - 1];
    const pass = filled.length >= 2 && filled[filled.length - 2].value === last.value ? last : filled[0];
    const user = usernameField(pass);
    const login = { username: user ? user.value.trim() : '', password: pass.value };
    const key = `${login.username}\n${login.password}`;
    if (key === lastSent) return;
    lastSent = key;
    ipcRenderer.send('pw:submit', login);
  }

  document.addEventListener('submit', report, true);
  document.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Enter' && e.target instanceof HTMLInputElement && (e.target.type === 'password' || e.target.form?.querySelector('input[type="password"]'))) report();
    },
    true,
  );
  document.addEventListener(
    'click',
    (e) => {
      const button = e.target instanceof Element ? e.target.closest('button, input[type="submit"], [role="button"]') : null;
      if (button && passwordFields().some((el) => el.value)) report();
    },
    true,
  );

  // ----------------------------------------------------------- 2-Faktor-Code eintragen

  // Felder, die ausdrücklich einen Einmal-Code erwarten (autocomplete="one-time-code" oder ein eindeutiger Name).
  function codeField() {
    return [...document.querySelectorAll('input')].find((el) => {
      if (!visible(el) || el.value || el.dataset.cubiqCode) return false;
      const type = (el.getAttribute('type') || 'text').toLowerCase();
      if (!['text', 'tel', 'number', ''].includes(type)) return false;
      if ((el.autocomplete || '').includes('one-time-code')) return true;
      return /(^|[^a-z])(otp|totp|2fa|mfa|two.?factor|verification.?code|auth.?code|security.?code)([^a-z]|$)/i.test(`${el.name} ${el.id}`);
    });
  }

  async function tryCode() {
    const field = codeField();
    if (!field) return;
    field.dataset.cubiqCode = '1';
    const value = await ipcRenderer.invoke('pw:totp').catch(() => '');
    if (value && !field.value) setValue(field, value);
  }

  // Formulare erscheinen oft erst nachträglich – eine Weile mitbeobachten.
  let timer = null;
  const schedule = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      tryFill().catch(() => {});
      tryCode().catch(() => {});
    }, 250);
  };
  const start = () => {
    schedule();
    const observer = new MutationObserver(schedule);
    observer.observe(document.documentElement, { childList: true, subtree: true });
    setTimeout(() => observer.disconnect(), 60000);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
}
