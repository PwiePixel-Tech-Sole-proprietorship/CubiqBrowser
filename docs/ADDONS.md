# Add-ons im Cubiq Browser

Add-ons erweitern den Cubiq Browser um eigene Funktionen. Der Browser versteht dafür das **WebExtension-Format** –
dasselbe Format wie bei Chrome und Firefox: ein Ordner mit einer Datei `manifest.json` und den Dateien, die sie
nennt (Skripte, Stil, HTML-Seiten, Symbole).

Diese Anleitung zeigt, was geht und was nicht, wie man ein eigenes Add-on schreibt und wie man es installiert. Als
Vorlage dient das Beispiel [`addons/beispiel-lesehilfe`](../addons/beispiel-lesehilfe).

- [Was unterstützt wird](#was-unterstützt-wird)
- [Was nicht oder nur teilweise geht](#was-nicht-oder-nur-teilweise-geht)
- [Das Beispiel: Lesehilfe](#das-beispiel-lesehilfe)
- [Ein eigenes Add-on schreiben](#ein-eigenes-add-on-schreiben)
- [Installieren](#installieren)
- [Benutzen, ein- und ausschalten, entfernen](#benutzen-ein--und-ausschalten-entfernen)
- [Ein Add-on ändern](#ein-add-on-ändern)
- [Fehlersuche](#fehlersuche)
- [Sicherheit](#sicherheit)

## Was unterstützt wird

Der Cubiq Browser baut auf Electron auf und nutzt dessen Unterstützung für Erweiterungen. Gut funktionieren vor allem
diese Bausteine:

| Baustein | Im Manifest | Hinweis |
|---|---|---|
| **Inhaltsskripte** (Skript und Stil, die in Webseiten laufen) | `content_scripts` | Kernstück der meisten Add-ons |
| **Hintergrundskript** | `background.service_worker` (Manifest V3) bzw. `background.scripts` (Manifest V2) | hat kein Fenster |
| **Popup** | `action.default_popup` (V3) bzw. `browser_action.default_popup` (V2) | öffnet sich als kleines eigenes Fenster |
| **Optionsseite** | `options_ui.page` oder `options_page` | öffnet sich als eigenes Fenster |
| **Speicher** | Berechtigung `storage`, dann `chrome.storage.local` | auch `chrome.storage.onChanged` |
| **Nachrichten** | `chrome.runtime.sendMessage`, `chrome.runtime.onMessage` | zwischen Inhaltsskript, Hintergrundskript, Popup und Optionsseite |
| **Einfache Tab-Aufrufe** | `chrome.tabs.query`, `chrome.tabs.sendMessage`, `chrome.tabs.reload`, `chrome.tabs.update` | siehe Einschränkungen unten |

Angenommen werden Manifeste der Version 2 und 3 (`"manifest_version": 2` oder `3`). Für neue Add-ons ist Version 3
die richtige Wahl. Name und Beschreibung dürfen wie üblich über `_locales` übersetzt sein (`__MSG_name__`).

## Was nicht oder nur teilweise geht

- **Kein Add-on-Store.** Add-ons kommen aus einem Ordner oder aus einer Datei (`.zip`, `.crx`, `.xpi`), die du selbst
  hast.
- **Keine automatische Aktualisierung.** Eine neue Version installierst du von Hand
  (siehe [Ein Add-on ändern](#ein-add-on-ändern)).
- **Keine Add-ons in privaten Fenstern.** Sie laufen nur in normalen Fenstern.
- **Nicht alle `chrome.*`-Schnittstellen.** Geprüft mit der Electron-Version, die in `package.json` steht
  (Electron 45):
  - Diese Berechtigungen kennt der Browser nicht – die Schnittstellen dazu fehlen: `contextMenus`, `notifications`,
    `cookies`, `bookmarks`, `history`, `downloads`, `webNavigation`. Auch Tastenkürzel über den Manifest-Eintrag
    `commands` gibt es nicht. Der Browser lädt ein solches Add-on trotzdem; der Teil, der die Schnittstelle braucht,
    läuft aber nicht.
  - `chrome.tabs` ist klein: `chrome.tabs.create` und `chrome.tabs.remove` gibt es nicht, ebenso wenig
    `chrome.windows`.
  - `chrome.tabs.query({ active: true, currentWindow: true })` liefert im Popup **nicht** verlässlich den Tab, den man
    gerade ansieht – das Popup ist ein eigenes Fenster und gilt dann selbst als aktiv. Besser: den Zustand in
    `chrome.storage.local` ablegen und die Inhaltsskripte darauf hören lassen (so macht es das Beispiel) oder alle
    Tabs mit `chrome.tabs.query({})` ansprechen.
  - `chrome.runtime.openOptionsPage()` funktioniert nicht. Die Optionsseite öffnet man über den Browser
    (siehe [Benutzen](#benutzen-ein--und-ausschalten-entfernen)).
  - Es gibt kein eigenes Symbol je Add-on in der Symbolleiste. `chrome.action` ist zwar vorhanden, aber Titel, Zähler
    (`setBadgeText`) und ein Klick ohne Popup (`chrome.action.onClicked`) haben keine sichtbare Wirkung.
  - `chrome.storage.sync` gleicht nichts zwischen Geräten ab – nimm `chrome.storage.local`.
  - `chrome.runtime.onInstalled` kam in unserer Probe nicht an. Verlass dich nicht darauf, um Startwerte zu setzen;
    gib sie lieber beim Lesen als Vorgabe mit: `chrome.storage.local.get({ aktiv: false }, …)`.
  - `chrome.scripting`, `chrome.webRequest`, `chrome.declarativeNetRequest`, `chrome.alarms` und `chrome.i18n` sind
    vorhanden, aber nicht in jedem Detail erprobt – **kann je nach Add-on nicht gehen**.
- **Kein Zugriff auf lokale Dateien** (`file://`).
- **Interne Seiten** (`cubiq://…`, also Startseite, Einstellungen, Verlauf usw.) bekommen keine Inhaltsskripte.
- **Fertige Add-ons aus den Stores von Chrome oder Firefox** laufen deshalb nur zum Teil oder gar nicht, sobald sie
  eine der fehlenden Schnittstellen brauchen. Add-ons, die `browser.*` statt `chrome.*` benutzen (Firefox), **können
  je nach Add-on nicht gehen**.

## Das Beispiel: Lesehilfe

[`addons/beispiel-lesehilfe`](../addons/beispiel-lesehilfe) ist ein kleines, vollständiges Add-on. Es macht den
Fließtext auf Webseiten größer, gibt den Zeilen mehr Abstand und begrenzt ihre Länge. Ein- und ausgeschaltet wird mit
`Alt+L` auf der Seite oder über das Popup; die Schriftgröße stellt die Optionsseite ein.

| Datei | Aufgabe |
|---|---|
| [`manifest.json`](../addons/beispiel-lesehilfe/manifest.json) | Beschreibt das Add-on: Name, Version, Berechtigungen und welche Datei wofür da ist |
| [`content.js`](../addons/beispiel-lesehilfe/content.js) | Inhaltsskript: setzt die Klasse `cubiq-lesehilfe` am `<html>`-Element, hört auf `Alt+L` und auf Änderungen im Speicher |
| [`content.css`](../addons/beispiel-lesehilfe/content.css) | Stil, der nur mit dieser Klasse wirkt |
| [`popup.html`](../addons/beispiel-lesehilfe/popup.html), [`popup.js`](../addons/beispiel-lesehilfe/popup.js) | Popup mit dem Schalter und einer Statuszeile |
| [`options.html`](../addons/beispiel-lesehilfe/options.html), [`options.js`](../addons/beispiel-lesehilfe/options.js) | Optionsseite mit der Schriftgröße |
| `icon.png` | Symbol (128 × 128) |

So greifen die Teile ineinander:

1. Der Zustand liegt in `chrome.storage.local`: `aktiv` (an/aus) und `schrift` (Schriftgröße in Pixel).
2. Popup und Optionsseite **schreiben** nur in den Speicher.
3. Das Inhaltsskript **liest** den Speicher beim Laden jeder Seite und hört mit `chrome.storage.onChanged` auf
   Änderungen. So sind alle offenen Tabs sofort auf demselben Stand, ohne dass das Popup wissen muss, welcher Tab
   gerade vorn ist.
4. Zusätzlich fragt das Popup mit `chrome.tabs.query` und `chrome.tabs.sendMessage` alle Tabs, ob die Lesehilfe dort
   läuft, und zeigt die Zahl an. Das Inhaltsskript antwortet über `chrome.runtime.onMessage`.

Das Beispiel kommt ohne Hintergrundskript aus.

## Ein eigenes Add-on schreiben

Am einfachsten kopierst du den Ordner `addons/beispiel-lesehilfe`, gibst ihm einen neuen Namen und änderst ihn Schritt
für Schritt.

### 1. Das Manifest

`manifest.json` muss gültiges JSON sein (keine Kommentare) und mindestens `manifest_version` (2 oder 3) und `name`
enthalten – sonst lehnt der Browser das Add-on als ungültig ab.

```json
{
  "manifest_version": 3,
  "name": "Lesehilfe (Beispiel)",
  "version": "1.0.0",
  "description": "Größere Schrift und kürzere Zeilen auf Webseiten.",
  "icons": { "128": "icon.png" },
  "permissions": ["storage"],
  "action": { "default_title": "Lesehilfe", "default_icon": "icon.png", "default_popup": "popup.html" },
  "options_ui": { "page": "options.html", "open_in_tab": true },
  "content_scripts": [
    { "matches": ["http://*/*", "https://*/*"], "css": ["content.css"], "js": ["content.js"], "run_at": "document_start" }
  ]
}
```

- `permissions`: nur das, was das Add-on wirklich braucht. Die Add-on-Seite zeigt die Berechtigungen und unter
  „Zugriff auf Seiten“ die Adressen aus `matches` und `host_permissions` an.
- `matches`: auf welchen Seiten das Inhaltsskript läuft. Je enger, desto besser – `"https://beispiel.de/*"` statt
  aller Seiten, wenn das reicht.

### 2. Das Inhaltsskript

Ein Inhaltsskript läuft in der Webseite, aber in einer eigenen, abgeschirmten Umgebung: Es sieht und ändert das
Dokument (DOM), nicht aber die Variablen der Seite. Im Beispiel:

```js
chrome.storage.local.get({ aktiv: false, schrift: 20 }, function (werte) {
  document.documentElement.classList.toggle('cubiq-lesehilfe', werte.aktiv);
});
```

Was die Klasse bewirkt, steht in `content.css`. Weil die Regeln der Seite sonst gewinnen, braucht ein solcher Stil
meist `!important`. Wähle Klassennamen mit eigenem Vorsatz (hier `cubiq-lesehilfe`), damit sie sich nicht mit denen
der Seite beißen.

Texte setzt du immer mit `textContent` ein, nie mit `innerHTML` – sonst kann fremder Inhalt als HTML ausgeführt
werden.

### 3. Zustand speichern

Mit der Berechtigung `storage` steht `chrome.storage.local` bereit. Die Werte bleiben über einen Neustart des
Browsers erhalten und gelten für alle Tabs.

```js
chrome.storage.local.set({ aktiv: true });

chrome.storage.onChanged.addListener(function (aenderungen, bereich) {
  if (bereich === 'local' && aenderungen.aktiv) {
    // aenderungen.aktiv.newValue ist der neue Wert
  }
});
```

Das Beispiel benutzt überall die Schreibweise mit Rückruf-Funktion (`function (werte) { … }`); sie funktioniert in
Manifest V2 und V3.

### 4. Das Popup

Das Popup ist eine normale HTML-Seite des Add-ons. Im Cubiq Browser öffnet es sich als kleines eigenes Fenster und
schließt sich, sobald man woanders hinklickt.

Wichtig bei Manifest V3: **kein Skript direkt in der HTML-Datei** und keine Handler wie `onclick="…"`. Beides wird
geblockt. Lade stattdessen eine eigene Datei und hänge die Handler dort an:

```html
<input type="checkbox" id="aktiv">
<script src="popup.js"></script>
```

```js
document.getElementById('aktiv').addEventListener('change', function (ereignis) {
  chrome.storage.local.set({ aktiv: ereignis.target.checked });
});
```

Skripte aus dem Netz nachzuladen ist in Manifest V3 ebenfalls nicht erlaubt – alles, was läuft, muss im Ordner des
Add-ons liegen.

### 5. Die Optionsseite

Auch die Optionsseite ist eine normale HTML-Seite mit eigener Skriptdatei. Im Beispiel speichert sie die Schriftgröße;
die Inhaltsskripte übernehmen den neuen Wert über `chrome.storage.onChanged`.

### 6. Nachrichten und Hintergrundskript (bei Bedarf)

Brauchen die Teile mehr als gemeinsame Werte, reden sie über Nachrichten:

```js
// Popup → Inhaltsskript eines Tabs
chrome.tabs.sendMessage(tab.id, { typ: 'lesehilfe:status' }, function (antwort) {
  if (chrome.runtime.lastError) return; // in diesem Tab läuft kein Inhaltsskript
});

// im Inhaltsskript
chrome.runtime.onMessage.addListener(function (nachricht, absender, antworten) {
  if (nachricht.typ === 'lesehilfe:status') antworten({ aktiv: true });
});
```

Ein Hintergrundskript (`"background": { "service_worker": "hintergrund.js" }`) lohnt sich, wenn etwas unabhängig von
einer offenen Seite geschehen soll. Inhaltsskripte, Popup und Optionsseite erreichen es mit
`chrome.runtime.sendMessage`. Es hat kein Fenster und kein Dokument und kann jederzeit beendet und neu gestartet
werden – dauerhaft Wichtiges gehört deshalb in `chrome.storage.local`, nicht in Variablen.

## Hochladen, Prüfung und Freigabe

Jeder kann ein Add-on hochladen. Aktiv wird es erst, wenn es geprüft und freigegeben wurde.

1. Menü → **Add-ons** öffnen (`cubiq://addons`).
2. **„Ordner auswählen“** wählen und den Ordner des Add-ons angeben (den Ordner, in dem `manifest.json` liegt) – oder
   **„Datei auswählen“** und eine `.zip`-, `.crx`- oder `.xpi`-Datei angeben.
3. Der Browser prüft das Add-on sofort automatisch und zeigt das Ergebnis unter **„In Prüfung“** an.
4. Nach der Freigabe erscheint das Add-on unter **„Deine Add-ons“** und ist eingeschaltet.
5. **Seiten, die schon offen waren, einmal neu laden** – Inhaltsskripte kommen erst beim nächsten Laden in die Seite.

Was die automatische Prüfung ansieht:

- ob `manifest.json` gültig ist und wie groß das Add-on ist (höchstens 5000 Dateien und 100 MB),
- welche Berechtigungen es verlangt und ob es auf allen Webseiten mitlesen darf,
- Hinweise auf nachgeladenen Programmcode aus dem Internet, auf `eval` und auf verschleierten Code,
- ob es auf Passwortfelder zugreift und welche fremden Adressen im Code vorkommen.

Das Ergebnis ist ein Urteil – „Unauffällig“, „Bitte ansehen“ oder „Riskant“ – mit der Liste der Funde. Add-ons, die
Berechtigungen verlangen, die über den Browser hinausreichen (`nativeMessaging`, `debugger`), werden gar nicht erst
angenommen. Die automatische Prüfung ist eine Hilfe, kein Beweis: Sie erkennt Auffälligkeiten, aber nicht jede
Absicht.

Gut zu wissen:

- Der Browser **kopiert** das Add-on beim Hochladen in seinen eigenen Datenordner. Der ursprüngliche Ordner oder die
  Datei wird danach nicht mehr gebraucht.
- Aus einem Ordner werden `.git`, `node_modules` und Verknüpfungen (Symlinks) nicht mitkopiert.
- Für eine `.zip`-Datei: `manifest.json` muss ganz oben im Archiv liegen – oder in genau einem Unterordner.
- Es können höchstens 20 Add-ons gleichzeitig auf die Prüfung warten. Ein hochgeladenes Add-on lässt sich über
  **„Zurückziehen“** wieder entfernen, solange es noch nicht freigegeben ist.

## Benutzen, ein- und ausschalten

- **Benutzen:** Sobald mindestens ein Add-on eingeschaltet ist, erscheint neben der Adressleiste das Puzzle-Symbol.
  Ein Klick auf den Namen eines Add-ons öffnet sein Popup, das Zahnrad daneben seine Optionsseite.
- **Ein- und ausschalten:** auf der Add-on-Seite mit dem Schalter am Add-on. Ein ausgeschaltetes Add-on wird nicht
  geladen, bleibt aber vorhanden. Eingeschaltete Add-ons lädt der Browser bei jedem Start.

Nach dem Ein- oder Ausschalten gilt wieder: offene Seiten neu laden.

## Ein Add-on ändern

Weil der Browser mit einer Kopie arbeitet, wirken Änderungen an deinem Ordner nicht von selbst. Eine neue Version
lädst du neu hoch; sie durchläuft wieder Prüfung und Freigabe. Die gespeicherten Einstellungen des Add-ons
(`chrome.storage.local`) gehen dabei in der Regel verloren, weil es als neues Add-on gilt.

Wer viel ausprobiert, entwickelt bequemer in Chrome oder Chromium (dort unter `chrome://extensions` den
Entwicklermodus einschalten und „Entpackte Erweiterung laden“ wählen) und lädt das fertige Add-on dann im Cubiq
Browser hoch. Das Beispiel läuft dort unverändert. Prüfe danach im Cubiq Browser nach, ob alles geht – nicht jede
Schnittstelle aus Chrome ist vorhanden.

## Für Betreiber

Freigeben, ablehnen und entfernen geschieht im Admin-Bereich des Browsers (`cubiq://admin` → Add-ons). Im Browser
selbst führt nichts dorthin – die Adresse muss man kennen und das Admin-Passwort haben. Dort lassen sich Add-ons auch
direkt installieren; sie werden ebenfalls automatisch geprüft und sind sofort freigegeben.

## Fehlersuche

**Das Add-on lässt sich nicht installieren („kein gültiges Add-on“).**
`manifest.json` fehlt an der erwarteten Stelle, ist kein gültiges JSON (häufig: ein Komma zu viel oder ein Kommentar),
hat keinen `name` oder eine andere `manifest_version` als 2 oder 3. Bei Archiven kann auch die Größe das Problem sein.

**Das Add-on ist installiert, zeigt aber „Fehler“.**
Der Browser konnte es nicht laden. Der Grund steht auf der Add-on-Seite direkt beim Add-on.

**Auf der Seite passiert nichts.**

- War die Seite schon vor dem Installieren offen? Neu laden.
- Passt die Adresse zu `matches`? Interne Seiten (`cubiq://…`) und private Fenster bleiben außen vor.
- **Entwicklerwerkzeuge öffnen (`F12`)** und in die Konsole sehen: Fehler und `console.log`-Ausgaben eines
  Inhaltsskripts erscheinen in der Konsole der Seite, auf der es läuft.
- Unter „Elemente“ lässt sich prüfen, ob das Skript gewirkt hat – beim Beispiel: Trägt `<html>` die Klasse
  `cubiq-lesehilfe`?

**Im Popup oder auf der Optionsseite passiert nichts.**

- Steht ein Skript direkt in der HTML-Datei oder ein `onclick="…"`? Das blockt Manifest V3 – in eine eigene `.js`-Datei
  auslagern.
- Wird eine Schnittstelle benutzt, die es hier nicht gibt (siehe
  [oben](#was-nicht-oder-nur-teilweise-geht))? Ein Aufruf wie `chrome.tabs.create(…)` bricht das Skript an dieser
  Stelle ab.
- Popup und Optionsseite öffnen sich in eigenen Fenstern; `F12` wirkt dort in dieser Version nicht. Zum Untersuchen
  das Add-on in Chrome oder Chromium laden (siehe [Ein Add-on ändern](#ein-add-on-ändern)) oder Zwischenstände
  sichtbar in die Seite schreiben.

**Das Hintergrundskript tut nichts.**
Es hat kein Fenster, und der Cubiq Browser zeigt seine Konsole nicht an. Auch hier hilft das Laden in Chrome oder
Chromium. Prüfe außerdem, ob eine fehlende Berechtigung oder Schnittstelle im Spiel ist.

**Ein fertiges Add-on aus dem Netz läuft nur halb.**
Sehr wahrscheinlich braucht es eine Schnittstelle, die es im Cubiq Browser nicht gibt. Das lässt sich von außen nicht
beheben.

## Sicherheit

- **Add-ons können Seiten lesen und verändern**, auf denen sie laufen – auch das, was du dort eintippst, also auch
  Passwörter. Ein Add-on mit Zugriff auf alle Webseiten sieht alles, was du im Browser tust.
- **Installiere nur, was du kennst** und dessen Quelle du vertraust. Es gibt keinen Store, also hat auch niemand das
  Add-on vorher geprüft. Im Zweifel: in den Ordner sehen – ein Add-on besteht aus lesbaren Textdateien.
- **Aktiv wird ein Add-on erst nach Prüfung und Freigabe.** Ein freigegebenes Add-on gilt für alle, die den Browser
  mit diesem Benutzerkonto benutzen. Der Schutz gilt innerhalb des Browsers: Wer die Dateien im Datenordner von Hand
  ändert, kommt daran vorbei.
- **Berechtigungen ansehen:** Die Add-on-Seite zeigt zu jedem Add-on die Berechtigungen und den Zugriff auf Seiten.
  Verlangt ein kleines Werkzeug Zugriff auf alle Webseiten, ohne dass klar ist wozu, ist Vorsicht angebracht.
- **Keine automatische Aktualisierung** heißt auch: Fehler in einem Add-on werden nicht von selbst behoben. Wer ein
  fremdes Add-on einsetzt, muss neue Versionen selbst einspielen.
- In **privaten Fenstern** laufen keine Add-ons; auf **lokale Dateien** haben sie keinen Zugriff.

Für eigene Add-ons gilt dasselbe wie für jede Webseite: so wenig Berechtigungen wie möglich, fremde Texte nur als
Text einsetzen (`textContent`), nichts aus dem Netz nachladen und ausführen.
