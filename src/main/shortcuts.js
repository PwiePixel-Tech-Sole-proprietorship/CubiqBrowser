'use strict';
// Tastenkürzel – greifen in der Oberfläche und in jedem Tab.

function handle(w, input) {
  if (input.type !== 'keyDown') return false;
  const mac = process.platform === 'darwin';
  const mod = mac ? input.meta : input.control;
  const shift = input.shift;
  const alt = input.alt;
  const key = input.key.length === 1 ? input.key.toLowerCase() : input.key;
  const code = input.code;
  const win = require('./window');
  const tab = w.activeTab();
  const wc = tab?.view.webContents;

  const run = (fn) => {
    fn();
    return true;
  };

  if (mod && !alt) {
    if (key === 't' && shift) return run(() => w.reopenClosed());
    if (key === 't') return run(() => w.createTab(win.NEWTAB));
    if (key === 'w' || key === 'F4') return run(() => w.activeId && w.closeTab(w.activeId));
    if (key === 'n' && shift) return run(() => win.openWindow({ isPrivate: true }));
    if (key === 'n') return run(() => win.openWindow({}));
    if (key === 'l') return run(() => w.send('focus-omnibox'));
    if (key === 'k' || key === 'e') return run(() => w.send('focus-omnibox', { search: true }));
    if (key === 'r' && shift) return run(() => w.nav('hard-reload'));
    if (key === 'r') return run(() => w.nav('reload'));
    if (key === 'f' || key === 'g') {
      if (key === 'g') return run(() => w.send('find-next', { forward: !shift }));
      return run(() => w.send('find-open'));
    }
    if (key === 'd') return run(() => w.toggleBookmark());
    if (key === 'h' && !mac) return run(() => w.openInternal('history'));
    if (key === 'y' && mac) return run(() => w.openInternal('history'));
    if (key === 'j') return run(() => w.openInternal('downloads'));
    if (key === 'b' && shift) return run(() => require('./data').setSetting('bookmarksBar', !require('./data').getSettings().bookmarksBar));
    if (key === 'o' && shift) return run(() => w.openInternal('bookmarks'));
    if (key === ',') return run(() => w.openInternal('settings'));
    if (key === 'Delete' && shift) return run(() => w.openInternal('settings'));
    if (key === 'p') return run(() => wc?.print());
    if (key === 'u') return run(() => wc && /^https?:/.test(wc.getURL()) && w.createTab(`view-source:${wc.getURL()}`));
    if (key === 'm' && shift) return run(() => w.toggleMute());
    if (key === 'Tab') return run(() => w.cycle(shift ? -1 : 1));
    if (key === 'PageDown') return run(() => w.cycle(1));
    if (key === 'PageUp') return run(() => w.cycle(-1));
    if (/^Digit[1-9]$/.test(code) && !shift) {
      const n = Number(code.slice(5));
      const target = n === 9 ? w.tabs[w.tabs.length - 1] : w.tabs[n - 1];
      if (target) return run(() => w.activate(target.id));
      return true;
    }
    if (key === '+' || key === '=' || code === 'NumpadAdd') return run(() => w.zoom('in'));
    if (key === '-' || code === 'NumpadSubtract') return run(() => w.zoom('out'));
    if (key === '0' || code === 'Numpad0') return run(() => w.zoom('reset'));
    if (key === 'i' && shift) return run(() => wc?.toggleDevTools());
    if (mac && key === '[') return run(() => w.nav('back'));
    if (mac && key === ']') return run(() => w.nav('forward'));
    if (mac && key === 'ArrowLeft') return run(() => w.nav('back'));
    if (mac && key === 'ArrowRight') return run(() => w.nav('forward'));
  }

  if (alt && !mod && !mac) {
    if (key === 'ArrowLeft') return run(() => w.nav('back'));
    if (key === 'ArrowRight') return run(() => w.nav('forward'));
    if (key === 'Home') return run(() => w.nav('home'));
    if (key === 'd') return run(() => w.send('focus-omnibox'));
  }

  if (!mod && !alt) {
    if (key === 'F5' && shift) return run(() => w.nav('hard-reload'));
    if (key === 'F5') return run(() => w.nav('reload'));
    if (key === 'F6') return run(() => w.send('focus-omnibox'));
    if (key === 'F3') return run(() => w.send('find-next', { forward: !shift }));
    if (key === 'F11') return run(() => w.win.setFullScreen(!w.win.isFullScreen()));
    if (key === 'F12') return run(() => wc?.toggleDevTools());
    if (key === 'BrowserBack') return run(() => w.nav('back'));
    if (key === 'BrowserForward') return run(() => w.nav('forward'));
    if (key === 'Escape' && tab?.loading && wc && !wc.isDevToolsFocused()) {
      w.nav('stop');
      return false;
    }
  }
  return false;
}

module.exports = { handle };
