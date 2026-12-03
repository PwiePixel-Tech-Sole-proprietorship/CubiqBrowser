/* global CubiqI18n */
// Cubiq Browser – Passwort-Manager (cubiq://passwords/): gespeicherte Passwörter ansehen, kopieren, ändern, löschen,
// von Hand hinzufügen; dazu die Liste „Nie speichern für“.
// Die Seite lädt nichts aus dem Netz. Alles kommt über window.cubiq aus dem Hauptprozess. Die Liste enthält keine
// Passwörter – ein Passwort wird erst auf Knopfdruck geholt, steht dann nur als Text im Dokument (nie in einem
// Attribut oder Titel), wird nirgends protokolliert und nach 20 Sekunden wieder verdeckt. Seiten und Benutzernamen
// sind fremde Daten und werden nur als Text eingesetzt – nie als HTML.

(function () {
  'use strict';

  CubiqI18n.add({
    de: {
      'pwm.search': 'Passwörter durchsuchen',
      'pwm.searchClear': 'Suche leeren',
      'pwm.add': 'Passwort hinzufügen',
      'pwm.addByHand': 'Passwort von Hand eintragen',
      'pwm.retry': 'Erneut versuchen',
      'pwm.checkAgain': 'Erneut prüfen',
      'pwm.listLabel': 'Gespeicherte Passwörter',
      'pwm.countOne': '1 Passwort gespeichert',
      'pwm.countMany': '{count} Passwörter gespeichert',
      'pwm.resultsOne': '1 Treffer für „{q}“',
      'pwm.resultsMany': '{count} Treffer für „{q}“',
      'pwm.noUser': 'Kein Benutzername',
      'pwm.totpCopy': '2-Faktor-Code kopieren',
      'pwm.totpCopied': '2-Faktor-Code kopiert',
      'pwm.totpFailed': 'Das hat nicht geklappt.',
      'pwm.totpRemove': '2-Faktor entfernen',
      'pwm.totpRemoveAsk': '2-Faktor für diesen Eintrag entfernen? Ohne ihn kommst du bei dieser Seite nur noch mit einem anderen Gerät oder Wiederherstellungscode hinein.',
      'pwm.totpRemoved': '2-Faktor entfernt',
      'pwm.noteTotp': '2-Faktor-Codes richtest du über Menü → „2-Faktor hinzufügen“ ein, während die Seite den QR-Code anzeigt. Cubiq erkennt den Code auf der Seite und erzeugt ab dann die Zahlencodes.',
      'pwm.hidden': 'Passwort verdeckt',
      'pwm.usedOn': 'Benutzt am {date}',
      'pwm.usedTip': 'Zuletzt benutzt: {date}',
      'pwm.updatedTip': 'Zuletzt geändert: {date}',
      'pwm.show': 'Passwort anzeigen',
      'pwm.hide': 'Passwort verbergen',
      'pwm.showNamed': 'Passwort für {site} anzeigen',
      'pwm.hideNamed': 'Passwort für {site} verbergen',
      'pwm.copy': 'Passwort kopieren',
      'pwm.copyNamed': 'Passwort für {site} kopieren',
      'pwm.edit': 'Bearbeiten',
      'pwm.editNamed': 'Passwort für {site} bearbeiten',
      'pwm.open': 'Seite in neuem Tab öffnen',
      'pwm.openNamed': '{site} in neuem Tab öffnen',
      'pwm.remove': 'Löschen',
      'pwm.removeNamed': 'Passwort für {site} löschen',
      'pwm.copied': 'Passwort kopiert – wird nach 30 s aus der Zwischenablage entfernt',
      'pwm.saved': 'Passwort gespeichert',
      'pwm.changed': 'Änderung gespeichert',
      'pwm.removed': 'Passwort gelöscht',
      'pwm.errLoad': 'Die Passwörter ließen sich nicht laden.',
      'pwm.errReveal': 'Das Passwort ließ sich nicht anzeigen.',
      'pwm.errCopy': 'Das Passwort ließ sich nicht kopieren.',
      'pwm.errRemove': 'Das Passwort ließ sich nicht löschen.',
      'pwm.errSave': 'Das Passwort ließ sich nicht speichern.',
      'pwm.errSetting': 'Die Einstellung ließ sich nicht ändern.',
      'pwm.errGenerate': 'Es ließ sich kein Passwort erzeugen.',
      'pwm.errGone': 'Diesen Eintrag gibt es nicht mehr.',
      'pwm.errNoUrl': 'Trag die Adresse der Seite ein, zum Beispiel „beispiel.de“.',
      'pwm.errBadUrl': 'Das sieht nicht nach einer Webadresse aus. Versuch es so: „beispiel.de“.',
      'pwm.errBadUrlCore': 'Für diese Adresse lässt sich kein Passwort speichern. Das geht nur für verschlüsselte Seiten (https://) – trag die Seite zum Beispiel so ein: „beispiel.de“.',
      'pwm.errNoPass': 'Trag ein Passwort ein – oder lass dir eines erzeugen.',
      'pwm.errEmpty': 'Da fehlt noch etwas. Bitte fülle Adresse, Benutzername und Passwort aus.',
      'pwm.errUnavailable': 'Auf diesem System gibt es gerade keinen sicheren Speicher. Das Passwort wurde nicht gespeichert.',
      'pwm.emptyTitle': 'Noch keine Passwörter',
      'pwm.emptyText': 'Wenn du dich auf einer Seite anmeldest, bietet Cubiq an, das Passwort zu speichern. Beim nächsten Besuch musst du es dann nicht mehr eintippen. Du kannst Passwörter auch von Hand eintragen.',
      'pwm.emptyTextOff': 'Das Angebot zum Speichern ist gerade ausgeschaltet. Schalte oben „Speichern anbieten“ ein, dann fragt Cubiq nach dem Anmelden auf einer Seite – oder trag ein Passwort von Hand ein.',
      'pwm.noneTitle': 'Nichts gefunden',
      'pwm.noneText': 'Zu „{q}“ ist kein Passwort gespeichert. Gesucht wird in Seiten und Benutzernamen.',
      'pwm.resetSearch': 'Suche zurücksetzen',
      'pwm.optionsTitle': 'Verhalten',
      'pwm.optSave': 'Speichern anbieten',
      'pwm.optSaveDesc': 'Nach dem Anmelden auf einer Seite fragt Cubiq, ob das Passwort gespeichert werden soll.',
      'pwm.optAutofill': 'Automatisch ausfüllen',
      'pwm.optAutofillDesc': 'Bei entsperrtem Tresor trägt Cubiq gespeicherte Zugangsdaten auf der passenden Seite ein und zeigt am Anmeldefeld ein kleines Menü (Konto wählen, sicheres Passwort vorschlagen).',
      'pwm.neverTitle': 'Nie speichern für',
      'pwm.neverDesc': 'Auf diesen Seiten bietet Cubiq das Speichern nicht an. Entfernst du eine Seite aus der Liste, fragt Cubiq dort wieder.',
      'pwm.neverEmpty': 'Keine Seiten. Lehnst du das Speichern für eine Seite dauerhaft ab, steht sie hier.',
      'pwm.neverRemove': 'Entfernen',
      'pwm.neverRemoveNamed': '{site} aus der Liste entfernen',
      'pwm.neverRemoved': 'Entfernt – für {site} bietet Cubiq das Speichern wieder an',
      'pwm.errNever': 'Die Seite ließ sich nicht aus der Liste entfernen.',
      'pwm.noteTitle': 'Gut zu wissen',
      'pwm.noteLocal': 'Deine Passwörter liegen verschlüsselt nur auf diesem Gerät – geschützt mit deinem Tresorpasswort. Solange der Tresor entsperrt bleibt, liegt der Schlüssel im Schlüsselbund deines Systems.',
      'pwm.noteLocalFile': 'Deine Passwörter liegen verschlüsselt nur auf diesem Gerät. Dieses System hat keinen Schlüsselbund (zum Beispiel GNOME-Schlüsselbund oder KWallet) – der Schlüssel liegt deshalb in einer Datei in deinem Browser-Profil. Das schützt schwächer als ein Schlüsselbund.',
      'pwm.noteSync': 'Es gibt keine Synchronisierung – auf anderen Geräten sind diese Passwörter nicht vorhanden.',
      'pwm.noteAccess': 'Solange der Tresor entsperrt ist, kann jeder an deinem angemeldeten Benutzerkonto die Passwörter hier ansehen. Sperre den Tresor (oder den Rechner), wenn du ihn verlässt – oder lass ihn sich mit dem Computer sperren.',
      'pwm.unavailableTitle': 'Passwörter lassen sich hier nicht sicher speichern',
      'pwm.unavailableText': 'Cubiq speichert Passwörter nur verschlüsselt. Den Schlüssel dafür verwahrt der Schlüsselbund deines Systems – und auf diesem System hat Cubiq keinen sicheren Speicher gefunden. Deshalb wird hier nichts gespeichert und nichts ausgefüllt.',
      'pwm.unavailableDesktop': 'Unter Windows und macOS ist der sichere Speicher immer vorhanden.',
      'pwm.unavailableLinux': 'Unter Linux braucht es einen Schlüsselbund, zum Beispiel den GNOME-Schlüsselbund oder KWallet.',
      'pwm.unavailableAfter': 'Ist ein Schlüsselbund eingerichtet, starte Cubiq neu – danach kannst du hier Passwörter speichern.',
      'pwm.dialogAdd': 'Passwort hinzufügen',
      'pwm.dialogEdit': 'Passwort bearbeiten',
      'pwm.fieldUrl': 'Adresse der Seite',
      'pwm.fieldUrlPlaceholder': 'beispiel.de',
      'pwm.fieldSite': 'Seite',
      'pwm.fieldUser': 'Benutzername',
      'pwm.fieldUserPlaceholder': 'Name oder E-Mail-Adresse',
      'pwm.fieldPass': 'Passwort',
      'pwm.passKeep': 'Leer lassen, um das Passwort zu behalten',
      'pwm.genLength': 'Länge',
      'pwm.genLengthLabel': 'Länge des erzeugten Passworts ({count} Zeichen)',
      'pwm.generate': 'Sicheres Passwort erzeugen',
      'pwm.cancel': 'Abbrechen',
      'pwm.save': 'Speichern',
      'pwm.removeTitle': 'Passwort löschen?',
      'pwm.removeText': 'Das Passwort für {site} ({user}) wird gelöscht. Das lässt sich nicht rückgängig machen.',
      'pwm.removeTextNoUser': 'Das Passwort für {site} wird gelöscht. Das lässt sich nicht rückgängig machen.',
      'pwm.removeConfirm': 'Löschen',
    },
    en: {
      'pwm.search': 'Search passwords',
      'pwm.searchClear': 'Clear search',
      'pwm.add': 'Add password',
      'pwm.addByHand': 'Enter a password by hand',
      'pwm.retry': 'Try again',
      'pwm.checkAgain': 'Check again',
      'pwm.listLabel': 'Saved passwords',
      'pwm.countOne': '1 password saved',
      'pwm.countMany': '{count} passwords saved',
      'pwm.resultsOne': '1 result for “{q}”',
      'pwm.resultsMany': '{count} results for “{q}”',
      'pwm.noUser': 'No username',
      'pwm.totpCopy': 'Copy two-factor code',
      'pwm.totpCopied': 'Two-factor code copied',
      'pwm.totpFailed': 'That did not work.',
      'pwm.totpRemove': 'Remove two-factor',
      'pwm.totpRemoveAsk': 'Remove two-factor for this entry? Without it you can only sign in to this site with another device or a recovery code.',
      'pwm.totpRemoved': 'Two-factor removed',
      'pwm.noteTotp': 'Set up two-factor codes via Menu → “Add two-factor” while the site shows the QR code. Cubiq reads the code on the page and generates the numeric codes from then on.',
      'pwm.hidden': 'Password hidden',
      'pwm.usedOn': 'Used on {date}',
      'pwm.usedTip': 'Last used: {date}',
      'pwm.updatedTip': 'Last changed: {date}',
      'pwm.show': 'Show password',
      'pwm.hide': 'Hide password',
      'pwm.showNamed': 'Show password for {site}',
      'pwm.hideNamed': 'Hide password for {site}',
      'pwm.copy': 'Copy password',
      'pwm.copyNamed': 'Copy password for {site}',
      'pwm.edit': 'Edit',
      'pwm.editNamed': 'Edit password for {site}',
      'pwm.open': 'Open site in a new tab',
      'pwm.openNamed': 'Open {site} in a new tab',
      'pwm.remove': 'Delete',
      'pwm.removeNamed': 'Delete password for {site}',
      'pwm.copied': 'Password copied – it is removed from the clipboard after 30 s',
      'pwm.saved': 'Password saved',
      'pwm.changed': 'Change saved',
      'pwm.removed': 'Password deleted',
      'pwm.errLoad': 'Could not load the passwords.',
      'pwm.errReveal': 'Could not show the password.',
      'pwm.errCopy': 'Could not copy the password.',
      'pwm.errRemove': 'Could not delete the password.',
      'pwm.errSave': 'Could not save the password.',
      'pwm.errSetting': 'Could not change the setting.',
      'pwm.errGenerate': 'Could not generate a password.',
      'pwm.errGone': 'This entry no longer exists.',
      'pwm.errNoUrl': 'Enter the address of the site, for example “example.com”.',
      'pwm.errBadUrl': 'That does not look like a web address. Try something like “example.com”.',
      'pwm.errBadUrlCore': 'No password can be saved for this address. That only works for encrypted sites (https://) – enter the site like this, for example: “example.com”.',
      'pwm.errNoPass': 'Enter a password – or have one generated for you.',
      'pwm.errEmpty': 'Something is still missing. Please fill in address, username and password.',
      'pwm.errUnavailable': 'This system has no secure storage right now. The password was not saved.',
      'pwm.emptyTitle': 'No passwords yet',
      'pwm.emptyText': 'When you sign in to a site, Cubiq offers to save the password. Next time you do not have to type it again. You can also enter passwords by hand.',
      'pwm.emptyTextOff': 'The offer to save is switched off right now. Switch on “Offer to save” above and Cubiq asks after you sign in to a site – or enter a password by hand.',
      'pwm.noneTitle': 'Nothing found',
      'pwm.noneText': 'No saved password matches “{q}”. Sites and usernames are searched.',
      'pwm.resetSearch': 'Reset search',
      'pwm.optionsTitle': 'Behaviour',
      'pwm.optSave': 'Offer to save',
      'pwm.optSaveDesc': 'After you sign in to a site, Cubiq asks whether to save the password.',
      'pwm.optAutofill': 'Fill in automatically',
      'pwm.optAutofillDesc': 'With the vault unlocked, Cubiq fills in saved sign-in details on the matching site and shows a small menu at the sign-in field (choose an account, suggest a strong password).',
      'pwm.neverTitle': 'Never save for',
      'pwm.neverDesc': 'Cubiq does not offer to save on these sites. Remove a site from the list and Cubiq asks there again.',
      'pwm.neverEmpty': 'No sites. If you decline saving for a site for good, it shows up here.',
      'pwm.neverRemove': 'Remove',
      'pwm.neverRemoveNamed': 'Remove {site} from the list',
      'pwm.neverRemoved': 'Removed – Cubiq offers to save for {site} again',
      'pwm.errNever': 'Could not remove the site from the list.',
      'pwm.noteTitle': 'Good to know',
      'pwm.noteLocal': 'Your passwords are stored encrypted on this device only – protected by your vault password. While the vault stays unlocked, the key is kept in the keychain of your system.',
      'pwm.noteLocalFile': 'Your passwords are stored encrypted on this device only. This system has no keyring (for example GNOME Keyring or KWallet) – so the key is kept in a file in your browser profile. That protects less than a keyring.',
      'pwm.noteSync': 'There is no sync – these passwords do not exist on your other devices.',
      'pwm.noteAccess': 'While the vault is unlocked, anyone at your signed-in user account can view the passwords here. Lock the vault (or the computer) when you leave it – or let it lock together with the computer.',
      'pwm.unavailableTitle': 'Passwords cannot be stored securely here',
      'pwm.unavailableText': 'Cubiq only stores passwords encrypted. The key is kept in the keychain of your system – and on this system Cubiq found no secure storage. So nothing is saved and nothing is filled in here.',
      'pwm.unavailableDesktop': 'On Windows and macOS the secure storage is always there.',
      'pwm.unavailableLinux': 'On Linux a keyring is needed, for example GNOME Keyring or KWallet.',
      'pwm.unavailableAfter': 'Once a keyring is set up, restart Cubiq – after that you can save passwords here.',
      'pwm.dialogAdd': 'Add password',
      'pwm.dialogEdit': 'Edit password',
      'pwm.fieldUrl': 'Address of the site',
      'pwm.fieldUrlPlaceholder': 'example.com',
      'pwm.fieldSite': 'Site',
      'pwm.fieldUser': 'Username',
      'pwm.fieldUserPlaceholder': 'Name or email address',
      'pwm.fieldPass': 'Password',
      'pwm.passKeep': 'Leave empty to keep the password',
      'pwm.genLength': 'Length',
      'pwm.genLengthLabel': 'Length of the generated password ({count} characters)',
      'pwm.generate': 'Generate a strong password',
      'pwm.cancel': 'Cancel',
      'pwm.save': 'Save',
      'pwm.removeTitle': 'Delete password?',
      'pwm.removeText': 'The password for {site} ({user}) will be deleted. This cannot be undone.',
      'pwm.removeTextNoUser': 'The password for {site} will be deleted. This cannot be undone.',
      'pwm.removeConfirm': 'Delete',
    },
  });

  const $ = (sel, root = document) => root.querySelector(sel);
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const TONES = 8; // Anzahl der Kachel-Farben in lists.css
  const MASK = '••••••••';
  const REVEAL_MS = 20000; // so lange bleibt ein Passwort sichtbar
  const GEN_MIN = 12;
  const GEN_MAX = 40;
  const GEN_DEFAULT = 20;
  const ERROR_CODES = ['bad-url', 'unavailable', 'empty', 'not-found', 'not-allowed', 'no-bridge'];

  const bridge = window.cubiq;
  const call = (method, ...args) => (bridge ? bridge.call(method, ...args) : Promise.reject(new Error('no-bridge')));

  const state = {
    lang: 'de',
    available: null, // null = noch nicht bekannt
    ready: false,
    failed: false,
    list: [], // Einträge ohne Passwort
    never: [], // Seiten, für die nie gespeichert wird
    q: '',
    save: true,
    autofill: true,
    protection: 'system', // 'file': kein Schlüsselbund, der Schlüssel liegt in einer Datei im Profil
    editing: null, // id des Eintrags im Dialog, null = neues Passwort
    passKnown: false, // beim Bearbeiten: wurde das bisherige Passwort ins Feld geladen?
    saving: false,
    removing: null, // id des Eintrags in der Rückfrage
    focusAfter: null, // { id, act } – wohin der Fokus nach dem nächsten Zeichnen soll
    seq: 0, // verwirft Antworten auf überholte Abrufe
  };
  // Gerade sichtbare Passwörter: id → { text, timer, since }. Bleibt nur im Speicher dieser Seite.
  const shown = new Map();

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

  // Name der Seite, wie er in der Liste steht: der Rechnername ohne „www.“.
  function siteOf(item) {
    const host = String(item.host || '').replace(/^www\./, '');
    return (host || hostOf(item.origin) || String(item.origin || '')).slice(0, 200);
  }

  function prettyOrigin(origin) {
    return String(origin || '')
      .replace(/^https:\/\//i, '')
      .replace(/^www\./i, '')
      .replace(/\/$/, '')
      .slice(0, 200);
  }

  // Eingabe „beispiel.de“ → „https://beispiel.de/“. Nur http und https; alles andere gibt null.
  function normalizeUrl(raw) {
    const text = String(raw || '').trim();
    if (!text || /\s/.test(text)) return null;
    const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : `https://${text}`;
    const u = parseUrl(withScheme);
    if (!u || (u.protocol !== 'http:' && u.protocol !== 'https:')) return null;
    if (!u.hostname || u.username || u.password) return null;
    if (u.hostname !== 'localhost' && !u.hostname.includes('.') && !u.hostname.includes(':')) return null;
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

  function fmtDate(time, long = false) {
    const d = new Date(time);
    if (!time || Number.isNaN(d.getTime())) return '';
    try {
      return long
        ? d.toLocaleString(locale(), { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })
        : d.toLocaleDateString(locale(), { day: 'numeric', month: 'short', year: 'numeric' });
    } catch {
      return d.toISOString().slice(0, 10);
    }
  }

  // Der Kern meldet Fehler als abgelehntes Promise; die Kennung steht irgendwo in error.message.
  function errorCode(error) {
    const message = String((error && error.message) || error || '');
    return ERROR_CODES.find((code) => message.includes(code)) || '';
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

  function button(act, iconName, title, label, cls = '') {
    const node = el('button', `btn-icon ${cls}`.trim());
    node.type = 'button';
    node.dataset.act = act;
    node.title = title;
    node.setAttribute('aria-label', label);
    node.append(icon(iconName, 'icon-sm'));
    return node;
  }

  // ---------------------------------------------------------------- Daten aufbereiten

  function cleanList(list) {
    if (!Array.isArray(list)) return [];
    const out = [];
    const seen = new Set();
    for (const raw of list) {
      if (!raw || raw.id == null) continue;
      const id = String(raw.id);
      if (seen.has(id)) continue;
      seen.add(id);
      // Nur die Felder übernehmen, die die Seite braucht – ein Passwort gehört nicht in diese Liste.
      out.push({
        id,
        origin: String(raw.origin || ''),
        host: String(raw.host || ''),
        username: String(raw.username || ''),
        updated: Number(raw.updated) || 0,
        used: Number(raw.used) || 0,
        hasPassword: raw.hasPassword !== false,
        hasTotp: Boolean(raw.hasTotp),
      });
    }
    // Zuletzt benutzt zuerst; nie Benutztes nach dem Datum der letzten Änderung.
    out.sort((a, b) => b.used - a.used || b.updated - a.updated || siteOf(a).localeCompare(siteOf(b)));
    return out;
  }

  function cleanNever(list) {
    if (!Array.isArray(list)) return [];
    return [...new Set(list.filter((x) => typeof x === 'string' && x.trim()).map((x) => x.trim()))].sort((a, b) =>
      prettyOrigin(a).localeCompare(prettyOrigin(b)),
    );
  }

  function visibleList() {
    const terms = state.q.toLowerCase().split(/\s+/).filter(Boolean);
    if (!terms.length) return state.list;
    return state.list.filter((item) => {
      const hay = `${item.host}\n${item.origin}\n${item.username}`.toLowerCase();
      return terms.every((term) => hay.includes(term));
    });
  }

  const find = (id) => state.list.find((x) => x.id === id) || null;

  // ---------------------------------------------------------------- Passwort anzeigen und verbergen

  function hide(id, repaint = true) {
    const entry = shown.get(id);
    if (!entry) return;
    clearTimeout(entry.timer);
    entry.text = '';
    shown.delete(id);
    if (repaint) paintSecret(id);
  }

  function hideAll() {
    for (const id of [...shown.keys()]) hide(id);
  }

  async function toggleReveal(id) {
    if (shown.has(id)) {
      hide(id);
      return;
    }
    const item = find(id);
    if (!item) return;
    let text;
    try {
      text = await call('passwords.reveal', id);
    } catch {
      toast(t('pwm.errReveal'), true);
      return;
    }
    // Ein leerer Text heißt: Der Eintrag ließ sich nicht entschlüsseln.
    if (typeof text !== 'string' || !text || !find(id)) {
      toast(t('pwm.errReveal'), true);
      return;
    }
    hide(id, false);
    shown.set(id, { text, since: Date.now(), updated: item.updated, timer: setTimeout(() => hide(id), REVEAL_MS) });
    paintSecret(id);
  }

  function rowOf(id) {
    for (const li of $('#list').children) if (li.dataset.id === id) return li;
    return null;
  }

  // Setzt in einer Zeile das Passwortfeld und den Anzeigen-Knopf passend zum Zustand.
  function paintSecret(id, li = rowOf(id)) {
    if (!li) return;
    const item = find(id);
    const site = item ? siteOf(item) : '';
    const entry = shown.get(id);
    const secret = $('.pw-secret', li);
    const toggle = $('[data-act="reveal"]', li);
    // Neu einsetzen, damit der Ablaufbalken von vorn beginnt bzw. an der richtigen Stelle weiterläuft.
    const fresh = el('span', 'pw-secret');
    if (entry) {
      fresh.classList.add('is-shown');
      fresh.textContent = entry.text;
      fresh.style.animationDelay = `-${Math.min(REVEAL_MS, Math.max(0, Date.now() - entry.since))}ms`;
    } else {
      fresh.textContent = MASK;
      fresh.setAttribute('role', 'img');
      fresh.setAttribute('aria-label', t('pwm.hidden'));
    }
    secret.replaceWith(fresh);
    toggle.setAttribute('aria-pressed', entry ? 'true' : 'false');
    toggle.title = t(entry ? 'pwm.hide' : 'pwm.show');
    toggle.setAttribute('aria-label', t(entry ? 'pwm.hideNamed' : 'pwm.showNamed', { site }));
  }

  // ---------------------------------------------------------------- 2-Faktor-Codes

  const totpCache = new Map(); // id -> { code, until }

  async function tickTotp() {
    for (const chip of document.querySelectorAll('.pw-row .pw-totp')) {
      const li = chip.closest('.pw-row');
      const id = li && li.dataset.id;
      if (!id) continue;
      let now = totpCache.get(id);
      if (!now || Date.now() >= now.until) {
        try {
          const res = await call('passwords.totp.code', id);
          if (!res || !res.code) continue;
          now = { code: String(res.code), until: Date.now() + Number(res.remaining || 1) * 1000 };
          totpCache.set(id, now);
        } catch {
          continue;
        }
      }
      const code = $('.pw-totp-code', chip);
      const left = $('.pw-totp-left', chip);
      if (code) code.textContent = now.code.replace(/(\d{3})(?=\d)/g, '$1 ');
      if (left) left.textContent = `${Math.max(0, Math.ceil((now.until - Date.now()) / 1000))} s`;
    }
  }

  async function copyTotp(id) {
    try {
      const ok = await call('passwords.totp.copy', id);
      toast(ok ? t('pwm.totpCopied') : t('pwm.totpFailed'), !ok);
    } catch {
      toast(t('pwm.totpFailed'), true);
    }
  }

  async function removeTotp(id) {
    if (!window.confirm(t('pwm.totpRemoveAsk'))) return;
    try {
      await call('passwords.totp.remove', id);
      totpCache.delete(id);
      toast(t('pwm.totpRemoved'));
    } catch {
      toast(t('pwm.totpFailed'), true);
    }
  }

  // ---------------------------------------------------------------- Anzeige

  function buildRow(item) {
    const li = el('li', 'lp-row pw-row');
    li.dataset.id = item.id;
    const site = siteOf(item);

    const main = el('div', 'pw-main');
    main.append(el('span', 'lp-title', site));
    const user = el('span', 'lp-sub', item.username || t('pwm.noUser'));
    if (!item.username) user.classList.add('is-none');
    main.append(user);
    main.title = item.username ? `${item.origin}\n${item.username}` : item.origin;
    // 2-Faktor-Code: Klick kopiert ihn; das Kreuz entfernt die Einrichtung.
    if (item.hasTotp) {
      const chip = el('button', 'pw-totp');
      chip.type = 'button';
      chip.dataset.act = 'totp-copy';
      chip.title = t('pwm.totpCopy');
      chip.append(icon('shieldCheck', 'icon-sm'), el('span', 'pw-totp-code', '••• •••'), el('span', 'pw-totp-left', ''));
      const drop = el('button', 'pw-totp-remove');
      drop.type = 'button';
      drop.dataset.act = 'totp-remove';
      drop.title = t('pwm.totpRemove');
      drop.setAttribute('aria-label', t('pwm.totpRemove'));
      drop.append(icon('close', 'icon-sm'));
      const wrap = el('span', 'pw-totp-wrap');
      wrap.append(chip, drop);
      main.append(wrap);
    }

    const date = el('span', 'lp-date');
    if (item.used) date.textContent = t('pwm.usedOn', { date: fmtDate(item.used) });
    const tips = [];
    if (item.used) tips.push(t('pwm.usedTip', { date: fmtDate(item.used, true) }));
    if (item.updated) tips.push(t('pwm.updatedTip', { date: fmtDate(item.updated, true) }));
    if (tips.length) date.title = tips.join('\n');

    const actions = el('div', 'lp-actions');
    const reveal = button('reveal', 'eye', '', '');
    reveal.setAttribute('aria-pressed', 'false');
    actions.append(reveal, button('copy', 'copy', t('pwm.copy'), t('pwm.copyNamed', { site })), button('edit', 'edit', t('pwm.edit'), t('pwm.editNamed', { site })));
    if (isWebUrl(item.origin)) actions.append(button('open', 'external', t('pwm.open'), t('pwm.openNamed', { site })));
    actions.append(button('remove', 'trash', t('pwm.remove'), t('pwm.removeNamed', { site }), 'is-danger'));

    li.append(letterTile(site, item.username), main, el('span', 'pw-secret'), date, actions);
    paintSecret(item.id, li);
    // Eintrag nur mit 2-Faktor (ohne Passwort): nichts zum Anzeigen oder Kopieren.
    if (!item.hasPassword) {
      $('.pw-secret', li).textContent = '–';
      for (const act of ['reveal', 'copy', 'edit']) {
        const node = $(`[data-act="${act}"]`, li);
        if (node) node.hidden = true;
      }
    }
    return li;
  }

  function buildNeverRow(origin) {
    const li = el('li', 'lp-row pw-never-row');
    li.dataset.origin = origin;
    const site = hostOf(origin) || prettyOrigin(origin);
    const main = el('div', 'pw-main');
    main.append(el('span', 'lp-title', site));
    // Die volle Adresse nur dazuschreiben, wenn sie mehr sagt als der Name (http://, Port …).
    if (prettyOrigin(origin) !== site) main.append(el('span', 'lp-sub', prettyOrigin(origin)));
    main.title = origin;
    const actions = el('div', 'lp-actions');
    const remove = el('button', 'btn btn-sm btn-ghost', t('pwm.neverRemove'));
    remove.type = 'button';
    remove.dataset.act = 'never-remove';
    remove.setAttribute('aria-label', t('pwm.neverRemoveNamed', { site }));
    actions.append(remove);
    li.append(letterTile(site), main, actions);
    return li;
  }

  function showAlert(text) {
    $('#alert-text').textContent = text || '';
    $('#alert').hidden = !text;
  }

  function render() {
    const usable = state.ready && state.available === true;
    $('#tools').hidden = !usable;
    $('#content').hidden = !usable;
    $('#unavailable').hidden = !(state.ready && state.available === false);
    showAlert(state.failed ? t('pwm.errLoad') : '');
    if (!usable) {
      $('#summary').textContent = '';
      return;
    }

    // Sichtbare Passwörter gelten nur, solange es den Eintrag unverändert gibt.
    for (const [id, entry] of [...shown]) {
      const item = find(id);
      if (!item || item.updated !== entry.updated) hide(id, false);
    }

    const list = $('#list');
    const active = document.activeElement;
    const activeRow = active && active.closest ? active.closest('#list .pw-row') : null;
    const keep = state.focusAfter || (activeRow ? { id: activeRow.dataset.id, act: active.dataset.act || '' } : null);
    state.focusAfter = null;

    const items = visibleList();
    list.replaceChildren(...items.map(buildRow));
    list.hidden = items.length === 0;

    const total = state.list.length;
    const searching = Boolean(state.q);
    $('#empty').hidden = !(total === 0);
    $('#empty-text').textContent = t(state.save ? 'pwm.emptyText' : 'pwm.emptyTextOff');
    $('#none').hidden = !(total > 0 && items.length === 0);
    $('#none-text').textContent = searching ? t('pwm.noneText', { q: state.q }) : '';

    const summary = $('#summary');
    if (!total) summary.textContent = '';
    else if (searching) summary.textContent = items.length === 1 ? t('pwm.resultsOne', { q: state.q }) : t('pwm.resultsMany', { count: fmtNumber(items.length), q: state.q });
    else summary.textContent = total === 1 ? t('pwm.countOne') : t('pwm.countMany', { count: fmtNumber(total) });

    $('#note-local').textContent = t(state.protection === 'file' ? 'pwm.noteLocalFile' : 'pwm.noteLocal');
    $('#opt-save').checked = state.save;
    $('#opt-autofill').checked = state.autofill;

    renderNever();

    if (keep && !$('#edit-dialog').open && !$('#remove-dialog').open) {
      const li = rowOf(keep.id);
      const target = li ? $(`[data-act="${keep.act || 'reveal'}"]`, li) || $('[data-act="reveal"]', li) : null;
      if (target) target.focus();
      else if (activeRow) $('#search').focus();
    }
  }

  function renderNever() {
    const list = $('#never-list');
    list.replaceChildren(...state.never.map(buildNeverRow));
    list.hidden = state.never.length === 0;
    $('#never-empty').hidden = state.never.length !== 0;
  }

  // ---------------------------------------------------------------- Laden

  function applyState(info) {
    state.available = Boolean(info && info.available);
    if (info && typeof info.saveEnabled === 'boolean') state.save = info.saveEnabled;
    if (info && typeof info.autofillEnabled === 'boolean') state.autofill = info.autofillEnabled;
    state.protection = info && info.protection === 'file' ? 'file' : 'system';
  }

  async function refresh() {
    const seq = ++state.seq;
    try {
      const info = await call('passwords.state');
      if (seq !== state.seq) return;
      applyState(info);
      if (state.available) {
        const [list, never] = await Promise.all([call('passwords.list'), call('passwords.never.list').catch(() => state.never)]);
        if (seq !== state.seq) return;
        state.list = cleanList(list);
        state.never = cleanNever(never);
      } else {
        state.list = [];
        state.never = [];
        hideAll();
      }
      state.failed = false;
    } catch {
      if (seq !== state.seq) return;
      state.failed = true;
    }
    state.ready = true;
    render();
  }

  // Nach einem Ereignis des Kerns: Zustand und „Nie speichern für“ nachziehen (die Liste selbst kam mit dem Ereignis).
  let sideTimer = 0;
  function refreshSideSoon() {
    clearTimeout(sideTimer);
    sideTimer = setTimeout(async () => {
      const seq = state.seq;
      try {
        const info = await call('passwords.state');
        if (seq !== state.seq) return;
        applyState(info);
        if (state.available) {
          const never = await call('passwords.never.list');
          if (seq !== state.seq) return;
          state.never = cleanNever(never);
        }
        render();
      } catch {
        /* beim nächsten Ereignis wieder versuchen */
      }
    }, 150);
  }

  // ---------------------------------------------------------------- Aktionen in der Liste

  async function copy(id) {
    if (!find(id)) return;
    try {
      if ((await call('passwords.copy', id)) === false) throw new Error('not-copied');
      toast(t('pwm.copied'));
    } catch {
      toast(t('pwm.errCopy'), true);
    }
  }

  function open(id) {
    const item = find(id);
    if (item && isWebUrl(item.origin)) call('nav.open', item.origin, true).catch(() => {});
  }

  function askRemove(id) {
    const item = find(id);
    if (!item) return;
    state.removing = id;
    const site = siteOf(item);
    $('#remove-text').textContent = item.username ? t('pwm.removeText', { site, user: item.username }) : t('pwm.removeTextNoUser', { site });
    $('#remove-error').hidden = true;
    $('#remove-submit').disabled = false;
    const dialog = $('#remove-dialog');
    if (!dialog.open) dialog.showModal();
    $('#remove-cancel').focus();
  }

  async function confirmRemove() {
    const id = state.removing;
    if (!id) return;
    const submit = $('#remove-submit');
    submit.disabled = true;
    // Der Fokus soll danach auf dem Nachbarn landen, nicht irgendwo.
    const li = rowOf(id);
    const next = li && (li.nextElementSibling || li.previousElementSibling);
    try {
      await call('passwords.remove', id);
    } catch {
      submit.disabled = false;
      const error = $('#remove-error');
      error.textContent = t('pwm.errRemove');
      error.hidden = false;
      return;
    }
    hide(id, false);
    state.list = state.list.filter((x) => x.id !== id);
    state.focusAfter = next ? { id: next.dataset.id, act: 'remove' } : null;
    $('#remove-dialog').close();
    render();
    if (!next) $('#search').focus();
    toast(t('pwm.removed'));
    refresh();
  }

  async function removeNever(origin, li) {
    if (!origin || (li && li.dataset.busy)) return;
    if (li) li.dataset.busy = '1';
    const site = hostOf(origin) || prettyOrigin(origin);
    try {
      await call('passwords.never.remove', origin);
    } catch {
      if (li) delete li.dataset.busy;
      toast(t('pwm.errNever'), true);
      return;
    }
    const hadFocus = li && li.contains(document.activeElement);
    const index = state.never.indexOf(origin);
    state.never = state.never.filter((x) => x !== origin);
    renderNever();
    if (hadFocus) {
      const rows = $('#never-list').children;
      const target = rows.length ? $('[data-act="never-remove"]', rows[Math.min(Math.max(index, 0), rows.length - 1)]) : $('#search');
      if (target) target.focus();
    }
    toast(t('pwm.neverRemoved', { site }));
  }

  async function setOption(key, input) {
    const field = key === 'passwordSave' ? 'save' : 'autofill';
    const want = input.checked;
    state[field] = want;
    render();
    try {
      await call('settings.set', key, want);
    } catch {
      state[field] = !want;
      render();
      toast(t('pwm.errSetting'), true);
    }
  }

  // ---------------------------------------------------------------- Dialog: Hinzufügen und Bearbeiten

  function showDialogError(text, field) {
    const error = $('#edit-error');
    error.textContent = text || '';
    error.hidden = !text;
    for (const id of ['#edit-url', '#edit-user', '#edit-pass']) {
      $(id).setAttribute('aria-invalid', text && field === id ? 'true' : 'false');
    }
    if (text && field) $(field).focus();
  }

  function setPassVisible(visible) {
    const input = $('#edit-pass');
    const toggle = $('#edit-pass-toggle');
    input.type = visible ? 'text' : 'password';
    toggle.setAttribute('aria-pressed', visible ? 'true' : 'false');
    toggle.title = t(visible ? 'pwm.hide' : 'pwm.show');
    toggle.setAttribute('aria-label', t(visible ? 'pwm.hide' : 'pwm.show'));
  }

  function setLength(value) {
    const length = Math.min(GEN_MAX, Math.max(GEN_MIN, Math.round(Number(value)) || GEN_DEFAULT));
    const range = $('#gen-length');
    range.value = String(length);
    $('#gen-length-out').textContent = String(length);
    range.setAttribute('aria-label', t('pwm.genLengthLabel', { count: length }));
    return length;
  }

  function setDialogTexts() {
    $('#edit-title').textContent = t(state.editing ? 'pwm.dialogEdit' : 'pwm.dialogAdd');
    $('#edit-pass').placeholder = state.editing && !state.passKnown ? t('pwm.passKeep') : '';
    setPassVisible($('#edit-pass').type === 'text');
    setLength($('#gen-length').value);
  }

  function openDialog(id) {
    const item = id ? find(id) : null;
    if (id && !item) return;
    state.editing = item ? item.id : null;
    state.passKnown = false;
    state.saving = false;
    $('#field-url').hidden = Boolean(item);
    $('#field-site').hidden = !item;
    $('#edit-url').value = '';
    $('#edit-site').textContent = item ? prettyOrigin(item.origin) || siteOf(item) : '';
    $('#edit-user').value = item ? item.username : '';
    $('#edit-pass').value = '';
    $('#edit-pass').type = 'password';
    $('#edit-submit').disabled = false;
    $('#gen-run').disabled = false;
    setLength(GEN_DEFAULT);
    setDialogTexts();
    showDialogError('');
    const dialog = $('#edit-dialog');
    if (!dialog.open) dialog.showModal();
    const first = item ? $('#edit-user') : $('#edit-url');
    first.focus();
    first.select();

    // Beim Bearbeiten das bisherige Passwort (verdeckt) ins Feld holen. Klappt das nicht, bleibt das Feld leer –
    // dann wird nur der Benutzername geändert, solange nichts eingetragen wird.
    if (item) {
      const editing = item.id;
      call('passwords.reveal', editing)
        .then((text) => {
          const input = $('#edit-pass');
          if (state.editing !== editing || !dialog.open || typeof text !== 'string' || !text || input.value) return;
          input.value = text;
          state.passKnown = true;
          setDialogTexts();
        })
        .catch(() => {});
    }
  }

  function closeDialog() {
    const dialog = $('#edit-dialog');
    if (dialog.open) dialog.close();
  }

  // Beim Schließen bleibt kein Passwort im Formular stehen.
  function clearDialog() {
    $('#edit-pass').value = '';
    $('#edit-pass').type = 'password';
    $('#edit-url').value = '';
    $('#edit-user').value = '';
    state.editing = null;
    state.passKnown = false;
  }

  async function generate() {
    const run = $('#gen-run');
    if (run.disabled) return;
    const length = setLength($('#gen-length').value);
    run.disabled = true;
    try {
      const text = await call('passwords.generate', length);
      if (typeof text !== 'string' || !text) throw new Error('empty-result');
      $('#edit-pass').value = text;
      setPassVisible(true); // das neue Passwort soll man sehen können
      showDialogError('');
    } catch {
      showDialogError(t('pwm.errGenerate'));
    } finally {
      run.disabled = false;
    }
  }

  async function submitDialog() {
    if (state.saving) return;
    const editing = state.editing ? find(state.editing) : null;
    if (state.editing && !editing) return showDialogError(t('pwm.errGone'));
    const username = $('#edit-user').value.trim();
    const password = $('#edit-pass').value;

    let url = '';
    if (!editing) {
      const raw = $('#edit-url').value.trim();
      if (!raw) return showDialogError(t('pwm.errNoUrl'), '#edit-url');
      url = normalizeUrl(raw);
      if (!url) return showDialogError(t('pwm.errBadUrl'), '#edit-url');
    }
    // Beim Bearbeiten darf das Feld nur leer bleiben, wenn das alte Passwort gar nicht geladen wurde.
    if (!password && (!editing || state.passKnown)) return showDialogError(t('pwm.errNoPass'), '#edit-pass');

    state.saving = true;
    $('#edit-submit').disabled = true;
    showDialogError('');
    try {
      let focusId = state.editing;
      if (editing) {
        await call('passwords.update', editing.id, password ? { username, password } : { username });
        hide(editing.id, false);
      } else {
        const added = await call('passwords.add', { url, username, password });
        focusId = added && added.id != null ? String(added.id) : null;
      }
      closeDialog();
      state.focusAfter = focusId ? { id: focusId, act: editing ? 'edit' : 'reveal' } : null;
      toast(t(editing ? 'pwm.changed' : 'pwm.saved'));
      await refresh();
    } catch (error) {
      const code = errorCode(error);
      if (code === 'bad-url') showDialogError(t('pwm.errBadUrlCore'), editing ? undefined : '#edit-url');
      else if (code === 'empty') showDialogError(t('pwm.errEmpty'));
      else if (code === 'unavailable') showDialogError(t('pwm.errUnavailable'));
      else if (code === 'not-found') showDialogError(t('pwm.errGone'));
      else showDialogError(t('pwm.errSave'));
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

  function setQuery(value) {
    const q = value.trim();
    $('#search-clear').hidden = !value;
    if (q === state.q) return;
    state.q = q;
    render();
  }

  // Klick neben einen Dialog schließt ihn – aber nicht, wenn man beim Markieren von Text hinausrutscht.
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

    $('#add').addEventListener('click', () => openDialog(null));
    $('#empty-add').addEventListener('click', () => openDialog(null));
    $('#alert-retry').addEventListener('click', refresh);
    $('#unavailable-retry').addEventListener('click', refresh);

    $('#opt-save').addEventListener('change', (e) => setOption('passwordSave', e.target));
    $('#opt-autofill').addEventListener('change', (e) => setOption('passwordAutofill', e.target));

    const list = $('#list');
    list.addEventListener('click', (e) => {
      const li = e.target.closest('.pw-row');
      const act = e.target.closest('[data-act]');
      if (!li || !act) return;
      const id = li.dataset.id;
      if (act.dataset.act === 'reveal') toggleReveal(id);
      else if (act.dataset.act === 'copy') copy(id);
      else if (act.dataset.act === 'edit') openDialog(id);
      else if (act.dataset.act === 'open') open(id);
      else if (act.dataset.act === 'remove') askRemove(id);
      else if (act.dataset.act === 'totp-copy') copyTotp(id);
      else if (act.dataset.act === 'totp-remove') removeTotp(id);
    });
    setInterval(tickTotp, 1000);
    tickTotp();
    list.addEventListener('keydown', (e) => {
      const li = e.target.closest('.pw-row');
      if (!li) return;
      if (e.key === 'Delete') {
        e.preventDefault();
        askRemove(li.dataset.id);
      } else if (e.key === 'F2') {
        e.preventDefault();
        openDialog(li.dataset.id);
      }
    });

    $('#never-list').addEventListener('click', (e) => {
      const li = e.target.closest('.pw-never-row');
      if (li && e.target.closest('[data-act="never-remove"]')) removeNever(li.dataset.origin, li);
    });

    // Dialog: Hinzufügen und Bearbeiten
    const edit = $('#edit-dialog');
    $('#edit-form').addEventListener('submit', (e) => {
      e.preventDefault();
      submitDialog();
    });
    $('#edit-close').addEventListener('click', closeDialog);
    $('#edit-cancel').addEventListener('click', closeDialog);
    edit.addEventListener('close', clearDialog);
    for (const id of ['#edit-url', '#edit-user', '#edit-pass']) $(id).addEventListener('input', () => showDialogError(''));
    $('#edit-pass-toggle').addEventListener('click', () => {
      setPassVisible($('#edit-pass').type !== 'text');
      $('#edit-pass').focus();
    });
    $('#gen-length').addEventListener('input', (e) => setLength(e.target.value));
    $('#gen-run').addEventListener('click', generate);
    closeOnBackdrop(edit);

    // Dialog: Rückfrage vor dem Löschen
    const remove = $('#remove-dialog');
    $('#remove-form').addEventListener('submit', (e) => {
      e.preventDefault();
      confirmRemove();
    });
    $('#remove-close').addEventListener('click', () => remove.close());
    $('#remove-cancel').addEventListener('click', () => remove.close());
    remove.addEventListener('close', () => {
      state.removing = null;
    });
    closeOnBackdrop(remove);

    // „/“ springt ins Suchfeld, solange man nicht gerade irgendwo tippt.
    document.addEventListener('keydown', (e) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || edit.open || remove.open || $('#tools').hidden) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      e.preventDefault();
      search.focus();
      search.select();
    });

    // Wechselt man den Tab oder verlässt die Seite, bleibt kein Passwort sichtbar stehen.
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) hideAll();
    });
    window.addEventListener('pagehide', hideAll);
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
        const langChanged = lang !== state.lang;
        let changed = langChanged;
        if (typeof s.passwordSave === 'boolean' && s.passwordSave !== state.save) {
          state.save = s.passwordSave;
          changed = true;
        }
        if (typeof s.passwordAutofill === 'boolean' && s.passwordAutofill !== state.autofill) {
          state.autofill = s.passwordAutofill;
          changed = true;
        }
        state.lang = lang;
        if (langChanged) applyLanguage();
        if (changed) render();
      });
      // Änderungen von überall (Speichern beim Anmelden, andere Fenster) kommen live an.
      bridge.on('passwords', (list) => {
        if (!Array.isArray(list) || state.available === false) {
          refresh();
          return;
        }
        state.seq += 1; // ein noch laufender Abruf wäre jetzt veraltet
        state.list = cleanList(list);
        state.available = true;
        state.ready = true;
        state.failed = false;
        render();
        refreshSideSoon();
      });
    }
    await refresh();
  }

  init();
})();
