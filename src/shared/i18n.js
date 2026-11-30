'use strict';
// Texte auf Deutsch und Englisch – für Hauptprozess, Oberfläche und interne Seiten.
//
//   CubiqI18n.t(lang, 'key', { name: 'Wert' })   Text holen ({name} wird ersetzt)
//   CubiqI18n.apply(document, lang)              data-i18n / data-i18n-title / data-i18n-placeholder / data-i18n-aria füllen
//   CubiqI18n.add({ de: {…}, en: {…} })          eigene Texte einer Seite ergänzen
//
// Fehlt ein Text auf Englisch, wird der deutsche genommen; fehlt er ganz, der Schlüssel.

(function (root) {
  const dict = {
    de: {
      'ui.tagline': 'Einfach. Schnell. Privat.',
      'ui.private': 'Privat',
      'ui.addressPlaceholder': 'Suchen oder Adresse eingeben',
      'ui.siteInfo': 'Infos zur Seite',
      'ui.shield': 'Cubiq Shield',
      'ui.bookmarkPage': 'Lesezeichen setzen',
      'ui.bookmarkRemove': 'Lesezeichen entfernen',
      'ui.menu': 'Menü',
      'ui.close': 'Schließen',

      'page.newtab': 'Neuer Tab',
      'page.settings': 'Einstellungen',
      'page.history': 'Verlauf',
      'page.bookmarks': 'Lesezeichen',
      'page.downloads': 'Downloads',
      'page.error': 'Seite nicht erreichbar',
      'page.admin': 'Admin-Bereich',
      'page.passwords': 'Passwörter',
      'page.addons': 'Add-ons',

      'totp.add': '2-Faktor hinzufügen (QR-Code scannen)',
      'totp.saved': '2-Faktor für {host} ({account}) gespeichert. Aktueller Code:',
      'totp.copy': 'Code kopieren',
      'totp.noQr': 'Auf dieser Seite ist kein Einrichtungs-QR-Code zu sehen. Öffne die Seite, die den QR-Code anzeigt, und versuch es noch einmal.',
      'totp.badPage': '2-Faktor lässt sich nur auf verschlüsselten Webseiten (https) einrichten.',
      'totp.notTotp': 'Der QR-Code auf dieser Seite ist kein 2-Faktor-Code.',
      'totp.failed': 'Der QR-Code ließ sich nicht lesen.',

      'chk.verdict.ok': 'Unauffällig',
      'chk.verdict.review': 'Bitte ansehen',
      'chk.verdict.risky': 'Riskant',
      'chk.no-findings': 'Die automatische Prüfung hat nichts Auffälliges gefunden.',
      'chk.broad-hosts': 'Darf auf allen Webseiten mitlesen und sie verändern.',
      'chk.perm-sensitive': 'Verlangt weitreichende Berechtigungen: {detail}',
      'chk.remote-code': 'Lädt Programmcode aus dem Internet nach – was es tut, kann sich nach der Prüfung ändern.',
      'chk.eval': 'Führt zusammengesetzten Code aus (eval o. Ä., {detail} Datei(en)).',
      'chk.obfuscated': 'Enthält verschleierten oder stark verdichteten Code – schwer zu prüfen.',
      'chk.password-fields': 'Greift auf Passwortfelder zu.',
      'chk.external-hosts': 'Nennt fremde Adressen: {detail}',
      'chk.csp-unsafe': 'Lockert die eigenen Sicherheitsregeln (Content-Security-Policy).',
      'chk.many-files': 'Sehr viele Dateien ({detail}).',
      'chk.background': 'Läuft mit einem Hintergrundskript auch ohne geöffnete Seite.',

      'addons.title': 'Add-ons',
      'addons.none': 'Noch keine Add-ons aktiv. Auf der Add-on-Seite kannst du welche hochladen.',
      'addons.manage': 'Alle Add-ons anzeigen',
      'addons.options': 'Einstellungen des Add-ons',

      'pw.save': 'Passwort für {host} speichern?',
      'pw.update': 'Passwort für {host} aktualisieren?',
      'pw.user': 'Benutzer: {user}',
      'pw.yes': 'Speichern',
      'pw.yesUpdate': 'Aktualisieren',
      'pw.never': 'Nie für diese Seite',
      'pw.no': 'Nicht jetzt',

      'nav.back': 'Zurück',
      'nav.forward': 'Vor',
      'nav.reload': 'Neu laden',
      'nav.stop': 'Laden abbrechen',

      'tab.new': 'Neuer Tab',
      'tab.newTitle': 'Neuer Tab',
      'tab.close': 'Tab schließen',
      'tab.closeOthers': 'Andere Tabs schließen',
      'tab.closeRight': 'Tabs rechts schließen',
      'tab.duplicate': 'Tab duplizieren',
      'tab.mute': 'Tab stummschalten',
      'tab.unmute': 'Ton wieder einschalten',
      'tab.copyUrl': 'Adresse kopieren',
      'tab.reopen': 'Geschlossenen Tab wieder öffnen',

      'menu.newWindow': 'Neues Fenster',
      'menu.newPrivate': 'Neues privates Fenster',
      'menu.zoom': 'Zoom',
      'menu.fullscreen': 'Vollbild',
      'menu.find': 'Auf der Seite suchen',
      'menu.print': 'Drucken …',
      'menu.devtools': 'Entwicklerwerkzeuge',
      'menu.quit': 'Beenden',

      'find.placeholder': 'Auf der Seite suchen',
      'find.prev': 'Vorheriger Treffer',
      'find.next': 'Nächster Treffer',
      'find.count': '{active} von {total}',

      'sg.open': 'Öffnen',
      'sg.searchWith': 'Mit {engine} suchen',

      'bm.barEmpty': 'Mit dem Stern in der Adressleiste landen Seiten hier.',

      'site.secure': 'Verbindung ist verschlüsselt',
      'site.notSecure': 'Verbindung ist nicht verschlüsselt – keine Passwörter eingeben',
      'site.notSecureShort': 'Nicht sicher',
      'site.internal': 'Seite des Cubiq Browsers',
      'site.viaVpn': 'Läuft über {server}',
      'site.noVpn': 'Cubiq VPN ist aus – die Seite sieht deine IP',
      'site.settings': 'Datenschutz-Einstellungen',
      'site.notLoaded': 'Die Seite wurde nicht geladen',

      'leave.question': 'Seite wirklich verlassen?',
      'leave.detail': 'Eingaben, die du auf dieser Seite gemacht hast, gehen dabei vielleicht verloren.',
      'leave.leave': 'Verlassen',
      'leave.stay': 'Bleiben',

      'ext.question': '{host} möchte ein anderes Programm öffnen („{scheme}:“-Link).',
      'ext.open': 'Öffnen',

      'auth.title': 'Anmeldung erforderlich',
      'auth.text': '{host} verlangt Benutzername und Passwort.',
      'auth.proxy': 'Der Proxy {host} verlangt Benutzername und Passwort.',
      'auth.user': 'Benutzername',
      'auth.pass': 'Passwort',
      'auth.ok': 'Anmelden',
      'auth.cancel': 'Abbrechen',

      'shield.forSite': 'Shield auf dieser Seite',
      'shield.blockedHere': 'Tracker und Werbung auf dieser Seite geblockt',
      'shield.onHint': 'Funktioniert die Seite nicht richtig? Dann hier für sie ausschalten.',
      'shield.offHint': 'Für diese Seite ausgeschaltet – Tracker werden hier nicht geblockt.',
      'shield.globalOff': 'Cubiq Shield ist in den Einstellungen ausgeschaltet.',

      'vpn.title': 'Cubiq VPN',
      'vpn.off': 'Aus',
      'vpn.connected': 'Verbunden',
      'vpn.connecting': 'Verbindet …',
      'vpn.errAuth': 'Zugangsschlüssel abgelehnt',
      'vpn.errRetry': 'Keine Verbindung – neuer Versuch …',
      'vpn.connect': 'Verbinden',
      'vpn.disconnect': 'Trennen',
      'vpn.ping': 'Ping',
      'vpn.traffic': 'Daten',
      'vpn.since': 'Seit',
      'vpn.noServer': 'Für diesen Browser ist noch kein VPN-Server eingerichtet.',
      'vpn.killSwitch': 'Solange das VPN an ist, geht nichts am Tunnel vorbei.',
      'vpn.checkIp': 'Meine IP prüfen',
      'vpn.checking': 'Wird geprüft …',
      'vpn.yourIp': 'Webseiten sehen gerade: {ip}',
      'vpn.ipFailed': 'Die IP ließ sich nicht prüfen.',
      'vpn.manage': 'VPN-Einstellungen',
      'vpn.addServer': 'Server hinzufügen',

      'dl.empty': 'Noch keine Downloads.',
      'dl.all': 'Alle Downloads anzeigen',
      'dl.cancel': 'Abbrechen',
      'dl.show': 'Im Ordner anzeigen',
      'dl.paused': 'pausiert',
      'dl.progressing': 'Lädt …',
      'dl.completed': 'Fertig',
      'dl.cancelled': 'Abgebrochen',
      'dl.interrupted': 'Unterbrochen',

      'perm.question': '{host} möchte {what}.',
      'perm.allow': 'Erlauben',
      'perm.deny': 'Ablehnen',
      'perm.remember': 'Für diese Seite merken (bis der Browser beendet wird)',
      'perm.camera': 'deine Kamera verwenden',
      'perm.microphone': 'dein Mikrofon verwenden',
      'perm.camMic': 'Kamera und Mikrofon verwenden',
      'perm.geolocation': 'deinen Standort abfragen',
      'perm.notifications': 'dir Benachrichtigungen schicken',
      'perm.midi': 'MIDI-Geräte verwenden',
      'perm.midiSysex': 'MIDI-Geräte vollständig steuern',
      'perm.display-capture': 'deinen Bildschirm aufnehmen',
      'perm.clipboard-read': 'die Zwischenablage lesen',
      'perm.idle-detection': 'erkennen, ob du gerade am Gerät bist',
      'perm.window-management': 'Fenster auf deinen Bildschirmen anordnen',

      'ctx.openLinkTab': 'Link in neuem Tab öffnen',
      'ctx.openLinkPrivate': 'Link in privatem Fenster öffnen',
      'ctx.copyLink': 'Link-Adresse kopieren',
      'ctx.copyLinkText': 'Link-Text kopieren',
      'ctx.openImage': 'Bild in neuem Tab öffnen',
      'ctx.saveImage': 'Bild speichern',
      'ctx.copyImage': 'Bild kopieren',
      'ctx.copyImageUrl': 'Bild-Adresse kopieren',
      'ctx.saveMedia': 'Medium speichern',
      'ctx.pip': 'Bild-im-Bild',
      'ctx.undo': 'Rückgängig',
      'ctx.redo': 'Wiederholen',
      'ctx.cut': 'Ausschneiden',
      'ctx.copy': 'Kopieren',
      'ctx.paste': 'Einfügen',
      'ctx.pastePlain': 'Als reinen Text einfügen',
      'ctx.selectAll': 'Alles auswählen',
      'ctx.search': 'Mit {engine} nach „{text}“ suchen',
      'ctx.savePage': 'Seite speichern',
      'ctx.viewSource': 'Seitenquelltext anzeigen',
      'ctx.inspect': 'Untersuchen',
      'ctx.addWord': 'Zum Wörterbuch hinzufügen',
    },
    en: {
      'ui.tagline': 'Simple. Fast. Private.',
      'ui.private': 'Private',
      'ui.addressPlaceholder': 'Search or enter address',
      'ui.siteInfo': 'Site information',
      'ui.shield': 'Cubiq Shield',
      'ui.bookmarkPage': 'Bookmark this page',
      'ui.bookmarkRemove': 'Remove bookmark',
      'ui.menu': 'Menu',
      'ui.close': 'Close',

      'page.newtab': 'New tab',
      'page.settings': 'Settings',
      'page.history': 'History',
      'page.bookmarks': 'Bookmarks',
      'page.downloads': 'Downloads',
      'page.error': 'Page unavailable',
      'page.admin': 'Admin area',
      'page.passwords': 'Passwords',
      'page.addons': 'Add-ons',

      'totp.add': 'Add two-factor (scan QR code)',
      'totp.saved': 'Two-factor saved for {host} ({account}). Current code:',
      'totp.copy': 'Copy code',
      'totp.noQr': 'No setup QR code is visible on this page. Open the page that shows the QR code and try again.',
      'totp.badPage': 'Two-factor can only be set up on encrypted websites (https).',
      'totp.notTotp': 'The QR code on this page is not a two-factor code.',
      'totp.failed': 'The QR code could not be read.',

      'chk.verdict.ok': 'Nothing unusual',
      'chk.verdict.review': 'Needs a look',
      'chk.verdict.risky': 'Risky',
      'chk.no-findings': 'The automatic check found nothing unusual.',
      'chk.broad-hosts': 'May read and change all websites.',
      'chk.perm-sensitive': 'Asks for far-reaching permissions: {detail}',
      'chk.remote-code': 'Loads program code from the internet – what it does can change after the review.',
      'chk.eval': 'Runs assembled code (eval or similar, {detail} file(s)).',
      'chk.obfuscated': 'Contains obfuscated or heavily minified code – hard to review.',
      'chk.password-fields': 'Accesses password fields.',
      'chk.external-hosts': 'Mentions external addresses: {detail}',
      'chk.csp-unsafe': 'Loosens its own security rules (Content-Security-Policy).',
      'chk.many-files': 'Very many files ({detail}).',
      'chk.background': 'Runs a background script even without an open page.',

      'addons.title': 'Add-ons',
      'addons.none': 'No add-ons active yet. You can upload some on the add-ons page.',
      'addons.manage': 'Show all add-ons',
      'addons.options': 'Add-on settings',

      'pw.save': 'Save password for {host}?',
      'pw.update': 'Update password for {host}?',
      'pw.user': 'User: {user}',
      'pw.yes': 'Save',
      'pw.yesUpdate': 'Update',
      'pw.never': 'Never for this site',
      'pw.no': 'Not now',

      'nav.back': 'Back',
      'nav.forward': 'Forward',
      'nav.reload': 'Reload',
      'nav.stop': 'Stop loading',

      'tab.new': 'New tab',
      'tab.newTitle': 'New tab',
      'tab.close': 'Close tab',
      'tab.closeOthers': 'Close other tabs',
      'tab.closeRight': 'Close tabs to the right',
      'tab.duplicate': 'Duplicate tab',
      'tab.mute': 'Mute tab',
      'tab.unmute': 'Unmute tab',
      'tab.copyUrl': 'Copy address',
      'tab.reopen': 'Reopen closed tab',

      'menu.newWindow': 'New window',
      'menu.newPrivate': 'New private window',
      'menu.zoom': 'Zoom',
      'menu.fullscreen': 'Full screen',
      'menu.find': 'Find on page',
      'menu.print': 'Print …',
      'menu.devtools': 'Developer tools',
      'menu.quit': 'Quit',

      'find.placeholder': 'Find on page',
      'find.prev': 'Previous match',
      'find.next': 'Next match',
      'find.count': '{active} of {total}',

      'sg.open': 'Open',
      'sg.searchWith': 'Search with {engine}',

      'bm.barEmpty': 'Pages you star in the address bar show up here.',

      'site.secure': 'Connection is encrypted',
      'site.notSecure': 'Connection is not encrypted – do not enter passwords',
      'site.notSecureShort': 'Not secure',
      'site.internal': 'A Cubiq Browser page',
      'site.viaVpn': 'Routed through {server}',
      'site.noVpn': 'Cubiq VPN is off – the site sees your IP',
      'site.settings': 'Privacy settings',
      'site.notLoaded': 'The page was not loaded',

      'leave.question': 'Leave this page?',
      'leave.detail': 'Anything you entered on this page may be lost.',
      'leave.leave': 'Leave',
      'leave.stay': 'Stay',

      'ext.question': '{host} wants to open another app (“{scheme}:” link).',
      'ext.open': 'Open',

      'auth.title': 'Sign-in required',
      'auth.text': '{host} asks for a username and password.',
      'auth.proxy': 'The proxy {host} asks for a username and password.',
      'auth.user': 'Username',
      'auth.pass': 'Password',
      'auth.ok': 'Sign in',
      'auth.cancel': 'Cancel',

      'shield.forSite': 'Shield on this site',
      'shield.blockedHere': 'trackers and ads blocked on this page',
      'shield.onHint': 'Site not working properly? Turn it off for this site here.',
      'shield.offHint': 'Turned off for this site – trackers are not blocked here.',
      'shield.globalOff': 'Cubiq Shield is turned off in the settings.',

      'vpn.title': 'Cubiq VPN',
      'vpn.off': 'Off',
      'vpn.connected': 'Connected',
      'vpn.connecting': 'Connecting …',
      'vpn.errAuth': 'Access key rejected',
      'vpn.errRetry': 'No connection – retrying …',
      'vpn.connect': 'Connect',
      'vpn.disconnect': 'Disconnect',
      'vpn.ping': 'Ping',
      'vpn.traffic': 'Data',
      'vpn.since': 'Since',
      'vpn.noServer': 'No VPN server has been set up for this browser yet.',
      'vpn.killSwitch': 'While the VPN is on, nothing bypasses the tunnel.',
      'vpn.checkIp': 'Check my IP',
      'vpn.checking': 'Checking …',
      'vpn.yourIp': 'Websites currently see: {ip}',
      'vpn.ipFailed': 'Could not check the IP.',
      'vpn.manage': 'VPN settings',
      'vpn.addServer': 'Add server',

      'dl.empty': 'No downloads yet.',
      'dl.all': 'Show all downloads',
      'dl.cancel': 'Cancel',
      'dl.show': 'Show in folder',
      'dl.paused': 'paused',
      'dl.progressing': 'Downloading …',
      'dl.completed': 'Done',
      'dl.cancelled': 'Cancelled',
      'dl.interrupted': 'Interrupted',

      'perm.question': '{host} wants to {what}.',
      'perm.allow': 'Allow',
      'perm.deny': 'Deny',
      'perm.remember': 'Remember for this site (until the browser is closed)',
      'perm.camera': 'use your camera',
      'perm.microphone': 'use your microphone',
      'perm.camMic': 'use your camera and microphone',
      'perm.geolocation': 'know your location',
      'perm.notifications': 'send you notifications',
      'perm.midi': 'use MIDI devices',
      'perm.midiSysex': 'fully control MIDI devices',
      'perm.display-capture': 'capture your screen',
      'perm.clipboard-read': 'read the clipboard',
      'perm.idle-detection': 'know when you are using this device',
      'perm.window-management': 'arrange windows on your screens',

      'ctx.openLinkTab': 'Open link in new tab',
      'ctx.openLinkPrivate': 'Open link in private window',
      'ctx.copyLink': 'Copy link address',
      'ctx.copyLinkText': 'Copy link text',
      'ctx.openImage': 'Open image in new tab',
      'ctx.saveImage': 'Save image',
      'ctx.copyImage': 'Copy image',
      'ctx.copyImageUrl': 'Copy image address',
      'ctx.saveMedia': 'Save media',
      'ctx.pip': 'Picture in picture',
      'ctx.undo': 'Undo',
      'ctx.redo': 'Redo',
      'ctx.cut': 'Cut',
      'ctx.copy': 'Copy',
      'ctx.paste': 'Paste',
      'ctx.pastePlain': 'Paste as plain text',
      'ctx.selectAll': 'Select all',
      'ctx.search': 'Search {engine} for “{text}”',
      'ctx.savePage': 'Save page',
      'ctx.viewSource': 'View page source',
      'ctx.inspect': 'Inspect',
      'ctx.addWord': 'Add to dictionary',
    },
  };

  function t(lang, key, vars) {
    const table = dict[lang] || dict.de;
    let text = table[key];
    if (text == null) text = dict.de[key];
    if (text == null) return key;
    if (vars) text = text.replace(/\{(\w+)\}/g, (m, name) => (name in vars ? String(vars[name]) : m));
    return text;
  }

  function has(key) {
    return key in dict.de;
  }

  function add(extra) {
    for (const lang of Object.keys(extra || {})) {
      dict[lang] = Object.assign(dict[lang] || {}, extra[lang]);
    }
  }

  // Setzt die Texte in ein Dokument ein. Es wird immer textContent/Attribut gesetzt, nie HTML.
  function apply(root, lang) {
    const each = (attr, fn) => {
      for (const el of root.querySelectorAll(`[${attr}]`)) fn(el, t(lang, el.getAttribute(attr)));
    };
    each('data-i18n', (el, text) => (el.textContent = text));
    each('data-i18n-title', (el, text) => (el.title = text));
    each('data-i18n-placeholder', (el, text) => (el.placeholder = text));
    each('data-i18n-aria', (el, text) => el.setAttribute('aria-label', text));
  }

  const api = { t, has, add, apply };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CubiqI18n = api;
})(typeof self !== 'undefined' ? self : this);
