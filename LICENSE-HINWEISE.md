# Hinweise zu fremden Bestandteilen

Der Cubiq Browser und der Cubiq-VPN-Server sind von PwiePixel · [Cubiq Studio](https://cubiq.studio). Für den eigenen
Code, das Design, das Logo und die Texte gilt: © PwiePixel · Cubiq Studio – alle Rechte vorbehalten, sofern nicht
anders angegeben. „Cubiq“ und das Würfel-Logo sind Kennzeichen von Cubiq Studio.

Diese Datei nennt die Bestandteile anderer, auf denen das Projekt aufbaut, und unter welchen Lizenzen sie stehen. Ihre
Lizenzen bleiben unberührt; die Rechte daran liegen bei den jeweiligen Urhebern.

## Im Programm enthalten

| Bestandteil | Wofür | Lizenz | Wo der Lizenztext liegt |
|---|---|---|---|
| [Electron](https://www.electronjs.org) 45 | Grundgerüst des Browsers | MIT – © Electron contributors, © 2013–2020 GitHub Inc. | `LICENSE.electron.txt` im Programmordner |
| [Chromium](https://www.chromium.org) samt der darin enthaltenen Bibliotheken (u. a. V8, Node.js, FFmpeg) | Darstellung der Webseiten, Netzwerk, JavaScript | BSD-3-Clause (Chromium) und die Lizenzen der einzelnen Bibliotheken, darunter MIT, Apache-2.0 und LGPL | `LICENSES.chromium.html` im Programmordner |
| [ws](https://github.com/websockets/ws) 8.18.3 | WebSocket-Tunnel von Cubiq VPN (im Browser und im Server) | MIT – siehe unten | `node_modules/ws/LICENSE`, Text unten |
| [jsQR](https://github.com/cozmo/jsQR) 1.4.0 | Liest den QR-Code beim Einrichten von 2-Faktor-Codes | Apache-2.0 – © cozmo | `node_modules/jsqr/LICENSE` (im Programm enthalten) |
| [@ghostery/adblocker](https://github.com/ghostery/adblocker) 2.20.3 | Filter-Engine von Cubiq Shield (wertet die Filterlisten aus) | MPL-2.0 – © Ghostery GmbH; unverändert eingebunden, Quelltext unter dem Link | `node_modules/@ghostery/adblocker/LICENSE` (im Programm enthalten) |
| [Inter](https://rsms.me/inter/) | Schrift der Oberfläche und der internen Seiten (`src/pages/res/inter.woff2`) | SIL Open Font License 1.1 – © 2016 The Inter Project Authors | [`src/pages/res/OFL-Inter.txt`](src/pages/res/OFL-Inter.txt) |

Die beiden Dateien `LICENSE.electron.txt` und `LICENSES.chromium.html` legt electron-builder beim Bauen in den
Programmordner; sie werden mit jedem Release ausgeliefert. `LICENSES.chromium.html` ist die vollständige und
maßgebliche Liste aller Bibliotheken, die in Chromium stecken.

Die Schrift Inter liegt im Programm selbst und wird nicht von fremden Servern geladen. Sie darf nach der
SIL Open Font License zusammen mit dem Programm weitergegeben, aber nicht für sich allein verkauft werden.

## Nur zum Bauen benutzt

Diese Werkzeuge stecken nicht im Quelltext des Browsers, erzeugen aber die fertigen Programme:

| Werkzeug | Wofür | Lizenz |
|---|---|---|
| [electron-builder](https://www.electron.build) 26 | Packt den Browser zu Setup und portabler `.exe` (bzw. AppImage, deb, dmg) | MIT |
| [NSIS](https://nsis.sourceforge.io) | Windows-Setup; ein Teil davon steckt in der Setup-Datei | zlib/libpng-Lizenz |

## Auf dem VPN-Server

Der Server besteht aus `server/server.mjs` (eigener Code) und dem Paket `ws` (MIT, siehe unten). Der Installer holt
dazu fertige Container-Images, die nicht Teil dieses Repositorys sind und unter ihren eigenen Lizenzen stehen:

| Image | Wofür | Lizenz der Software |
|---|---|---|
| `node:22-alpine` | Laufzeit des VPN-Servers (Node.js auf Alpine Linux) | Node.js: MIT; Alpine Linux: Lizenzen der enthaltenen Pakete |
| `caddy:2` | TLS-Abschluss mit Let's-Encrypt-Zertifikat (nur beim Weg „eigene Domain / sslip.io“) | Apache-2.0 |
| `cloudflare/cloudflared` | Cloudflare-Tunnel (nur, wenn der Tunnel der Launcher-Website mitbenutzt wird) | Apache-2.0 |

Docker selbst installiert der Installer aus dem offiziellen Docker-Repository (Docker Engine: Apache-2.0).

## Nicht enthalten, aber ansprechbar

- **Filterlisten der Engine:** EasyList, EasyPrivacy, EasyList Germany und Fanboys Cookie-Liste (© The EasyList
  authors, wahlweise GPL-3.0 oder CC BY-SA 3.0), die uBlock-Filter (© Raymond Hill und Mitwirkende, GPL-3.0) samt
  ihren Skripten (als fertiges Paket vom Ghostery-Projekt) und Peter Lowe’s Liste. Sie sind nicht Teil des Programms:
  Der Browser lädt sie zur Laufzeit direkt von ihren Herausgebern (`easylist.to`, `ublockorigin.github.io`,
  `secure.fanboy.co.nz`, `pgl.yoyo.org`, `cdn.ghostery.com`) und legt das Ergebnis im Benutzerordner ab.
- **Zusatz-Filterliste:** In den Einstellungen ist als Vorgabe die Adresse der Hosts-Liste von
  [StevenBlack/hosts](https://github.com/StevenBlack/hosts) (MIT) eingetragen. Die Liste ist nicht Teil des Programms;
  sie wird nur geladen, wenn sie eingeschaltet wird, und liegt dann im Benutzerordner der App.
- **Eingebaute Blockliste:** `src/main/blocklist.js` ist eine eigene Zusammenstellung von Rechnernamen bekannter
  Werbe- und Tracking-Dienste.
- **Suchmaschinen:** DuckDuckGo, Startpage, Brave Search, Google, Bing und Ecosia sind nur als Adressen hinterlegt. Die
  Namen sind Marken ihrer Inhaber; es besteht keine Verbindung zu diesen Anbietern.
- **Dienste:** `api.ipify.org` (IP-Prüfung auf Knopfdruck), Quad9 und Cloudflare (DNS-over-HTTPS), Let's Encrypt und
  `sslip.io` (Zertifikat und Adresse des VPN-Servers) sind Dienste Dritter mit eigenen Bedingungen.
- Electron, Chromium, Node.js, Windows, Docker, Cloudflare, GitHub und alle weiteren genannten Namen sind Marken ihrer
  jeweiligen Inhaber.

## Lizenztexte

### MIT-Lizenz – ws

```
Copyright (c) 2011 Einar Otto Stangvik <einaros@gmail.com>
Copyright (c) 2013 Arnout Kazemier and contributors
Copyright (c) 2016 Luigi Pinca and contributors

Permission is hereby granted, free of charge, to any person obtaining a copy of
this software and associated documentation files (the "Software"), to deal in
the Software without restriction, including without limitation the rights to
use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of
the Software, and to permit persons to whom the Software is furnished to do so,
subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS
FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR
COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER
IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN
CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
```

### MIT-Lizenz – Electron

```
Copyright (c) Electron contributors
Copyright (c) 2013-2020 GitHub Inc.

Permission is hereby granted, free of charge, to any person obtaining
a copy of this software and associated documentation files (the
"Software"), to deal in the Software without restriction, including
without limitation the rights to use, copy, modify, merge, publish,
distribute, sublicense, and/or sell copies of the Software, and to
permit persons to whom the Software is furnished to do so, subject to
the following conditions:

The above copyright notice and this permission notice shall be
included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE
LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION
OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION
WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
```

### SIL Open Font License 1.1 – Inter

Der vollständige Text steht in [`src/pages/res/OFL-Inter.txt`](src/pages/res/OFL-Inter.txt).

---

Fehlt hier etwas oder stimmt eine Angabe nicht? Bitte an github@pixelcst.tech schreiben.
