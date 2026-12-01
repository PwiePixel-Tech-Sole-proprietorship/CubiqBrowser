'use strict';
// Baut die Filter-Engine aus den Listen – in einem eigenen Prozess, damit der Browser dabei nicht stockt.
// Eingang: { texts: [Listentexte], resources: Text|null }  Ausgang: { bytes: Uint8Array, network, cosmetic } oder { error }.

const { FiltersEngine } = require('@ghostery/adblocker');

process.parentPort.on('message', (event) => {
  try {
    const { texts, resources } = event.data;
    const engine = FiltersEngine.parse(texts.join('\n'), { enableCompression: true, loadCosmeticFilters: true, loadNetworkFilters: true, loadPreprocessors: true });
    if (resources) {
      try {
        engine.updateResources(resources, String(resources.length));
      } catch {
        /* ohne Ersatz-Skripte geht es auch */
      }
    }
    const filters = engine.getFilters();
    const bytes = engine.serialize();
    process.parentPort.postMessage({ bytes, network: filters.networkFilters.length, cosmetic: filters.cosmeticFilters.length });
  } catch (err) {
    process.parentPort.postMessage({ error: String((err && err.message) || err) });
  }
});
