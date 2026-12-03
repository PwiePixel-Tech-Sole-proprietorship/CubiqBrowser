'use strict';
// Brücke für die Browser-Oberfläche (src/ui). Nur festgelegte Kanäle.
const { contextBridge, ipcRenderer } = require('electron');

const SEND = new Set([
  'tab:new', 'tab:close', 'tab:activate', 'tab:move', 'tab:menu', 'tab:mute', 'nav:go', 'nav:action', 'nav:internal',
  'ui:layout', 'ui:focus-page', 'find:query', 'find:stop', 'zoom', 'bookmark:toggle', 'bookmark:open',
  'bookmark:remove', 'bookmark:move', 'shield:toggle-site', 'window:new', 'window:control', 'app:action',
  'download:action', 'auth:reply', 'addon:open', 'pw:answer', 'totp:copy', 'pw:fill', 'pw:copy', 'pw:lock', 'translate', 'partner:open', 'partner:shown', 'pw:fill-generated', 'pw:copy-generated',
]);
const INVOKE = new Set(['ui:overlay', 'suggest', 'vpn:toggle', 'vpn:select', 'vpn:sync', 'vpn:check-ip', 'partner:next', 'totp:scan', 'pw:site', 'pw:unlock', 'pw:setup', 'pw:generator', 'pw:search']);
const EVENTS = new Set([
  'init', 'tab-added', 'tab-update', 'tab-removed', 'tab-active', 'tabs-order', 'settings', 'bookmarks', 'vpn',
  'downloads', 'download-started', 'focus-omnibox', 'find-open', 'find-next', 'find-result', 'win-state', 'auth-request', 'addons', 'pw-prompt', 'pw-state', 'open-key',
]);

contextBridge.exposeInMainWorld('cubiq', {
  send: (channel, ...args) => SEND.has(channel) && ipcRenderer.send(channel, ...args),
  invoke: (channel, ...args) => (INVOKE.has(channel) ? ipcRenderer.invoke(channel, ...args) : Promise.reject(new Error('channel'))),
  on: (channel, fn) => {
    if (!EVENTS.has(channel)) return () => {};
    const listener = (event, payload) => fn(payload);
    ipcRenderer.on(channel, listener);
    return () => ipcRenderer.off(channel, listener);
  },
});
