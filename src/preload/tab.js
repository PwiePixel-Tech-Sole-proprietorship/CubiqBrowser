'use strict';
// Läuft in jedem Tab. Nur interne Seiten (cubiq://) bekommen eine Schnittstelle – normale Webseiten sehen nichts davon.
const { contextBridge, ipcRenderer } = require('electron');

if (window.location.protocol === 'cubiq:') {
  contextBridge.exposeInMainWorld('cubiq', {
    call: (method, ...args) => ipcRenderer.invoke('internal', method, ...args),
    on: (name, fn) => {
      const listener = (event, eventName, payload) => {
        if (eventName === name) fn(payload);
      };
      ipcRenderer.on('internal-event', listener);
      return () => ipcRenderer.off('internal-event', listener);
    },
  });
}
