# Cubiq Browser

Der **Cubiq Browser** von [Cubiq Studio](https://cubiq.studio) ist ein Browser auf Chromium-Basis (über Electron):
einfach, schnell, privat – im selben Design wie cubiq.studio und der Cubiq Launcher. Er ist kostenlos, braucht kein
Konto und schickt keine Telemetrie. Eingebaut sind **Cubiq Shield** (Tracker- und Werbe-Blocker) und **Cubiq VPN**
(ein Tunnel zu deinem eigenen Server). Die Oberfläche gibt es auf Deutsch und Englisch.

| Ordner / Datei | Inhalt |
|---|---|
| [`src/main/`](src/main) | Hauptprozess: Fenster und Tabs (`window.js`), Sitzungen und interne Seiten (`sessions.js`), Cubiq Shield (`shield.js`, `adengine.js`, `blocklist.js`), Cubiq VPN (`vpn.js`), Downloads, Tastenkürzel, Daten (`data.js`, `store.js`) |
| [`src/ui/`](src/ui) | Oberfläche des Fensters: Tabs, Adressleiste, Lesezeichenleiste, Menüs |
| [`src/pages/`](src/pages) | Interne Seiten (`cubiq://newtab`, `settings`, `history`, `bookmarks`, `downloads`, `error`), unter `res/` Design, Symbole und Schrift |
| [`src/preload/`](src/preload), [`src/shared/`](src/shared) | Brücke zwischen Seiten und Hauptprozess; Texte auf Deutsch und Englisch (`i18n.js`), Suchmaschinen (`engines.js`) |
| [`server/`](server) | Cubiq-VPN-Server (`server.mjs`, Node mit dem Paket `ws`), Dockerfile, Compose-Dateien, Caddy-Vorlage und der Installer [`install.sh`](server/install.sh) |
| [`build/`](build) | Programm-Symbol und Zusätze für das Windows-Setup (`installer.nsh`) |
| [`scripts/check.js`](scripts/check.js) | Prüfung für `npm run check` – läuft auch in GitHub Actions |
| [`.github/workflows/release.yml`](.github/workflows/release.yml), [`docs/RELEASE.md`](docs/RELEASE.md) | Baut die Windows-Programme und erstellt das GitHub-Release |

## Funktionen

- **Tabs:** per Ziehen umsortieren, duplizieren, stummschalten, geschlossene Tabs wieder öffnen (die letzten 25 je
  Fenster), „Andere Tabs schließen“ und „Tabs rechts schließen“.
- **Adressleiste:** Adresse oder Suche in einem Feld, Vorschläge aus Lesezeichen und Verlauf und – wenn eingeschaltet –
  von der Suchmaschine. Zur Wahl stehen DuckDuckGo (Vorgabe), Startpage, Brave Search, Google, Bing und Ecosia.
- **Lesezeichen** mit Lesezeichenleiste, **Verlauf** (durchsuchbar) und **Downloads** (pausieren, fortsetzen,
  abbrechen, im Ordner anzeigen) – jeweils mit eigener Seite.
- **Startseite** mit Suche und eigenen Kacheln; beim Start wahlweise neuer Tab, letzte Sitzung oder eine feste Seite.
- **Private Fenster:** eigene Sitzung nur im Arbeitsspeicher, kein Verlauf; Cookies und Website-Daten sind weg, sobald
  das Fenster zu ist.
- **Suche auf der Seite, Zoom, Vollbild, Drucken, Bild-im-Bild, Seitenquelltext, Entwicklerwerkzeuge.**
- **Berechtigungen** (Kamera, Mikrofon, Standort, Benachrichtigungen …) nur auf Nachfrage; die Antwort gilt, bis der
  Browser beendet wird.
- **Browserdaten löschen** (Verlauf, Cookies und Website-Daten, Cache) für einen Zeitraum oder bei jedem Beenden.
- **Passwort-Manager** mit Pflicht-Tresorpasswort (7 Tage entsperrt), Schlüssel-Symbol auf jeder Seite, Menü am
  Anmeldefeld, Passwort-Generator, 2-Faktor-Codes, Sicherheits-Check und Import/Export – siehe „Passwörter“.
- **Cubiq Shield** und **Cubiq VPN** – siehe unten.

### Tastenkürzel

Auf dem Mac gilt `Cmd` statt `Strg`.

| Tasten | Wirkung |
|---|---|
| `Strg+T` · `Strg+W` · `Strg+Umschalt+T` | Neuer Tab · Tab schließen · geschlossenen Tab wieder öffnen |
| `Strg+Tab` · `Strg+Umschalt+Tab` · `Strg+1` … `Strg+9` | Nächster · vorheriger Tab · Tab 1 bis 8, `9` = letzter |
| `Strg+N` · `Strg+Umschalt+N` | Neues Fenster · neues privates Fenster |
| `Strg+L` (auch `F6`, `Alt+D`) · `Strg+K` | Adressleiste · Suche in der Adressleiste |
| `Alt+←` · `Alt+→` · `Alt+Pos1` | Zurück · vor · Startseite |
| `Strg+R` / `F5` · `Strg+Umschalt+R` | Neu laden · neu laden ohne Cache |
| `Strg+F` · `Strg+G` / `F3` | Auf der Seite suchen · nächster Treffer (mit `Umschalt` der vorherige) |
| `Strg+D` · `Strg+Umschalt+B` · `Strg+Umschalt+O` | Lesezeichen setzen · Lesezeichenleiste ein/aus · Lesezeichen-Seite |
| `Strg+H` · `Strg+J` · `Strg+,` | Verlauf (Mac: `Cmd+Y`) · Downloads · Einstellungen |
| `Strg++` · `Strg+-` · `Strg+0` | Zoom größer · kleiner · zurücksetzen |
| `F11` · `Strg+P` · `Strg+Umschalt+M` | Vollbild · Drucken · Tab stummschalten |
| `Strg+U` · `F12` / `Strg+Umschalt+I` | Seitenquelltext · Entwicklerwerkzeuge |

Alle Kürzel stehen in [`src/main/shortcuts.js`](src/main/shortcuts.js).

## Cubiq Shield

Das Schild-Symbol in der Adressleiste. Cubiq Shield

- **blockt Werbung und Tracker mit einer Filter-Engine** ([`src/main/adengine.js`](src/main/adengine.js)), die die
  großen Filterlisten versteht: EasyList, EasyPrivacy, EasyList Germany, die uBlock-Filter, Peter Lowe’s Liste und die
  Listen gegen Cookie-Hinweise – zusammen rund 125 000 Netzwerk- und 70 000 Ausblend-Regeln. Sie erkennt Werbung auch
  dann, wenn sie vom eigenen Server der Seite kommt (Pfad-Regeln), und beachtet die Ausnahmen der Listen, damit Seiten
  nicht kaputtgehen;
- **entfernt Werbung auf YouTube**: Die Listen bringen kleine Skripte mit, die die Werbedaten aus den Antworten von
  YouTube herausnehmen, bevor der Player sie sieht – sonst wartet der Player auf Werbung, die nie kommt, und das
  Video startet erst nach Sekunden. Weil YouTube das laufend ändert, kommen die Listen **direkt von ihren
  Herausgebern** (EasyList, uBlock Origin) und werden **alle acht Stunden** aufgefrischt;
- **blendet Werbeflächen aus** – schon beim Aufbau der Seite, ohne Aufblitzen, passend zu dem, was auf der Seite
  wirklich vorkommt;
- ersetzt geblockte Zähl-Skripte, auf die sich Seiten verlassen, durch **harmlose Platzhalter**, damit die Seite
  weiterläuft;
- hat darunter weiter die **eingebaute Liste** ([`src/main/blocklist.js`](src/main/blocklist.js)) und eine
  **Rechner-Liste** (Vorgabe: StevenBlack; Hosts-Format oder Regeln der Form `||rechner^`) – sie greifen sofort, auch
  bevor die Engine das erste Mal geladen ist;
- **blockt Drittanbieter-Cookies** (eingebettete fremde Anbieter können keine Cookies setzen oder lesen);
- lädt Seiten **nur verschlüsselt (HTTPS-Only)** – kann eine Seite das nicht, erscheint ein Hinweis, und du kannst für
  sie eine Ausnahme erlauben;
- sendet **Global Privacy Control** (und „Do Not Track“) mit jeder Anfrage.

Funktioniert eine Seite nicht richtig, lässt sich Shield über das Schild-Symbol für genau diese Seite ausschalten.
In den Einstellungen gibt es dafür Schalter: einen für Shield insgesamt, einen für die großen Filterlisten (Engine,
YouTube-Skripte, Ausblenden und Platzhalter gehören zusammen) und je einen für Cookies, HTTPS-Only und
Global Privacy Control.

**Schnell bleibt es so:** Die fertige Engine liegt im Profil und ist beim Start in rund 20 ms geladen. Gebaut wird sie
aus den Listen in einem eigenen Hintergrundprozess, der Browser stockt dabei nicht. Eine Anfrage zu prüfen dauert etwa
ein Hunderttausendstel einer Sekunde – und jede geblockte Anfrage spart Ladezeit. Kein Werbeblocker erwischt alles:
Neue Werbeformen brauchen manchmal ein paar Tage, bis die Listen sie kennen.

## Cubiq VPN

### Was es ist

Cubiq VPN verbindet den Browser mit **deinem eigenen Server**. Ist es eingeschaltet, schickt der Browser seinen
gesamten Verkehr an einen kleinen Proxy auf dem eigenen Gerät; der packt jede Verbindung in einen verschlüsselten
WebSocket-Tunnel (`wss://`) zum Cubiq-VPN-Server, und erst der Server baut die Verbindung zur Webseite auf.

```
 Cubiq Browser ──▶ lokaler Proxy ══════ wss://-Tunnel (TLS) ══════▶ Cubiq-VPN-Server ──▶ Webseite
                   127.0.0.1                                        dein KVM-Server      sieht die IP
                   (nur dieser Browser)                                                  des Servers
```

- **Webseiten sehen die IP-Adresse des Servers**, nicht deine. Dein Internetanbieter sieht nur eine verschlüsselte
  Verbindung zu deinem Server.
- **DNS läuft über den Server:** Der Browser löst Namen im VPN-Betrieb nicht selbst auf.
- **Kill-Switch:** Fällt der Tunnel aus, geht nichts am Tunnel vorbei – Seiten laden nicht, bis er wieder steht. Der
  Browser verbindet sich von selbst neu.
- **WebRTC** gibt die echte IP nicht preis: Mit VPN ist UDP am Tunnel vorbei abgeschaltet.
- Auch Suchvorschläge, das Laden der Filterliste und die IP-Prüfung gehen durch den Tunnel.
- Der Zugangsschlüssel wird vor dem Speichern geprüft; die Server-Adresse muss `wss://` sein (unverschlüsselt nur zu
  Testzwecken im eigenen Netz).

### Was es nicht ist

- **Kein systemweites VPN.** Getunnelt wird nur der Cubiq Browser. Andere Programme, Spiele und das Betriebssystem
  gehen weiter direkt ins Netz.
- **Kein Anonymisierungsdienst.** Du hast den Server gemietet – seine IP-Adresse ist dir über den Anbieter
  zuordenbar, und der Anbieter sieht den Verkehr des Servers. Cubiq VPN ändert deinen sichtbaren Standort und schützt
  die Strecke bis zum Server (z. B. in fremden WLANs), mehr nicht. Gegen Cookies, Anmeldungen und Fingerprinting hilft
  kein VPN.
- **Nur TCP/HTTP(S).** Kein QUIC (HTTP/3) und kein sonstiges UDP. Video-Anrufe im Browser, die auf UDP angewiesen sind,
  können mit VPN schlechter oder gar nicht funktionieren.
- **Nicht für Geräte im eigenen Netz:** Adressen im lokalen Netzwerk (Router, `localhost`, `192.168.…`) erreicht der
  Browser weiter direkt.
- **Du bist der Betreiber.** Für den Verkehr, der über deinen Server läuft, bist du verantwortlich – gib
  Zugangsschlüssel nur an Menschen, denen du vertraust.

Der Server sieht technisch, zu welchen Rechnernamen sich der Browser verbindet (bei `https://` nicht die Inhalte). Er
schreibt **keine Ziele mit** – festgehalten werden nur Anmeldungen (Name des Schlüssels, IP-Adresse des Browsers) und
Fehler. Läuft der Server hinter einem Cloudflare-Tunnel, endet die TLS-Verbindung des Tunnels bei Cloudflare.

Zum Schutz des Servers: Zugangsschlüssel liegen dort nur als SHA-256-Prüfsumme, nach fünf falschen Schlüsseln ist eine
IP-Adresse zehn Minuten gesperrt, Ziele im internen Netz des Servers sind nicht erreichbar, und die Mail-Ports
(25, 465, 587, 2525) sind gegen Spam-Versand gesperrt. Je Schlüssel können acht Browser gleichzeitig verbunden sein.

## Server einrichten (KVM)

Voraussetzungen:

- ein eigener KVM-Server mit root-Zugang und öffentlicher IPv4-Adresse, Debian 11/12/13 oder Ubuntu 22.04/24.04
  (512 MB Arbeitsspeicher und etwa 3 GB freier Speicherplatz reichen);
- die Ports 80 und 443 sind frei (kein anderer Webserver);
- am besten eine eigene Domain, deren A-Eintrag auf den Server zeigt (z. B. `vpn.example.com`) – ohne Domain geht es
  auch, dann benutzt das Skript eine `sslip.io`-Adresse aus der IP des Servers.

Auf dem Server:

```bash
curl -fsSL -o install.sh \
  https://raw.githubusercontent.com/PwiePixel-Tech-Sole-proprietorship/CubiqBrowser/main/server/install.sh
sudo bash install.sh
```

Solange das Repository privat ist, braucht es einen GitHub-Token (github.com → Settings → Developer settings →
Fine-grained tokens, nur für dieses Repository, Permissions: Contents → Read-only): beim `curl` als
`-H "Authorization: token <GITHUB_TOKEN>"` mitgeben; das Skript fragt ihn danach einmal ab und hebt ihn für die
Updates auf.

Das Skript

1. prüft das System und installiert, was fehlt (Docker aus dem offiziellen Docker-Repository, git, curl);
2. holt den Code nach `/opt/cubiq/CubiqBrowser`;
3. fragt nach der Adresse und richtet **TLS** ein – auf einem von drei Wegen, den es selbst wählt:
   - **Cloudflare-Tunnel:** Läuft auf dem Server schon der Tunnel der Cubiq-Launcher-Website, hängt sich der VPN-Server
     dort an (keine offenen Ports);
   - **eigene Domain oder sslip.io-Adresse:** Caddy holt und erneuert ein Let's-Encrypt-Zertifikat (Ports 80/443);
   - **vorhandener Webserver:** Sind 80/443 schon belegt, lauscht der VPN-Server nur auf `127.0.0.1:8090`, und dein
     Webserver reicht `/tunnel` (WebSocket), `/health` sowie – für „VPN für alle“ und die Partner – `/servers`, `/enroll`, `/admin` und `/partners`
     dorthin durch und setzt die Adresse des Browsers als `X-Real-IP`;
4. gibt die Ports 80 und 443 frei, wenn die Firewall `ufw` aktiv ist und Caddy sie braucht – ist keine Firewall
   aktiv, bietet es bei der ersten Einrichtung an, sie einzuschalten (SSH bleibt erreichbar);
5. baut und startet den Server im Container (ohne Root-Rechte, nur lesbares Dateisystem) und prüft, ob er von außen
   erreichbar ist;
6. richtet den Befehl `cubiq-vpn` und tägliche automatische Updates ein;
7. legt den **ersten Zugangsschlüssel** an und zeigt am Ende Adresse (`wss://<Adresse>/tunnel`) und Schlüssel. Der
   Schlüssel ist nur dieses eine Mal zu sehen – gleich kopieren.

Das Skript lässt sich jederzeit erneut starten; es aktualisiert dann die vorhandene Einrichtung. Ohne Terminal
(z. B. cloud-init) fragt es nichts und nimmt Umgebungsvariablen wie `CUBIQ_VPN_DOMAIN` und `CUBIQ_VPN_EMAIL` – alle
stehen in [`server/.env.example`](server/.env.example).

### Betrieb

```bash
sudo cubiq-vpn status        # Zustand, Adresse, nächster Update-Lauf
sudo cubiq-vpn update        # neuen Stand holen, bei Änderungen neu bauen
sudo cubiq-vpn restart       # Container neu starten
sudo cubiq-vpn logs          # Meldungen ansehen (auch: logs caddy)
sudo cubiq-vpn reconfigure   # Adresse/Domain neu festlegen
sudo cubiq-vpn public on     # für alle Cubiq Browser öffnen (off = schließen, status = anzeigen)
sudo cubiq-vpn admin-key     # Verwaltungsschlüssel fürs Server-Verzeichnis neu anlegen
sudo cubiq-vpn uninstall     # entfernen (fragt nach; Daten nur auf zweite Rückfrage)
```

Die Einstellungen des Servers stehen in `/opt/cubiq/cubiq-vpn.env`, das Protokoll der automatischen Updates in
`/opt/cubiq/cubiq-vpn-update.log`.

### Schlüssel verwalten

Jedes Gerät bzw. jede Person bekommt am besten einen eigenen Schlüssel:

```bash
sudo cubiq-vpn token add <Name>      # neuen Schlüssel anlegen (wird einmal angezeigt)
sudo cubiq-vpn token list            # Namen aller Schlüssel
sudo cubiq-vpn token remove <Name>   # Schlüssel löschen
```

Nach dem Löschen werden Browser mit diesem Schlüssel innerhalb einer halben Minute getrennt.

### Im Browser eintragen

VPN-Server trägt nur der **Admin** ein: Admin-Bereich (`cubiq://admin`) → **VPN-Server** → Adresse (z. B.
`vpn.example.com` – `wss://` wird ergänzt) und Zugangsschlüssel. Der Browser prüft beides und speichert den Server
erst, wenn die Verbindung klappt. Alle anderen wählen unter Einstellungen → **Cubiq VPN** nur aus den eingetragenen
Servern aus, schalten das VPN über die Schaltfläche neben der Adressleiste ein und aus und können mit „Meine IP
prüfen“ sehen, welche Adresse Webseiten gerade sehen.

### VPN für alle Nutzer

Der Browser funktioniert **ohne VPN** ganz normal – das VPN ist ein Zusatz, den man einschalten kann, sobald es einen
Server gibt. Damit nicht jeder Nutzer Adresse und Schlüssel eintippen muss, gibt es das **Server-Verzeichnis**:

1. **Verzeichnis-Adresse festlegen** (einmal, vor dem Bauen): in [`package.json`](package.json) unter
   `cubiq.vpnDirectory` – Vorgabe `https://vpn.cubiq.studio`. Das ist die Adresse deines (ersten) Cubiq-VPN-Servers.
   Jeder Cubiq Browser fragt dort beim Start und alle drei Stunden nach der Liste der Server (`/servers`).
2. **Server für alle öffnen** – auf dem Server:

   ```bash
   sudo cubiq-vpn public on     # jeder Cubiq Browser darf sich selbst anmelden
   sudo cubiq-vpn admin-key     # Verwaltungsschlüssel fürs Verzeichnis (wird einmal angezeigt)
   ```

   Der Server unter der Verzeichnis-Adresse steht damit von selbst im Verzeichnis: **Jeder Browser zeigt ihn im
   VPN-Menü an**, und beim ersten Einschalten holt sich der Browser einen eigenen Geräteschlüssel (`/enroll`).
3. **Weitere Server freigeben** – im Admin-Bereich (`cubiq://admin`) → VPN-Server → **Für alle Nutzer**: einmal den
   Verwaltungsschlüssel eintragen, dann Adresse des Servers eingeben und „Für alle freigeben“. Der Server muss selbst
   mit `cubiq-vpn public on` geöffnet sein. Freigaben lassen sich dort auch wieder beenden.

Grenzen im offenen Betrieb (in `/opt/cubiq/cubiq-vpn.env` änderbar, danach `sudo cubiq-vpn restart`): höchstens
5 neue Geräte je Anschluss und Tag (`ENROLL_PER_IP`; bei IPv6 zählt das ganze /64-Netz), 5000 Geräte insgesamt
(`MAX_DEVICES`), 3 gleichzeitige Verbindungen je Gerät (`MAX_CLIENTS_PER_DEVICE`), 30 Tunnel je Anschluss
(`MAX_TUNNELS_PER_IP`), 1000 Geräte-Tunnel insgesamt (`MAX_TUNNELS`). Geräteschlüssel verfallen nach 90 Tagen ohne
Benutzung (`DEVICE_IDLE_DAYS`), nie benutzte schon nach zwei Tagen. Wer einen eigenen Zugangsschlüssel hat, kommt
auch dann hinein, wenn der Server voll ist. Mail-Ports bleiben gesperrt.

**Wichtig:** Über einen geöffneten Server surfen fremde Leute mit **der IP-Adresse deines Servers**. Für das, was
darüber läuft, spricht der Anbieter des Servers dich an. Der Server protokolliert weiterhin keine Ziele. Wer das nicht
möchte, lässt den Server geschlossen (`cubiq-vpn public off`) und vergibt Zugangsschlüssel von Hand.

## Seiten übersetzen

Auf öffentlichen Webseiten steht in der Adressleiste ein Übersetzen-Symbol. Ein Klick, Zielsprache wählen – die Seite
wird über **Google Übersetzer** neu geladen; „Original anzeigen“ führt zurück. Dafür geht die Adresse der Seite an
Google (nur auf Klick, nie von selbst). Seiten, für die man angemeldet sein muss, und Adressen im eigenen Netz lassen
sich so nicht übersetzen. Mit Cubiq VPN läuft auch das durch den Tunnel.

## Admin-Bereich

Die Verwaltung des Browsers liegt unter der Adresse `cubiq://admin`. **Im Browser führt nichts dorthin** – kein
Menüpunkt, kein Knopf, kein Hinweis; man tippt die Adresse selbst in die Adressleiste. Beim ersten Öffnen legt man ein
Admin-Passwort fest (mindestens 8 Zeichen); gespeichert wird davon nur ein Hash. Entsperrt bleibt der Bereich, bis man
ihn sperrt, den Browser beendet oder 15 Minuten nichts darin tut. Nach fünf falschen Versuchen gibt es eine wachsende
Wartezeit.

Nur der Admin kann

- **VPN-Server** eintragen und entfernen,
- hochgeladene **Add-ons** freigeben oder ablehnen, Add-ons direkt installieren und entfernen,
- **Partner** festlegen und für alle Nutzer veröffentlichen.

Das Passwort lässt sich nicht wiederherstellen. Der Schutz gilt innerhalb des Browsers: Wer die Dateien im
Benutzerordner der App von Hand ändern kann, kommt daran vorbei. Die Adresse selbst ist kein Geheimnis (sie steht in
diesem Quelltext) – geschützt ist der Bereich durch das Passwort.

## Partner

Im Admin-Bereich (`cubiq://admin` → **Partner**) legst du Partner fest, auf die der Browser hinweist. Je Partner: Name,
kurzer Text, Adresse (nur `https://`), optional ein Bild, und wo er erscheinen soll:

- **Kachel auf der Startseite** – dauerhaft, bis zu drei Partner gleichzeitig (bei mehr wechseln sie durch);
- **Leiste unter der Adressleiste** – höchstens einmal am Tag, erscheint nur auf der Startseite (nie mitten auf einer
  Webseite) und bleibt, bis man sie schließt;
- **Einblendung (Popup)** – eine Karte in der Ecke der Startseite, nach dem Start oder auf einem neuen Tab, höchstens
  so oft, wie du einstellst (Vorgabe: einmal in 24 Stunden – egal, wie viele Partner es gibt). Sie nimmt niemandem
  das Tippen weg und zählt erst als gezeigt, wenn sie wirklich zu sehen war.

Die Hinweise zeigt **der Browser selbst** (Startseite und Bedienoberfläche), nicht eine Webseite. Cubiq Shield filtert
Webseiten und lässt sie deshalb unberührt. Sie sind immer als **„Anzeige“** gekennzeichnet, lassen sich schließen und
erscheinen nicht in privaten Fenstern (dort nur die Kacheln). Bilder werden in die Liste eingebettet – beim Anzeigen
wird nichts von fremden Servern geladen, und es wird **nicht gezählt oder gemeldet**, wer was sieht oder anklickt.

**Für alle Nutzer:** Was du einträgst, gilt zuerst nur in deinem Browser (so siehst du sofort, wie es aussieht). Mit
**„Für alle veröffentlichen“** geht die Liste an das Server-Verzeichnis (dasselbe wie bei „VPN für alle Nutzer“, mit
dem Verwaltungsschlüssel); jeder Cubiq Browser holt sie beim Start und alle drei Stunden ab. Höchstens zwölf Partner,
Bilder höchstens 2048 × 2048 Punkte und rund 110 KB (das Formular verkleinert von selbst). Nach dem Veröffentlichen
gilt in deinem Browser wieder der veröffentlichte Stand – auch wenn du ihn später von einem anderen Gerät aus änderst.

## Add-ons

Der Cubiq Browser lädt Add-ons im **WebExtension-Format** – demselben Format wie bei Chrome und Firefox (ein Ordner mit
`manifest.json`). **Jeder kann ein Add-on hochladen** (Menü → Add-ons, `cubiq://addons`), aus einem Ordner oder einer
Datei (`.zip`, `.crx`, `.xpi`). Es wird sofort **automatisch geprüft** – Manifest, Größe, Berechtigungen, Hinweise auf
nachgeladenen oder verschleierten Code, Zugriff auf Passwortfelder – und läuft erst, wenn der Admin es **freigegeben**
hat. Add-ons mit Berechtigungen, die über den Browser hinausreichen, werden gar nicht erst angenommen.

Unterstützt werden vor allem Inhaltsskripte, Hintergrundskript, Popup und Optionsseite sowie `chrome.storage` und
`chrome.runtime`; nicht jede Schnittstelle steht zur Verfügung, und einen Add-on-Store oder automatische
Aktualisierungen gibt es nicht. In privaten Fenstern laufen keine Add-ons. Freigegebene Add-ons mit Popup erreicht man
über das Puzzle-Symbol neben der Adressleiste.

Wie man ein eigenes Add-on schreibt, steht in [`docs/ADDONS.md`](docs/ADDONS.md); ein Beispiel liegt unter
[`addons/`](addons).

## Passwörter

Der eingebaute Passwort-Manager ersetzt ein Zusatzprogramm wie 1Password oder Bitwarden für den Browser: Nach einer
Anmeldung bietet er an, die Zugangsdaten zu speichern, füllt sie beim nächsten Besuch aus, schlägt bei der
Registrierung sichere Passwörter vor und verwaltet alles unter Menü → **Passwörter** (`cubiq://passwords`).

- Gespeichert und ausgefüllt wird nur auf verschlüsselten Seiten (`https://`) und auf dem eigenen Rechner
  (`localhost`).
- Alles liegt nur auf diesem Gerät, es gibt keine Synchronisierung. In privaten Fenstern wird ausgefüllt, aber nichts
  Neues gespeichert.

### Tresorpasswort

Alle Passwörter und 2-Faktor-Geheimnisse sind mit einem Tresorschlüssel verschlüsselt, der sich nur mit dem
**Tresorpasswort** öffnen lässt (scrypt und AES-256-GCM). Das Tresorpasswort ist **Pflicht**: Beim ersten Speichern
oder beim ersten Klick auf das Schlüssel-Symbol legt man es fest (mindestens 10 Zeichen). Ohne es lässt sich nichts
ansehen, kopieren, ausfüllen oder speichern.

- **Entsperrt bleibt der Tresor 7 Tage**, danach fragt der Browser das Tresorpasswort wieder ab – auch über einen
  Neustart hinweg. Der Tresorschlüssel liegt dafür, verschlüsselt mit dem Schlüsselbund des Systems (Windows: an den
  Benutzer gebunden), samt Ablaufzeit im Profil. Wählbar unter Passwörter → Tresor → „Entsperrt lassen“: 7 Tage,
  1 Tag, bis zum Beenden des Browsers oder 15 Minuten ohne Benutzung. Ohne Schlüsselbund (manche Linux-Systeme) gilt
  das Entsperren höchstens bis zum Beenden.
- **Sofort sperren** geht über das Schlüssel-Symbol („Tresor sperren“) oder die Passwort-Seite; auf Wunsch sperrt
  der Tresor mit, wenn der Computer gesperrt wird oder in den Ruhezustand geht.
- Nach fünf falschen Eingaben gibt es eine wachsende Wartezeit.
- Das Tresorpasswort lässt sich ändern, aber **nicht wiederherstellen**. Wer es vergisst, kann den Tresor nur
  zurücksetzen; dabei wird alles gelöscht.
- Kopierte Passwörter und Codes verschwinden nach 30 Sekunden wieder aus der Zwischenablage.
- Seitenadressen und Benutzernamen bleiben lesbar gespeichert (damit das Schlüssel-Symbol zeigen kann, ob es für eine
  Seite etwas gibt); geschützt sind Passwörter und 2-Faktor-Geheimnisse. Gegen Schadsoftware, die auf dem Rechner
  mitliest, während der Tresor offen ist, hilft kein Tresorpasswort.

Wer schon Passwörter aus einer älteren Version gespeichert hat, legt beim nächsten Öffnen einmal das Tresorpasswort
fest; dabei wird alles mit dem neuen Tresorschlüssel neu verschlüsselt. Bis dahin wird nichts ausgefüllt.

### Schlüssel-Symbol in der Adressleiste

Auf jeder Webseite steht in der Adressleiste ein Schlüssel – grün, wenn es für die Seite ein Konto gibt, gelb, solange
der Tresor gesperrt ist. Ein Klick öffnet:

- die **Konten dieser Seite**: ausfüllen, Benutzername, Passwort oder 2-Faktor-Code kopieren;
- den **Passwort-Generator**: Länge (8–64), mit/ohne Ziffern und Sonderzeichen, Stärke-Anzeige; „In die Seite
  eintragen“ füllt das neue Passwort samt Wiederholung aus;
- die **Suche im ganzen Tresor** (kopieren; ausfüllen nur auf der passenden Seite);
- „Alle Passwörter“ und „Tresor sperren“.

Ist der Tresor gesperrt oder noch nicht eingerichtet, fragt das Menü zuerst nach dem Tresorpasswort.

### Menü am Anmeldefeld

Klickt man auf einer Seite in ein Anmelde- oder Passwortfeld, erscheint darunter ein kleines Menü: gespeicherte Konten
der Seite zum Auswählen, bei Registrierungs- und „Passwort ändern“-Formularen **„Sicheres Passwort vorschlagen“**,
bei gesperrtem Tresor „Tresor entsperren“. Das Menü liegt abgeschottet in der Seite (geschlossener Schattenbaum): Die
Webseite sieht weder Kontonamen noch Passwörter, bevor man selbst eines auswählt. Abschaltbar zusammen mit dem
automatischen Ausfüllen unter Einstellungen → Passwörter.

### Sicherheits-Check, Import und Export

Auf der Passwort-Seite zeigt der **Sicherheits-Check** schwache, mehrfach benutzte und über ein Jahr alte Passwörter
(geprüft nur auf diesem Rechner), jeweils mit einem Knopf zur Seite, um das Passwort zu ändern. Auf Knopfdruck prüft
**„Datenlecks prüfen“** die Passwörter gegen „Have I Been Pwned“: Dabei geht für jedes Passwort nur der Anfang seines
SHA-1-Fingerabdrucks (5 Zeichen) hinaus; die Liste der passenden Fingerabdrücke wird hier verglichen – das Passwort
selbst verlässt nie den Rechner.

**Importieren** liest die CSV-Ausfuhr von Chrome, Edge, Brave, Firefox, 1Password und Bitwarden (samt 2-Faktor als
`otpauth://`-Adresse, wo vorhanden). **Exportieren** schreibt alle Einträge als CSV-Datei – nur nach erneuter Eingabe
des Tresorpassworts, und mit dem deutlichen Hinweis, dass diese Datei nicht verschlüsselt ist.

### 2-Faktor-Codes

Zeigt eine Seite beim Einrichten der Zwei-Faktor-Anmeldung einen QR-Code, genügt Menü → **2-Faktor hinzufügen**: Der
Browser sucht den QR-Code auf der sichtbaren Seite, legt das Geheimnis verschlüsselt im selben Tresor ab und erzeugt
ab dann die Zahlencodes (TOTP, wie bei Authenticator-Apps). Den aktuellen Code zeigt die Passwort-Seite mit
Restlaufzeit; Felder, die ausdrücklich einen Einmal-Code erwarten, füllt der Browser selbst aus. Gescannt wird nur,
was im Tab gerade zu sehen ist – es geht kein Bild und kein Geheimnis ins Netz. Wer den zweiten Faktor im selben
Browser aufbewahrt wie das Passwort, hat allerdings beides an einem Ort; das ist bequemer, aber weniger getrennt als
eine App auf dem Handy.

## Entwickeln

Voraussetzung: Node.js 22.12 oder neuer. Kein Build-Schritt, keine Frameworks – der Code läuft so, wie er im
Repository steht.

```bash
npm install        # Electron, electron-builder und ws
npm start          # Browser starten
npm run check      # schnelle Prüfung ohne Browser-Start: Syntax, Verweise, Texte (DE/EN), Symbole
npm run dist:win   # Windows-Setup und portable .exe nach dist/
```

`npm run dist:win` läuft am einfachsten unter Windows (unter Linux braucht electron-builder dafür Wine); für Linux
und macOS gibt es `npm run dist:linux` und `npm run dist:mac`. Den VPN-Server zum Ausprobieren ohne Installer:

```bash
cd server && docker compose up -d --build
docker compose exec cubiq-vpn node server.mjs token add test
```

Er lauscht dann auf `127.0.0.1:8090`; im Browser als `ws://127.0.0.1:8090` eintragen.

## Releases

Bei jeder neuen Version baut GitHub Actions ([`.github/workflows/release.yml`](.github/workflows/release.yml)) die
Windows-Programme – `CubiqBrowser-Setup-<Version>.exe` (Installer) und `CubiqBrowser-Portable-<Version>.exe` (ohne
Installation) – und erstellt daraus das GitHub-Release. Wie eine neue Version entsteht, steht in
[`docs/RELEASE.md`](docs/RELEASE.md).

Die `.exe` ist **nicht signiert**. Windows SmartScreen meldet deshalb beim ersten Start „Der Computer wurde durch
Windows geschützt“ – über „Weitere Informationen“ → „Trotzdem ausführen“ geht es weiter. Lade den Browser nur von der
Release-Seite dieses Repositorys.

## Datenschutz

**Bleibt auf dem Gerät** – im Benutzerordner der App (Windows: `%APPDATA%\Cubiq Browser`, Linux:
`~/.config/Cubiq Browser`, macOS: `~/Library/Application Support/Cubiq Browser`):

- Einstellungen, Lesezeichen, Verlauf (höchstens 15 000 Einträge), Kacheln der Startseite, Download-Liste, die letzte
  Sitzung (offene Tabs) und der Zähler geblockter Anfragen – als einfache JSON-Dateien;
- Cookies, Website-Daten und Cache der besuchten Seiten (das Chromium-Profil);
- der Hash des Admin-Passworts, installierte Add-ons und gespeicherte Passwörter (verschlüsselt, siehe oben);
- VPN-Server mit Zugangsschlüssel. Der Schlüssel wird über den Schlüsselbund des Systems verschlüsselt (Windows DPAPI,
  macOS-Schlüsselbund, unter Linux der Schlüsselbund der Arbeitsumgebung). Gibt es keinen, liegt er unverschlüsselt in
  der Einstellungsdatei.

Private Fenster speichern davon nichts. Es gibt kein Konto, keine Synchronisierung und keine Telemetrie.

**Geht ins Netz** – außer den Seiten, die du selbst aufrufst:

- **Suchvorschläge:** Was du in die Adressleiste tippst, geht an die gewählte Suchmaschine. Abschaltbar unter
  Einstellungen → Suche; dann kommen Vorschläge nur aus Verlauf und Lesezeichen.
- **Filterlisten:** solange sie eingeschaltet sind (Vorgabe: an) – kurz nach dem Start, wenn die Listen fehlen oder
  älter als acht Stunden (Engine) bzw. drei Tage (Rechner-Liste) sind, sowie auf Knopfdruck. Geladen wird direkt von
  den Herausgebern: `easylist.to`, `ublockorigin.github.io` (Ausweich-Adressen `ublockorigin.pages.dev` und
  `cdn.jsdelivr.net`), `secure.fanboy.co.nz`, `pgl.yoyo.org`, dazu die Skripte der Listen von `cdn.ghostery.com` und
  die Rechner-Liste von `raw.githubusercontent.com`. Abschaltbar unter Einstellungen → Cubiq Shield.
- **VPN-Verzeichnis:** beim Start, alle drei Stunden und beim Öffnen des VPN-Menüs (höchstens einmal pro Minute) ein
  Abruf der Server-Liste von der eingebauten Verzeichnis-Adresse (`cubiq.vpnDirectory`, siehe „VPN für alle Nutzer“).
  Ist das VPN eingeschaltet, geht dieser Abruf durch den Tunnel. Übertragen wird nichts außer der Anfrage
  selbst; der Betreiber des Verzeichnisses sieht dabei wie jeder Webserver die IP-Adresse. Beim ersten Verbinden mit
  einem freigegebenen Server meldet sich der Browser dort an und bekommt einen zufälligen Geräteschlüssel.
- **Partner:** zusammen mit dem VPN-Verzeichnis ein Abruf der Partner-Liste (`/partners`) – nur, wenn sich etwas
  geändert hat, wird sie übertragen. Sonst entsteht durch die Partner-Hinweise kein Netzverkehr, bis du einen anklickst.
- **Datenleck-Prüfung der Passwörter:** nur auf Knopfdruck (Passwort-Seite → Sicherheits-Check) – je Passwort eine
  Anfrage an `api.pwnedpasswords.com` mit den ersten 5 Zeichen seines SHA-1-Fingerabdrucks, nie das Passwort selbst.
  Mit eingeschaltetem VPN durch den Tunnel.
- **IP-Prüfung:** nur auf Knopfdruck, eine Anfrage an `api.ipify.org`.
- **Übersetzen:** nur auf Klick – die Seite wird dann über `translate.google.com` geladen (die Adresse der Seite geht
  an Google).
- **DNS-over-HTTPS:** Chromium läuft im Modus „automatic“ – Namen werden verschlüsselt über Quad9
  (`dns.quad9.net`) bzw. Cloudflare (`cloudflare-dns.com`) aufgelöst, sonst über das DNS des Systems. Mit Cubiq VPN
  löst stattdessen der VPN-Server die Namen auf.
- **Rechtschreibprüfung:** Chromium lädt die Wörterbücher (Deutsch, Englisch) unter Windows und Linux einmalig von
  einem Google-Server.
- **Cubiq VPN:** die Verbindung zu deinem eigenen Server.

Der Browser sucht nicht von selbst nach Updates – neue Versionen gibt es auf der Release-Seite.

## Lizenz und Autor

© PwiePixel · [Cubiq Studio](https://cubiq.studio) – Kontakt: github@pixelcst.tech. Alle Rechte vorbehalten, sofern
nicht anders angegeben.

Der Browser enthält Bestandteile anderer: Electron und Chromium, das Paket `ws` (MIT) und die Schrift Inter
(SIL Open Font License 1.1, siehe [`src/pages/res/OFL-Inter.txt`](src/pages/res/OFL-Inter.txt)) – sie liegt im
Programm selbst, keine Google Fonts. Einzelheiten stehen in [`LICENSE-HINWEISE.md`](LICENSE-HINWEISE.md).
