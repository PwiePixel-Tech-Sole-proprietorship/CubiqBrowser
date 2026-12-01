'use strict';
// Admin-Bereich (cubiq://admin/): Admin-Passwort einrichten, anmelden, VPN-Server und Add-ons verwalten.
// Alles läuft über window.cubiq – die Seite selbst spricht nie mit dem Netz. Ob entsperrt ist, entscheidet allein
// der Hauptprozess: Jede Admin-Methode kann dort mit 'admin-required' scheitern, dann geht es zurück zur Anmeldung.
// Fremde Daten (Servernamen, Namen und Beschreibungen von Add-ons, Fundstellen der Prüfung, Fehlermeldungen) werden
// nur als Text eingesetzt.
// Add-ons, die Nutzer hochladen, landen hier unter „Zur Prüfung“ und sind erst nach der Freigabe aktiv. Die Texte zu
// den Funden der automatischen Prüfung ('chk.…') liefert das Grundwörterbuch.

(function () {
  const api = window.cubiq;
  const I18n = window.CubiqI18n;

  // ---------------------------------------------------------------- Texte

  I18n.add({
    de: {
      'adm.title': 'Admin-Bereich',
      'adm.nav.label': 'Abschnitte des Admin-Bereichs',
      'adm.nav.vpn': 'VPN-Server',
      'adm.nav.addons': 'Add-ons',
      'adm.nav.partners': 'Partner',
      'adm.pt.lead':
        'Partner, die du hier festlegst, zeigt der Browser selbst an – als Kachel auf der Startseite, als Leiste unter der Adressleiste oder als Einblendung. Weil die Hinweise zum Browser gehören und nicht zu einer Webseite, entfernt Cubiq Shield sie nicht. Sie sind immer als „Anzeige“ gekennzeichnet und lassen sich schließen.',
      'adm.pt.list': 'Deine Partner',
      'adm.pt.empty': 'Noch kein Partner festgelegt. Füge unten deinen ersten hinzu.',
      'adm.pt.add': 'Partner hinzufügen',
      'adm.pt.edit': 'Partner bearbeiten',
      'adm.pt.name': 'Name',
      'adm.pt.namePlaceholder': 'z. B. Musterfirma',
      'adm.pt.text': 'Text',
      'adm.pt.textPlaceholder': 'Ein kurzer Satz, höchstens 140 Zeichen',
      'adm.pt.url': 'Adresse',
      'adm.pt.urlHint': 'Wohin der Klick führt. Muss mit https:// beginnen.',
      'adm.pt.image': 'Bild',
      'adm.pt.imageHint': 'PNG, JPG, WebP oder GIF. Große Bilder werden von selbst verkleinert. Das Bild wird in die Liste eingebettet – beim Anzeigen wird nichts von fremden Servern geladen.',
      'adm.pt.imageClear': 'Bild entfernen',
      'adm.pt.places': 'Wo soll der Partner erscheinen?',
      'adm.pt.tile': 'Kachel auf der Startseite',
      'adm.pt.tileHint': 'Dauerhaft sichtbar, bis zu drei Partner gleichzeitig.',
      'adm.pt.banner': 'Leiste unter der Adressleiste',
      'adm.pt.bannerHint': 'Höchstens einmal am Tag, bleibt, bis man sie schließt.',
      'adm.pt.popup': 'Einblendung (Popup)',
      'adm.pt.popupHint': 'Erscheint auf einem neuen Tab oder nach dem Start – so oft, wie unten eingestellt.',
      'adm.pt.active': 'Aktiv',
      'adm.pt.activeHint': 'Ausgeschaltet bleibt der Partner gespeichert, wird aber nirgends gezeigt.',
      'adm.pt.save': 'Partner speichern',
      'adm.pt.saved': 'Partner gespeichert',
      'adm.pt.removed': 'Partner entfernt',
      'adm.pt.editBtn': 'Bearbeiten',
      'adm.pt.remove': 'Entfernen',
      'adm.pt.removeTitle': '„{name}“ entfernen?',
      'adm.pt.removeText': 'Der Partner wird aus der Liste gelöscht. Für alle Nutzer gilt das erst, wenn du die Liste danach veröffentlichst.',
      'adm.pt.inactive': 'ausgeschaltet',
      'adm.pt.placeTile': 'Kachel',
      'adm.pt.placeBanner': 'Leiste',
      'adm.pt.placePopup': 'Popup',
      'adm.pt.options': 'Einblendung',
      'adm.pt.hours': 'Popup höchstens alle … Stunden',
      'adm.pt.hoursHint': 'Zwischen zwei Popups liegt mindestens diese Zeit – egal, wie viele Partner es gibt. 24 heißt: höchstens eines am Tag.',
      'adm.pt.hoursSave': 'Übernehmen',
      'adm.pt.hoursSaved': 'Übernommen',
      'adm.pt.publish': 'Für alle veröffentlichen',
      'adm.pt.published': 'Veröffentlicht – alle Nutzer bekommen diesen Stand',
      'adm.pt.discard': 'Änderungen verwerfen',
      'adm.pt.discarded': 'Änderungen verworfen',
      'adm.pt.discardTitle': 'Änderungen verwerfen?',
      'adm.pt.discardText': 'Alles, was du seit dem letzten Veröffentlichen geändert hast, geht verloren. Es gilt wieder die veröffentlichte Liste.',
      'adm.pt.st.local': 'Diese Partner gelten nur in diesem Browser. Für alle Nutzer brauchst du das Server-Verzeichnis (VPN-Server → „Für alle Nutzer“).',
      'adm.pt.st.needKey': 'Diese Partner gelten bisher nur in diesem Browser. Um sie für alle Nutzer zu veröffentlichen, verbinde zuerst das Verzeichnis (VPN-Server → „Für alle Nutzer“).',
      'adm.pt.st.changed': 'Geänderter Stand – bisher nur in diesem Browser sichtbar. Mit „Für alle veröffentlichen“ bekommen ihn alle Nutzer.',
      'adm.pt.st.live': 'Veröffentlicht – alle Nutzer sehen diesen Stand (spätestens nach drei Stunden oder beim nächsten Start).',
      'adm.pt.err.name': 'Gib dem Partner einen Namen.',
      'adm.pt.err.url': 'Die Adresse muss mit https:// beginnen, zum Beispiel https://partner.example.',
      'adm.pt.err.image': 'Dieses Bild lässt sich nicht verwenden. Nimm ein PNG, JPG, WebP oder GIF.',
      'adm.pt.err.full': 'Mehr als {max} Partner gehen nicht. Entferne zuerst einen.',
      'adm.pt.err.publish': 'Das Veröffentlichen hat nicht geklappt: {detail}',

      'adm.nav.access': 'Zugang',

      'adm.loadFailed': 'Der Admin-Bereich ließ sich nicht laden. Bitte lade die Seite neu.',
      'adm.failed': 'Das hat nicht geklappt. Versuch es bitte noch einmal.',
      'adm.cancel': 'Abbrechen',
      'adm.optional': '(optional)',
      'adm.copy': 'Kopieren',
      'adm.copied': 'Kopiert',
      'adm.copyFailed': 'Bitte von Hand markieren und kopieren.',
      'adm.show': 'Passwort anzeigen',
      'adm.hide': 'Passwort verbergen',
      'adm.toSettings': 'Zu den Einstellungen',
      'adm.forgot': 'Das Admin-Passwort lässt sich nicht wiederherstellen. Bewahre es an einem sicheren Ort auf.',

      'adm.setup.title': 'Admin-Passwort festlegen',
      'adm.setup.lead':
        'Das Admin-Passwort schützt die Verwaltung dieses Browsers. Wer es kennt, verwaltet die VPN-Server und die Add-ons. Zum normalen Surfen braucht es niemand.',
      'adm.setup.pass': 'Neues Admin-Passwort',
      'adm.setup.passHint': 'Mindestens 8 Zeichen. Ein längerer Satz, den du dir gut merken kannst, ist besser als ein kurzes, kompliziertes Wort.',
      'adm.setup.repeat': 'Passwort wiederholen',
      'adm.setup.warn': 'Wichtig: Das Passwort lässt sich nicht wiederherstellen. Merk es dir gut oder schreib es an einem sicheren Ort auf.',
      'adm.setup.submit': 'Admin-Passwort festlegen',
      'adm.setup.done': 'Admin-Passwort festgelegt',
      'adm.setup.doneLogin': 'Dein Admin-Passwort ist festgelegt. Melde dich jetzt damit an.',
      'adm.err.weak': 'Das Passwort ist zu kurz. Es braucht mindestens 8 Zeichen.',
      'adm.err.mismatch': 'Die beiden Passwörter stimmen nicht überein. Tippe sie noch einmal ein.',
      'adm.err.exists': 'Es gibt schon ein Admin-Passwort. Melde dich damit an.',
      'adm.err.empty': 'Bitte gib das Passwort ein.',

      'adm.login.title': 'Admin-Bereich entsperren',
      'adm.login.lead': 'Gib das Admin-Passwort ein, um VPN-Server und Add-ons zu verwalten.',
      'adm.login.pass': 'Admin-Passwort',
      'adm.login.submit': 'Entsperren',
      'adm.login.wrong': 'Das Passwort stimmt nicht. Versuch es noch einmal.',
      'adm.login.locked': 'Zu viele Fehlversuche. Zur Sicherheit musst du kurz warten, bevor du es wieder versuchen kannst.',
      'adm.login.retryIn': 'Nächster Versuch in {time}',
      'adm.login.second': '1 Sekunde',
      'adm.login.seconds': '{n} Sekunden',
      'adm.login.minutes': '{m}:{s} Minuten',
      'adm.login.autoLocked':
        'Der Admin-Bereich wurde gesperrt. Das passiert von selbst nach 15 Minuten ohne Admin-Aktion. Melde dich einfach wieder an.',
      'adm.login.lockedNow': 'Der Admin-Bereich ist jetzt gesperrt.',
      'adm.unlocked': 'Admin entsperrt',
      'adm.unlockedToast': 'Admin-Bereich entsperrt',
      'adm.lock': 'Sperren',
      'adm.head.note': 'Sperrt sich nach 15 Minuten ohne Admin-Aktion von selbst.',

      'adm.vpn.lead':
        'Hier trägst du die Cubiq-VPN-Server ein, die in diesem Browser zur Auswahl stehen. Einen Server auswählen und das VPN ein- oder ausschalten kann danach jeder in den Einstellungen unter „Cubiq VPN“.',
      'adm.vpn.servers': 'Eingetragene Server',
      'adm.vpn.empty': 'Noch kein Server eingetragen. Füge unten deinen ersten hinzu.',
      'adm.vpn.openSettings': 'VPN-Einstellungen öffnen',
      'adm.vpn.selected': 'Gewählt',
      'adm.vpn.test': 'Testen',
      'adm.vpn.testing': 'Wird getestet …',
      'adm.vpn.testOk': 'Erreichbar, Schlüssel stimmt. Antwort in {ms} ms.',
      'adm.vpn.remove': 'Entfernen',
      'adm.vpn.removeTitle': '„{name}“ entfernen?',
      'adm.vpn.removeText': 'Adresse und Zugangsschlüssel werden aus dem Browser gelöscht. Auf dem Server selbst ändert sich nichts.',
      'adm.vpn.removeActive': 'Das VPN läuft gerade über diesen Server und wird dabei getrennt.',
      'adm.vpn.removed': 'Server entfernt',
      'adm.vpn.noToken': 'kein Zugangsschlüssel gespeichert',
      'adm.vpn.name': 'Name',
      'adm.vpn.namePlaceholder': 'z. B. Mein Server',
      'adm.vpn.url': 'Adresse',
      'adm.vpn.urlPlaceholder': 'vpn.cubiq.studio oder wss://…',
      'adm.vpn.urlHint': 'Die Adresse deines Cubiq-VPN-Servers. Fehlt „wss://“ am Anfang, wird es ergänzt.',
      'adm.vpn.token': 'Zugangsschlüssel',
      'adm.vpn.tokenHint':
        'Den Schlüssel zeigt dir dein Server beim Einrichten an. Er bleibt auf diesem Gerät und wird – wenn dein System das kann – verschlüsselt gespeichert.',
      'adm.vpn.tokenShow': 'Schlüssel anzeigen',
      'adm.vpn.tokenHide': 'Schlüssel verbergen',
      'adm.vpn.add': 'Prüfen und hinzufügen',
      'adm.vpn.adding': 'Server wird geprüft …',
      'adm.vpn.added': 'Server hinzugefügt – Antwort in {ms} ms',
      'adm.vpn.err.badUrl': 'Das ist keine gültige Adresse. Gib etwas wie vpn.cubiq.studio oder wss://vpn.example.org ein.',
      'adm.vpn.err.insecure':
        'Unverschlüsselte Adressen (ws:// oder http://) sind nur für Server im eigenen Netzwerk erlaubt. Nimm eine wss://-Adresse.',
      'adm.vpn.err.badToken': 'Der Zugangsschlüssel ist zu kurz. Kopiere ihn vollständig – er hat mindestens 16 Zeichen.',
      'adm.vpn.err.auth':
        'Der Server hat den Zugangsschlüssel abgelehnt. Prüfe, ob du ihn vollständig und ohne Leerzeichen kopiert hast.',
      'adm.vpn.err.notFound': 'Der Server wurde nicht gefunden. Prüfe die Adresse auf Tippfehler und ob du online bist.',
      'adm.vpn.err.refused': 'Der Server ist nicht erreichbar. Läuft der Cubiq-VPN-Server dort, und ist er von außen erreichbar?',
      'adm.vpn.err.timeout':
        'Der Server hat nicht rechtzeitig geantwortet (Zeitüberschreitung). Prüfe Adresse und Internetverbindung und versuche es noch einmal.',
      'adm.vpn.err.http': 'Unter dieser Adresse antwortet kein Cubiq-VPN-Server (Fehler {code}). Stimmt die Adresse?',
      'adm.vpn.err.cert': 'Das Sicherheitszertifikat des Servers ist nicht gültig. Aus Sicherheitsgründen wird nicht verbunden.',
      'adm.vpn.err.noServer': 'Diesen Server gibt es nicht mehr.',
      'adm.vpn.err.closed': 'Die Verbindung zum Server ist abgebrochen.',
      'adm.vpn.err.other': 'Die Verbindung hat nicht geklappt ({detail}).',
      'adm.share.title': 'Für alle Nutzer',
      'adm.share.lead':
        'Server, die du hier freigibst, bekommt jeder Cubiq Browser von selbst – ohne Schlüssel einzutippen. Jeder Browser meldet sich beim ersten Verbinden selbst am Server an. Bedenke: Über einen freigegebenen Server surfen dann fremde Leute mit der IP-Adresse dieses Servers.',
      'adm.share.none': 'Dieser Browser hat kein Server-Verzeichnis eingestellt.',
      'adm.share.needKey': 'Verzeichnis: {directory}. Trage den Verwaltungsschlüssel ein, um Server für alle freizugeben.',
      'adm.share.connected': 'Verbunden mit {directory} · angemeldete Geräte: {devices} · gerade verbunden: {clients}',
      'adm.share.empty': 'Noch kein Server für alle freigegeben.',
      'adm.share.unreachable': 'Das Verzeichnis {directory} ist gerade nicht erreichbar.',
      'adm.share.badKey': 'Der gespeicherte Verwaltungsschlüssel gilt nicht mehr. Trage den aktuellen ein.',
      'adm.share.key': 'Verwaltungsschlüssel',
      'adm.share.keyHint': 'Den Schlüssel zeigt dein VPN-Server einmal an: sudo cubiq-vpn admin-key',
      'adm.share.keySave': 'Verbinden',
      'adm.share.keyClear': 'Schlüssel entfernen',
      'adm.share.keySaved': 'Mit dem Verzeichnis verbunden',
      'adm.share.keyCleared': 'Verwaltungsschlüssel entfernt',
      'adm.share.namePlaceholder': 'z. B. Cubiq Frankfurt',
      'adm.share.urlHint': 'Der Server muss für alle geöffnet sein: sudo cubiq-vpn public on',
      'adm.share.add': 'Für alle freigeben',
      'adm.share.added': 'Server für alle freigegeben',
      'adm.share.remove': 'Freigabe beenden',
      'adm.share.removeTitle': 'Freigabe von „{name}“ beenden?',
      'adm.share.removeText': 'Der Server verschwindet bei allen Nutzern aus dem VPN-Menü, sobald ihr Browser das Verzeichnis das nächste Mal abfragt (spätestens nach drei Stunden).',
      'adm.share.removed': 'Freigabe beendet',
      'adm.share.badge': 'Für alle',
      'adm.share.self': 'meldet sich selbst an',
      'adm.share.err.auth': 'Der Verwaltungsschlüssel stimmt nicht.',
      'adm.share.err.locked': 'Zu viele Fehlversuche – das Verzeichnis nimmt zehn Minuten lang keinen Schlüssel mehr an.',
      'adm.share.err.notPublic': 'Dieser Server ist nicht für alle geöffnet. Schalte das auf dem Server ein: sudo cubiq-vpn public on',
      'adm.share.err.notCubiq': 'Unter dieser Adresse antwortet kein Cubiq-VPN-Server.',
      'adm.share.err.noDirectory': 'Dieser Browser hat kein Server-Verzeichnis eingestellt.',
      'adm.share.err.full': 'Das Verzeichnis ist voll (höchstens 50 Server).',

      'adm.vpn.guide': 'So richtest du deinen Server ein',
      'adm.vpn.guide1': 'Du brauchst einen eigenen Server, zum Beispiel einen gemieteten KVM-Server. Melde dich dort an.',
      'adm.vpn.guide2': 'Lege die Datei install.sh aus dem Cubiq-Browser-Projekt (Ordner „server“) auf dem Server ab und starte sie:',
      'adm.vpn.guide3':
        'Am Ende zeigt das Skript die Adresse deines Servers und deinen Zugangsschlüssel an. Der Schlüssel ist nur dieses eine Mal zu sehen – kopiere ihn gleich.',
      'adm.vpn.guide4': 'Trage Adresse und Schlüssel oben bei „Server hinzufügen“ ein. Fertig.',

      'adm.addons.lead':
        'Add-ons erweitern den Browser um neue Funktionen – zum Beispiel einen Übersetzer oder ein dunkles Aussehen für alle Seiten.',
      'adm.addons.warnTitle': 'Nur installieren, was du kennst',
      'adm.addons.warn':
        'Add-ons können Seiten lesen und verändern, die du besuchst – auch das, was du dort eintippst. Installiere nur Add-ons, die du kennst und deren Quelle du vertraust.',
      'adm.addons.installFolder': 'Aus Ordner installieren',
      'adm.addons.installFile': 'Aus Datei installieren (.zip, .crx, .xpi)',
      'adm.addons.installTitle': 'Selbst installieren',
      'adm.addons.installHint':
        'Ein Add-on ist ein Ordner mit einer Datei manifest.json – oder so ein Ordner, verpackt als .zip, .crx oder .xpi. Was du hier installierst, wird automatisch geprüft und ist sofort freigegeben.',
      'adm.addons.uploadHint': 'Nutzer laden Add-ons über',
      'adm.addons.uploadHint2': 'hoch – die landen hier oben zur Prüfung und sind erst nach deiner Freigabe aktiv.',
      'adm.addons.installing': 'Add-on wird installiert …',
      'adm.addons.installed': '„{name}“ installiert',
      'adm.addons.installedError': '„{name}“ wurde installiert, ließ sich aber nicht starten. Details stehen beim Add-on.',
      'adm.addons.err.invalid':
        'Das ist kein gültiges Add-on. Im Ordner oder in der Datei muss ganz oben eine lesbare manifest.json liegen.',
      'adm.addons.err.tooLarge': 'Das Add-on ist zu groß und wurde deshalb nicht installiert.',
      'adm.addons.err.forbidden':
        'Die automatische Prüfung hat dieses Add-on abgelehnt – zum Beispiel, weil es Berechtigungen verlangt, die der Cubiq Browser nicht erlaubt.',
      'adm.addons.err.other': 'Das Add-on ließ sich nicht installieren ({detail}).',
      'adm.addons.list': 'Freigegebene Add-ons',
      'adm.addons.empty': 'Noch kein Add-on freigegeben.',
      'adm.addons.loadFailed': 'Die Liste der Add-ons ließ sich nicht laden.',
      'adm.addons.version': 'Version {v}',
      'adm.addons.active': 'Aktiv',
      'adm.addons.off': 'Aus',
      'adm.addons.broken': 'Fehler',
      'adm.addons.noDesc': 'Keine Beschreibung.',
      'adm.addons.perms': 'Berechtigungen',
      'adm.addons.hosts': 'Zugriff auf Seiten',
      'adm.addons.allSites': 'Alle Webseiten',
      'adm.addons.noPerms': 'Verlangt keine besonderen Berechtigungen.',
      'adm.addons.more': '+ {n} weitere',
      'adm.addons.toggle': '„{name}“ ein- oder ausschalten',
      'adm.addons.enabledToast': '„{name}“ eingeschaltet',
      'adm.addons.disabledToast': '„{name}“ ausgeschaltet',
      'adm.addons.startFailed': '„{name}“ ließ sich nicht starten',
      'adm.addons.popup': 'Öffnen',
      'adm.addons.options': 'Optionen',
      'adm.addons.remove': 'Entfernen',
      'adm.addons.removeTitle': '„{name}“ entfernen?',
      'adm.addons.removeText': 'Das Add-on wird aus dem Browser entfernt. Du kannst es später wieder installieren.',
      'adm.addons.removed': '„{name}“ entfernt',
      'adm.addons.loadError': 'Dieses Add-on ließ sich nicht laden: {error}',
      'adm.addons.report': 'Ergebnis der Prüfung',

      'adm.review.title': 'Zur Prüfung',
      'adm.review.lead':
        'Diese Add-ons wurden hochgeladen und warten auf dich. Sie sind erst aktiv, wenn du sie freigibst. Die automatische Prüfung hilft dir bei der Entscheidung – sie ersetzt deinen eigenen Blick nicht.',
      'adm.review.empty': 'Nichts zu prüfen',
      'adm.review.count': '{n} zur Prüfung',
      'adm.review.navLabel': 'Add-ons – {n} zur Prüfung',
      'adm.review.waiting': 'Wartet auf Freigabe',
      'adm.review.uploaded': 'Hochgeladen: {date}',
      'adm.review.file': '1 Datei',
      'adm.review.files': '{n} Dateien',
      'adm.review.auto': 'Automatische Prüfung',
      'adm.review.verdict.ok': 'Unauffällig',
      'adm.review.verdict.review': 'Genau ansehen',
      'adm.review.verdict.risky': 'Riskant',
      'adm.review.verdict.none': 'Nicht geprüft',
      'adm.review.level.info': 'Info',
      'adm.review.level.warn': 'Warnung',
      'adm.review.level.danger': 'Gefahr',
      'adm.review.noFindings': 'Die automatische Prüfung hat nichts Auffälliges gefunden.',
      'adm.review.noReport': 'Für dieses Add-on liegt kein Ergebnis der automatischen Prüfung vor.',
      'adm.review.moreFindings': '+ {n} weitere Funde',
      'adm.review.approve': 'Freigeben',
      'adm.review.approving': 'Wird freigegeben …',
      'adm.review.approved': '„{name}“ freigegeben',
      'adm.review.approvedError': '„{name}“ wurde freigegeben, ließ sich aber nicht starten. Details stehen beim Add-on.',
      'adm.review.riskyTitle': '„{name}“ trotzdem freigeben?',
      'adm.review.riskyText':
        'Die automatische Prüfung stuft dieses Add-on als riskant ein. Nach der Freigabe ist es für alle aktiv, die diesen Browser benutzen. Gib es nur frei, wenn du der Quelle vertraust.',
      'adm.review.unknownText':
        'Für dieses Add-on liegt kein Ergebnis der automatischen Prüfung vor. Nach der Freigabe ist es für alle aktiv, die diesen Browser benutzen. Gib es nur frei, wenn du der Quelle vertraust.',
      'adm.review.riskyOk': 'Trotzdem freigeben',
      'adm.review.reject': 'Ablehnen',
      'adm.review.rejectTitle': '„{name}“ ablehnen?',
      'adm.review.rejectText': 'Das Add-on wird abgelehnt und dabei aus dem Browser gelöscht. Wer es nutzen möchte, muss es neu hochladen.',
      'adm.review.rejectOk': 'Ablehnen und löschen',
      'adm.review.rejected': '„{name}“ abgelehnt und gelöscht',
      'adm.review.gone': 'Dieses Add-on wartet nicht mehr auf die Prüfung.',

      'adm.addons.limitsTitle': 'Gut zu wissen',
      'adm.addons.limits':
        'Der Cubiq Browser versteht das WebExtension-Format, das auch Chrome und Firefox benutzen. Unterstützt werden vor allem Inhaltsskripte, ein Hintergrundskript, Popup- und Optionsseite und der Speicher (storage). Nicht jede Schnittstelle ist vorhanden – manche Add-ons laufen deshalb nur zum Teil oder gar nicht.',
      'adm.addons.dev': 'Du willst selbst ein Add-on schreiben? Die Anleitung liegt im Cubiq-Browser-Projekt:',

      'adm.access.lockTitle': 'Jetzt sperren',
      'adm.access.lockDesc': 'Sperrt den Admin-Bereich sofort, in allen Fenstern. Zum Entsperren brauchst du wieder das Admin-Passwort.',
      'adm.access.autoTitle': 'Automatische Sperre',
      'adm.access.autoDesc':
        'Nach 15 Minuten ohne Admin-Aktion sperrt sich der Admin-Bereich von selbst. Auch beim Beenden des Browsers wird er gesperrt.',
      'adm.access.change': 'Admin-Passwort ändern',
      'adm.access.current': 'Aktuelles Passwort',
      'adm.access.new': 'Neues Passwort',
      'adm.access.repeat': 'Neues Passwort wiederholen',
      'adm.access.submit': 'Passwort ändern',
      'adm.access.changed': 'Admin-Passwort geändert',
      'adm.access.wrong': 'Das aktuelle Passwort stimmt nicht.',
    },
    en: {
      'adm.title': 'Admin area',
      'adm.nav.label': 'Admin area sections',
      'adm.nav.vpn': 'VPN servers',
      'adm.nav.addons': 'Add-ons',
      'adm.nav.partners': 'Partners',
      'adm.pt.lead':
        'Partners you set here are shown by the browser itself – as a tile on the start page, as a bar below the address bar, or as a pop-up. Because these notices belong to the browser and not to a web page, Cubiq Shield does not remove them. They are always labelled “Ad” and can be closed.',
      'adm.pt.list': 'Your partners',
      'adm.pt.empty': 'No partner set yet. Add your first one below.',
      'adm.pt.add': 'Add partner',
      'adm.pt.edit': 'Edit partner',
      'adm.pt.name': 'Name',
      'adm.pt.namePlaceholder': 'e.g. Example Ltd.',
      'adm.pt.text': 'Text',
      'adm.pt.textPlaceholder': 'One short sentence, 140 characters at most',
      'adm.pt.url': 'Address',
      'adm.pt.urlHint': 'Where the click leads. Must start with https://.',
      'adm.pt.image': 'Image',
      'adm.pt.imageHint': 'PNG, JPG, WebP or GIF. Large images are scaled down automatically. The image is embedded in the list – nothing is loaded from other servers when it is shown.',
      'adm.pt.imageClear': 'Remove image',
      'adm.pt.places': 'Where should the partner appear?',
      'adm.pt.tile': 'Tile on the start page',
      'adm.pt.tileHint': 'Always visible, up to three partners at once.',
      'adm.pt.banner': 'Bar below the address bar',
      'adm.pt.bannerHint': 'Once a day at most, stays until it is closed.',
      'adm.pt.popup': 'Pop-up',
      'adm.pt.popupHint': 'Appears on a new tab or after start – as often as set below.',
      'adm.pt.active': 'Active',
      'adm.pt.activeHint': 'When turned off, the partner stays saved but is not shown anywhere.',
      'adm.pt.save': 'Save partner',
      'adm.pt.saved': 'Partner saved',
      'adm.pt.removed': 'Partner removed',
      'adm.pt.editBtn': 'Edit',
      'adm.pt.remove': 'Remove',
      'adm.pt.removeTitle': 'Remove “{name}”?',
      'adm.pt.removeText': 'The partner is deleted from the list. For all users this only applies once you publish the list afterwards.',
      'adm.pt.inactive': 'turned off',
      'adm.pt.placeTile': 'tile',
      'adm.pt.placeBanner': 'bar',
      'adm.pt.placePopup': 'pop-up',
      'adm.pt.options': 'Pop-up',
      'adm.pt.hours': 'Pop-up at most every … hours',
      'adm.pt.hoursHint': 'At least this much time passes between two pop-ups – no matter how many partners there are. 24 means: one a day at most.',
      'adm.pt.hoursSave': 'Apply',
      'adm.pt.hoursSaved': 'Applied',
      'adm.pt.publish': 'Publish for everyone',
      'adm.pt.published': 'Published – all users get this version',
      'adm.pt.discard': 'Discard changes',
      'adm.pt.discarded': 'Changes discarded',
      'adm.pt.discardTitle': 'Discard changes?',
      'adm.pt.discardText': 'Everything you changed since the last publish is lost. The published list applies again.',
      'adm.pt.st.local': 'These partners only apply in this browser. For all users you need the server directory (VPN servers → “For all users”).',
      'adm.pt.st.needKey': 'These partners only apply in this browser so far. To publish them for all users, connect the directory first (VPN servers → “For all users”).',
      'adm.pt.st.changed': 'Changed version – only visible in this browser so far. “Publish for everyone” sends it to all users.',
      'adm.pt.st.live': 'Published – all users see this version (after three hours at the latest, or at the next start).',
      'adm.pt.err.name': 'Give the partner a name.',
      'adm.pt.err.url': 'The address must start with https://, for example https://partner.example.',
      'adm.pt.err.image': 'This image cannot be used. Use a PNG, JPG, WebP or GIF.',
      'adm.pt.err.full': 'No more than {max} partners. Remove one first.',
      'adm.pt.err.publish': 'Publishing failed: {detail}',

      'adm.nav.access': 'Access',

      'adm.loadFailed': 'The admin area could not be loaded. Please reload the page.',
      'adm.failed': 'That did not work. Please try again.',
      'adm.cancel': 'Cancel',
      'adm.optional': '(optional)',
      'adm.copy': 'Copy',
      'adm.copied': 'Copied',
      'adm.copyFailed': 'Please select and copy it by hand.',
      'adm.show': 'Show password',
      'adm.hide': 'Hide password',
      'adm.toSettings': 'Go to settings',
      'adm.forgot': 'The admin password cannot be recovered. Keep it in a safe place.',

      'adm.setup.title': 'Set the admin password',
      'adm.setup.lead':
        'The admin password protects the management of this browser. Whoever knows it manages the VPN servers and the add-ons. Nobody needs it for normal browsing.',
      'adm.setup.pass': 'New admin password',
      'adm.setup.passHint': 'At least 8 characters. A longer sentence you can remember well is better than a short, complicated word.',
      'adm.setup.repeat': 'Repeat password',
      'adm.setup.warn': 'Important: the password cannot be recovered. Remember it well or write it down in a safe place.',
      'adm.setup.submit': 'Set admin password',
      'adm.setup.done': 'Admin password set',
      'adm.setup.doneLogin': 'Your admin password is set. Now sign in with it.',
      'adm.err.weak': 'The password is too short. It needs at least 8 characters.',
      'adm.err.mismatch': 'The two passwords do not match. Type them again.',
      'adm.err.exists': 'There already is an admin password. Sign in with it.',
      'adm.err.empty': 'Please enter the password.',

      'adm.login.title': 'Unlock the admin area',
      'adm.login.lead': 'Enter the admin password to manage VPN servers and add-ons.',
      'adm.login.pass': 'Admin password',
      'adm.login.submit': 'Unlock',
      'adm.login.wrong': 'The password is not correct. Try again.',
      'adm.login.locked': 'Too many failed attempts. For safety you have to wait a moment before trying again.',
      'adm.login.retryIn': 'Next attempt in {time}',
      'adm.login.second': '1 second',
      'adm.login.seconds': '{n} seconds',
      'adm.login.minutes': '{m}:{s} minutes',
      'adm.login.autoLocked':
        'The admin area was locked. This happens by itself after 15 minutes without an admin action. Just sign in again.',
      'adm.login.lockedNow': 'The admin area is now locked.',
      'adm.unlocked': 'Admin unlocked',
      'adm.unlockedToast': 'Admin area unlocked',
      'adm.lock': 'Lock',
      'adm.head.note': 'Locks by itself after 15 minutes without an admin action.',

      'adm.vpn.lead':
        'This is where you add the Cubiq VPN servers that can be chosen in this browser. After that, anyone can pick a server and turn the VPN on or off in the settings under “Cubiq VPN”.',
      'adm.vpn.servers': 'Added servers',
      'adm.vpn.empty': 'No server added yet. Add your first one below.',
      'adm.vpn.openSettings': 'Open VPN settings',
      'adm.vpn.selected': 'Selected',
      'adm.vpn.test': 'Test',
      'adm.vpn.testing': 'Testing …',
      'adm.vpn.testOk': 'Reachable, key accepted. Responded in {ms} ms.',
      'adm.vpn.remove': 'Remove',
      'adm.vpn.removeTitle': 'Remove “{name}”?',
      'adm.vpn.removeText': 'The address and access key are deleted from the browser. Nothing changes on the server itself.',
      'adm.vpn.removeActive': 'The VPN is currently running through this server and will be disconnected.',
      'adm.vpn.removed': 'Server removed',
      'adm.vpn.noToken': 'no access key stored',
      'adm.vpn.name': 'Name',
      'adm.vpn.namePlaceholder': 'e.g. My server',
      'adm.vpn.url': 'Address',
      'adm.vpn.urlPlaceholder': 'vpn.cubiq.studio or wss://…',
      'adm.vpn.urlHint': 'The address of your Cubiq VPN server. If “wss://” is missing at the start, it is added.',
      'adm.vpn.token': 'Access key',
      'adm.vpn.tokenHint':
        'Your server shows you the key during setup. It stays on this device and is stored encrypted if your system supports that.',
      'adm.vpn.tokenShow': 'Show key',
      'adm.vpn.tokenHide': 'Hide key',
      'adm.vpn.add': 'Test and add',
      'adm.vpn.adding': 'Testing server …',
      'adm.vpn.added': 'Server added – responded in {ms} ms',
      'adm.vpn.err.badUrl': 'That is not a valid address. Enter something like vpn.cubiq.studio or wss://vpn.example.org.',
      'adm.vpn.err.insecure':
        'Unencrypted addresses (ws:// or http://) are only allowed for servers on your own network. Use a wss:// address.',
      'adm.vpn.err.badToken': 'The access key is too short. Copy it completely – it has at least 16 characters.',
      'adm.vpn.err.auth': 'The server rejected the access key. Check that you copied it completely and without spaces.',
      'adm.vpn.err.notFound': 'The server was not found. Check the address for typos and that you are online.',
      'adm.vpn.err.refused': 'The server cannot be reached. Is the Cubiq VPN server running there and reachable from outside?',
      'adm.vpn.err.timeout': 'The server did not answer in time (timeout). Check the address and your internet connection and try again.',
      'adm.vpn.err.http': 'No Cubiq VPN server answers at this address (error {code}). Is the address correct?',
      'adm.vpn.err.cert': 'The server’s security certificate is not valid. For safety reasons no connection is made.',
      'adm.vpn.err.noServer': 'This server no longer exists.',
      'adm.vpn.err.closed': 'The connection to the server was lost.',
      'adm.vpn.err.other': 'The connection did not work ({detail}).',
      'adm.share.title': 'For all users',
      'adm.share.lead':
        'Servers you publish here reach every Cubiq Browser automatically – nobody has to type in a key. Each browser signs itself in on first connect. Keep in mind: strangers will then browse with the IP address of that server.',
      'adm.share.none': 'This browser has no server directory configured.',
      'adm.share.needKey': 'Directory: {directory}. Enter the management key to publish servers for everyone.',
      'adm.share.connected': 'Connected to {directory} · devices signed in: {devices} · connected right now: {clients}',
      'adm.share.empty': 'No server published for everyone yet.',
      'adm.share.unreachable': 'The directory {directory} cannot be reached right now.',
      'adm.share.badKey': 'The stored management key is no longer valid. Enter the current one.',
      'adm.share.key': 'Management key',
      'adm.share.keyHint': 'Your VPN server shows the key once: sudo cubiq-vpn admin-key',
      'adm.share.keySave': 'Connect',
      'adm.share.keyClear': 'Remove key',
      'adm.share.keySaved': 'Connected to the directory',
      'adm.share.keyCleared': 'Management key removed',
      'adm.share.namePlaceholder': 'e.g. Cubiq Frankfurt',
      'adm.share.urlHint': 'The server must be open to everyone: sudo cubiq-vpn public on',
      'adm.share.add': 'Publish for everyone',
      'adm.share.added': 'Server published for everyone',
      'adm.share.remove': 'Stop sharing',
      'adm.share.removeTitle': 'Stop sharing “{name}”?',
      'adm.share.removeText': 'The server disappears from every user’s VPN menu the next time their browser checks the directory (after three hours at the latest).',
      'adm.share.removed': 'Sharing stopped',
      'adm.share.badge': 'For everyone',
      'adm.share.self': 'signs itself in',
      'adm.share.err.auth': 'The management key is not correct.',
      'adm.share.err.locked': 'Too many failed attempts – the directory will not accept a key for ten minutes.',
      'adm.share.err.notPublic': 'This server is not open to everyone. Turn that on on the server: sudo cubiq-vpn public on',
      'adm.share.err.notCubiq': 'No Cubiq VPN server answers at this address.',
      'adm.share.err.noDirectory': 'This browser has no server directory configured.',
      'adm.share.err.full': 'The directory is full (50 servers at most).',

      'adm.vpn.guide': 'How to set up your server',
      'adm.vpn.guide1': 'You need a server of your own, for example a rented KVM server. Log in to it.',
      'adm.vpn.guide2': 'Put the file install.sh from the Cubiq Browser project (folder “server”) on the server and run it:',
      'adm.vpn.guide3':
        'At the end the script shows your server’s address and your access key. The key is shown only this once – copy it right away.',
      'adm.vpn.guide4': 'Enter the address and key above under “Add server”. Done.',

      'adm.addons.lead': 'Add-ons give the browser new features – for example a translator or a dark look for all pages.',
      'adm.addons.warnTitle': 'Only install what you know',
      'adm.addons.warn':
        'Add-ons can read and change the pages you visit – including what you type there. Only install add-ons you know and whose source you trust.',
      'adm.addons.installFolder': 'Install from folder',
      'adm.addons.installFile': 'Install from file (.zip, .crx, .xpi)',
      'adm.addons.installTitle': 'Install it yourself',
      'adm.addons.installHint':
        'An add-on is a folder with a manifest.json file – or such a folder packed as .zip, .crx or .xpi. What you install here is checked automatically and approved right away.',
      'adm.addons.uploadHint': 'Users upload add-ons at',
      'adm.addons.uploadHint2': '– those show up for review at the top of this section and only become active once you approve them.',
      'adm.addons.installing': 'Installing add-on …',
      'adm.addons.installed': '“{name}” installed',
      'adm.addons.installedError': '“{name}” was installed but could not be started. See the add-on for details.',
      'adm.addons.err.invalid': 'This is not a valid add-on. The folder or file must contain a readable manifest.json at the top level.',
      'adm.addons.err.tooLarge': 'The add-on is too large and was therefore not installed.',
      'adm.addons.err.forbidden':
        'The automatic check rejected this add-on – for example because it asks for permissions that Cubiq Browser does not allow.',
      'adm.addons.err.other': 'The add-on could not be installed ({detail}).',
      'adm.addons.list': 'Approved add-ons',
      'adm.addons.empty': 'No add-on approved yet.',
      'adm.addons.loadFailed': 'The list of add-ons could not be loaded.',
      'adm.addons.version': 'Version {v}',
      'adm.addons.active': 'Active',
      'adm.addons.off': 'Off',
      'adm.addons.broken': 'Error',
      'adm.addons.noDesc': 'No description.',
      'adm.addons.perms': 'Permissions',
      'adm.addons.hosts': 'Access to sites',
      'adm.addons.allSites': 'All websites',
      'adm.addons.noPerms': 'Asks for no special permissions.',
      'adm.addons.more': '+ {n} more',
      'adm.addons.toggle': 'Turn “{name}” on or off',
      'adm.addons.enabledToast': '“{name}” turned on',
      'adm.addons.disabledToast': '“{name}” turned off',
      'adm.addons.startFailed': '“{name}” could not be started',
      'adm.addons.popup': 'Open',
      'adm.addons.options': 'Options',
      'adm.addons.remove': 'Remove',
      'adm.addons.removeTitle': 'Remove “{name}”?',
      'adm.addons.removeText': 'The add-on is removed from the browser. You can install it again later.',
      'adm.addons.removed': '“{name}” removed',
      'adm.addons.loadError': 'This add-on could not be loaded: {error}',
      'adm.addons.report': 'Result of the check',

      'adm.review.title': 'For review',
      'adm.review.lead':
        'These add-ons were uploaded and are waiting for you. They only become active once you approve them. The automatic check helps you decide – it does not replace your own look.',
      'adm.review.empty': 'Nothing to review',
      'adm.review.count': '{n} for review',
      'adm.review.navLabel': 'Add-ons – {n} for review',
      'adm.review.waiting': 'Waiting for approval',
      'adm.review.uploaded': 'Uploaded: {date}',
      'adm.review.file': '1 file',
      'adm.review.files': '{n} files',
      'adm.review.auto': 'Automatic check',
      'adm.review.verdict.ok': 'Nothing unusual',
      'adm.review.verdict.review': 'Look closely',
      'adm.review.verdict.risky': 'Risky',
      'adm.review.verdict.none': 'Not checked',
      'adm.review.level.info': 'Info',
      'adm.review.level.warn': 'Warning',
      'adm.review.level.danger': 'Danger',
      'adm.review.noFindings': 'The automatic check found nothing unusual.',
      'adm.review.noReport': 'There is no result of the automatic check for this add-on.',
      'adm.review.moreFindings': '+ {n} more findings',
      'adm.review.approve': 'Approve',
      'adm.review.approving': 'Approving …',
      'adm.review.approved': '“{name}” approved',
      'adm.review.approvedError': '“{name}” was approved but could not be started. See the add-on for details.',
      'adm.review.riskyTitle': 'Approve “{name}” anyway?',
      'adm.review.riskyText':
        'The automatic check rates this add-on as risky. Once approved it is active for everyone who uses this browser. Only approve it if you trust the source.',
      'adm.review.unknownText':
        'There is no result of the automatic check for this add-on. Once approved it is active for everyone who uses this browser. Only approve it if you trust the source.',
      'adm.review.riskyOk': 'Approve anyway',
      'adm.review.reject': 'Reject',
      'adm.review.rejectTitle': 'Reject “{name}”?',
      'adm.review.rejectText': 'The add-on is rejected and deleted from the browser. Whoever wants to use it has to upload it again.',
      'adm.review.rejectOk': 'Reject and delete',
      'adm.review.rejected': '“{name}” rejected and deleted',
      'adm.review.gone': 'This add-on is no longer waiting for review.',

      'adm.addons.limitsTitle': 'Good to know',
      'adm.addons.limits':
        'Cubiq Browser understands the WebExtension format that Chrome and Firefox use as well. Supported are mainly content scripts, a background script, popup and options pages and storage. Not every interface is available – so some add-ons only work in part or not at all.',
      'adm.addons.dev': 'Want to write an add-on yourself? The guide is in the Cubiq Browser project:',

      'adm.access.lockTitle': 'Lock now',
      'adm.access.lockDesc': 'Locks the admin area right away, in all windows. To unlock it you need the admin password again.',
      'adm.access.autoTitle': 'Automatic lock',
      'adm.access.autoDesc':
        'After 15 minutes without an admin action the admin area locks by itself. It is also locked when you quit the browser.',
      'adm.access.change': 'Change admin password',
      'adm.access.current': 'Current password',
      'adm.access.new': 'New password',
      'adm.access.repeat': 'Repeat new password',
      'adm.access.submit': 'Change password',
      'adm.access.changed': 'Admin password changed',
      'adm.access.wrong': 'The current password is not correct.',
    },
  });

  // ---------------------------------------------------------------- Zustand und kleine Helfer

  const state = {
    lang: 'de',
    admin: null, // { configured, unlocked } – kommt aus dem Hauptprozess
    settings: null, // öffentliche Einstellungen (ohne Zugangsschlüssel)
    vpn: null, // letzter VPN-Status
    addons: null, // Liste der Add-ons, null = noch nicht geladen
    addonsFailed: false,

    notice: null, // Hinweis über der Anmeldung: { key, ok }
    busy: false, // Einrichten oder Anmelden läuft
    settingUp: false, // solange die Einrichtung läuft, wird die Ansicht nicht gewechselt
    selfLock: false, // gesperrt, weil hier auf „Sperren“ geklickt wurde
    setupError: null, // { key, field }
    loginError: null, // Schlüssel des Fehlertexts
    retryUntil: 0, // Zeitpunkt, ab dem wieder ein Anmeldeversuch erlaubt ist

    tests: new Map(), // Server-ID -> { busy } | Ergebnis von vpn.test
    addBusy: false,
    addError: null, // { code, field }
    partners: null, // Ergebnis von partners.admin
    ptError: null, // Fehlerkennung im Partner-Formular
    ptEdit: null, // Kennung des Partners, der gerade bearbeitet wird
    ptImage: '', // Bild im Formular (data:image/…)
    ptReading: false, // ein Bild wird gerade eingelesen – solange wird nicht gespeichert
    ptToken: 0, // zählt Formular-Wechsel: Ein verspätet fertig gelesenes Bild gehört nicht ins nächste Formular
    share: null, // Ergebnis von vpn.share.state: { directory, hasKey, info, error }
    shareBusy: false,
    shareError: null, // Fehlerkennung beim Freigeben
    shareKeyError: null, // Fehlerkennung beim Schlüssel
    installBusy: false,
    installError: null, // Fehlerkennung oder Fehlertext
    addonBusy: new Set(), // Add-ons, die gerade umgeschaltet werden
    reviewBusy: new Set(), // Add-ons, die gerade freigegeben oder abgelehnt werden
    openReports: new Set(), // freigegebene Add-ons, bei denen „Ergebnis der Prüfung“ aufgeklappt ist
    accessBusy: false,
    accessError: null, // { key, field }
  };

  const MIN_PASSWORD = 8; // dieselbe Regel wie im Hauptprozess ('weak')
  const MAX_CHIPS = 24;
  const MAX_FINDINGS = 40; // so viele Funde zeigt eine Karte höchstens
  const MAX_DIALOG_FINDINGS = 6;
  const VERDICT_ICON = { ok: 'shieldCheck', review: 'search', risky: 'warn', none: 'info' };
  const LEVEL_RANK = { danger: 0, warn: 1, info: 2 };
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const SECTION_ALIAS = { partner: 'partners', werbung: 'partners', server: 'vpn', servers: 'vpn', addon: 'addons', erweiterungen: 'addons', extensions: 'addons', zugang: 'access', passwort: 'access', password: 'access' };
  const ALL_SITES = new Set(['<all_urls>', '*://*/*', 'http://*/*', 'https://*/*', '*://*/', 'http://*/', 'https://*/']);
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const sigs = new Map(); // merkt sich, womit eine Liste zuletzt gezeichnet wurde – spart unnötiges Neuzeichnen

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const t = (key, vars) => I18n.t(state.lang, key, vars);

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

  function showNote(node, text) {
    node.hidden = !text;
    setText(node, text || '');
  }

  function setInvalid(input, invalid) {
    if (invalid) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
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

  // Buchstaben-Kachel statt eines Bildes aus dem Add-on: Farbe aus dem Namen abgeleitet, nichts wird geladen.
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
  function letterTile(name, cls) {
    const text = String(name || '').trim() || '?';
    let h = 0;
    for (const c of text) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    const letter = el('span', { class: 'letter', text: Array.from(text)[0] || '?' });
    letter.style.background = TILE_COLORS[h % TILE_COLORS.length];
    return el('span', { class: cls, 'aria-hidden': 'true' }, letter);
  }

  // Ein Knopf, der kurz gesperrt war, verliert den Fokus – danach bekommt er ihn zurück (nur wenn sonst nichts fokussiert ist).
  function refocus(node) {
    if (node && !node.hidden && (!document.activeElement || document.activeElement === document.body)) node.focus({ preventScroll: true });
  }

  function restoreFocus(container, focusKey) {
    const target = focusKey ? $$('[data-fkey]', container).find((node) => node.dataset.fkey === focusKey) : null;
    (target || container).focus({ preventScroll: true });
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

  function confirmDialog({ title, text, okLabel, items }) {
    return new Promise((resolve) => {
      const dialog = $('#confirm');
      const ok = $('#confirm-ok');
      const cancel = $('#confirm-cancel');
      const list = $('#confirm-list');
      $('#confirm-title').textContent = title;
      $('#confirm-text').textContent = text;
      list.replaceChildren(...(items || []).map((item) => el('li', { text: item })));
      list.hidden = !list.childElementCount;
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

  // ---------------------------------------------------------------- Admin-Zustand: Tür oder Verwaltung

  // Merkmal für „wurde währenddessen gesperrt“ – wer das fängt, zeigt keinen eigenen Fehler mehr.
  class LockedError extends Error {}

  const isAdminRequired = (err) => /admin-required/.test(errText(err));

  // Aufruf einer Admin-Methode. Sagt der Hauptprozess 'admin-required' (z. B. nach der automatischen Sperre),
  // geht es zurück zur Anmeldung.
  async function adminCall(method, ...args) {
    try {
      return await api.call(method, ...args);
    } catch (err) {
      if (!isAdminRequired(err)) throw err;
      lockedOut();
      throw new LockedError('admin-required');
    }
  }

  function lockedOut() {
    if (state.admin && state.admin.unlocked) applyAdmin({ configured: true, unlocked: false });
    refreshAdmin();
  }

  function applyAdmin(next) {
    if (!next || typeof next !== 'object') return;
    if (state.settingUp) return; // der Stand wird am Ende der Einrichtung geholt
    const was = Boolean(state.admin && state.admin.unlocked);
    state.admin = { configured: Boolean(next.configured), unlocked: Boolean(next.unlocked) };
    if (state.admin.unlocked) state.notice = null;
    else if (was) state.notice = state.selfLock ? { key: 'adm.login.lockedNow', ok: true } : { key: 'adm.login.autoLocked' };
    renderView();
  }

  async function fetchAdmin() {
    try {
      const admin = await api.call('admin.state');
      return admin && typeof admin === 'object' ? admin : null;
    } catch {
      return null;
    }
  }

  async function refreshAdmin() {
    const admin = await fetchAdmin();
    if (admin) applyAdmin(admin);
  }

  let shownView = null; // 'setup' | 'login' | 'panel'

  function wantedView() {
    if (!state.admin) return null;
    if (!state.admin.configured) return 'setup';
    return state.admin.unlocked ? 'panel' : 'login';
  }

  function renderView() {
    const view = wantedView();
    $('#gate').hidden = view !== 'setup' && view !== 'login';
    $('#setup-form').hidden = view !== 'setup';
    $('#login-form').hidden = view !== 'login';
    $('#panel').hidden = view !== 'panel';

    if (view !== shownView) {
      shownView = view;
      clearSecrets();
      if (view === 'panel') enterPanel();
      else if (view) {
        renderGate();
        window.scrollTo(0, 0);
        $(view === 'setup' ? '#setup-pass' : '#login-pass').focus({ preventScroll: true });
      }
    }
    renderGate();
    renderPanel();
  }

  // Beim Wechsel der Ansicht bleibt nichts Geheimes in den Feldern stehen (z. B. nach der automatischen Sperre).
  function clearSecrets() {
    for (const form of $$('form')) form.reset();
    for (const input of $$('input[type="text"]')) if (isSecretField(input)) input.type = 'password';
    syncReveal();
    const dialog = $('#confirm');
    if (dialog.open) dialog.close();
    state.shareBusy = false;
    state.ptError = null;
    state.ptEdit = null;
    state.ptImage = '';
    state.ptReading = false;
    state.ptToken++;
    state.shareError = null;
    state.shareKeyError = null;
    state.setupError = null;
    state.loginError = null;
    state.addError = null;
    state.addBusy = false;
    state.accessError = null;
    state.accessBusy = false;
    state.installError = null;
    state.installBusy = false;
    state.addonBusy.clear();
    state.reviewBusy.clear();
    state.tests.clear();
    sigs.clear();
  }

  function isSecretField(input) {
    return $$('[data-reveal]').some((button) => button.dataset.reveal.split(' ').includes(input.id));
  }

  // ---------------------------------------------------------------- Tür: einrichten und anmelden

  function retryLeft() {
    return Math.max(0, Math.ceil((state.retryUntil - Date.now()) / 1000));
  }

  function fmtWait(seconds) {
    if (seconds === 1) return t('adm.login.second');
    if (seconds < 60) return t('adm.login.seconds', { n: seconds });
    return t('adm.login.minutes', { m: Math.floor(seconds / 60), s: String(seconds % 60).padStart(2, '0') });
  }

  let retryTimer = 0;
  function startRetry(seconds) {
    state.retryUntil = Date.now() + seconds * 1000;
    clearInterval(retryTimer);
    retryTimer = setInterval(() => {
      if (retryLeft() > 0) {
        renderGate();
        return;
      }
      clearInterval(retryTimer);
      state.retryUntil = 0;
      if (state.loginError === 'adm.login.locked') state.loginError = null;
      renderGate();
      if (shownView === 'login') refocus($('#login-pass'));
    }, 500);
  }

  function renderGate() {
    if (shownView !== 'setup' && shownView !== 'login') return;
    setText($('#gate-title'), t(shownView === 'setup' ? 'adm.setup.title' : 'adm.login.title'));

    const notice = $('#gate-notice');
    const showNotice = Boolean(state.notice) && shownView === 'login';
    notice.className = showNotice && state.notice.ok ? 'adm-notice is-ok' : 'adm-notice';
    showNote(notice, showNotice ? t(state.notice.key) : '');

    // Einrichten
    showNote($('#setup-error'), state.setupError ? t(state.setupError.key) : '');
    for (const field of ['pass', 'repeat']) setInvalid($(`#setup-${field}`), Boolean(state.setupError && state.setupError.field === field));
    $('#setup-submit').disabled = state.busy;

    // Anmelden
    const left = retryLeft();
    showNote($('#login-error'), state.loginError ? t(state.loginError) : '');
    setInvalid($('#login-pass'), state.loginError === 'adm.login.wrong' || state.loginError === 'adm.err.empty');
    $('#login-wait').hidden = left <= 0;
    setText($('#login-wait-text'), left > 0 ? t('adm.login.retryIn', { time: fmtWait(left) }) : '');
    $('#login-submit').disabled = state.busy || left > 0;
  }

  async function submitSetup() {
    if (state.busy) return;
    const pass = $('#setup-pass').value;
    const repeat = $('#setup-repeat').value;
    const fail = (key, field) => {
      state.setupError = { key, field };
      renderGate();
      $(`#setup-${field}`).focus();
    };
    if (pass.length < MIN_PASSWORD) return fail('adm.err.weak', 'pass');
    if (pass !== repeat) return fail('adm.err.mismatch', 'repeat');

    state.busy = true;
    state.settingUp = true;
    state.setupError = null;
    renderGate();

    let code = '';
    try {
      const res = await api.call('admin.setup', pass);
      if (!res || res.ok === false) code = String((res && res.error) || 'failed');
    } catch (err) {
      code = errText(err) || 'failed';
    }

    if (code) {
      state.busy = false;
      state.settingUp = false;
      if (/exists/.test(code)) {
        state.notice = { key: 'adm.err.exists' };
        await refreshAdmin();
        renderGate();
      } else if (/weak/.test(code)) fail('adm.err.weak', 'pass');
      else fail('adm.failed', 'pass');
      return;
    }

    // Wer gerade eingerichtet hat, soll sich nicht gleich noch einmal anmelden müssen.
    let admin = await fetchAdmin();
    if (admin && !admin.unlocked) {
      try {
        await api.call('admin.unlock', pass);
      } catch {
        /* dann eben über die Anmeldung */
      }
      admin = await fetchAdmin();
    }
    state.busy = false;
    state.settingUp = false;
    toast(t('adm.setup.done'));
    if (!admin) admin = { configured: true, unlocked: false };
    applyAdmin(admin);
    if (!admin.unlocked) {
      state.notice = { key: 'adm.setup.doneLogin', ok: true };
      renderGate();
    }
  }

  async function submitLogin() {
    if (state.busy || retryLeft() > 0) return;
    const input = $('#login-pass');
    const password = input.value;
    if (!password) {
      state.loginError = 'adm.err.empty';
      renderGate();
      input.focus();
      return;
    }

    state.busy = true;
    state.loginError = null;
    renderGate();
    let res;
    try {
      res = await api.call('admin.unlock', password);
    } catch (err) {
      res = { ok: false, error: errText(err) };
    }
    state.busy = false;

    if (res && res.ok) {
      input.value = '';
      toast(t('adm.unlockedToast'));
      const admin = await fetchAdmin();
      applyAdmin(admin || { configured: true, unlocked: true });
      return;
    }

    const code = String((res && res.error) || '');
    const wait = Math.max(0, Math.ceil(Number(res && res.retryInSeconds) || 0));
    state.loginError = code === 'locked' ? 'adm.login.locked' : code === 'wrong' ? 'adm.login.wrong' : 'adm.failed';
    state.notice = null;
    if (wait > 0) startRetry(wait);
    else if (code === 'locked') startRetry(30); // ohne Angabe: kurz warten lassen statt sofort wieder zu fragen
    input.value = '';
    renderGate();
    input.focus();
    if (code !== 'locked' && code !== 'wrong') refreshAdmin(); // z. B. inzwischen in einem anderen Fenster entsperrt
  }

  async function lockNow() {
    state.selfLock = true;
    try {
      const res = await api.call('admin.lock');
      if (res && typeof res.unlocked === 'boolean') applyAdmin(res);
      else await refreshAdmin();
    } catch (err) {
      if (isAdminRequired(err)) lockedOut();
      else toast(t('adm.failed'), true);
    }
    state.selfLock = false;
  }

  // ---------------------------------------------------------------- Verwaltung: Laden und Zeichnen

  function enterPanel() {
    loadPanelData();
    loadShare();
    loadPartners();
    requestAnimationFrame(() => {
      const wanted = hashTarget();
      if (wanted && goTo(wanted, { smooth: false })) return;
      window.scrollTo(0, 0);
      updateActive();
      $('#h-vpn').focus({ preventScroll: true });
    });
  }

  async function loadPanelData() {
    const [vpn, list, settings] = await Promise.allSettled([api.call('vpn.status'), api.call('addons.list'), api.call('settings.get')]);
    if (vpn.status === 'fulfilled') state.vpn = vpn.value;
    if (list.status === 'fulfilled' && Array.isArray(list.value)) {
      state.addons = list.value;
      state.addonsFailed = false;
    } else if (!state.addons) state.addonsFailed = true;
    if (settings.status === 'fulfilled') applySettings(settings.value);
    else renderPanel();
  }

  async function refreshSettings() {
    try {
      applySettings(await api.call('settings.get'));
    } catch {
      renderPanel();
    }
  }

  function applySettings(next) {
    if (!next || typeof next !== 'object') return;
    const first = !state.settings;
    const langBefore = state.lang;
    state.settings = next;
    state.lang = next.language === 'en' ? 'en' : 'de';
    if (first || langBefore !== state.lang) applyLanguage();
    renderGate();
    renderPanel();
  }

  function applyLanguage() {
    document.documentElement.lang = state.lang;
    I18n.apply(document, state.lang);
    document.title = t('page.admin');
    sigs.clear();
    syncReveal();
  }

  function renderPanel() {
    if (shownView !== 'panel') return;
    renderServers();
    renderAddForm();
    renderShare();
    renderPartners();
    renderInstall();
    renderAddons();
    renderAccess();
  }

  // ---------------------------------------------------------------- VPN-Server

  function servers() {
    const list = state.settings && state.settings.vpnServers;
    return Array.isArray(list) ? list : [];
  }

  // Übersetzt die Fehlerkennungen aus dem Hauptprozess in verständliche Sätze.
  function explainVpnError(code) {
    const c = String(code || '');
    if (/bad-token/.test(c)) return t('adm.vpn.err.badToken');
    if (/insecure/.test(c)) return t('adm.vpn.err.insecure');
    if (/bad-url|Invalid URL/i.test(c)) return t('adm.vpn.err.badUrl');
    if (c === 'auth') return t('adm.vpn.err.auth');
    if (c === 'no-server') return t('adm.vpn.err.noServer');
    if (c === 'closed') return t('adm.vpn.err.closed');
    if (/ENOTFOUND|EAI_AGAIN|EAI_NODATA/.test(c)) return t('adm.vpn.err.notFound');
    if (/ECONNREFUSED|ECONNRESET|EHOSTUNREACH|ENETUNREACH|EHOSTDOWN|EPIPE/.test(c)) return t('adm.vpn.err.refused');
    if (/ETIMEDOUT|timed out|timeout|Zeitüberschreitung/i.test(c)) return t('adm.vpn.err.timeout');
    if (/CERT|certificate|self.signed|SSL|TLS/i.test(c)) return t('adm.vpn.err.cert');
    const http = c.match(/^http-(\d{3})$/);
    if (http) return t('adm.vpn.err.http', { code: http[1] });
    return t('adm.vpn.err.other', { detail: c.slice(0, 120) || '?' });
  }

  // Über welchen Server läuft das VPN gerade? (null, wenn es aus oder nicht verbunden ist)
  function connectedServerId() {
    const s = state.settings || {};
    const v = state.vpn || {};
    if (!s.vpnEnabled || v.state !== 'connected') return null;
    return (v.server && v.server.id) || s.vpnServer || null;
  }

  function renderServers() {
    const s = state.settings || {};
    const list = servers();
    const ul = $('#vpn-servers');
    $('#vpn-empty').hidden = list.length > 0 || !state.settings;
    ul.hidden = list.length === 0;

    const connected = connectedServerId();
    const sig = JSON.stringify([list, s.vpnServer, connected, Array.from(state.tests)]);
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
      if (isSelected) title.append(el('span', { class: 'badge badge-primary', text: t('adm.vpn.selected') }));
      if (connected != null && server.id === connected) title.append(el('span', { class: 'badge badge-live', text: t('vpn.connected') }));

      const meta = [hostOfServer(server.url), server.location && decodeSafe(String(server.location))].filter(Boolean).map(String);
      if (server.shared) {
        title.append(el('span', { class: 'badge badge-plain', text: t('adm.share.badge') }));
        meta.push(t('adm.share.self'));
      } else if (!server.hasToken) meta.push(t('adm.vpn.noToken'));

      const action = (what, label, iconName, cls) =>
        el(
          'button',
          { class: `btn btn-sm ${cls || ''}`.trim(), type: 'button', 'aria-disabled': busy ? 'true' : null, dataset: { server: id, action: what, fkey: `${what}:${id}` } },
          icon(iconName, 'icon-sm'),
          el('span', { text: label }),
        );
      const actions = el(
        'div',
        { class: 'server-actions' },
        action('test', busy ? t('adm.vpn.testing') : t('adm.vpn.test'), 'bolt'),
        server.shared ? null : action('remove', t('adm.vpn.remove'), 'trash', 'btn-ghost'),
      );

      const item = el(
        'li',
        { class: isSelected ? 'is-selected' : '' },
        el('span', { class: 'server-icon', 'aria-hidden': 'true' }, icon('server')),
        el('div', { class: 'server-text' }, title, el('div', { class: 'server-meta', text: meta.join(' · ') })),
        actions,
      );

      if (test && !test.busy) {
        const text = test.ok ? t('adm.vpn.testOk', { ms: Number(test.latency) || 0 }) : explainVpnError(test.error);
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

    if (what === 'test') {
      state.tests.set(id, { busy: true });
      renderServers();
      let res;
      try {
        res = await api.call('vpn.test', server.id);
      } catch (err) {
        res = { ok: false, error: errText(err) };
      }
      if (shownView !== 'panel') return;
      state.tests.set(id, { ok: Boolean(res && res.ok), latency: res && res.latency, error: res && res.error });
      renderServers();
      return;
    }

    if (what === 'remove') {
      const active = Boolean(state.settings.vpnEnabled) && state.settings.vpnServer === server.id;
      const confirmed = await confirmDialog({
        title: t('adm.vpn.removeTitle', { name }),
        text: t('adm.vpn.removeText') + (active ? ` ${t('adm.vpn.removeActive')}` : ''),
        okLabel: t('adm.vpn.remove'),
      });
      if (!confirmed || shownView !== 'panel') return;
      try {
        const next = await adminCall('vpn.remove', server.id);
        state.tests.delete(id);
        if (next && typeof next === 'object' && Array.isArray(next.vpnServers)) applySettings(next);
        else await refreshSettings();
        toast(t('adm.vpn.removed'));
      } catch (err) {
        if (err instanceof LockedError) return;
        toast(t('adm.failed'), true);
        await refreshSettings();
      }
      if (!$('#vpn-servers').contains(document.activeElement)) {
        (servers().length ? $('#vpn-servers') : $('#vpn-url')).focus({ preventScroll: true });
      }
    }
  }

  // ---- Server hinzufügen

  function renderAddForm() {
    showNote($('#vpn-form-error'), state.addError ? explainVpnError(state.addError.code) : '');
    for (const field of ['url', 'token']) setInvalid($(`#vpn-${field}`), Boolean(state.addError && state.addError.field === field));
    $('#vpn-add').disabled = state.addBusy;
    $('#vpn-form-busy').hidden = !state.addBusy;
  }

  function addErrorField(code) {
    const c = String(code || '');
    if (/bad-token/.test(c) || c === 'auth') return 'token';
    return 'url';
  }

  async function addServer() {
    if (state.addBusy) return;
    const name = $('#vpn-name').value.trim();
    const url = $('#vpn-url').value.trim();
    const token = $('#vpn-token').value.trim();

    const fail = (code) => {
      state.addError = { code, field: addErrorField(code) };
      renderAddForm();
      $(`#vpn-${state.addError.field}`).focus();
    };
    if (!url) return fail('bad-url');
    if (token.length < 16) return fail('bad-token'); // dieselbe Regel wie im Hauptprozess

    state.addBusy = true;
    state.addError = null;
    renderAddForm();
    let res;
    try {
      res = await adminCall('vpn.add', { name, url, token });
    } catch (err) {
      if (err instanceof LockedError) return;
      res = { ok: false, error: errText(err) };
    }
    if (shownView !== 'panel') return;
    state.addBusy = false;

    if (res && res.ok) {
      $('#vpn-form').reset();
      $('#vpn-token').type = 'password';
      syncReveal();
      renderAddForm();
      toast(t('adm.vpn.added', { ms: Number(res.latency) || 0 }));
      await refreshSettings();
      refocus($('#vpn-servers'));
      return;
    }
    fail((res && res.error) || 'unknown');
  }

  // ---- Für alle Nutzer: Server-Verzeichnis

  function explainShareError(code) {
    const c = String(code || '');
    if (c === 'auth' || c === 'no-key') return t('adm.share.err.auth');
    if (c === 'locked') return t('adm.share.err.locked');
    if (c === 'not-public') return t('adm.share.err.notPublic');
    if (c === 'not-cubiq' || /^http-404$/.test(c)) return t('adm.share.err.notCubiq');
    if (c === 'no-directory') return t('adm.share.err.noDirectory');
    if (c === 'full') return t('adm.share.err.full');
    return explainVpnError(c);
  }

  async function loadShare() {
    try {
      state.share = await adminCall('vpn.share.state');
    } catch (err) {
      if (err instanceof LockedError) return;
      state.share = null;
    }
    if (shownView === 'panel') renderShare();
  }

  function renderShare() {
    const share = state.share;
    const status = $('#share-status');
    const ul = $('#share-servers');
    const directory = share && share.directory ? share.directory.replace(/^https?:\/\//, '') : '';
    const connected = Boolean(share && share.hasKey && share.info);
    $('#share-key-form').hidden = !share || !share.directory || connected;
    $('#share-form').hidden = !connected;
    $('#share-key-clear').hidden = !(share && share.hasKey);
    $('#share-add').disabled = state.shareBusy;
    $('#share-form-busy').hidden = !state.shareBusy;
    showNote($('#share-form-error'), state.shareError ? explainShareError(state.shareError) : '');
    showNote($('#share-key-error'), state.shareKeyError ? explainShareError(state.shareKeyError) : '');

    let text = '';
    if (!share) text = '';
    else if (!share.directory) text = t('adm.share.none');
    else if (!share.hasKey) text = t('adm.share.needKey', { directory });
    else if (share.info) text = t('adm.share.connected', { directory, devices: share.info.devices, clients: share.info.clients });
    else text = share.error === 'auth' ? t('adm.share.badKey') : t('adm.share.unreachable', { directory });
    setText(status, text);

    const list = connected ? share.info.servers : [];
    const sig = JSON.stringify([list, connected]);
    if (sigs.get('share') === sig) return;
    sigs.set('share', sig);
    ul.replaceChildren();
    ul.hidden = !connected;
    if (connected && !list.length) ul.append(el('li', {}, el('div', { class: 'server-text' }, el('div', { class: 'server-meta', text: t('adm.share.empty') }))));
    for (const server of list) {
      const name = String(server.name || hostOfServer(server.url));
      const meta = [hostOfServer(server.url), server.location && String(server.location)].filter(Boolean).join(' · ');
      ul.append(
        el(
          'li',
          {},
          el('span', { class: 'server-icon', 'aria-hidden': 'true' }, icon('server')),
          el('div', { class: 'server-text' }, el('div', { class: 'server-name' }, el('span', { text: name }), el('span', { class: 'badge badge-plain', text: t('adm.share.badge') })), el('div', { class: 'server-meta', text: meta })),
          el('div', { class: 'server-actions' }, el('button', { class: 'btn btn-sm btn-ghost', type: 'button', dataset: { shareRemove: server.url, name } }, icon('trash', 'icon-sm'), el('span', { text: t('adm.share.remove') }))),
        ),
      );
    }
  }

  async function saveShareKey() {
    const key = $('#share-key').value.trim();
    if (!key) {
      $('#share-key').focus();
      return;
    }
    state.shareKeyError = null;
    let res;
    try {
      res = await adminCall('vpn.share.setKey', key);
    } catch (err) {
      if (err instanceof LockedError) return;
      res = { ok: false, error: errText(err) };
    }
    if (shownView !== 'panel') return;
    if (res && res.ok) {
      $('#share-key-form').reset();
      syncReveal();
      toast(t('adm.share.keySaved'));
      await Promise.all([loadShare(), loadPartners()]);
      return;
    }
    state.shareKeyError = (res && res.error) || 'unknown';
    renderShare();
    $('#share-key').focus();
  }

  async function clearShareKey() {
    try {
      await adminCall('vpn.share.setKey', '');
    } catch (err) {
      if (err instanceof LockedError) return;
    }
    toast(t('adm.share.keyCleared'));
    await Promise.all([loadShare(), loadPartners()]);
  }

  async function shareServer() {
    if (state.shareBusy) return;
    const url = $('#share-url').value.trim();
    const name = $('#share-name').value.trim();
    if (!url) {
      state.shareError = 'bad-url';
      renderShare();
      $('#share-url').focus();
      return;
    }
    state.shareBusy = true;
    state.shareError = null;
    renderShare();
    let res;
    try {
      res = await adminCall('vpn.share.add', { url, name });
    } catch (err) {
      if (err instanceof LockedError) return;
      res = { ok: false, error: errText(err) };
    }
    if (shownView !== 'panel') return;
    state.shareBusy = false;
    if (res && res.ok) {
      $('#share-form').reset();
      toast(t('adm.share.added'));
      await Promise.all([loadShare(), refreshSettings()]);
      return;
    }
    state.shareError = (res && res.error) || 'unknown';
    renderShare();
    $('#share-url').focus();
  }

  async function unshareServer(url, name) {
    const confirmed = await confirmDialog({ title: t('adm.share.removeTitle', { name }), text: t('adm.share.removeText'), okLabel: t('adm.share.remove') });
    if (!confirmed || shownView !== 'panel') return;
    let res;
    try {
      res = await adminCall('vpn.share.remove', url);
    } catch (err) {
      if (err instanceof LockedError) return;
      res = { ok: false };
    }
    toast(res && res.ok ? t('adm.share.removed') : t('adm.failed'), !(res && res.ok));
    await Promise.all([loadShare(), refreshSettings()]);
  }

  // ---------------------------------------------------------------- Partner

  const PT_IMAGE = /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/;
  const PT_MAX_IMAGE = 150000;

  async function loadPartners() {
    try {
      state.partners = await adminCall('partners.admin');
    } catch (err) {
      if (err instanceof LockedError) return;
      state.partners = null;
    }
    if (shownView === 'panel') renderPartners();
  }

  function explainPartnerError(code) {
    const c = String(code || '');
    if (c === 'bad-name') return t('adm.pt.err.name');
    if (c === 'bad-url') return t('adm.pt.err.url');
    if (c === 'bad-image') return t('adm.pt.err.image');
    if (c === 'full') return t('adm.pt.err.full', { max: (state.partners && state.partners.max) || 12 });
    return t('adm.failed');
  }

  function renderPartners() {
    const data = state.partners;
    const list = data && Array.isArray(data.partners) ? data.partners : [];
    const ul = $('#pt-list');
    $('#pt-empty').hidden = !data || list.length > 0;
    ul.hidden = list.length === 0;

    // Stand der Veröffentlichung
    let status = '';
    if (data) {
      if (!data.directory) status = list.length ? t('adm.pt.st.local') : '';
      else if (!data.hasKey) status = data.edited ? t('adm.pt.st.needKey') : '';
      else if (!data.published) status = t('adm.pt.st.changed');
      else if (list.length) status = t('adm.pt.st.live');
    }
    setText($('#pt-status'), status);
    $('#pt-publish').hidden = !(data && data.directory && data.hasKey && !data.published);
    // Verwerfen gibt es nur, wenn dahinter ein veröffentlichter Stand steht, zu dem man zurückkehrt.
    $('#pt-discard').hidden = !(data && data.edited && !data.published && data.hasPublished);
    $('#pt-save').disabled = state.ptReading;
    if (data && document.activeElement !== $('#pt-hours')) $('#pt-hours').value = String(data.popupEveryHours || 24);

    // Formular
    setText($('#h-pt-form'), t(state.ptEdit ? 'adm.pt.edit' : 'adm.pt.add'));
    $('#pt-cancel').hidden = !state.ptEdit;
    showNote($('#pt-form-error'), state.ptError ? explainPartnerError(state.ptError) : '');
    const preview = $('#pt-preview');
    preview.hidden = !state.ptImage;
    if (state.ptImage && preview.src !== state.ptImage) preview.src = state.ptImage;
    $('#pt-image-clear').hidden = !state.ptImage;

    const sig = JSON.stringify([list.map((p) => [p.id, p.name, p.text, p.url, p.image.length, p.places, p.active]), state.lang]);
    if (sigs.get('partners') === sig) return;
    sigs.set('partners', sig);
    ul.replaceChildren();
    for (const p of list) {
      const title = el('div', { class: 'server-name' }, el('span', { text: p.name }));
      if (!p.active) title.append(el('span', { class: 'badge badge-plain', text: t('adm.pt.inactive') }));
      const places = [p.places.tile && t('adm.pt.placeTile'), p.places.banner && t('adm.pt.placeBanner'), p.places.popup && t('adm.pt.placePopup')].filter(Boolean);
      const meta = [hostOfServer(p.url), places.join(', '), p.text].filter(Boolean).join(' · ');
      const picture = PT_IMAGE.test(p.image) ? el('img', { class: 'pt-thumb', src: p.image, alt: '' }) : el('span', { class: 'server-icon', 'aria-hidden': 'true' }, icon('megaphone'));
      ul.append(
        el(
          'li',
          {},
          picture,
          el('div', { class: 'server-text' }, title, el('div', { class: 'server-meta', text: meta })),
          el(
            'div',
            { class: 'server-actions' },
            el('button', { class: 'btn btn-sm', type: 'button', dataset: { ptEdit: p.id } }, icon('settings', 'icon-sm'), el('span', { text: t('adm.pt.editBtn') })),
            el('button', { class: 'btn btn-sm btn-ghost', type: 'button', dataset: { ptRemove: p.id } }, icon('trash', 'icon-sm'), el('span', { text: t('adm.pt.remove') })),
          ),
        ),
      );
    }
  }

  function resetPartnerForm() {
    state.ptToken++;
    state.ptReading = false;
    $('#pt-form').reset();
    state.ptEdit = null;
    state.ptImage = '';
    state.ptError = null;
    renderPartners();
  }

  function editPartner(id) {
    const p = state.partners && state.partners.partners.find((x) => x.id === id);
    if (!p) return;
    state.ptToken++;
    state.ptReading = false;
    state.ptEdit = p.id;
    state.ptImage = p.image || '';
    state.ptError = null;
    $('#pt-name').value = p.name;
    $('#pt-text').value = p.text || '';
    $('#pt-url').value = p.url;
    $('#pt-image').value = '';
    $('#pt-place-tile').checked = Boolean(p.places.tile);
    $('#pt-place-banner').checked = Boolean(p.places.banner);
    $('#pt-place-popup').checked = Boolean(p.places.popup);
    $('#pt-active').checked = Boolean(p.active);
    renderPartners();
    $('#h-pt-form').scrollIntoView({ block: 'start', behavior: 'smooth' });
    $('#pt-name').focus({ preventScroll: true });
  }

  // Bild einlesen und – wenn nötig – so weit verkleinern, dass es in die Liste passt.
  function readPartnerImage(file) {
    return new Promise((resolve, reject) => {
      if (!file || !/^image\/(png|jpeg|webp|gif)$/.test(file.type)) return reject(new Error('bad-image'));
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('bad-image'));
      reader.onload = () => {
        const original = String(reader.result || '');
        const img = new Image();
        img.onerror = () => reject(new Error('bad-image'));
        img.onload = () => {
          const fits = original.length <= PT_MAX_IMAGE && img.naturalWidth <= 800 && img.naturalHeight <= 800 && PT_IMAGE.test(original);
          if (fits) return resolve(original);
          for (const [side, quality] of [[640, 0.86], [640, 0.72], [480, 0.7], [360, 0.62], [240, 0.55]]) {
            const scale = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight));
            const canvas = document.createElement('canvas');
            canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
            canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
            canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
            const out = canvas.toDataURL('image/webp', quality);
            if (out.length <= PT_MAX_IMAGE && PT_IMAGE.test(out)) return resolve(out);
          }
          return reject(new Error('bad-image'));
        };
        img.src = original;
      };
      reader.readAsDataURL(file);
    });
  }

  async function savePartner() {
    if (state.ptReading) return undefined;
    const partner = {
      id: state.ptEdit || undefined,
      name: $('#pt-name').value.trim(),
      text: $('#pt-text').value.trim(),
      url: $('#pt-url').value.trim(),
      image: state.ptImage,
      places: { tile: $('#pt-place-tile').checked, banner: $('#pt-place-banner').checked, popup: $('#pt-place-popup').checked },
      active: $('#pt-active').checked,
    };
    const fail = (code, field) => {
      state.ptError = code;
      renderPartners();
      if (field) $(field).focus();
    };
    if (!partner.name) return fail('bad-name', '#pt-name');
    if (!/^https:\/\/[^\s/]+\.[^\s]+/i.test(partner.url)) return fail('bad-url', '#pt-url');
    try {
      state.partners = await adminCall('partners.save', partner);
    } catch (err) {
      if (err instanceof LockedError) return undefined;
      const code = errText(err);
      return fail(code, code === 'bad-url' ? '#pt-url' : code === 'bad-name' ? '#pt-name' : null);
    }
    toast(t('adm.pt.saved'));
    resetPartnerForm();
    return undefined;
  }

  async function removePartner(id) {
    const p = state.partners && state.partners.partners.find((x) => x.id === id);
    if (!p) return;
    const confirmed = await confirmDialog({ title: t('adm.pt.removeTitle', { name: p.name }), text: t('adm.pt.removeText'), okLabel: t('adm.pt.remove') });
    if (!confirmed || shownView !== 'panel') return;
    try {
      state.partners = await adminCall('partners.remove', id);
      if (state.ptEdit === id) resetPartnerForm();
      toast(t('adm.pt.removed'));
    } catch (err) {
      if (err instanceof LockedError) return;
      toast(t('adm.failed'), true);
    }
    renderPartners();
  }

  async function publishPartners() {
    let res;
    try {
      res = await adminCall('partners.publish');
    } catch (err) {
      if (err instanceof LockedError) return;
      res = { ok: false, error: errText(err) };
    }
    if (res && res.ok) {
      toast(t('adm.pt.published'));
      await loadPartners();
      return;
    }
    toast(t('adm.pt.err.publish', { detail: explainShareError(res && res.error) }), true);
  }

  async function discardPartners() {
    const confirmed = await confirmDialog({ title: t('adm.pt.discardTitle'), text: t('adm.pt.discardText'), okLabel: t('adm.pt.discard') });
    if (!confirmed || shownView !== 'panel') return;
    try {
      await adminCall('partners.discard');
      toast(t('adm.pt.discarded'));
    } catch (err) {
      if (err instanceof LockedError) return;
    }
    resetPartnerForm();
    await loadPartners();
  }

  async function savePartnerOptions() {
    try {
      state.partners = await adminCall('partners.options', { popupEveryHours: Number($('#pt-hours').value) });
      toast(t('adm.pt.hoursSaved'));
    } catch (err) {
      if (err instanceof LockedError) return;
      toast(t('adm.failed'), true);
    }
    $('#pt-hours').blur();
    renderPartners();
  }

  // ---- Befehl aus der Anleitung kopieren

  async function copyCommand() {
    const source = $('#guide-cmd');
    let ok = false;
    try {
      await navigator.clipboard.writeText(source.textContent);
      ok = true;
    } catch {
      // Ohne Erlaubnis für die Zwischenablage: Text markieren und auf dem klassischen Weg kopieren.
      try {
        const range = document.createRange();
        range.selectNodeContents(source);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        ok = document.execCommand('copy');
      } catch {
        ok = false;
      }
    }
    toast(ok ? t('adm.copied') : t('adm.copyFailed'), !ok);
  }

  // ---------------------------------------------------------------- Add-ons

  function addons() {
    return Array.isArray(state.addons) ? state.addons.filter((a) => a && typeof a === 'object' && a.id != null) : [];
  }

  function addonName(addon) {
    return String((addon && (addon.name || addon.id)) || '?').slice(0, 120);
  }

  const strings = (value) => (Array.isArray(value) ? value.filter((x) => typeof x === 'string' && x) : []);

  function renderInstall() {
    for (const button of $$('[data-install]')) button.disabled = state.installBusy;
    $('#addon-busy').hidden = !state.installBusy;
    let message = '';
    if (state.installError) {
      message =
        state.installError === 'invalid' ? t('adm.addons.err.invalid') : t('adm.addons.err.other', { detail: String(state.installError).slice(0, 200) });
    }
    showNote($('#addon-error'), message);
  }

  // Etiketten für Berechtigungen. „Alle Webseiten“ fällt in Bernstein auf, lange Listen werden gekürzt.
  function chipList(items) {
    const list = el('ul', { class: 'chips' });
    const seen = new Set();
    let allSites = false;
    const names = [];
    for (const item of items) {
      if (ALL_SITES.has(item)) allSites = true;
      else if (!seen.has(item)) {
        seen.add(item);
        names.push(item);
      }
    }
    if (allSites) list.append(el('li', { class: 'chip chip-warn', text: t('adm.addons.allSites') }));
    for (const name of names.slice(0, MAX_CHIPS)) list.append(el('li', { class: 'chip', text: name.slice(0, 120) }));
    if (names.length > MAX_CHIPS) list.append(el('li', { class: 'chip chip-more', text: t('adm.addons.more', { n: names.length - MAX_CHIPS }) }));
    return list;
  }

  function addonCard(addon) {
    const id = String(addon.id);
    const name = addonName(addon);
    const enabled = Boolean(addon.enabled);
    const error = addon.error ? String(addon.error).slice(0, 400) : '';
    const usable = enabled && !error;

    const title = el('div', { class: 'addon-name' }, el('span', { text: name }));
    if (addon.version) title.append(el('span', { class: 'badge badge-plain', text: t('adm.addons.version', { v: String(addon.version).slice(0, 40) }) }));
    if (error) title.append(el('span', { class: 'badge badge-danger', text: t('adm.addons.broken') }));
    else if (enabled) title.append(el('span', { class: 'badge badge-live', text: t('adm.addons.active') }));
    else title.append(el('span', { class: 'badge badge-plain', text: t('adm.addons.off') }));

    const description = String(addon.description || '').trim().slice(0, 600);
    const text = el(
      'div',
      { class: 'addon-text' },
      title,
      el('p', { class: description ? 'addon-desc' : 'addon-desc is-none', text: description || t('adm.addons.noDesc') }),
    );

    const toggle = el('input', { type: 'checkbox', 'aria-label': t('adm.addons.toggle', { name }), dataset: { addon: id, fkey: `toggle:${id}` } });
    toggle.checked = enabled;
    const card = el(
      'li',
      { class: `addon ${enabled ? 'is-on' : 'is-off'}${error ? ' has-error' : ''}`, dataset: { id } },
      el('div', { class: 'addon-top' }, letterTile(name, 'addon-tile'), text, el('label', { class: 'switch' }, toggle, el('span'))),
    );

    if (error) card.append(el('p', { class: 'row-note error', text: t('adm.addons.loadError', { error }) }));

    const permissions = strings(addon.permissions);
    const hosts = strings(addon.hostPermissions);
    // Manche Add-ons (Manifest 2) führen Seitenmuster unter den normalen Berechtigungen – die gehören zu den Seiten.
    const isPattern = (p) => ALL_SITES.has(p) || p.includes('://');
    const apiPerms = permissions.filter((p) => !isPattern(p));
    const sitePerms = [...permissions.filter(isPattern), ...hosts];
    if (!apiPerms.length && !sitePerms.length) card.append(el('p', { class: 'row-note', text: t('adm.addons.noPerms') }));
    if (apiPerms.length) card.append(el('div', { class: 'addon-perms' }, el('span', { class: 'addon-perms-label', text: t('adm.addons.perms') }), chipList(apiPerms)));
    if (sitePerms.length) card.append(el('div', { class: 'addon-perms' }, el('span', { class: 'addon-perms-label', text: t('adm.addons.hosts') }), chipList(sitePerms)));

    const action = (what, label, iconName, cls) =>
      el(
        'button',
        { class: `btn btn-sm ${cls || ''}`.trim(), type: 'button', dataset: { addon: id, action: what, fkey: `${what}:${id}` } },
        icon(iconName, 'icon-sm'),
        el('span', { text: label }),
      );
    const actions = el('div', { class: 'addon-actions' });
    if (usable && addon.hasPopup) actions.append(action('popup', t('adm.addons.popup'), 'external'));
    if (usable && addon.hasOptions) actions.append(action('options', t('adm.addons.options'), 'settings'));
    actions.append(action('remove', t('adm.addons.remove'), 'trash', 'btn-ghost addon-remove'));
    card.append(actions);
    return card;
  }

  // ---- Zur Prüfung: hochgeladene Add-ons, die auf die Freigabe warten

  const pendingAddons = () => addons().filter((a) => a.status === 'pending').sort((a, b) => (b.added || 0) - (a.added || 0));

  function findingText(finding) {
    const key = `chk.${finding.code}`;
    const text = I18n.t(state.lang, key, { detail: String(finding.detail || '').slice(0, 200) });
    return text === key ? String(finding.code) : text;
  }

  function reviewCard(addon) {
    const id = String(addon.id);
    const name = addonName(addon);
    const report = addon.report && typeof addon.report === 'object' ? addon.report : null;
    const verdict = report && ['ok', 'review', 'risky'].includes(report.verdict) ? report.verdict : 'none';
    const badgeClass = { ok: 'badge-live', review: 'badge-caution', risky: 'badge-danger', none: 'badge-plain' }[verdict];

    const title = el('div', { class: 'addon-name' }, el('span', { text: name }));
    if (addon.version) title.append(el('span', { class: 'badge badge-plain', text: t('adm.addons.version', { v: String(addon.version).slice(0, 40) }) }));
    title.append(el('span', { class: `badge ${badgeClass}`, text: t(`adm.review.verdict.${verdict}`) }));
    const description = String(addon.description || '').trim().slice(0, 600);
    const text = el('div', { class: 'addon-text' }, title, el('p', { class: description ? 'addon-desc' : 'addon-desc is-none', text: description || t('adm.addons.noDesc') }));
    const facts = [];
    if (addon.added) facts.push(t('adm.review.uploaded', { date: new Date(addon.added).toLocaleString(state.lang === 'en' ? 'en-GB' : 'de-DE', { dateStyle: 'medium', timeStyle: 'short' }) }));
    if (report && report.files) facts.push(t(report.files === 1 ? 'adm.review.file' : 'adm.review.files', { n: report.files }));
    if (report && report.bytes) facts.push(`${(report.bytes / 1024).toFixed(report.bytes < 102400 ? 1 : 0)} KB`);
    if (facts.length) text.append(el('p', { class: 'adm-review-facts', text: facts.join(' · ') }));

    const card = el('li', { class: `addon adm-review is-${verdict}`, dataset: { id } }, el('div', { class: 'addon-top' }, letterTile(name, 'addon-tile'), text));

    // Ergebnis der automatischen Prüfung
    const findings = report && Array.isArray(report.findings) ? report.findings.filter((f) => f && typeof f === 'object') : [];
    const box = el('div', { class: 'adm-findings' }, el('span', { class: 'addon-perms-label', text: t('adm.review.auto') }));
    if (!report) box.append(el('p', { class: 'row-note', text: t('adm.review.noReport') }));
    else if (!findings.length) box.append(el('p', { class: 'row-note', text: t('adm.review.noFindings') }));
    else {
      const ul = el('ul', { class: 'adm-finding-list' });
      for (const finding of findings.slice(0, 12)) {
        const level = ['info', 'warn', 'danger'].includes(finding.level) ? finding.level : 'info';
        ul.append(el('li', { class: 'adm-finding' }, el('span', { class: `adm-level is-${level}`, text: t(`adm.review.level.${level}`) }), el('span', { text: findingText(finding) })));
      }
      if (findings.length > 12) ul.append(el('li', { class: 'adm-finding', text: t('adm.review.moreFindings', { n: findings.length - 12 }) }));
      box.append(ul);
    }
    card.append(box);

    const permissions = strings(addon.permissions);
    const hosts = strings(addon.hostPermissions);
    const isPattern = (p) => ALL_SITES.has(p) || p.includes('://');
    const apiPerms = permissions.filter((p) => !isPattern(p));
    const sitePerms = [...permissions.filter(isPattern), ...hosts];
    if (apiPerms.length) card.append(el('div', { class: 'addon-perms' }, el('span', { class: 'addon-perms-label', text: t('adm.addons.perms') }), chipList(apiPerms)));
    if (sitePerms.length) card.append(el('div', { class: 'addon-perms' }, el('span', { class: 'addon-perms-label', text: t('adm.addons.hosts') }), chipList(sitePerms)));

    const action = (what, label, iconName, cls) =>
      el('button', { class: `btn btn-sm ${cls || ''}`.trim(), type: 'button', dataset: { addon: id, action: what, fkey: `${what}:${id}` } }, icon(iconName, 'icon-sm'), el('span', { text: label }));
    card.append(el('div', { class: 'addon-actions' }, action('approve', t('adm.review.approve'), 'check', 'btn-primary'), action('reject', t('adm.review.reject'), 'trash', 'btn-ghost addon-remove')));
    return card;
  }

  function renderReview() {
    const list = pendingAddons();
    const ul = $('#review-list');
    for (const id of ['#review-count', '#nav-review']) {
      const badge = $(id);
      if (!badge) continue;
      badge.hidden = list.length === 0;
      badge.textContent = String(list.length);
    }
    $('#review-lead').hidden = list.length === 0;
    $('#review-empty').hidden = list.length > 0 || state.addons === null;
    ul.hidden = list.length === 0;
    const sig = JSON.stringify([state.lang, list]);
    if (sigs.get('review') === sig) return;
    sigs.set('review', sig);
    ul.replaceChildren(...list.map(reviewCard));
  }

  function renderAddons() {
    renderReview();
    const list = addons().filter((a) => a.status !== 'pending');
    const ul = $('#addon-list');
    const empty = $('#addon-empty');
    ul.hidden = list.length === 0;
    empty.hidden = list.length > 0 || (state.addons === null && !state.addonsFailed);
    setText(empty, state.addons === null && state.addonsFailed ? t('adm.addons.loadFailed') : t('adm.addons.empty'));

    const sig = JSON.stringify(list);
    if (sigs.get('addons') === sig) return;
    sigs.set('addons', sig);

    const focused = ul.contains(document.activeElement) ? document.activeElement : null;
    const focusKey = focused ? focused.dataset.fkey : null;
    ul.replaceChildren(...list.map(addonCard));
    if (focused) restoreFocus(ul, focusKey);
  }

  async function refreshAddons() {
    try {
      const list = await api.call('addons.list');
      if (Array.isArray(list)) {
        state.addons = list;
        state.addonsFailed = false;
      }
    } catch {
      /* bleibt beim alten Stand */
    }
    renderAddons();
  }

  async function installAddon(method, button) {
    if (state.installBusy) return;
    state.installBusy = true;
    state.installError = null;
    renderInstall();
    let res;
    try {
      res = await adminCall(method);
    } catch (err) {
      if (err instanceof LockedError) return;
      res = { ok: false, error: errText(err) };
    }
    if (shownView !== 'panel') return;
    state.installBusy = false;

    if (res && res.ok) {
      const name = addonName(res.addon);
      const failed = Boolean(res.addon && res.addon.error);
      toast(failed ? t('adm.addons.installedError', { name }) : t('adm.addons.installed', { name }), failed);
      await refreshAddons();
    } else {
      const code = String((res && res.error) || 'unknown');
      if (code !== 'cancelled') state.installError = code;
    }
    renderInstall();
    refocus(button);
  }

  async function toggleAddon(id, on) {
    const addon = addons().find((a) => String(a.id) === id);
    if (!addon || state.addonBusy.has(id)) {
      sigs.delete('addons');
      renderAddons();
      return;
    }
    const name = addonName(addon);
    state.addonBusy.add(id);
    try {
      const list = await adminCall('addons.setEnabled', addon.id, on);
      if (Array.isArray(list)) state.addons = list;
      else await refreshAddons();
      const now = addons().find((a) => String(a.id) === id);
      if (on && now && now.error) toast(t('adm.addons.startFailed', { name }), true);
      else toast(on ? t('adm.addons.enabledToast', { name }) : t('adm.addons.disabledToast', { name }));
    } catch (err) {
      if (err instanceof LockedError) return;
      toast(t('adm.failed'), true);
    }
    state.addonBusy.delete(id);
    sigs.delete('addons'); // auch nach einem Fehler zeigt der Schalter wieder den echten Stand
    renderAddons();
  }

  async function addonAction(what, id) {
    const addon = addons().find((a) => String(a.id) === id);
    if (!addon) return;
    const name = addonName(addon);

    if (what === 'popup' || what === 'options') {
      try {
        await api.call(what === 'popup' ? 'addons.openPopup' : 'addons.openOptions', addon.id);
      } catch {
        toast(t('adm.failed'), true);
      }
      return;
    }

    if (what === 'approve' || what === 'reject') {
      if (addon.status !== 'pending') return toast(t('adm.review.gone'), true);
      const report = addon.report && typeof addon.report === 'object' ? addon.report : null;
      const risky = report && report.verdict === 'risky';
      if (what === 'reject' || risky || !report) {
        const confirmed = await confirmDialog(
          what === 'reject'
            ? { title: t('adm.review.rejectTitle', { name }), text: t('adm.review.rejectText'), okLabel: t('adm.review.rejectOk') }
            : {
                title: t('adm.review.riskyTitle', { name }),
                text: t(report ? 'adm.review.riskyText' : 'adm.review.unknownText'),
                okLabel: t('adm.review.riskyOk'),
                items: report ? report.findings.filter((f) => f && f.level !== 'info').slice(0, 8).map(findingText) : [],
              },
        );
        if (!confirmed || shownView !== 'panel') return;
      }
      try {
        const list = await adminCall(what === 'approve' ? 'addons.approve' : 'addons.reject', addon.id);
        if (Array.isArray(list)) state.addons = list;
        else await refreshAddons();
        const now = addons().find((a) => String(a.id) === id);
        if (what === 'reject') toast(t('adm.review.rejected', { name }));
        else if (now && now.error) toast(t('adm.review.approvedError', { name }), true);
        else toast(t('adm.review.approved', { name }));
      } catch (err) {
        if (err instanceof LockedError) return;
        toast(t('adm.failed'), true);
      }
      renderAddons();
      return;
    }

    if (what === 'remove') {
      const confirmed = await confirmDialog({
        title: t('adm.addons.removeTitle', { name }),
        text: t('adm.addons.removeText'),
        okLabel: t('adm.addons.remove'),
      });
      if (!confirmed || shownView !== 'panel') return;
      try {
        const list = await adminCall('addons.remove', addon.id);
        if (Array.isArray(list)) state.addons = list;
        else await refreshAddons();
        toast(t('adm.addons.removed', { name }));
      } catch (err) {
        if (err instanceof LockedError) return;
        toast(t('adm.failed'), true);
      }
      renderAddons();
      if (!$('#addon-list').contains(document.activeElement)) {
        (addons().length ? $('#addon-list') : $('#addon-folder')).focus({ preventScroll: true });
      }
    }
  }

  // ---------------------------------------------------------------- Zugang

  function renderAccess() {
    showNote($('#access-error'), state.accessError ? t(state.accessError.key) : '');
    for (const field of ['current', 'new', 'repeat']) setInvalid($(`#access-${field}`), Boolean(state.accessError && state.accessError.field === field));
    $('#access-submit').disabled = state.accessBusy;
  }

  async function changePassword() {
    if (state.accessBusy) return;
    const current = $('#access-current').value;
    const next = $('#access-new').value;
    const repeat = $('#access-repeat').value;
    const fail = (key, field) => {
      state.accessError = { key, field };
      renderAccess();
      $(`#access-${field}`).focus();
    };
    if (!current) return fail('adm.err.empty', 'current');
    if (next.length < MIN_PASSWORD) return fail('adm.err.weak', 'new');
    if (next !== repeat) return fail('adm.err.mismatch', 'repeat');

    state.accessBusy = true;
    state.accessError = null;
    renderAccess();
    let res;
    try {
      res = await adminCall('admin.changePassword', current, next);
    } catch (err) {
      if (err instanceof LockedError) return;
      res = { ok: false, error: errText(err) };
    }
    if (shownView !== 'panel') return;
    state.accessBusy = false;

    if (res && res.ok) {
      $('#access-form').reset();
      for (const field of ['current', 'new', 'repeat']) $(`#access-${field}`).type = 'password';
      syncReveal();
      renderAccess();
      toast(t('adm.access.changed'));
      refocus($('#access-submit'));
      return;
    }
    const code = String((res && res.error) || '');
    if (/wrong/.test(code)) fail('adm.access.wrong', 'current');
    else if (/weak/.test(code)) fail('adm.err.weak', 'new');
    else fail('adm.failed', 'current');
  }

  // ---------------------------------------------------------------- Passwort anzeigen / verbergen

  function revealTargets(button) {
    return button.dataset.reveal.split(' ').map((id) => document.getElementById(id)).filter(Boolean);
  }

  function syncReveal() {
    for (const button of $$('[data-reveal]')) {
      const visible = revealTargets(button).some((input) => input.type === 'text');
      const isKey = button.dataset.revealKind === 'key';
      let label;
      if (isKey) label = visible ? t('adm.vpn.tokenHide') : t('adm.vpn.tokenShow');
      else label = visible ? t('adm.hide') : t('adm.show');
      button.setAttribute('aria-pressed', String(visible));
      button.setAttribute('aria-label', label);
      button.title = label;
    }
  }

  function toggleReveal(button) {
    const targets = revealTargets(button);
    const show = !targets.some((input) => input.type === 'text');
    for (const input of targets) input.type = show ? 'text' : 'password';
    syncReveal();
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
    if (navLock || shownView !== 'panel') return;
    const nav = $('#nav');
    const stuckBar = getComputedStyle(nav).position === 'sticky' ? nav.getBoundingClientRect().bottom : 0;
    const line = Math.max(stuckBar + 48, window.innerHeight * 0.3);
    let current = sections[0];
    for (const section of sections) if (section.getBoundingClientRect().top <= line) current = section;
    if (window.scrollY > 0 && window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) current = sections[sections.length - 1];
    if (current) setActive(current.id);
  }

  function goTo(rawId, { smooth = true, focus = true } = {}) {
    if (shownView !== 'panel') return false;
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

    // Tür
    $('#setup-form').addEventListener('submit', (event) => {
      event.preventDefault();
      submitSetup();
    });
    $('#login-form').addEventListener('submit', (event) => {
      event.preventDefault();
      submitLogin();
    });
    for (const id of ['#setup-pass', '#setup-repeat']) {
      $(id).addEventListener('input', () => {
        if (!state.setupError) return;
        state.setupError = null;
        renderGate();
      });
    }
    $('#login-pass').addEventListener('input', () => {
      if (!state.loginError || state.loginError === 'adm.login.locked') return;
      state.loginError = null;
      renderGate();
    });

    document.addEventListener('click', (event) => {
      const button = event.target.closest('[data-reveal], [data-lock], [data-internal], [data-install]');
      if (!button) return;
      if (button.dataset.reveal) toggleReveal(button);
      else if ('lock' in button.dataset) lockNow();
      else if (button.dataset.internal) openInternal(button.dataset.internal, button.dataset.section || '');
      else if (button.dataset.install === 'folder') installAddon('addons.installFolder', button);
      else if (button.dataset.install === 'file') installAddon('addons.installFile', button);
    });

    // VPN-Server
    $('#vpn-servers').addEventListener('click', (event) => {
      const button = event.target.closest('[data-action]');
      if (button && button.getAttribute('aria-disabled') !== 'true') serverAction(button.dataset.action, button.dataset.server);
    });
    $('#vpn-form').addEventListener('submit', (event) => {
      event.preventDefault();
      addServer();
    });
    // Partner
    $('#pt-form').addEventListener('submit', (event) => {
      event.preventDefault();
      savePartner();
    });
    $('#pt-cancel').addEventListener('click', resetPartnerForm);
    $('#pt-image').addEventListener('change', async (event) => {
      const file = event.target.files && event.target.files[0];
      if (!file) return;
      const token = ++state.ptToken;
      state.ptReading = true;
      renderPartners();
      let image = '';
      let failed = false;
      try {
        image = await readPartnerImage(file);
      } catch {
        failed = true;
      }
      if (token !== state.ptToken) return; // inzwischen ein anderes Formular: Ergebnis gehört nicht hierher
      state.ptReading = false;
      if (failed) {
        state.ptError = 'bad-image';
        event.target.value = '';
      } else {
        state.ptImage = image;
        state.ptError = null;
      }
      renderPartners();
    });
    $('#pt-image-clear').addEventListener('click', () => {
      state.ptImage = '';
      $('#pt-image').value = '';
      renderPartners();
    });
    $('#pt-list').addEventListener('click', (event) => {
      const edit = event.target.closest('[data-pt-edit]');
      const remove = event.target.closest('[data-pt-remove]');
      if (edit) editPartner(edit.dataset.ptEdit);
      else if (remove) removePartner(remove.dataset.ptRemove);
    });
    $('#pt-publish').addEventListener('click', publishPartners);
    $('#pt-discard').addEventListener('click', discardPartners);
    $('#pt-options').addEventListener('submit', (event) => {
      event.preventDefault();
      savePartnerOptions();
    });
    for (const id of ['#pt-name', '#pt-url']) {
      $(id).addEventListener('input', () => {
        if (!state.ptError) return;
        state.ptError = null;
        renderPartners();
      });
    }

    $('#share-key-form').addEventListener('submit', (event) => {
      event.preventDefault();
      saveShareKey();
    });
    $('#share-key-clear').addEventListener('click', clearShareKey);
    $('#share-form').addEventListener('submit', (event) => {
      event.preventDefault();
      shareServer();
    });
    $('#share-servers').addEventListener('click', (event) => {
      const button = event.target.closest('[data-share-remove]');
      if (button) unshareServer(button.dataset.shareRemove, button.dataset.name);
    });
    for (const id of ['#share-url', '#share-key']) {
      $(id).addEventListener('input', () => {
        if (!state.shareError && !state.shareKeyError) return;
        state.shareError = null;
        state.shareKeyError = null;
        renderShare();
      });
    }
    for (const id of ['#vpn-url', '#vpn-token']) {
      $(id).addEventListener('input', () => {
        if (!state.addError) return;
        state.addError = null;
        renderAddForm();
      });
    }
    $('#guide-copy').addEventListener('click', copyCommand);

    // Add-ons
    for (const listId of ['#addon-list', '#review-list']) {
      $(listId).addEventListener('click', (event) => {
        const button = event.target.closest('[data-action]');
        if (button) addonAction(button.dataset.action, button.dataset.addon);
      });
    }
    $('#addon-list').addEventListener('change', (event) => {
      const toggle = event.target;
      if (toggle.type === 'checkbox' && toggle.dataset.addon) toggleAddon(toggle.dataset.addon, toggle.checked);
    });

    // Zugang
    $('#access-form').addEventListener('submit', (event) => {
      event.preventDefault();
      changePassword();
    });
    for (const id of ['#access-current', '#access-new', '#access-repeat']) {
      $(id).addEventListener('input', () => {
        if (!state.accessError) return;
        state.accessError = null;
        renderAccess();
      });
    }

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

    // Wenn der Tab wieder nach vorne kommt: nachsehen, ob inzwischen gesperrt oder entsperrt wurde
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') refreshAdmin();
    });
  }

  async function openInternal(page, section) {
    try {
      await api.call('nav.internal', page, section);
    } catch {
      toast(t('adm.failed'), true);
    }
  }

  // ---------------------------------------------------------------- Start

  function showLoadError() {
    const error = $('#load-error');
    error.hidden = false;
    error.textContent = t('adm.loadFailed');
  }

  async function init() {
    I18n.apply(document, state.lang); // sofort Text zeigen; die echte Sprache folgt mit den Einstellungen
    document.title = t('page.admin');
    syncReveal();

    if (!api || typeof api.call !== 'function') {
      showLoadError();
      return;
    }

    wire();
    api.on('admin', applyAdmin);
    api.on('settings', applySettings);
    api.on('vpn', (status) => {
      state.vpn = status;
      if (shownView === 'panel') renderServers();
    });
    api.on('addons', (list) => {
      if (!Array.isArray(list)) return;
      state.addons = list;
      state.addonsFailed = false;
      if (shownView === 'panel') renderAddons();
    });

    try {
      const [settings, admin] = await Promise.all([api.call('settings.get'), api.call('admin.state')]);
      if (!admin || typeof admin !== 'object') throw new Error('no-state');
      applySettings(settings);
      applyAdmin(admin);
    } catch {
      showLoadError();
    }
  }

  init();
})();
