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
  let chooser = null;

  function fill(login, pass) {
    const user = usernameField(pass);
    if (user && login.username) setValue(user, login.username);
    setValue(pass, login.password);
    ipcRenderer.send('pw:used', login.username);
  }

  // Mehrere Konten für die Seite: kleine Auswahl unter dem Feld (abgeschottet in einem geschlossenen Schattenbaum).
  function showChooser(anchor, pass) {
    hideChooser();
    if (!logins || logins.length < 2) return;
    const host = document.createElement('div');
    host.style.cssText = 'position:absolute;z-index:2147483647;';
    const root = host.attachShadow({ mode: 'closed' });
    const box = document.createElement('div');
    box.style.cssText = 'font:13px system-ui,sans-serif;background:#111613;color:#eef4ef;border:1px solid #29332c;border-radius:10px;padding:5px;box-shadow:0 12px 32px rgba(0,0,0,.45);min-width:200px;max-width:320px';
    for (const login of logins) {
      const row = document.createElement('button');
      row.type = 'button';
      row.textContent = login.username || '(ohne Benutzername)';
      row.style.cssText = 'display:block;width:100%;text-align:left;border:0;border-radius:7px;background:transparent;color:inherit;padding:8px 10px;cursor:pointer;font:inherit;overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
      row.addEventListener('mouseenter', () => (row.style.background = '#1d2520'));
      row.addEventListener('mouseleave', () => (row.style.background = 'transparent'));
      row.addEventListener('mousedown', (e) => {
        e.preventDefault();
        fill(login, pass);
        hideChooser();
      });
      box.append(row);
    }
    root.append(box);
    const r = anchor.getBoundingClientRect();
    host.style.left = `${r.left + window.scrollX}px`;
    host.style.top = `${r.bottom + window.scrollY + 4}px`;
    document.documentElement.append(host);
    chooser = host;
  }

  function hideChooser() {
    if (chooser) chooser.remove();
    chooser = null;
  }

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
    if (fields.length === 1 && !pass.value && !pass.dataset.cubiqFilled) {
      pass.dataset.cubiqFilled = '1';
      fill(logins[0], pass);
    }
    if (logins.length > 1) {
      for (const el of [usernameField(pass), pass]) {
        if (el && !el.dataset.cubiqChooser) {
          el.dataset.cubiqChooser = '1';
          el.addEventListener('focus', () => showChooser(el, pass));
          el.addEventListener('blur', () => setTimeout(hideChooser, 150));
        }
      }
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
