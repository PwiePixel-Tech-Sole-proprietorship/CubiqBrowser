'use strict';
// Einstellungs-Seite (cubiq://settings/).
// Alles läuft über window.cubiq (siehe src/preload/tab.js und internalApi in src/main/ipc.js) – die Seite selbst
// spricht nie mit dem Netz. Jede Änderung wird sofort gespeichert und kurz bestätigt.
// Fremde Daten (Seitennamen, Servernamen, Fehlermeldungen) werden nur als Text eingesetzt, nie als HTML.

(function () {
  const api = window.cubiq;
  const I18n = window.CubiqI18n;

  // ---------------------------------------------------------------- Texte

  I18n.add({
    de: {
      'set.nav.label': 'Abschnitte der Einstellungen',
      'set.nav.general': 'Allgemein',
      'set.nav.search': 'Suche',
      'set.nav.shield': 'Cubiq Shield',
      'set.nav.vpn': 'Cubiq VPN',
      'set.nav.passwords': 'Passwörter',
      'set.nav.downloads': 'Downloads',
      'set.nav.data': 'Browserdaten',
      'set.nav.addons': 'Add-ons',
      'set.nav.about': 'Über',

      'set.saved': 'Gespeichert',
      'set.saveFailed': 'Das ließ sich nicht speichern.',
      'set.failed': 'Das hat nicht geklappt.',
      'set.loadFailed': 'Die Einstellungen ließen sich nicht laden. Bitte lade die Seite neu.',
      'set.cancel': 'Abbrechen',

      'set.language': 'Sprache',
      'set.languageDesc': 'Sprache der Menüs und Seiten des Browsers.',
      'set.startup': 'Beim Start',
      'set.startupDesc': 'Was der Browser zeigt, wenn du ihn öffnest.',
      'set.startup.newtab': 'Neuen Tab öffnen',
      'set.startup.restore': 'Letzte Sitzung wiederherstellen',
      'set.startup.url': 'Bestimmte Seite öffnen',
      'set.startupUrl': 'Adresse der Startseite',
      'set.startupUrlDesc': 'Diese Seite öffnet sich beim Start und in jedem neuen Fenster.',
      'set.startupUrlPlaceholder': 'z. B. cubiq.studio',
      'set.startupUrlEmpty': 'Noch keine Adresse eingetragen – bis dahin öffnet sich ein neuer Tab.',
      'set.bookmarksBar': 'Lesezeichenleiste anzeigen',
      'set.bookmarksBarDesc': 'Zeigt deine Lesezeichen unter der Adressleiste. Schnell umschalten mit {keys}.',
      'set.defaultBrowser': 'Standardbrowser',
      'set.defaultBrowserDesc': 'Links aus anderen Programmen (z. B. aus E-Mails) öffnen sich dann im Cubiq Browser.',
      'set.defaultBrowserSet': 'Als Standard festlegen',
      'set.defaultBrowserYes': 'Ist Standard',
      'set.defaultBrowserDone': 'Cubiq Browser ist jetzt dein Standardbrowser.',
      'set.defaultBrowserRegistered': 'Eingetragen – bitte noch in den Windows-Einstellungen auswählen.',
      'set.defaultBrowserWindows':
        'Unter Windows musst du den Cubiq Browser zusätzlich in den Windows-Einstellungen unter „Standard-Apps“ auswählen.',
      'set.defaultBrowserManual':
        'Dein System hat das nicht direkt übernommen. Wähle den Cubiq Browser bitte in den Einstellungen deines Systems unter „Standard-Apps“ aus.',

      'set.engine': 'Suchmaschine',
      'set.engineDesc': 'Wird benutzt, wenn du in der Adressleiste oder auf der Startseite suchst.',
      'set.suggestions': 'Suchvorschläge',
      'set.suggestionsDesc': 'Zeigt beim Tippen in der Adressleiste Vorschläge der Suchmaschine.',
      'set.suggestionsOn':
        'Gut zu wissen: Dafür geht alles, was du in die Adressleiste tippst, schon beim Tippen an {engine} – auch bevor du Enter drückst.',
      'set.suggestionsOff': 'Aus: Vorschläge kommen nur aus deinem Verlauf und deinen Lesezeichen. Beim Tippen geht nichts ins Netz.',

      'set.shield.lead': 'Cubiq Shield schützt dich beim Surfen: Es blockt Werbung und Tracker, die dich über viele Seiten hinweg verfolgen.',
      'set.shield.statLabel': 'Tracker und Werbe-Anfragen geblockt seit {date}',
      'set.shield.statLabelNoDate': 'Tracker und Werbe-Anfragen geblockt',
      'set.shield.on': 'Cubiq Shield',
      'set.shield.onDesc':
        'Blockt Werbung und Tracker von fremden Anbietern. Für einzelne Seiten kannst du es über das Schild in der Adressleiste ausschalten.',
      'set.shield.needsShield': 'Wirkt nur, solange Cubiq Shield an ist.',
      'set.shield.cookies': 'Drittanbieter-Cookies blocken',
      'set.shield.cookiesDesc':
        'Fremde Anbieter, die in eine Seite eingebettet sind, dürfen keine Cookies setzen oder lesen. So erkennen sie dich schlechter wieder.',
      'set.shield.https': 'Nur sichere Verbindungen (HTTPS-Only)',
      'set.shield.httpsDesc':
        'Seiten werden immer verschlüsselt geladen. Geht das bei einer Seite nicht, zeigt der Browser einen Hinweis und du kannst eine Ausnahme erlauben.',
      'set.shield.gpc': '„Global Privacy Control“ senden',
      'set.shield.gpcDesc':
        'Sagt jeder Webseite: „Bitte meine Daten nicht verkaufen oder weitergeben“ (zusammen mit „Do Not Track“). Ob sich eine Seite daran hält, entscheidet sie selbst.',

      'set.filter.title': 'Filterlisten',
      'set.filter.on': 'Große Filterlisten verwenden',
      'set.filter.onDesc':
        'EasyList, EasyPrivacy, die uBlock-Filter und weitere: Sie blocken auch Werbung, die vom Server der Seite selbst kommt, entfernen Werbung auf YouTube und blenden Werbeflächen und Cookie-Hinweise aus. Werden alle acht Stunden von selbst aufgefrischt.',
      'set.filter.url': 'Zusätzliche Rechner-Liste',
      'set.filter.urlDesc':
        'Eine Liste im Hosts-Format, erreichbar über https://. Sie ergänzt die großen Filterlisten und wird alle drei Tage aufgefrischt.',
      'set.filter.update': 'Jetzt aktualisieren',
      'set.filter.loading': 'Liste wird geladen …',
      'set.filter.status': '{count} Einträge · zuletzt aktualisiert am {date}',
      'set.filter.statusNone': 'Noch nicht geladen.',
      'set.filter.off': 'gerade ausgeschaltet',
      'set.filter.statusOffNone': 'Ausgeschaltet. Beim Einschalten wird die Liste geladen.',
      'set.filter.updated': 'Filterliste aktualisiert: {count} Einträge',
      'set.filter.err.https': 'Die Adresse muss mit https:// beginnen.',
      'set.filter.err.http': 'Die Liste ließ sich nicht laden: Der Server antwortet mit Fehler {code}. Stimmt die Adresse?',
      'set.filter.err.invalid': 'Unter dieser Adresse liegt keine brauchbare Liste (leer oder falsches Format). Die bisherige Liste bleibt.',
      'set.filter.err.network': 'Die Liste ließ sich nicht laden. Prüfe die Adresse und deine Internetverbindung. Die bisherige Liste bleibt.',

      'set.exceptions.title': 'Ausnahmen',
      'set.exceptions.shield': 'Seiten, auf denen Shield aus ist',
      'set.exceptions.shieldDesc':
        'Diese Seiten hast du über das Schild in der Adressleiste ausgenommen. Entfernst du eine, schützt Shield dort wieder.',
      'set.exceptions.http': 'Seiten, die unverschlüsselt (http://) geladen werden dürfen',
      'set.exceptions.httpDesc':
        'Für diese Seiten hast du HTTPS-Only ausnahmsweise abgeschaltet. Entfernst du eine, gilt dort wieder: nur verschlüsselt.',
      'set.exceptions.empty': 'Keine Ausnahmen.',
      'set.exceptions.remove': 'Ausnahme für {host} entfernen',
      'set.exceptions.removed': 'Ausnahme für {host} entfernt',

      'set.vpn.lead':
        'Cubiq VPN verbindet den Browser mit einem eigenen Server. Webseiten sehen dann die IP-Adresse des Servers statt deiner eigenen, und alles, was du im Browser machst, läuft verschlüsselt durch diesen Tunnel. Andere Programme auf deinem PC gehen nicht durch das VPN – es schützt nur den Cubiq Browser.',
      'set.vpn.noServerShort': 'Für diesen Browser ist noch kein VPN-Server eingerichtet.',
      'set.vpn.noServer': 'Für diesen Browser ist noch kein VPN-Server eingerichtet. Sobald einer eingerichtet ist, kannst du das VPN hier einschalten.',
      'set.vpn.lineOff': 'Webseiten sehen deine eigene IP-Adresse. Ausgewählter Server: {server}',
      'set.vpn.lineConnecting': 'Verbindung zu {server} wird aufgebaut …',
      'set.vpn.retrying': 'Der Browser versucht es von selbst weiter.',
      'set.vpn.lanNote': 'Geräte in deinem eigenen Netzwerk erreichst du weiterhin direkt – bei eingeschaltetem VPN aber nur über ihre IP-Adresse (z. B. 192.168.178.1), nicht über ihren Namen.',
      'set.vpn.toastOn': 'Cubiq VPN wird verbunden – offene Seiten werden neu geladen',
      'set.vpn.toastOff': 'Cubiq VPN getrennt – offene Seiten werden neu geladen',
      'set.vpn.auto': 'Beim Start automatisch verbinden',
      'set.vpn.autoDesc':
        'War das VPN beim Beenden an, verbindet es sich beim nächsten Start von selbst wieder. Ist das hier aus, startet der Browser immer ohne VPN.',
      'set.vpn.checkIpDesc': 'Zeigt, welche IP-Adresse Webseiten gerade von dir sehen. Dafür wird einmal der Dienst api.ipify.org gefragt.',
      'set.vpn.ipViaVpn': 'Das VPN ist an – das ist die Adresse des Servers.',
      'set.vpn.ipDirect': 'Das VPN ist aus – das ist deine eigene Adresse.',
      'set.vpn.ipFailedVpn': 'Das VPN ist an, aber gerade nicht verbunden. Solange geht nichts am Tunnel vorbei.',
      'set.vpn.servers': 'Server',
      'set.vpn.selected': 'Ausgewählt',
      'set.vpn.select': 'Auswählen',
      'set.vpn.selectedToast': '{name} ausgewählt',
      'set.vpn.test': 'Testen',
      'set.vpn.testing': 'Wird getestet …',
      'set.vpn.testOk': 'Erreichbar, Schlüssel stimmt. Antwort in {ms} ms.',
      'set.vpn.noToken': 'kein Zugangsschlüssel gespeichert',
      'set.vpn.shared': 'für alle Nutzer',
      'set.vpn.err.enroll': 'Die Anmeldung am VPN-Server hat nicht geklappt. Versuch es gleich noch einmal.',
      'set.vpn.err.enrollRate': 'Von deinem Anschluss kamen heute schon zu viele neue Anmeldungen. Versuch es morgen wieder.',
      'set.vpn.err.enrollFull': 'Dieser VPN-Server ist gerade voll. Wähle einen anderen oder versuch es später.',
      'set.vpn.err.enrollClosed': 'Dieser VPN-Server nimmt gerade keine neuen Geräte an.',
      'set.vpn.err.badUrl': 'Das ist keine gültige Adresse. Gib etwas wie vpn.cubiq.studio oder wss://vpn.example.org ein.',
      'set.vpn.err.auth':
        'Der Server hat den Zugangsschlüssel abgelehnt. Prüfe, ob du ihn vollständig und ohne Leerzeichen kopiert hast.',
      'set.vpn.err.notFound': 'Der Server wurde nicht gefunden. Prüfe die Adresse auf Tippfehler und ob du online bist.',
      'set.vpn.err.refused': 'Der Server ist nicht erreichbar. Läuft der Cubiq-VPN-Server dort, und ist er von außen erreichbar?',
      'set.vpn.err.timeout':
        'Der Server hat nicht rechtzeitig geantwortet (Zeitüberschreitung). Prüfe Adresse und Internetverbindung und versuche es noch einmal.',
      'set.vpn.err.http': 'Unter dieser Adresse antwortet kein Cubiq-VPN-Server (Fehler {code}). Stimmt die Adresse?',
      'set.vpn.err.cert': 'Das Sicherheitszertifikat des Servers ist nicht gültig. Aus Sicherheitsgründen wird nicht verbunden.',
      'set.vpn.err.noServer': 'Diesen Server gibt es nicht mehr.',
      'set.vpn.err.closed': 'Die Verbindung zum Server ist abgebrochen.',
      'set.vpn.err.other': 'Die Verbindung hat nicht geklappt ({detail}).',

      'set.pw.lead':
        'Der Cubiq Browser kann sich deine Anmeldedaten für Webseiten merken. Sie bleiben auf diesem Gerät und werden verschlüsselt gespeichert.',
      'set.pw.save': 'Speichern von Passwörtern anbieten',
      'set.pw.saveDesc': 'Nach dem Anmelden auf einer Seite fragt der Browser, ob er Benutzername und Passwort speichern soll.',
      'set.pw.autofill': 'Anmeldedaten automatisch ausfüllen',
      'set.pw.autofillDesc': 'Bei entsperrtem Tresor trägt der Browser gespeicherte Anmeldedaten auf der passenden Seite ein und zeigt am Anmeldefeld ein kleines Menü zum Auswählen und für sichere neue Passwörter.',
      'set.pw.saved': 'Gespeicherte Passwörter',
      'set.pw.countNone': 'Noch keine Passwörter gespeichert.',
      'set.pw.countOne': '1 Passwort gespeichert. Ansehen, kopieren, ändern oder löschen kannst du es auf der Passwort-Seite.',
      'set.pw.countMany': '{count} Passwörter gespeichert. Ansehen, kopieren, ändern oder löschen kannst du sie auf der Passwort-Seite.',
      'set.pw.countUnknown': 'Ansehen, kopieren, ändern oder löschen kannst du sie auf der Passwort-Seite.',
      'set.pw.manage': 'Passwörter verwalten',
      'set.pw.unavailableTitle': 'Auf diesem Gerät lassen sich keine Passwörter speichern',
      'set.pw.unavailable':
        'Dein System bietet dem Browser keinen sicheren Speicher an. Damit Passwörter nicht ungeschützt auf der Festplatte liegen, speichert der Cubiq Browser hier keine und füllt auch nichts aus.',
      'set.pw.unavailableLinux':
        'Unter Linux hilft meist ein Schlüsselbund wie GNOME Keyring oder KWallet. Richte ihn ein und starte den Browser neu.',

      'set.addons.title': 'Add-ons',
      'set.addons.desc': 'Add-ons erweitern den Browser. Auf der Add-on-Seite kannst du welche hochladen und freigegebene ein- oder ausschalten.',
      'set.addons.open': 'Add-ons öffnen',
      'set.addons.addonsOne': '1 Add-on freigegeben, davon eingeschaltet: {on}',
      'set.addons.addonsMany': '{count} Add-ons freigegeben, davon eingeschaltet: {on}',

      'set.dl.dir': 'Speicherort',
      'set.dl.default': 'Der normale Downloads-Ordner deines Systems',
      'set.dl.change': 'Ändern',
      'set.dl.changed': 'Speicherort geändert',
      'set.dl.reset': 'Zurücksetzen',
      'set.dl.resetDone': 'Wieder der normale Downloads-Ordner',
      'set.dl.ask': 'Vor jedem Download fragen, wo gespeichert wird',
      'set.dl.askDesc': 'Ist das aus, landen Downloads ohne Nachfrage im Speicherort oben.',
      'set.dl.askNote': 'Gerade fragt der Browser bei jedem Download – der Speicherort oben wird dabei nicht benutzt.',

      'set.data.onExit': 'Beim Beenden alles löschen',
      'set.data.onExitDesc':
        'Verlauf, Cookies, Website-Daten und Cache werden bei jedem Beenden gelöscht. Du wirst dadurch überall abgemeldet. Lesezeichen und Einstellungen bleiben.',
      'set.data.onExitRestore':
        'Achtung: Damit wird auch die letzte Sitzung gelöscht – „Letzte Sitzung wiederherstellen“ hat dann nichts zum Wiederherstellen.',
      'set.data.now': 'Jetzt löschen',
      'set.data.range': 'Zeitraum',
      'set.data.range.hour': 'Letzte Stunde',
      'set.data.range.day': 'Letzte 24 Stunden',
      'set.data.range.week': 'Letzte 7 Tage',
      'set.data.range.all': 'Alles',
      'set.data.history': 'Verlauf',
      'set.data.historyDesc': 'Die Liste der Seiten, die du besucht hast.',
      'set.data.cookies': 'Cookies und Website-Daten',
      'set.data.cookiesDesc':
        'Meldet dich bei allen Seiten ab und löscht, was Seiten bei dir gespeichert haben. Auch gemerkte Berechtigungen (z. B. Kamera) werden vergessen.',
      'set.data.cache': 'Cache',
      'set.data.cacheDesc': 'Zwischengespeicherte Bilder und Dateien. Seiten laden danach beim ersten Mal etwas langsamer.',
      'set.data.rangeNote':
        'Der Zeitraum gilt nur für den Verlauf. Cookies, Website-Daten und Cache werden immer vollständig gelöscht.',
      'set.data.clear': 'Jetzt löschen',
      'set.data.busy': 'Wird gelöscht …',
      'set.data.confirmTitle': 'Wirklich löschen?',
      'set.data.confirmText': 'Das lässt sich nicht rückgängig machen. Gelöscht wird:',
      'set.data.confirmOk': 'Löschen',
      'set.data.historyRange': 'Verlauf ({range})',
      'set.data.cookiesAll': 'Cookies und Website-Daten (vollständig)',
      'set.data.cacheAll': 'Cache (vollständig)',
      'set.data.done': 'Gelöscht.',
      'set.data.doneToast': 'Browserdaten gelöscht',

      'set.about.versions': 'Versionen',
      'set.about.version': 'Version {v}',
      'set.about.by': 'von',
      'set.about.privacy': 'Keine Telemetrie, keine Konten. Einstellungen, Lesezeichen und Verlauf bleiben auf diesem Gerät.',
      'set.about.opened': 'cubiq.studio wurde in einem neuen Tab geöffnet',
    },
    en: {
      'set.nav.label': 'Settings sections',
      'set.nav.general': 'General',
      'set.nav.search': 'Search',
      'set.nav.shield': 'Cubiq Shield',
      'set.nav.vpn': 'Cubiq VPN',
      'set.nav.passwords': 'Passwords',
      'set.nav.downloads': 'Downloads',
      'set.nav.data': 'Browsing data',
      'set.nav.addons': 'Add-ons',
      'set.nav.about': 'About',

      'set.saved': 'Saved',
      'set.saveFailed': 'Could not save that.',
      'set.failed': 'That did not work.',
      'set.loadFailed': 'The settings could not be loaded. Please reload the page.',
      'set.cancel': 'Cancel',

      'set.language': 'Language',
      'set.languageDesc': 'Language of the browser’s menus and pages.',
      'set.startup': 'On startup',
      'set.startupDesc': 'What the browser shows when you open it.',
      'set.startup.newtab': 'Open a new tab',
      'set.startup.restore': 'Restore last session',
      'set.startup.url': 'Open a specific page',
      'set.startupUrl': 'Start page address',
      'set.startupUrlDesc': 'This page opens on startup and in every new window.',
      'set.startupUrlPlaceholder': 'e.g. cubiq.studio',
      'set.startupUrlEmpty': 'No address entered yet – until then a new tab opens.',
      'set.bookmarksBar': 'Show bookmarks bar',
      'set.bookmarksBarDesc': 'Shows your bookmarks below the address bar. Toggle quickly with {keys}.',
      'set.defaultBrowser': 'Default browser',
      'set.defaultBrowserDesc': 'Links from other apps (for example from emails) then open in Cubiq Browser.',
      'set.defaultBrowserSet': 'Make default',
      'set.defaultBrowserYes': 'Is default',
      'set.defaultBrowserDone': 'Cubiq Browser is now your default browser.',
      'set.defaultBrowserRegistered': 'Registered – please also pick it in the Windows settings.',
      'set.defaultBrowserWindows': 'On Windows you also need to pick Cubiq Browser in the Windows settings under “Default apps”.',
      'set.defaultBrowserManual':
        'Your system did not accept this directly. Please pick Cubiq Browser in your system settings under “Default apps”.',

      'set.engine': 'Search engine',
      'set.engineDesc': 'Used when you search from the address bar or the start page.',
      'set.suggestions': 'Search suggestions',
      'set.suggestionsDesc': 'Shows suggestions from the search engine while you type in the address bar.',
      'set.suggestionsOn':
        'Good to know: for this, everything you type in the address bar is sent to {engine} as you type – even before you press Enter.',
      'set.suggestionsOff': 'Off: suggestions only come from your history and bookmarks. Nothing is sent while you type.',

      'set.shield.lead': 'Cubiq Shield protects you while browsing: it blocks ads and trackers that follow you across many sites.',
      'set.shield.statLabel': 'trackers and ad requests blocked since {date}',
      'set.shield.statLabelNoDate': 'trackers and ad requests blocked',
      'set.shield.on': 'Cubiq Shield',
      'set.shield.onDesc':
        'Blocks ads and trackers from third parties. You can turn it off for single sites using the shield in the address bar.',
      'set.shield.needsShield': 'Only works while Cubiq Shield is on.',
      'set.shield.cookies': 'Block third-party cookies',
      'set.shield.cookiesDesc':
        'Third parties embedded in a page may not set or read cookies. That makes it harder for them to recognise you.',
      'set.shield.https': 'Secure connections only (HTTPS-Only)',
      'set.shield.httpsDesc':
        'Pages are always loaded encrypted. If a site cannot do that, the browser shows a notice and you can allow an exception.',
      'set.shield.gpc': 'Send “Global Privacy Control”',
      'set.shield.gpcDesc':
        'Tells every website: “Please do not sell or share my data” (together with “Do Not Track”). Whether a site respects that is up to the site.',

      'set.filter.title': 'Filter lists',
      'set.filter.on': 'Use the large filter lists',
      'set.filter.onDesc':
        'EasyList, EasyPrivacy, the uBlock filters and more: they also block ads served by the site itself, remove ads on YouTube and hide ad slots and cookie notices. Refreshed automatically every eight hours.',
      'set.filter.url': 'Additional host list',
      'set.filter.urlDesc':
        'A list in hosts format, reachable via https://. It complements the large filter lists and is refreshed every three days.',
      'set.filter.update': 'Update now',
      'set.filter.loading': 'Downloading list …',
      'set.filter.status': '{count} entries · last updated {date}',
      'set.filter.statusNone': 'Not downloaded yet.',
      'set.filter.off': 'currently turned off',
      'set.filter.statusOffNone': 'Turned off. The list is downloaded when you turn it on.',
      'set.filter.updated': 'Filter list updated: {count} entries',
      'set.filter.err.https': 'The address must start with https://.',
      'set.filter.err.http': 'The list could not be downloaded: the server answered with error {code}. Is the address correct?',
      'set.filter.err.invalid': 'There is no usable list at this address (empty or wrong format). The previous list is kept.',
      'set.filter.err.network': 'The list could not be downloaded. Check the address and your internet connection. The previous list is kept.',

      'set.exceptions.title': 'Exceptions',
      'set.exceptions.shield': 'Sites where Shield is off',
      'set.exceptions.shieldDesc':
        'You excluded these sites using the shield in the address bar. Remove one and Shield protects you there again.',
      'set.exceptions.http': 'Sites allowed to load unencrypted (http://)',
      'set.exceptions.httpDesc':
        'You turned HTTPS-Only off for these sites as an exception. Remove one and it is encrypted-only there again.',
      'set.exceptions.empty': 'No exceptions.',
      'set.exceptions.remove': 'Remove exception for {host}',
      'set.exceptions.removed': 'Exception for {host} removed',

      'set.vpn.lead':
        'Cubiq VPN connects the browser to a server of your own. Websites then see the server’s IP address instead of yours, and everything you do in the browser travels encrypted through this tunnel. Other apps on your PC do not use the VPN – it only protects Cubiq Browser.',
      'set.vpn.noServerShort': 'No VPN server has been set up for this browser yet.',
      'set.vpn.noServer': 'No VPN server has been set up for this browser yet. Once one is set up, you can turn the VPN on here.',
      'set.vpn.lineOff': 'Websites see your own IP address. Selected server: {server}',
      'set.vpn.lineConnecting': 'Connecting to {server} …',
      'set.vpn.retrying': 'The browser keeps trying by itself.',
      'set.vpn.lanNote': 'Devices on your own network are still reached directly – but while the VPN is on only by IP address (e.g. 192.168.178.1), not by name.',
      'set.vpn.toastOn': 'Cubiq VPN is connecting – open pages are reloaded',
      'set.vpn.toastOff': 'Cubiq VPN disconnected – open pages are reloaded',
      'set.vpn.auto': 'Connect automatically on startup',
      'set.vpn.autoDesc':
        'If the VPN was on when you quit, it reconnects by itself on the next start. With this off, the browser always starts without the VPN.',
      'set.vpn.checkIpDesc': 'Shows which IP address websites currently see from you. This asks the service api.ipify.org once.',
      'set.vpn.ipViaVpn': 'The VPN is on – this is the server’s address.',
      'set.vpn.ipDirect': 'The VPN is off – this is your own address.',
      'set.vpn.ipFailedVpn': 'The VPN is on but not connected right now. Until then nothing bypasses the tunnel.',
      'set.vpn.servers': 'Servers',
      'set.vpn.selected': 'Selected',
      'set.vpn.select': 'Select',
      'set.vpn.selectedToast': '{name} selected',
      'set.vpn.test': 'Test',
      'set.vpn.testing': 'Testing …',
      'set.vpn.testOk': 'Reachable, key accepted. Responded in {ms} ms.',
      'set.vpn.noToken': 'no access key stored',
      'set.vpn.shared': 'for all users',
      'set.vpn.err.enroll': 'Signing in to the VPN server failed. Please try again in a moment.',
      'set.vpn.err.enrollRate': 'Too many new sign-ins came from your connection today. Try again tomorrow.',
      'set.vpn.err.enrollFull': 'This VPN server is full right now. Pick another one or try again later.',
      'set.vpn.err.enrollClosed': 'This VPN server is not accepting new devices right now.',
      'set.vpn.err.badUrl': 'That is not a valid address. Enter something like vpn.cubiq.studio or wss://vpn.example.org.',
      'set.vpn.err.auth': 'The server rejected the access key. Check that you copied it completely and without spaces.',
      'set.vpn.err.notFound': 'The server was not found. Check the address for typos and that you are online.',
      'set.vpn.err.refused': 'The server cannot be reached. Is the Cubiq VPN server running there and reachable from outside?',
      'set.vpn.err.timeout': 'The server did not answer in time (timeout). Check the address and your internet connection and try again.',
      'set.vpn.err.http': 'No Cubiq VPN server answers at this address (error {code}). Is the address correct?',
      'set.vpn.err.cert': 'The server’s security certificate is not valid. For safety reasons no connection is made.',
      'set.vpn.err.noServer': 'This server no longer exists.',
      'set.vpn.err.closed': 'The connection to the server was lost.',
      'set.vpn.err.other': 'The connection did not work ({detail}).',

      'set.pw.lead':
        'Cubiq Browser can remember your sign-in details for websites. They stay on this device and are stored encrypted.',
      'set.pw.save': 'Offer to save passwords',
      'set.pw.saveDesc': 'After you sign in on a site, the browser asks whether it should save the username and password.',
      'set.pw.autofill': 'Fill in sign-in details automatically',
      'set.pw.autofillDesc': 'With the vault unlocked, the browser fills in saved sign-in details on the matching site and shows a small menu at the sign-in field for choosing an account and for strong new passwords.',
      'set.pw.saved': 'Saved passwords',
      'set.pw.countNone': 'No passwords saved yet.',
      'set.pw.countOne': '1 password saved. You can view, copy, change or delete it in the password manager.',
      'set.pw.countMany': '{count} passwords saved. You can view, copy, change or delete them in the password manager.',
      'set.pw.countUnknown': 'You can view, copy, change or delete them in the password manager.',
      'set.pw.manage': 'Manage passwords',
      'set.pw.unavailableTitle': 'Passwords cannot be saved on this device',
      'set.pw.unavailable':
        'Your system does not offer the browser a secure store. So that passwords do not lie unprotected on the disk, Cubiq Browser saves none here and fills nothing in.',
      'set.pw.unavailableLinux': 'On Linux a keyring such as GNOME Keyring or KWallet usually helps. Set it up and restart the browser.',

      'set.addons.title': 'Add-ons',
      'set.addons.desc': 'Add-ons extend the browser. On the add-ons page you can upload some and turn approved ones on or off.',
      'set.addons.open': 'Open add-ons',
      'set.addons.addonsOne': '1 add-on approved, turned on: {on}',
      'set.addons.addonsMany': '{count} add-ons approved, turned on: {on}',

      'set.dl.dir': 'Save location',
      'set.dl.default': 'Your system’s regular Downloads folder',
      'set.dl.change': 'Change',
      'set.dl.changed': 'Save location changed',
      'set.dl.reset': 'Reset',
      'set.dl.resetDone': 'Back to the regular Downloads folder',
      'set.dl.ask': 'Ask where to save before each download',
      'set.dl.askDesc': 'With this off, downloads go to the save location above without asking.',
      'set.dl.askNote': 'Right now the browser asks for every download – the save location above is not used.',

      'set.data.onExit': 'Clear everything on exit',
      'set.data.onExitDesc':
        'History, cookies, site data and cache are deleted every time you quit. This signs you out everywhere. Bookmarks and settings are kept.',
      'set.data.onExitRestore': 'Note: this also deletes the last session – “Restore last session” then has nothing to restore.',
      'set.data.now': 'Clear now',
      'set.data.range': 'Time range',
      'set.data.range.hour': 'Last hour',
      'set.data.range.day': 'Last 24 hours',
      'set.data.range.week': 'Last 7 days',
      'set.data.range.all': 'Everything',
      'set.data.history': 'History',
      'set.data.historyDesc': 'The list of pages you have visited.',
      'set.data.cookies': 'Cookies and site data',
      'set.data.cookiesDesc':
        'Signs you out of all sites and deletes what sites have stored on your device. Remembered permissions (such as camera) are forgotten too.',
      'set.data.cache': 'Cache',
      'set.data.cacheDesc': 'Temporarily stored images and files. Pages load a little slower the first time afterwards.',
      'set.data.rangeNote': 'The time range only applies to history. Cookies, site data and cache are always deleted completely.',
      'set.data.clear': 'Clear now',
      'set.data.busy': 'Clearing …',
      'set.data.confirmTitle': 'Really clear this?',
      'set.data.confirmText': 'This cannot be undone. The following will be deleted:',
      'set.data.confirmOk': 'Clear',
      'set.data.historyRange': 'History ({range})',
      'set.data.cookiesAll': 'Cookies and site data (completely)',
      'set.data.cacheAll': 'Cache (completely)',
      'set.data.done': 'Cleared.',
      'set.data.doneToast': 'Browsing data cleared',

      'set.about.versions': 'Versions',
      'set.about.version': 'Version {v}',
      'set.about.by': 'by',
      'set.about.privacy': 'No telemetry, no accounts. Settings, bookmarks and history stay on this device.',
      'set.about.opened': 'cubiq.studio was opened in a new tab',
    },
  });

  // ---------------------------------------------------------------- Zustand und kleine Helfer

  const state = {
    lang: 'de',
    settings: null, // öffentliche Einstellungen (ohne Zugangsschlüssel)
    vpn: null, // letzter VPN-Status
    info: null, // app.info
    engines: [],
    stats: null,
    engine: null, // Stand der Filter-Engine (Anzahl Regeln, letzte Aktualisierung)
    tests: new Map(), // Server-ID -> { busy } | Ergebnis von vpn.test
    vpnBusy: false,
    vpnWanted: false, // was der Schalter zeigen soll, solange das Umschalten läuft
    passwords: null, // Ergebnis von passwords.state, null = (noch) nicht bekannt
    addons: null, // Liste der Add-ons (nur für die Anzahl), null = nicht bekannt
    ip: null, // { busy } | Ergebnis von vpn.checkIp
    filterBusy: false,
    filterError: null, // { code } | { message }
    defaultFailed: false,
    clearBusy: false,
    clearDone: false,
  };

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const SECTION_ALIAS = { allgemein: 'general', suche: 'search', datenschutz: 'shield', privacy: 'shield', passwoerter: 'passwords', daten: 'data', addons: 'addons', ueber: 'about' };
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const sigs = new Map(); // merkt sich, womit eine Liste zuletzt gezeichnet wurde – spart unnötiges Neuzeichnen

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const t = (key, vars) => I18n.t(state.lang, key, vars);
  const locale = () => (state.lang === 'en' ? 'en-GB' : 'de-DE');

  function el(tag, attrs, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs || {})) {
      if (value == null || value === false) continue;
      if (key === 'class') node.className = value;
      else if (key === 'text') node.textContent = value;
      else if (key === 'dataset') Object.assign(node.dataset, value);
      else node.setAttribute(key, value === true ? '' : String(value));
    }
    for (const child of children) if (child != null) node.append(child);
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

  function setText(node, text) {
    if (node && node.textContent !== text) node.textContent = text;
  }

  function fmtNumber(n) {
    return new Intl.NumberFormat(locale()).format(Number(n) || 0);
  }

  function fmtDate(ms, withTime = true) {
    if (!ms) return '';
    const options = withTime ? { dateStyle: 'medium', timeStyle: 'short' } : { dateStyle: 'medium' };
    try {
      return new Intl.DateTimeFormat(locale(), options).format(new Date(ms));
    } catch {
      return '';
    }
  }

  function fmtBytes(n) {
    if (!n || n < 0) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.min(units.length - 1, Math.floor(Math.log(n) / Math.log(1024)));
    return `${(n / 1024 ** i).toLocaleString(locale(), { maximumFractionDigits: i ? 1 : 0 })} ${units[i]}`;
  }

  function fmtDuration(ms) {
    const minutes = Math.max(0, Math.floor(ms / 60000));
    if (minutes < 1) return '< 1 min';
    if (minutes < 60) return `${minutes} min`;
    return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
  }

  // Fehler aus dem Hauptprozess kommen als „Error invoking remote method 'internal': Error: …“ an.
  function errText(err) {
    return String((err && err.message) || err || '')
      .replace(/^Error invoking remote method '[^']*':\s*/, '')
      .replace(/^\w*Error:\s*/, '')
      .trim();
  }

  function hostOfServer(url) {
    try {
      return new URL(String(url).replace(/^ws/i, 'http')).host;
    } catch {
      return String(url || '');
    }
  }

  function decodeSafe(text) {
    try {
      return decodeURIComponent(text);
    } catch {
      return String(text || '');
    }
  }

  // Buchstaben-Kachel statt Favicon: Farbe aus dem Namen der Seite abgeleitet, nichts wird aus dem Netz geladen.
  const TILE_COLORS = [
    'var(--color-primary-500)',
    'var(--color-live-400)',
    'var(--color-caution-400)',
    'var(--color-private-400)',
    'var(--color-danger-400)',
    'var(--color-primary-300)',
    'var(--color-caution-300)',
    'var(--color-private-300)',
  ];
  function letterTile(host) {
    const name = String(host || '').replace(/^www\./, '') || '?';
    let h = 0;
    for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    const letter = el('span', { class: 'letter', text: Array.from(name)[0] || '?' });
    letter.style.background = TILE_COLORS[h % TILE_COLORS.length];
    return el('span', { class: 'host-tile', 'aria-hidden': 'true' }, letter);
  }

  // ---------------------------------------------------------------- Toast und Rückfrage

  let toastTimer = 0;
  function toast(text, isError = false) {
    const node = $('#toast');
    node.textContent = text;
    node.classList.toggle('is-error', isError);
    node.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => node.classList.remove('show'), isError ? 4500 : 1800);
  }

  function confirmDialog({ title, text, items, okLabel }) {
    return new Promise((resolve) => {
      const dialog = $('#confirm');
      const ok = $('#confirm-ok');
      const cancel = $('#confirm-cancel');
      const list = $('#confirm-list');
      $('#confirm-title').textContent = title;
      $('#confirm-text').textContent = text;
      list.replaceChildren(...(items || []).map((item) => el('li', { text: item })));
      list.hidden = !(items && items.length);
      ok.textContent = okLabel;
      let confirmed = false;
      const onOk = () => {
        confirmed = true;
        dialog.close();
      };
      const onCancel = () => dialog.close();
      const onClose = () => {
        ok.removeEventListener('click', onOk);
        cancel.removeEventListener('click', onCancel);
        dialog.removeEventListener('close', onClose);
        resolve(confirmed);
      };
      ok.addEventListener('click', onOk);
      cancel.addEventListener('click', onCancel);
      dialog.addEventListener('close', onClose);
      dialog.showModal();
      cancel.focus(); // die sichere Antwort ist vorausgewählt
    });
  }

  // ---------------------------------------------------------------- Speichern

  async function save(key, value, message) {
    try {
      const next = await api.call('settings.set', key, value);
      applySettings(next);
      toast(message || t('set.saved'));
      return true;
    } catch {
      toast(t('set.saveFailed'), true);
      renderAll();
      return false;
    }
  }

  async function refreshSettings() {
    try {
      state.engine = await api.call('shield.engine').catch(() => null);
      applySettings(await api.call('settings.get'));
    } catch {
      renderAll();
    }
  }

  function applySettings(next) {
    if (!next || typeof next !== 'object') return;
    const first = !state.settings;
    const langBefore = state.lang;
    state.settings = next;
    state.lang = next.language === 'en' ? 'en' : 'de';
    if (first || langBefore !== state.lang) applyLanguage();
    renderAll();
  }

  function applyLanguage() {
    document.documentElement.lang = state.lang;
    I18n.apply(document, state.lang);
    document.title = t('page.settings');
    sigs.clear();
  }

  // Schalter, Auswahlfelder und Textfelder mit data-setting="…" zeigen den gespeicherten Wert.
  // Ein Textfeld, in das gerade getippt wird (oder das einen ungültigen Wert zeigt), bleibt unangetastet.
  function syncControls() {
    const s = state.settings;
    for (const control of $$('[data-setting]')) {
      const value = s[control.dataset.setting];
      if (control.type === 'checkbox') {
        control.checked = Boolean(value);
        continue;
      }
      const isTextField = control.tagName === 'INPUT';
      if (isTextField && (control === document.activeElement || control.getAttribute('aria-invalid') === 'true')) continue;
      const text = value == null ? '' : String(value);
      if (control.value !== text) control.value = text;
    }
    $('#vpn-autoconnect').checked = Boolean(s.vpnAutoConnect);
  }

  function renderAll() {
    if (!state.settings) return;
    syncControls();
    renderGeneral();
    renderSearch();
    renderShield();
    renderVpnStatus();
    renderVpnServers();
    renderIp();
    renderPasswords();
    renderDownloads();
    renderData();
    renderAddonsInfo();
    renderAbout();
  }

  // ---------------------------------------------------------------- Allgemein

  function renderGeneral() {
    const s = state.settings;
    $('#row-startup-url').hidden = s.startup !== 'url';
    $('#startup-url-empty').hidden = !(s.startup === 'url' && !String(s.startupUrl || '').trim());

    const mac = state.info && state.info.platform === 'darwin';
    const keys = mac ? '⌘ + ⇧ + B' : state.lang === 'en' ? 'Ctrl + Shift + B' : 'Strg + Umschalt + B';
    setText($('#d-bookmarksbar'), t('set.bookmarksBarDesc', { keys }));

    // Unter Windows entscheidet am Ende die Auswahl in den Windows-Einstellungen. Die Abfrage im Browser sagt dort
    // nur, ob er sich eingetragen hat – deshalb gibt es dort kein „Ist Standard“, sondern einen Hinweis.
    const windows = Boolean(state.info && state.info.platform === 'win32');
    const isDefault = Boolean(state.info && state.info.isDefault) && !windows;
    const badge = $('#default-badge');
    badge.hidden = !isDefault;
    badge.className = 'badge badge-primary';
    setText(badge, t('set.defaultBrowserYes'));
    $('#default-set').hidden = isDefault;
    const note = $('#default-note');
    let hint = '';
    if (!isDefault && state.defaultFailed) hint = t('set.defaultBrowserManual');
    else if (windows) hint = t('set.defaultBrowserWindows');
    note.className = state.defaultFailed ? 'row-note warn' : 'row-note';
    note.hidden = !hint;
    setText(note, hint);
  }

  async function setDefaultBrowser() {
    const button = $('#default-set');
    button.disabled = true;
    try {
      const isDefault = Boolean(await api.call('app.setDefault'));
      const windows = Boolean(state.info && state.info.platform === 'win32');
      state.info = { ...(state.info || {}), isDefault };
      state.defaultFailed = !isDefault;
      if (isDefault) toast(windows ? t('set.defaultBrowserRegistered') : t('set.defaultBrowserDone'));
    } catch {
      state.defaultFailed = true;
    }
    button.disabled = false;
    renderGeneral();
    if (!button.hidden) refocus(button);
  }

  async function refreshInfo() {
    try {
      state.info = await api.call('app.info');
      if (state.info.isDefault) state.defaultFailed = false;
      renderGeneral();
      if (state.settings) renderPasswords();
      renderAbout();
    } catch {
      /* bleibt beim alten Stand */
    }
  }

  // ---------------------------------------------------------------- Suche

  function renderSearch() {
    const s = state.settings;
    const select = $('#c-engine');
    const sig = JSON.stringify(state.engines);
    if (sigs.get('engines') !== sig) {
      sigs.set('engines', sig);
      select.replaceChildren(...state.engines.map((e) => el('option', { value: e.id, text: e.name })));
    }
    if (select.value !== s.searchEngine) select.value = s.searchEngine;

    const engine = state.engines.find((e) => e.id === s.searchEngine);
    const note = $('#suggest-note');
    note.className = s.searchSuggestions ? 'row-note warn' : 'row-note';
    setText(note, s.searchSuggestions ? t('set.suggestionsOn', { engine: engine ? engine.name : s.searchEngine }) : t('set.suggestionsOff'));
  }

  // ---------------------------------------------------------------- Cubiq Shield

  function renderShield() {
    const s = state.settings;

    // Statistik
    const stats = state.stats;
    setText($('#stat-blocked'), stats ? fmtNumber(stats.trackersBlocked) : '–');
    const since = stats && stats.since ? fmtDate(stats.since, false) : '';
    setText($('#stat-label'), since ? t('set.shield.statLabel', { date: since }) : t('set.shield.statLabelNoDate'));
    $('#shield-stat').classList.toggle('is-off', !s.shield);

    // Was ohne Shield nicht wirkt, wird als solches gekennzeichnet
    for (const row of $$('[data-needs-shield]')) {
      row.classList.toggle('is-dimmed', !s.shield);
      const note = $('[data-shield-off-note]', row);
      if (note) note.hidden = Boolean(s.shield);
    }

    // Zusatz-Filterliste
    const engine = state.engine || {};
    const count = (Number(s.filterListCount) || 0) + (Number(engine.network) || 0) + (Number(engine.cosmetic) || 0);
    let status;
    if (state.filterBusy) status = t('set.filter.loading');
    else if (count && (s.filterListUpdated || engine.updated)) {
      status = t('set.filter.status', { count: fmtNumber(count), date: fmtDate(Math.max(Number(s.filterListUpdated) || 0, Number(engine.updated) || 0)) });
      if (!s.filterListEnabled) status += ` · ${t('set.filter.off')}`;
    } else status = s.filterListEnabled ? t('set.filter.statusNone') : t('set.filter.statusOffNone');
    setText($('#filter-status'), status);
    $('#filter-update').disabled = state.filterBusy || !s.filterListEnabled;

    const error = $('#filter-error');
    const message = state.filterError ? explainFilterError(state.filterError) : '';
    error.hidden = !message;
    setText(error, message);

    renderHostList($('#shield-exceptions'), s.shieldExceptions, 'shieldExceptions');
    renderHostList($('#http-exceptions'), s.httpExceptions, 'httpExceptions');
  }

  function explainFilterError(error) {
    if (error.code === 'https') return t('set.filter.err.https');
    const message = String(error.message || '');
    if (/https:\/\/-Adresse/.test(message)) return t('set.filter.err.https');
    const http = message.match(/HTTP (\d{3})/);
    if (http) return t('set.filter.err.http', { code: http[1] });
    if (/leer oder ungültig/.test(message)) return t('set.filter.err.invalid');
    return t('set.filter.err.network');
  }

  async function updateFilterList() {
    if (state.filterBusy) return;
    const input = $('#c-filter-url');
    if (input.getAttribute('aria-invalid') === 'true') {
      input.focus();
      return;
    }
    state.filterBusy = true;
    state.filterError = null;
    renderShield();
    try {
      const res = await api.call('filterlist.update');
      toast(t('set.filter.updated', { count: fmtNumber(res && res.count) }));
    } catch (err) {
      state.filterError = { message: errText(err) };
    }
    state.filterBusy = false;
    await refreshSettings();
    if (state.settings.filterListEnabled) refocus($('#filter-update'));
  }

  // Liste der Ausnahmen. Die Namen sind fremde Daten und werden nur als Text eingesetzt.
  function renderHostList(list, value, key) {
    const hosts = (Array.isArray(value) ? value : []).filter((h) => typeof h === 'string' && h);
    const sig = JSON.stringify(hosts);
    if (sigs.get(key) === sig) return;
    sigs.set(key, sig);
    const focused = list.contains(document.activeElement) ? document.activeElement : null;
    const focusKey = focused ? focused.dataset.fkey : null;
    list.replaceChildren();
    if (!hosts.length) list.append(el('li', { class: 'host-empty', text: t('set.exceptions.empty') }));
    for (const host of hosts) {
      const label = t('set.exceptions.remove', { host });
      const remove = el(
        'button',
        { class: 'btn-icon', type: 'button', title: label, 'aria-label': label, dataset: { removeHost: host, list: key, fkey: `${key}:${host}` } },
        icon('close', 'icon-sm'),
      );
      list.append(el('li', null, letterTile(host), el('span', { class: 'host-name', text: host, title: host }), remove));
    }
    if (focused) restoreFocus(list, focusKey);
  }

  // Ein Knopf, der kurz gesperrt war, verliert den Fokus – danach bekommt er ihn zurück (nur wenn sonst nichts fokussiert ist).
  function refocus(node) {
    if (!document.activeElement || document.activeElement === document.body) node.focus({ preventScroll: true });
  }

  function restoreFocus(container, focusKey) {
    const target = focusKey ? $$('[data-fkey]', container).find((node) => node.dataset.fkey === focusKey) : null;
    (target || container).focus({ preventScroll: true });
  }

  async function removeHost(key, host) {
    const current = Array.isArray(state.settings[key]) ? state.settings[key] : [];
    await save(key, current.filter((h) => h !== host), t('set.exceptions.removed', { host }));
  }

  async function refreshStats() {
    if (document.visibilityState !== 'visible') return;
    try {
      state.stats = await api.call('stats.get');
      if (state.settings) renderShield();
    } catch {
      /* Statistik ist nicht lebenswichtig */
    }
  }

  // ---------------------------------------------------------------- Cubiq VPN

  function servers() {
    const list = state.settings && state.settings.vpnServers;
    return Array.isArray(list) ? list : [];
  }

  function selectedServer() {
    const list = servers();
    return list.find((server) => server.id === state.settings.vpnServer) || list[0] || null;
  }

  // Übersetzt die Fehlerkennungen aus vpn.js / ipc.js in verständliche Sätze.
  function explainVpnError(code) {
    const c = String(code || '');
    if (c.startsWith('enroll:')) {
      const why = c.slice(7);
      return t(why === 'rate' ? 'set.vpn.err.enrollRate' : why === 'full' ? 'set.vpn.err.enrollFull' : why === 'closed' ? 'set.vpn.err.enrollClosed' : 'set.vpn.err.enroll');
    }
    if (/bad-url|Invalid URL/i.test(c)) return t('set.vpn.err.badUrl');
    if (c === 'auth') return t('set.vpn.err.auth');
    if (c === 'no-server') return t('set.vpn.err.noServer');
    if (c === 'closed') return t('set.vpn.err.closed');
    if (/ENOTFOUND|EAI_AGAIN|EAI_NODATA/.test(c)) return t('set.vpn.err.notFound');
    if (/ECONNREFUSED|ECONNRESET|EHOSTUNREACH|ENETUNREACH|EHOSTDOWN|EPIPE/.test(c)) return t('set.vpn.err.refused');
    if (/ETIMEDOUT|timed out|timeout|Zeitüberschreitung/i.test(c)) return t('set.vpn.err.timeout');
    if (/CERT|certificate|self.signed|SSL|TLS/i.test(c)) return t('set.vpn.err.cert');
    const http = c.match(/^http-(\d{3})$/);
    if (http) return t('set.vpn.err.http', { code: http[1] });
    return t('set.vpn.err.other', { detail: c.slice(0, 120) || '?' });
  }

  function vpnMode() {
    const v = state.vpn || {};
    if (!state.settings.vpnEnabled) return 'off';
    if (v.state === 'connected') return 'connected';
    if (v.state === 'error') return v.error === 'auth' ? 'auth' : 'retry';
    return 'connecting';
  }

  function renderVpnStatus() {
    if (!state.settings) return;
    const s = state.settings;
    const v = state.vpn || {};
    const mode = vpnMode();
    const selected = selectedServer();
    const serverName = (v.server && v.server.name) || (selected && selected.name) || 'Cubiq VPN';

    $('#vpn-card').dataset.state = mode;

    const badge = $('#vpn-badge');
    const badges = {
      off: ['badge badge-plain', 'vpn.off'],
      connected: ['badge badge-live', 'vpn.connected'],
      connecting: ['badge badge-caution', 'vpn.connecting'],
      retry: ['badge badge-caution', 'vpn.errRetry'],
      auth: ['badge badge-danger', 'vpn.errAuth'],
    };
    badge.className = badges[mode][0];
    setText(badge, t(badges[mode][1]));

    let line;
    if (!servers().length) line = t('set.vpn.noServerShort');
    else if (mode === 'off') line = t('set.vpn.lineOff', { server: serverName });
    else if (mode === 'connected') {
      const location = (v.hello && v.hello.location && decodeSafe(v.hello.location)) || (selected && selected.location) || '';
      line = t('site.viaVpn', { server: serverName }) + (location ? ` · ${location}` : '');
    } else if (mode === 'connecting') line = t('set.vpn.lineConnecting', { server: serverName });
    else if (mode === 'auth') line = t('set.vpn.err.auth');
    else line = `${explainVpnError(v.error)} ${t('set.vpn.retrying')}`;
    setText($('#vpn-line'), line);

    const stats = $('#vpn-stats');
    stats.hidden = mode !== 'connected';
    if (mode === 'connected') {
      const st = v.stats || {};
      setText($('#vpn-ping'), st.latency != null ? `${st.latency} ms` : '…');
      setText($('#vpn-traffic'), fmtBytes((st.up || 0) + (st.down || 0)));
      setText($('#vpn-since'), st.since ? fmtDuration(Date.now() - st.since) : '–');
    }

    setText($('#vpn-note'), mode === 'off' ? '' : `${t('vpn.killSwitch')} ${t('set.vpn.lanNote')}`);

    const toggle = $('#vpn-toggle');
    toggle.checked = state.vpnBusy ? state.vpnWanted : Boolean(s.vpnEnabled);
    toggle.disabled = state.vpnBusy || (!servers().length && !s.vpnEnabled);
  }

  async function toggleVpn(on) {
    if (state.vpnBusy) return;
    state.vpnBusy = true;
    state.vpnWanted = Boolean(on);
    renderVpnStatus();
    try {
      const res = await api.call('vpn.toggle', on);
      if (res && res.ok === false && res.error !== 'superseded') toast(res.error === 'no-server' ? t('set.vpn.noServerShort') : explainVpnError(res.error), true);
      else {
        if (res && res.status) state.vpn = res.status;
        toast(on ? t('set.vpn.toastOn') : t('set.vpn.toastOff'));
      }
    } catch {
      toast(t('set.failed'), true);
    }
    state.vpnBusy = false;
    await refreshSettings();
    refocus($('#vpn-toggle'));
  }

  async function setAutoConnect(on) {
    try {
      await api.call('vpn.autoConnect', on);
      toast(t('set.saved'));
    } catch {
      toast(t('set.saveFailed'), true);
    }
    await refreshSettings();
  }

  function renderVpnServers() {
    const s = state.settings;
    const list = servers();
    const ul = $('#vpn-servers');
    $('#vpn-empty').hidden = list.length > 0;
    ul.hidden = list.length === 0;

    const sig = JSON.stringify([list, s.vpnServer, Array.from(state.tests)]);
    if (sigs.get('servers') === sig) return;
    sigs.set('servers', sig);

    const focused = ul.contains(document.activeElement) ? document.activeElement : null;
    const focusKey = focused ? focused.dataset.fkey : null;
    ul.replaceChildren();

    for (const server of list) {
      const id = String(server.id);
      const name = String(server.name || hostOfServer(server.url));
      const isSelected = server.id === s.vpnServer;
      const test = state.tests.get(id);
      const busy = Boolean(test && test.busy);

      const title = el('div', { class: 'server-name' }, el('span', { text: name }));
      if (isSelected) title.append(el('span', { class: 'badge badge-primary', text: t('set.vpn.selected') }));

      const meta = [server.location, hostOfServer(server.url)].filter(Boolean).map(String);
      if (server.shared) meta.push(t('set.vpn.shared'));
      else if (!server.hasToken) meta.push(t('set.vpn.noToken'));

      const actions = el('div', { class: 'server-actions' });
      const action = (what, label, iconName) =>
        el(
          'button',
          { class: 'btn btn-sm', type: 'button', 'aria-disabled': busy ? 'true' : null, dataset: { server: id, action: what, fkey: `${what}:${id}` } },
          icon(iconName, 'icon-sm'),
          el('span', { text: label }),
        );
      if (!isSelected) actions.append(action('select', t('set.vpn.select'), 'check'));
      actions.append(action('test', busy ? t('set.vpn.testing') : t('set.vpn.test'), 'bolt'));

      const item = el(
        'li',
        { class: isSelected ? 'is-selected' : '' },
        el('span', { class: 'server-icon', 'aria-hidden': 'true' }, icon('server')),
        el('div', { class: 'server-text' }, title, el('div', { class: 'server-meta', text: meta.join(' · ') })),
        actions,
      );

      if (test && !test.busy) {
        const text = test.ok ? t('set.vpn.testOk', { ms: Number(test.latency) || 0 }) : explainVpnError(test.error);
        item.append(el('p', { class: `row-note server-result ${test.ok ? 'ok' : 'error'}`, role: 'status', text }));
      }
      ul.append(item);
    }
    if (focused) restoreFocus(ul, focusKey);
  }

  async function serverAction(what, id) {
    const server = servers().find((x) => String(x.id) === id);
    if (!server) return;
    const name = String(server.name || hostOfServer(server.url));

    if (what === 'select') {
      try {
        const res = await api.call('vpn.select', id);
        if (res && res.ok) toast(t('set.vpn.selectedToast', { name }));
        else toast(t('set.failed'), true);
      } catch {
        toast(t('set.failed'), true);
      }
      await refreshSettings();
      return;
    }

    if (what === 'test') {
      state.tests.set(id, { busy: true });
      renderVpnServers();
      let res;
      try {
        res = await api.call('vpn.test', id);
      } catch (err) {
        res = { ok: false, error: errText(err) };
      }
      state.tests.set(id, { ok: Boolean(res && res.ok), latency: res && res.latency, error: res && res.error });
      renderVpnServers();
    }
  }

  // ---- Meine IP prüfen

  function renderIp() {
    const out = $('#ip-result');
    const ip = state.ip;
    $('#ip-check').disabled = Boolean(ip && ip.busy);
    out.hidden = !ip;
    if (!ip) return;
    let text;
    let cls = 'row-note';
    if (ip.busy) text = t('vpn.checking');
    else if (ip.ok) {
      text = `${t('vpn.yourIp', { ip: String(ip.ip) })} ${ip.vpn ? t('set.vpn.ipViaVpn') : t('set.vpn.ipDirect')}`;
      if (ip.vpn) cls += ' ok';
    } else {
      text = ip.vpnDown ? t('set.vpn.ipFailedVpn') : t('vpn.ipFailed');
      cls += ' error';
    }
    out.className = cls;
    setText(out, text);
  }

  async function checkIp() {
    state.ip = { busy: true };
    renderIp();
    let res;
    try {
      res = await api.call('vpn.checkIp');
    } catch {
      res = { ok: false };
    }
    state.ip = {
      ok: Boolean(res && res.ok),
      ip: res && res.ip,
      vpn: Boolean(res && res.vpn),
      vpnDown: Boolean(state.settings.vpnEnabled) && vpnMode() !== 'connected',
    };
    renderIp();
    refocus($('#ip-check'));
  }

  // ---------------------------------------------------------------- Passwörter

  // Ohne sicheren Speicher des Systems (available: false) gibt es nur eine Erklärung – keine Schalter, kein Knopf.
  function renderPasswords() {
    const pw = state.passwords;
    const unavailable = Boolean(pw && pw.available === false);
    $('#pw-unavailable').hidden = !unavailable;
    $('#pw-card').hidden = unavailable;
    if (unavailable) {
      const linux = Boolean(state.info && state.info.platform === 'linux');
      setText($('#pw-unavailable-title'), t('set.pw.unavailableTitle'));
      setText($('#pw-unavailable-text'), t('set.pw.unavailable') + (linux ? ` ${t('set.pw.unavailableLinux')}` : ''));
      return;
    }
    const count = pw ? Math.max(0, Number(pw.count) || 0) : null;
    let text;
    if (count == null) text = t('set.pw.countUnknown');
    else if (count === 0) text = t('set.pw.countNone');
    else if (count === 1) text = t('set.pw.countOne');
    else text = t('set.pw.countMany', { count: fmtNumber(count) });
    setText($('#pw-count'), text);
  }

  async function refreshPasswords() {
    try {
      const pw = await api.call('passwords.state');
      state.passwords = pw && typeof pw === 'object' ? pw : null;
    } catch {
      /* bleibt beim alten Stand */
    }
    if (state.settings) renderPasswords();
  }

  // ---------------------------------------------------------------- Add-ons

  function renderAddonsInfo() {
    const note = $('#addons-count');
    const list = (Array.isArray(state.addons) ? state.addons : []).filter((addon) => addon && addon.status !== 'pending');
    note.hidden = !list.length;
    if (!list.length) return;
    const on = fmtNumber(list.filter((addon) => addon && addon.enabled).length);
    setText(note, list.length === 1 ? t('set.addons.addonsOne', { on }) : t('set.addons.addonsMany', { count: fmtNumber(list.length), on }));
  }

  async function refreshAddons() {
    try {
      const list = await api.call('addons.list');
      state.addons = Array.isArray(list) ? list : null;
    } catch {
      /* bleibt beim alten Stand */
    }
    if (state.settings) renderAddonsInfo();
  }

  // Add-ons und Passwörter haben eigene Seiten.
  async function openInternal(page, section) {
    try {
      await api.call('nav.internal', page, section || '');
    } catch {
      toast(t('set.failed'), true);
    }
  }

  // ---------------------------------------------------------------- Downloads

  function renderDownloads() {
    const s = state.settings;
    const dir = $('#dl-dir');
    const custom = String(s.downloadDir || '');
    setText(dir, custom || t('set.dl.default'));
    dir.classList.toggle('is-default', !custom);
    $('#dl-reset').hidden = !custom;
    $('#dl-ask-note').hidden = !s.askDownload;
  }

  async function chooseDownloadDir() {
    const button = $('#dl-choose');
    button.disabled = true;
    try {
      const dir = await api.call('downloads.chooseDir');
      if (dir) {
        toast(t('set.dl.changed'));
        await refreshSettings();
      }
    } catch {
      toast(t('set.failed'), true);
    }
    button.disabled = false;
    refocus(button);
  }

  // ---------------------------------------------------------------- Browserdaten

  function clearChoice() {
    const range = $('#clear-range').value;
    return {
      history: $('#clear-history').checked,
      cookies: $('#clear-cookies').checked,
      cache: $('#clear-cache').checked,
      range: range === 'all' ? undefined : range,
    };
  }

  function renderData() {
    const s = state.settings;
    const choice = clearChoice();
    $('#clearexit-note').hidden = !(s.clearOnExit && s.startup === 'restore');
    $('#clear-range-note').hidden = !(choice.range && (choice.cookies || choice.cache));
    $('#clear-now').disabled = state.clearBusy || !(choice.history || choice.cookies || choice.cache);
    const result = $('#clear-result');
    result.hidden = !(state.clearBusy || state.clearDone);
    result.className = state.clearBusy ? 'row-note' : 'row-note ok';
    setText(result, state.clearBusy ? t('set.data.busy') : state.clearDone ? t('set.data.done') : '');
  }

  async function clearNow() {
    const choice = clearChoice();
    if (state.clearBusy || !(choice.history || choice.cookies || choice.cache)) return;
    const rangeLabel = t(`set.data.range.${choice.range || 'all'}`);
    const items = [];
    if (choice.history) items.push(t('set.data.historyRange', { range: rangeLabel }));
    if (choice.cookies) items.push(t('set.data.cookiesAll'));
    if (choice.cache) items.push(t('set.data.cacheAll'));
    const confirmed = await confirmDialog({
      title: t('set.data.confirmTitle'),
      text: t('set.data.confirmText'),
      items,
      okLabel: t('set.data.confirmOk'),
    });
    if (!confirmed) return;

    state.clearBusy = true;
    state.clearDone = false;
    renderData();
    try {
      await api.call('browsing.clear', choice);
      state.clearDone = true;
      toast(t('set.data.doneToast'));
    } catch {
      toast(t('set.failed'), true);
    }
    state.clearBusy = false;
    renderData();
    refocus($('#clear-now'));
  }

  // ---------------------------------------------------------------- Über

  function renderAbout() {
    const info = state.info;
    const list = $('#about-versions');
    const sig = JSON.stringify([state.lang, info]);
    if (sigs.get('about') === sig) return;
    sigs.set('about', sig);
    list.replaceChildren();
    if (!info) return;
    const platforms = { win32: 'Windows', darwin: 'macOS', linux: 'Linux' };
    const entries = [
      t('set.about.version', { v: info.version }),
      `Chromium ${info.chrome}`,
      `Electron ${info.electron}`,
      `${platforms[info.platform] || info.platform} · ${info.arch}`,
    ];
    for (const text of entries) list.append(el('li', { class: 'badge badge-plain', text }));
  }

  // ---------------------------------------------------------------- Navigation zwischen den Abschnitten

  const sections = $$('.set-section');
  const navLinks = new Map($$('#nav a[data-nav]').map((a) => [a.dataset.nav, a]));
  let activeSection = null;
  let navLock = 0; // solange die Seite nach einem Klick noch rollt, bleibt der angeklickte Abschnitt markiert

  function setActive(id) {
    if (id === activeSection) return;
    activeSection = id;
    for (const [key, link] of navLinks) {
      if (key === id) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    }
    // In der schmalen Ansicht (Leiste oben) den aktiven Eintrag sichtbar halten
    const nav = $('#nav');
    const link = navLinks.get(id);
    if (link && nav.scrollWidth > nav.clientWidth) {
      nav.scrollTo({ left: link.offsetLeft - (nav.clientWidth - link.offsetWidth) / 2, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
    }
  }

  function updateActive() {
    if (navLock) return;
    const nav = $('#nav');
    const stuckBar = getComputedStyle(nav).position === 'sticky' ? nav.getBoundingClientRect().bottom : 0;
    const line = Math.max(stuckBar + 48, window.innerHeight * 0.3);
    let current = sections[0];
    for (const section of sections) if (section.getBoundingClientRect().top <= line) current = section;
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) current = sections[sections.length - 1];
    if (current) setActive(current.id);
  }

  function goTo(rawId, { smooth = true, focus = true } = {}) {
    const id = SECTION_ALIAS[rawId] || rawId;
    const target = sections.find((section) => section.id === id);
    if (!target) return false;
    clearTimeout(navLock);
    navLock = setTimeout(() => (navLock = 0), 1200);
    setActive(id);
    target.scrollIntoView({ behavior: smooth && !reduceMotion.matches ? 'smooth' : 'auto', block: 'start' });
    if (focus) $('.set-title', target).focus({ preventScroll: true });
    return true;
  }

  function hashTarget() {
    return decodeSafe(window.location.hash.replace(/^#/, '')).toLowerCase();
  }

  // ---------------------------------------------------------------- Ereignisse der Seite

  function wire() {
    for (const svg of $$('svg.icon')) svg.setAttribute('aria-hidden', 'true');

    // Schalter, Auswahl- und Textfelder mit data-setting speichern sofort
    document.addEventListener('change', async (event) => {
      const control = event.target;
      if (!state.settings || !control.dataset || !control.dataset.setting) return;
      const key = control.dataset.setting;
      const value = control.type === 'checkbox' ? control.checked : control.tagName === 'INPUT' ? control.value.trim() : control.value;

      if (key === 'filterListUrl') {
        if (!/^https:\/\/\S+$/i.test(value)) {
          control.setAttribute('aria-invalid', 'true');
          state.filterError = { code: 'https' };
          renderShield();
          return;
        }
        control.removeAttribute('aria-invalid');
        if (state.filterError && state.filterError.code === 'https') state.filterError = null;
      }
      if (control.tagName === 'INPUT' && control.type !== 'checkbox') control.value = value;
      if (value === state.settings[key]) {
        renderAll();
        return;
      }

      const before = state.settings[key];
      const saved = await save(key, value);
      if (!saved) return;
      // Die Liste wird geladen, wenn sie zum ersten Mal eingeschaltet wird oder eine neue Adresse bekommt.
      if (key === 'filterListEnabled' && value && !state.settings.filterListUpdated) updateFilterList();
      if (key === 'filterListUrl' && before !== value && state.settings.filterListEnabled) updateFilterList();
    });

    // Enter in einem Textfeld speichert (wie Verlassen des Feldes)
    document.addEventListener('keydown', (event) => {
      const control = event.target;
      if (event.key === 'Enter' && control.tagName === 'INPUT' && control.dataset.setting && control.type !== 'checkbox') control.blur();
    });

    $('#default-set').addEventListener('click', setDefaultBrowser);
    $('#filter-update').addEventListener('click', updateFilterList);

    document.addEventListener('click', (event) => {
      const remove = event.target.closest('[data-remove-host]');
      if (remove) removeHost(remove.dataset.list, remove.dataset.removeHost);
      const internal = event.target.closest('[data-internal]');
      if (internal) openInternal(internal.dataset.internal, internal.dataset.section);
    });

    // VPN
    $('#vpn-toggle').addEventListener('change', (event) => toggleVpn(event.target.checked));
    $('#vpn-autoconnect').addEventListener('change', (event) => setAutoConnect(event.target.checked));
    $('#vpn-servers').addEventListener('click', (event) => {
      const button = event.target.closest('[data-action]');
      if (button && button.getAttribute('aria-disabled') !== 'true') serverAction(button.dataset.action, button.dataset.server);
    });
    $('#ip-check').addEventListener('click', checkIp);

    // Downloads
    $('#dl-choose').addEventListener('click', chooseDownloadDir);
    $('#dl-reset').addEventListener('click', async () => {
      if (await save('downloadDir', '', t('set.dl.resetDone'))) $('#dl-choose').focus();
    });

    // Browserdaten
    for (const id of ['#clear-range', '#clear-history', '#clear-cookies', '#clear-cache']) {
      $(id).addEventListener('change', () => {
        state.clearDone = false;
        if (state.settings) renderData();
      });
    }
    $('#clear-now').addEventListener('click', clearNow);

    // Über
    $('#about-link').addEventListener('click', async () => {
      try {
        await api.call('nav.open', 'https://cubiq.studio', true);
        toast(t('set.about.opened'));
      } catch {
        toast(t('set.failed'), true);
      }
    });

    // Navigation
    $('#nav').addEventListener('click', (event) => {
      const link = event.target.closest('a[data-nav]');
      if (!link) return;
      event.preventDefault();
      history.replaceState(null, '', `#${link.dataset.nav}`);
      goTo(link.dataset.nav);
    });
    window.addEventListener('hashchange', () => goTo(hashTarget(), { focus: false }));
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        updateActive();
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);

    // Wenn der Tab wieder nach vorne kommt: Statistik, Standardbrowser-Status und die Zahlen zu Passwörtern und Add-ons auffrischen
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible') return;
      refreshStats();
      refreshInfo();
      refreshPasswords();
      refreshAddons();
    });
    window.addEventListener('focus', refreshStats);
    setInterval(refreshStats, 20000);
  }

  // ---------------------------------------------------------------- Start

  async function init() {
    I18n.apply(document, state.lang); // sofort Text zeigen; die echte Sprache folgt mit den Einstellungen
    document.title = t('page.settings');

    if (!api || typeof api.call !== 'function') {
      const error = $('#load-error');
      error.hidden = false;
      error.textContent = t('set.loadFailed');
      return;
    }

    wire();
    api.on('settings', applySettings);
    api.on('shield-engine', (status) => {
      state.engine = status;
      renderShield();
    });
    api.on('vpn', (status) => {
      state.vpn = status;
      renderVpnStatus();
    });
    // Die Liste selbst (Seiten, Benutzernamen) braucht diese Seite nicht – nur die Anzahl.
    api.on('passwords', (list) => {
      if (Array.isArray(list) && state.passwords && state.passwords.available !== false) {
        state.passwords = { ...state.passwords, count: list.length };
        if (state.settings) renderPasswords();
      } else refreshPasswords();
    });
    api.on('addons', (list) => {
      state.addons = Array.isArray(list) ? list : null;
      if (state.settings) renderAddonsInfo();
    });

    // Passwörter und Add-ons sind Zugaben: Fehlt eine Antwort, bleibt der Rest der Seite benutzbar.
    const extras = Promise.allSettled([api.call('passwords.state'), api.call('addons.list')]);

    try {
      const [settings, vpn, info, engines, stats] = await Promise.all([
        api.call('settings.get'),
        api.call('vpn.status'),
        api.call('app.info'),
        api.call('engines.list'),
        api.call('stats.get'),
      ]);
      state.vpn = vpn;
      state.info = info;
      state.engines = Array.isArray(engines) ? engines : [];
      state.stats = stats;
      const [passwords, addons] = await extras;
      if (passwords.status === 'fulfilled' && passwords.value && typeof passwords.value === 'object') state.passwords = passwords.value;
      if (addons.status === 'fulfilled' && Array.isArray(addons.value)) state.addons = addons.value;
      applySettings(settings);
    } catch {
      const error = $('#load-error');
      error.hidden = false;
      error.textContent = t('set.loadFailed');
      return;
    }

    // cubiq://settings/#vpn springt direkt zum Abschnitt
    const wanted = hashTarget();
    requestAnimationFrame(() => {
      if (!wanted || !goTo(wanted, { smooth: false })) updateActive();
    });
  }

  init();
})();
