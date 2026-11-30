# So veröffentlichst du eine neue Version

Ein Release entsteht vollautomatisch: GitHub Actions baut die Windows-Programme und die Linux-Pakete, schreibt die
Release-Notizen und stellt alles auf die Release-Seite. Du musst nur sagen, **welche Version** es sein soll – auf
einem der drei Wege unten. Alle drei führen zum selben Ergebnis; nimm den, der dir gerade am bequemsten ist.

Die Versionsnummer hat die Form `1.2.3` (Haupt-, Neben-, Fehlerversion). Eine Nummer mit Zusatz wie `1.3.0-beta.1`
wird automatisch als Vorabversion gekennzeichnet.

## Variante 1 – per Knopfdruck (am einfachsten)

1. Auf GitHub: **Actions → Release → Run workflow**.
2. Branch `main` stehen lassen, bei **Neue Version** die Nummer eintragen, zum Beispiel `1.1.0`.
3. **Run workflow** anklicken.

Der Workflow trägt die Version in `package.json` (und `package-lock.json`) ein, committet das als
`github-actions[bot]` nach `main`, legt den Tag `v1.1.0` an und baut. Nach etwa 10 bis 15 Minuten steht das Release
online.

Bleibt das Feld leer, wird die Version veröffentlicht, die schon in `package.json` steht. So holst du auch ein
Release nach, bei dem ein früherer Lauf abgebrochen ist.

> Ist `main` so geschützt, dass der Workflow nicht direkt hineinschreiben darf, scheitert das Eintragen der Version.
> Nimm dann Variante 2.

## Variante 2 – Version in `package.json` ändern

1. In `package.json` die Zeile `"version"` ändern, zum Beispiel auf `"1.1.0"`.
2. Committen und nach `main` pushen (oder den Pull Request nach `main` mergen).

Der Workflow bemerkt die neue Version, legt den Tag `v1.1.0` selbst an und baut. Ändert sich an `package.json`
etwas anderes als die Version, passiert nichts.

Das gilt auch für den allerersten Merge nach `main`: Dort gibt es `package.json` vorher noch nicht, die Version
zählt also als neu – und das erste Release (`v1.0.0`) entsteht von selbst.

Tipp: `npm version 1.1.0 --no-git-tag-version` ändert `package.json` und `package-lock.json` in einem Zug.

## Variante 3 – Tag pushen

```bash
npm version 1.1.0        # ändert package.json, committet und legt den Tag v1.1.0 an
git push origin main v1.1.0
```

Der Tag muss zur Version in `package.json` passen (`v1.1.0` ↔ `"1.1.0"`), sonst bricht der Workflow mit einer
klaren Meldung ab. Branch und Tag dürfen zusammen gepusht werden – gebaut wird trotzdem nur einmal.

## Was am Ende im Release liegt

| Datei | Wofür |
|---|---|
| `CubiqBrowser-Setup-1.1.0.exe` | Windows-Setup – das ist die Datei für die meisten |
| `CubiqBrowser-Portable-1.1.0.exe` | Windows ohne Installation |
| `CubiqBrowser-1.1.0.AppImage` | Linux, läuft ohne Installation |
| `cubiq-browser_1.1.0_amd64.deb` | Linux-Paket für Debian und Ubuntu |
| `SHA256SUMS.txt` | Prüfsummen aller Dateien |
| `CubiqBrowser-Setup-1.1.0.exe.blockmap`, `latest.yml` | technische Begleitdateien von electron-builder – sie liegen bei, falls er sie erzeugt |

Dazu kommen die Release-Notizen: oben die Änderungen seit der letzten Version (aus den Betreffzeilen der Commits,
gruppiert nach „Neu“, „Behoben“, „Verbessert“ …), darunter die Anleitung zur Installation samt Hinweis zu Windows
SmartScreen. Gute Betreffzeilen ergeben also gute Notizen – beginnt eine Zeile mit `Neu:`, `Behoben:` oder
`Verbessert:` (oder `feat:`, `fix:` …), landet sie im passenden Abschnitt. Den Text kannst du nach dem
Veröffentlichen auf der Release-Seite jederzeit von Hand nachbessern.

Vorschau der Notizen am eigenen Rechner: `node scripts/release-notes.js`

## Wenn etwas nicht klappt

- **Der Lauf ist rot.** Unter Actions den Lauf öffnen – die Fehlermeldung steht oben in der Zusammenfassung.
  War es nur vorübergehend (Netz, Download), **Re-run failed jobs** wählen. Hast du den Fehler mit einem neuen
  Commit behoben, zeigt der Tag noch auf den alten Stand: entweder eine neue Versionsnummer nehmen oder den Tag
  löschen (`git push origin :refs/tags/v1.2.3`) und Variante 1 mit leerem Feld starten.
- **Die Prüfung schlägt fehl.** Vor jedem Bau läuft `npm run check` (Syntax, Verweise, Texte auf Deutsch und
  Englisch, Symbole, verbotene Wörter, Versionsnummer). Am eigenen Rechner zeigt derselbe Befehl dieselben Fehler.
- **Nur der Linux-Bau scheitert.** Das Release erscheint trotzdem mit den Windows-Programmen. **Re-run failed jobs**
  baut die Linux-Pakete nach und ergänzt sie.
- **Der Lauf endet grün, aber ohne Release.** Dann gab es nichts zu tun: Die Version ist unverändert oder schon
  veröffentlicht. Der Grund steht als Hinweis im Lauf.
- **Eine Version soll noch einmal neu gebaut werden.** Auf GitHub erst das Release, dann den Tag löschen und den
  Workflow neu starten. Besser ist fast immer eine neue Nummer (`1.1.1`), denn manche haben die alte Datei schon
  geladen.

Bei Pull Requests und Pushes auf andere Branches läuft nur `.github/workflows/build.yml`: die Prüfung und ein
Windows-Testbuild, ohne Release.

## Signieren (optional)

Ohne Zertifikat werden die Windows-Programme **unsigniert** gebaut. Windows SmartScreen warnt dann beim Start („Der
Computer wurde durch Windows geschützt“); die Release-Notizen sagen das offen und erklären, wie man fortfährt.
Weg bekommt man die Warnung nur mit einem Code-Signing-Zertifikat einer anerkannten Zertifizierungsstelle – das
kostet Geld, und auch dann kann SmartScreen bei einem neuen Zertifikat noch eine Weile warnen.

Hast du ein Zertifikat als `.pfx`-Datei, genügen zwei Secrets unter **Settings → Secrets and variables → Actions**:

| Secret | Inhalt |
|---|---|
| `CSC_LINK` | die `.pfx`-Datei als Base64-Text (oder eine https-Adresse, unter der sie liegt) |
| `CSC_KEY_PASSWORD` | das Passwort der `.pfx`-Datei |

Base64-Text in die Zwischenablage legen (PowerShell):

```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes("zertifikat.pfx")) | Set-Clipboard
```

Sind beide Secrets gesetzt, signiert electron-builder beim nächsten Release von selbst; die Notizen schreiben dann
„signiert“ – aber nur, wenn Windows die Signatur am fertigen Setup wirklich als gültig anerkennt. Die Secrets
stehen nur dem einen Bauschritt zur Verfügung und tauchen in keinem Protokoll auf.

Wichtig zu wissen: Viele Zertifizierungsstellen geben Code-Signing-Zertifikate heute nur noch auf einem
Hardware-Schlüssel oder als Cloud-Dienst aus – eine `.pfx`-Datei gibt es dann nicht. Dafür ist dieser Workflow
**nicht** vorbereitet; das braucht eine eigene Einrichtung in `package.json` und im Workflow.
