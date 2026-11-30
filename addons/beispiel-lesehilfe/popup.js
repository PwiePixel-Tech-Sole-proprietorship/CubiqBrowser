// Lesehilfe (Beispiel-Add-on für den Cubiq Browser) – Popup.
//
// Das Popup ist eine ganz normale kleine Webseite des Add-ons. Es schreibt nur den Wert "aktiv" in
// chrome.storage.local – die Inhaltsskripte in den Tabs bekommen die Änderung von selbst mit
// (chrome.storage.onChanged in content.js). Zusätzlich fragt das Popup die Tabs, ob die Lesehilfe dort läuft,
// und zeigt das Ergebnis als Statuszeile.

(function () {
  'use strict';

  const VORGABE = { aktiv: false, schrift: 20 };
  const schalter = document.getElementById('aktiv');
  const status = document.getElementById('status');

  function zeigeStatus(text, an) {
    status.textContent = text;
    status.classList.toggle('ist-an', Boolean(an));
  }

  // Fragt alle Tabs: „Läuft die Lesehilfe bei dir?“ Antworten kommen nur von Seiten, in denen content.js läuft –
  // also nicht von internen Seiten und nicht von Seiten, die schon vor dem Installieren offen waren.
  function zaehleSeiten() {
    if (!chrome.tabs || !chrome.tabs.query) {
      zeigeStatus(schalter.checked ? 'Eingeschaltet.' : 'Ausgeschaltet.', schalter.checked);
      return;
    }
    chrome.tabs.query({}, function (tabs) {
      if (chrome.runtime.lastError || !tabs) tabs = [];
      let offen = tabs.length;
      let seiten = 0;
      const fertig = function () {
        if (!schalter.checked) zeigeStatus('Ausgeschaltet.', false);
        else if (seiten === 0) zeigeStatus('Eingeschaltet. Schon offene Seiten bitte einmal neu laden.', true);
        else if (seiten === 1) zeigeStatus('Eingeschaltet – wirkt auf 1 offene Seite.', true);
        else zeigeStatus('Eingeschaltet – wirkt auf ' + seiten + ' offene Seiten.', true);
      };
      if (offen === 0) return fertig();
      tabs.forEach(function (tab) {
        const antwort = function (daten) {
          // lastError muss gelesen werden, sonst meldet der Browser einen Fehler für Tabs ohne Inhaltsskript.
          if (!chrome.runtime.lastError && daten && typeof daten.aktiv === 'boolean') seiten += 1;
          offen -= 1;
          if (offen === 0) fertig();
        };
        try {
          chrome.tabs.sendMessage(tab.id, { typ: 'lesehilfe:status' }, antwort);
        } catch (fehler) {
          antwort(null);
        }
      });
    });
  }

  // Gespeicherten Zustand anzeigen.
  chrome.storage.local.get(VORGABE, function (werte) {
    schalter.checked = Boolean(werte && werte.aktiv);
    zaehleSeiten();
  });

  // Umschalten: speichern – den Rest erledigen die Inhaltsskripte.
  schalter.addEventListener('change', function () {
    chrome.storage.local.set({ aktiv: schalter.checked }, function () {
      if (chrome.runtime.lastError) {
        zeigeStatus('Das ließ sich nicht speichern.', false);
        return;
      }
      zaehleSeiten();
    });
  });
})();
