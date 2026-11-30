// Lesehilfe (Beispiel-Add-on für den Cubiq Browser) – Optionsseite.
//
// Stellt die Schriftgröße ein und speichert sie als "schrift" in chrome.storage.local. Die Inhaltsskripte in den
// Tabs hören auf chrome.storage.onChanged (siehe content.js) und übernehmen den neuen Wert sofort.

(function () {
  'use strict';

  const VORGABE = { aktiv: false, schrift: 20 };
  const regler = document.getElementById('schrift');
  const wert = document.getElementById('schrift-wert');
  const probe = document.getElementById('probe');
  const gespeichert = document.getElementById('gespeichert');

  function groesse(zahl) {
    const n = Math.round(Number(zahl));
    if (!Number.isFinite(n)) return VORGABE.schrift;
    return Math.min(Number(regler.max), Math.max(Number(regler.min), n));
  }

  // Regler, Zahl und Probetext auf denselben Stand bringen.
  function zeige(zahl) {
    const px = groesse(zahl);
    regler.value = String(px);
    wert.textContent = px + ' px';
    probe.style.fontSize = px + 'px';
    return px;
  }

  let uhr = 0;
  function speichere(zahl) {
    const px = zeige(zahl);
    chrome.storage.local.set({ schrift: px }, function () {
      gespeichert.textContent = chrome.runtime.lastError ? 'Nicht gespeichert' : 'Gespeichert';
      clearTimeout(uhr);
      uhr = setTimeout(function () {
        gespeichert.textContent = '';
      }, 1500);
    });
  }

  // Gespeicherten Wert laden.
  chrome.storage.local.get(VORGABE, function (werte) {
    zeige(werte && werte.schrift);
  });

  // "input" kommt bei jeder Bewegung des Reglers (nur anzeigen), "change" beim Loslassen (speichern).
  regler.addEventListener('input', function () {
    zeige(regler.value);
  });
  regler.addEventListener('change', function () {
    speichere(regler.value);
  });
  document.getElementById('zurueck').addEventListener('click', function () {
    speichere(VORGABE.schrift);
  });
})();
