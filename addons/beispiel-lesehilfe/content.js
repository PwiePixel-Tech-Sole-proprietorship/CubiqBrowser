// Lesehilfe (Beispiel-Add-on für den Cubiq Browser) – Inhaltsskript.
//
// Dieses Skript läuft in jeder http/https-Seite (siehe "content_scripts" in manifest.json). Es darf die Seite lesen
// und verändern, sieht aber nicht die Variablen der Seite – es lebt in einer eigenen, abgeschirmten Umgebung.
//
// Aufgabe: Die Klasse "cubiq-lesehilfe" am <html>-Element setzen oder entfernen. Was die Klasse bewirkt, steht in
// content.css. Der Zustand liegt in chrome.storage.local:
//   aktiv    true/false   Lesehilfe an oder aus (gilt für alle Seiten)
//   schrift  Zahl         Schriftgröße in Pixel (stellt die Optionsseite ein)
// Ändert das Popup oder die Optionsseite einen Wert, meldet chrome.storage.onChanged das hier – in jedem offenen Tab.

(function () {
  'use strict';

  const KLASSE = 'cubiq-lesehilfe';
  const VORGABE = { aktiv: false, schrift: 20 };
  const SCHRIFT_MIN = 16;
  const SCHRIFT_MAX = 28;

  let zustand = { aktiv: VORGABE.aktiv, schrift: VORGABE.schrift };

  // Wird das Add-on ausgeschaltet oder entfernt, bleibt dieses Skript in schon offenen Seiten zurück – ohne
  // Verbindung zum Add-on. Jeder Aufruf von chrome.* wirft dann einen Fehler. Deshalb: abfangen und still bleiben.
  function sicher(aufruf) {
    try {
      aufruf();
    } catch (fehler) {
      /* Add-on ist nicht mehr da */
    }
  }

  function schriftAus(wert) {
    const zahl = Math.round(Number(wert));
    if (!Number.isFinite(zahl)) return VORGABE.schrift;
    return Math.min(SCHRIFT_MAX, Math.max(SCHRIFT_MIN, zahl));
  }

  // Übernimmt neue Werte und bringt die Seite auf den Stand.
  function anwenden(werte) {
    if (werte && typeof werte.aktiv === 'boolean') zustand.aktiv = werte.aktiv;
    if (werte && werte.schrift !== undefined) zustand.schrift = schriftAus(werte.schrift);
    const html = document.documentElement;
    if (!html) return;
    html.classList.toggle(KLASSE, zustand.aktiv);
    if (zustand.aktiv) html.style.setProperty('--cubiq-lesehilfe-schrift', zustand.schrift + 'px');
    else html.style.removeProperty('--cubiq-lesehilfe-schrift');
  }

  // Kleine Meldung unten rechts, damit man nach Alt+L sieht, was passiert ist.
  let hinweisUhr = 0;
  function hinweis(text, an) {
    if (!document.body) return;
    let kasten = document.querySelector('.cubiq-lesehilfe-hinweis');
    if (!kasten) {
      kasten = document.createElement('div');
      kasten.className = 'cubiq-lesehilfe-hinweis';
      kasten.setAttribute('role', 'status');
      document.body.appendChild(kasten);
    }
    kasten.textContent = text; // immer als Text, nie als HTML
    kasten.classList.toggle('ist-an', an);
    clearTimeout(hinweisUhr);
    hinweisUhr = setTimeout(function () {
      kasten.remove();
    }, 1600);
  }

  function umschalten() {
    const neu = !zustand.aktiv;
    anwenden({ aktiv: neu }); // sofort sichtbar …
    hinweis(neu ? 'Lesehilfe an' : 'Lesehilfe aus', neu);
    sicher(function () {
      chrome.storage.local.set({ aktiv: neu }); // … und für alle Tabs gemerkt
    });
  }

  // 1. Beim Laden der Seite den gespeicherten Zustand holen.
  sicher(function () {
    chrome.storage.local.get(VORGABE, function (werte) {
      if (chrome.runtime.lastError) return;
      anwenden(werte);
    });
  });

  // 2. Auf Änderungen hören (Popup, Optionsseite oder Alt+L in einem anderen Tab).
  sicher(function () {
    chrome.storage.onChanged.addListener(function (aenderungen, bereich) {
      if (bereich !== 'local') return;
      const werte = {};
      if (aenderungen.aktiv) werte.aktiv = aenderungen.aktiv.newValue === true;
      if (aenderungen.schrift) werte.schrift = aenderungen.schrift.newValue;
      anwenden(werte);
    });
  });

  // 3. Fragen des Popups beantworten: „Läuft die Lesehilfe auf dieser Seite?“
  sicher(function () {
    chrome.runtime.onMessage.addListener(function (nachricht, absender, antworten) {
      if (!nachricht || nachricht.typ !== 'lesehilfe:status') return;
      antworten({ aktiv: zustand.aktiv, schrift: zustand.schrift, seite: location.hostname });
    });
  });

  // 4. Tastenkürzel Alt+L. "code" statt "key", weil Alt+L auf dem Mac ein Sonderzeichen tippt.
  window.addEventListener(
    'keydown',
    function (ereignis) {
      if (!ereignis.altKey || ereignis.ctrlKey || ereignis.metaKey || ereignis.shiftKey || ereignis.code !== 'KeyL') return;
      if (ereignis.repeat) return;
      ereignis.preventDefault();
      umschalten();
    },
    true,
  );
})();
