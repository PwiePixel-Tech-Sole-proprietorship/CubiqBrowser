'use strict';
// Ein Browserfenster: oben die Cubiq-Oberfläche (src/ui), darunter je Tab eine WebContentsView.

const path = require('node:path');
const { BrowserWindow, WebContentsView, Menu, clipboard, nativeTheme, dialog, screen } = require('electron');
const data = require('./data');
const shield = require('./shield');
const sessions = require('./sessions');
const passwords = require('./passwords');
const vpn = require('./vpn');
const engines = require('../shared/engines');
const i18n = require('../shared/i18n');

const NEWTAB = 'cubiq://newtab/';
const ICON = path.join(__dirname, '..', 'pages', 'res', 'logo.png'); // liegt im Programm selbst (auch gepackt)
const ICON_PRIVATE = path.join(__dirname, '..', 'pages', 'res', 'logo-private.png'); // lila für private Fenster
const PRELOAD_UI = path.join(__dirname, '..', 'preload', 'ui.js');
const PRELOAD_TAB = path.join(__dirname, '..', 'preload', 'tab.js');

const TAB_PREFERENCES = {
  preload: PRELOAD_TAB,
  contextIsolation: true,
  sandbox: true,
  nodeIntegration: false,
  webviewTag: false,
  spellcheck: true,
  safeDialogs: true,
};
const POPUP_PREFERENCES = { contextIsolation: true, sandbox: true, nodeIntegration: false, webviewTag: false, safeDialogs: true };
const PAGE_DARK = '#0c100e';
const PAGE_LIGHT = '#ffffff';

const windows = new Set();
const byWebContents = new Map(); // webContents.id -> { win: CubiqWindow, tab }
let tabCounter = 0;
let authCounter = 0;

const t = (key, vars) => i18n.t(data.getSettings().language, key, vars);

function isInternal(url) {
  return typeof url === 'string' && url.startsWith('cubiq:');
}

// Eingabe aus der Adressleiste → Adresse oder Suche.
function resolveInput(input) {
  const text = (input || '').trim();
  if (!text) return NEWTAB;
  if (/^cubiq:\/\//i.test(text)) return text;
  if (/^(https?|file|ftp|data|view-source|about|blob):/i.test(text)) {
    if (/^(file|data|view-source|blob):/i.test(text)) return null; // aus Sicherheitsgründen nicht über die Adressleiste
    if (/^https?:\/*$/i.test(text)) return searchUrl(text);
    return text;
  }
  // Keine Adressen: unbekanntes Schema (mailto:, javascript: …), Benutzerangabe (E-Mail-Adresse), leeres „http://“,
  // Zahlen wie „1.5“ und Windows-Pfade – dafür wird gesucht.
  if (
    /^[a-z][a-z0-9+.-]*:(?!\d)/i.test(text) ||
    /^[^/]*@/.test(text) ||
    /^\d+(\.\d+){0,2}$/.test(text) ||
    /^[a-z]:\\/i.test(text)
  ) {
    return searchUrl(text);
  }
  const looksLikeHost =
    !/\s/.test(text) &&
    (/^localhost(:\d+)?(\/|$)/i.test(text) ||
      /^\[?[0-9a-f:.]+\]?(:\d+)?(\/|$)/i.test(text) && /[.:]/.test(text) ||
      /^[^\s/?#]+\.[a-z][a-z0-9-]{1,62}(:\d+)?([/?#].*)?$/i.test(text));
  if (looksLikeHost) {
    const host = shield.hostOf(`http://${text}`); // versteht auch [::1]:8080
    const plain = shield.isLocalHost(host) || shield.httpAllowed(host);
    return `${plain ? 'http' : 'https'}://${text}`;
  }
  return searchUrl(text);
}

// Wurde eine Adresse ohne „https://“ getippt, hat der Browser https nur angenommen. Klappt das nicht, darf er auf
// http zurückfallen (bei „Nur HTTPS“ erst nach Rückfrage auf der Fehlerseite).
function guessedHttps(input, url) {
  const text = (input || '').trim();
  if (!url || !url.startsWith('https://') || /^[a-z][a-z0-9+.-]*:\/\//i.test(text)) return null;
  if (url !== `https://${text}`) return null;
  return { host: shield.hostOf(url), httpUrl: `http://${text}` };
}

// Fehler, bei denen auch http nicht helfen würde (kein Netz, Name unbekannt, Proxy/VPN nicht erreichbar).
const NO_HTTP_FALLBACK = new Set([-21, -105, -106, -109, -111, -130, -137, -138, -336]);

function searchUrl(query) {
  const engine = engines[data.getSettings().searchEngine] || engines.duckduckgo;
  return engine.search.replace('{q}', encodeURIComponent(query));
}

class CubiqWindow {
  constructor({ isPrivate = false, urls = null, bounds = null } = {}) {
    this.isPrivate = isPrivate;
    this.tabs = [];
    this.activeId = null;
    this.chromeHeight = 86;
    this.htmlFullscreen = false;
    this.overlay = false;
    this.closed = [];
    if (isPrivate) {
      const { ses, partition } = sessions.privateSession();
      this.session = ses;
      this.partition = partition;
    } else {
      this.session = sessions.mainSession();
      this.partition = sessions.MAIN_PARTITION;
    }

    const mac = process.platform === 'darwin';
    if (bounds && !onScreen(bounds)) bounds = { width: bounds.width, height: bounds.height };
    this.win = new BrowserWindow({
      width: bounds?.width || 1320,
      height: bounds?.height || 860,
      x: bounds?.x,
      y: bounds?.y,
      minWidth: 560,
      minHeight: 420,
      show: false,
      frame: mac,
      titleBarStyle: mac ? 'hiddenInset' : undefined,
      trafficLightPosition: mac ? { x: 14, y: 13 } : undefined,
      backgroundColor: '#0c100e',
      icon: isPrivate ? ICON_PRIVATE : ICON,
      title: isPrivate ? 'Cubiq Browser (Privat)' : 'Cubiq Browser',
      webPreferences: {
        preload: PRELOAD_UI,
        session: sessions.uiSession(), // eigene Sitzung ohne Netzzugang
        contextIsolation: true,
        sandbox: true,
        nodeIntegration: false,
        spellcheck: false,
      },
    });
    nativeTheme.themeSource = 'dark';
    windows.add(this);
    byWebContents.set(this.win.webContents.id, { win: this, tab: null, ui: true });

    this.win.loadFile(path.join(__dirname, '..', 'ui', 'index.html'), {
      query: { private: isPrivate ? '1' : '0', platform: process.platform },
    });
    this.win.once('ready-to-show', () => this.win.show());
    // Den Fenstertitel bestimmt der aktive Tab (setWindowTitle), nicht die Seite der Oberfläche.
    this.win.on('page-title-updated', (event) => event.preventDefault());
    this.win.webContents.on('before-input-event', (event, input) => {
      if (require('./shortcuts').handle(this, input)) event.preventDefault();
    });
    this.win.on('resize', () => this.layout());
    this.win.on('maximize', () => this.sendWinState());
    this.win.on('unmaximize', () => this.sendWinState());
    this.win.on('enter-full-screen', () => this.sendWinState());
    this.win.on('leave-full-screen', () => {
      this.htmlFullscreen = false;
      this.sendWinState();
      this.layout();
    });
    this.win.on('focus', () => (CubiqWindow.lastFocused = this));
    this.win.on('close', () => {
      this.closing = true;
      if (!isPrivate) require('./session-restore').windowClosing(this);
    });
    this.win.on('closed', () => this.destroy());
    if (!isPrivate) require('./session-restore').unfreeze();

    this.uiReady = new Promise((resolve) => {
      this.win.webContents.once('did-finish-load', resolve);
    });
    this.uiReady.then(() => {
      this.send('init', {
        isPrivate,
        platform: process.platform,
        settings: data.publicSettings(),
        bookmarks: data.listBookmarks(),
        addons: isPrivate ? [] : require('./addons').list(),
        vault: passwords.state(),
        vpn: vpn.status(),
        tabs: this.tabs.map((tab) => this.tabState(tab)),
        activeId: this.activeId,
      });
      this.sendWinState();
    });

    const start = urls && urls.length ? urls : [this.startUrl()];
    start.forEach((url, i) => this.createTab(url, { active: i === 0 }));
  }

  startUrl() {
    const s = data.getSettings();
    if (s.startup === 'url' && s.startupUrl) return resolveInput(s.startupUrl) || NEWTAB;
    return NEWTAB;
  }

  setWindowTitle(title) {
    if (this.win.isDestroyed()) return;
    const app = this.isPrivate ? 'Cubiq Browser (Privat)' : 'Cubiq Browser';
    this.win.setTitle(title ? `${title} – ${app}` : app);
  }

  send(channel, payload) {
    if (!this.win.isDestroyed()) this.win.webContents.send(channel, payload);
  }

  sendWinState() {
    if (this.win.isDestroyed()) return;
    this.send('win-state', {
      maximized: this.win.isMaximized(),
      fullscreen: this.win.isFullScreen(),
      htmlFullscreen: this.htmlFullscreen,
    });
  }

  // ----------------------------------------------------------- Tabs

  tabState(tab) {
    const wc = tab.view.webContents;
    let url = tab.errorUrl || (wc.isDestroyed() ? tab.url : wc.getURL()) || tab.url;
    const host = shield.hostOf(url);
    return {
      id: tab.id,
      url,
      displayUrl: url.startsWith(NEWTAB) ? '' : url,
      title: tab.title || (isInternal(url) ? internalTitle(url) : url),
      favicon: tab.favicon,
      loading: tab.loading,
      canGoBack: !wc.isDestroyed() && wc.navigationHistory.canGoBack(),
      canGoForward: !wc.isDestroyed() && wc.navigationHistory.canGoForward(),
      audible: tab.audible,
      muted: !wc.isDestroyed() && wc.isAudioMuted(),
      blocked: shield.blockedIn(wc.id),
      shieldActive: host && !isInternal(url) ? shield.shieldActiveFor(host) : false,
      // Auf der Fehlerseite ist nichts geladen – dort weder Schloss noch Warnung zeigen.
      secure: tab.errorUrl
        ? 'none'
        : url.startsWith('https://')
          ? tab.certError ? 'error' : 'secure'
          : isInternal(url) ? 'internal' : url.startsWith('http://') ? 'insecure' : 'none',
      bookmarked: Boolean(data.findBookmark(url)),
      // Für die Symbole in der Adressleiste: Einträge im Tresor für diese Seite und Stand der Übersetzung.
      pwCount: tab.errorUrl ? 0 : passwords.siteInfo(passwords.originOf(url)).count,
      translated: Boolean(tab.translate),
      translateLang: tab.translate ? tab.translate.lang : '',
      canTranslate: !tab.errorUrl && (Boolean(tab.translate) || (/^https?:/.test(url) && !shield.isLocalHost(host))),
      internal: isInternal(url),
      error: Boolean(tab.errorUrl),
      zoom: tab.zoom || 1,
      pinned: Boolean(tab.pinned),
    };
  }

  update(tab) {
    if (tab.updateQueued) return;
    tab.updateQueued = true;
    setImmediate(() => {
      tab.updateQueued = false;
      if (!this.tabs.includes(tab)) return;
      this.send('tab-update', this.tabState(tab));
    });
  }

  createTab(url = NEWTAB, { active = true, index = null, webContents = null, webPreferences = null } = {}) {
    const view = webContents
      ? new WebContentsView({ webContents, webPreferences: webPreferences || undefined })
      : new WebContentsView({
          webPreferences: {
            session: this.session,
            preload: PRELOAD_TAB,
            contextIsolation: true,
            sandbox: true,
            nodeIntegration: false,
            webviewTag: false,
            spellcheck: true,
            safeDialogs: true,
            autoplayPolicy: 'document-user-activation-required',
          },
        });
    // Webseiten ohne eigene Hintergrundfarbe sind weiß (wie in jedem Browser); nur die internen Seiten sind dunkel.
    view.setBackgroundColor(isInternal(url) ? PAGE_DARK : PAGE_LIGHT);
    const tab = { id: ++tabCounter, view, url, title: '', favicon: null, loading: false, audible: false, zoom: 1 };
    const wc = view.webContents;
    byWebContents.set(wc.id, { win: this, tab });

    if (index == null) {
      const activeIndex = this.tabs.findIndex((x) => x.id === this.activeId);
      index = webContents && activeIndex >= 0 ? activeIndex + 1 : this.tabs.length;
    }
    this.tabs.splice(index, 0, tab);
    view.setVisible(false);
    this.win.contentView.addChildView(view);
    this.wireTab(tab);
    this.send('tab-added', { tab: this.tabState(tab), index });
    if (active) this.activate(tab.id);
    if (!webContents) {
      sessions.proxyReady(this.session).then(() => {
        if (!wc.isDestroyed()) wc.loadURL(url).catch(() => {});
      });
    }
    this.saveSession();
    return tab;
  }

  wireTab(tab) {
    const wc = tab.view.webContents;
    const internalOnly = () => isInternal(wc.getURL());

    wc.setWindowOpenHandler((details) => {
      const { url, disposition } = details;
      if (isInternal(url) && !internalOnly()) return { action: 'deny' };
      if (/^(file|view-source|chrome|devtools):/i.test(url)) return { action: 'deny' };
      if (disposition === 'new-window' && details.features) {
        // Echte Popups (z. B. Anmeldefenster) als kleines eigenes Fenster in derselben Sitzung.
        return {
          action: 'allow',
          overrideBrowserWindowOptions: {
            autoHideMenuBar: true,
            backgroundColor: '#0c100e',
            icon: ICON,
            webPreferences: POPUP_PREFERENCES,
          },
        };
      }
      const background = disposition === 'background-tab';
      return {
        action: 'allow',
        // Das Preload stellt die Brücke nur auf cubiq://-Seiten bereit – gebraucht wird es hier für die Fehlerseite.
        overrideBrowserWindowOptions: { webPreferences: TAB_PREFERENCES },
        outlivesOpener: true, // sonst schließt Electron diese Tabs mit, sobald der Tab zugeht, aus dem sie kamen
        createWindow: (options) => {
          const newTab = this.createTab(url, {
            active: !background,
            webContents: options.webContents,
            webPreferences: options.webPreferences,
          });
          return newTab.view.webContents;
        },
      };
    });

    wc.on('did-create-window', (child) => {
      child.setMenuBarVisibility(false);
      // Popups dürfen selbst nur normale Webseiten öffnen.
      child.webContents.setWindowOpenHandler(({ url }) =>
        /^https?:/i.test(url)
          ? { action: 'allow', overrideBrowserWindowOptions: { autoHideMenuBar: true, backgroundColor: PAGE_LIGHT, icon: ICON, webPreferences: POPUP_PREFERENCES } }
          : { action: 'deny' },
      );
      child.webContents.on('page-title-updated', (e, title) => child.setTitle(`${title} – ${shield.hostOf(child.webContents.getURL())}`));
    });

    const guardNavigation = (event, url) => {
      const target = typeof url === 'string' ? url : event.url;
      if (isInternal(target) && !internalOnly()) event.preventDefault();
    };
    wc.on('will-navigate', guardNavigation);
    wc.on('will-frame-navigate', (event) => {
      if (!event.isMainFrame && isInternal(event.url)) event.preventDefault();
    });
    wc.on('will-redirect', (event) => {
      if (isInternal(event.url)) event.preventDefault();
    });

    wc.on('did-start-navigation', (event) => {
      if (!event.isMainFrame || event.isSameDocument) return;
      if (!event.url.startsWith('cubiq://error')) {
        tab.errorUrl = null;
        tab.certError = false;
      }
      shield.resetTab(wc.id);
      tab.pendingUrl = event.url;
      tab.view.setBackgroundColor(isInternal(event.url) ? PAGE_DARK : PAGE_LIGHT);
      this.update(tab);
    });
    // Werbeflächen ausblenden, die nach dem Blocken leer stehen bleiben würden (nur wenn Shield für die Seite an ist).
    // Im Normalfall setzt die Seite die Regeln schon beim Start selbst (ohne Aufblitzen) – hier nur der Ersatzweg.
    wc.on('dom-ready', () => {
      const url = wc.getURL();
      if (shield.startedFor && shield.startedFor(wc) === url) return;
      const css = shield.cosmeticCssFor(url);
      if (css) wc.insertCSS(css, { cssOrigin: 'user' }).catch(() => {});
    });
    wc.on('did-start-loading', () => {
      tab.loading = true;
      this.update(tab);
    });
    wc.on('did-stop-loading', () => {
      tab.loading = false;
      // Beim Neuladen meldet Chromium einen unveränderten Titel nicht noch einmal – deshalb hier nachziehen.
      const title = wc.getTitle();
      if (title && title !== wc.getURL()) tab.title = title;
      this.update(tab);
    });
    wc.on('did-navigate', (event, url) => {
      const samePage = tab.url === url;
      tab.url = url;
      tab.pendingUrl = null;
      // Die Übersetzung gilt, solange der Tab bei Google Übersetzer bleibt.
      if (tab.translate && !/^https:\/\/([a-z0-9-]+\.)*translate\.(goog|google\.com)\//i.test(url)) tab.translate = null;
      if (!url.startsWith('cubiq://error')) tab.schemeGuess = null;
      shield.clearUpgrade(wc.id);
      if (!samePage) {
        tab.favicon = null;
        tab.faviconSrc = null;
        tab.title = '';
      }
      tab.zoom = wc.getZoomFactor();
      if (!this.isPrivate && !isInternal(url)) data.addHistory(url, wc.getTitle());
      this.update(tab);
      this.saveSession();
    });
    wc.on('did-navigate-in-page', (event, url, isMainFrame) => {
      if (!isMainFrame) return;
      tab.url = url;
      if (!this.isPrivate && !isInternal(url)) data.addHistory(url, wc.getTitle(), { inPage: true });
      this.update(tab);
    });
    wc.on('page-title-updated', (event, title) => {
      tab.title = title;
      if (!this.isPrivate) data.updateHistoryTitle(wc.getURL(), title);
      this.update(tab);
      if (tab.id === this.activeId) this.setWindowTitle(title);
    });
    wc.on('page-favicon-updated', (event, favicons) => {
      const src = favicons.find((f) => /^(https?|data):/.test(f)) || null;
      tab.faviconSrc = src;
      // Die Oberfläche lädt nichts aus dem Netz: Das Bild wird hier über die Sitzung des Tabs geholt (also mit
      // VPN, im privaten Fenster ohne Spuren) und als fertiges Bild weitergegeben.
      sessions.fetchIcon(this.session, src).then((icon) => {
        if (tab.faviconSrc !== src || !this.tabs.includes(tab)) return;
        tab.favicon = icon;
        this.update(tab);
      });
    });
    wc.on('did-fail-load', (event, code, desc, validatedURL, isMainFrame) => {
      if (!isMainFrame || code === -3 || isInternal(validatedURL)) return;
      const upgraded = shield.upgradedHost(wc.id);
      const host = shield.hostOf(validatedURL);
      const guess = tab.schemeGuess && tab.schemeGuess.host === host && validatedURL.startsWith('https://') ? tab.schemeGuess : null;
      tab.schemeGuess = null;
      // Mit VPN meldet der Tunnel, woran es lag – nur dann hilft http, wenn bloß der https-Port zu ist.
      const viaVpn = data.getSettings().vpnEnabled;
      const vpnWhy = viaVpn ? (vpn.status().state !== 'connected' ? 'down' : vpn.failureFor(host)) : null;
      const httpWouldHelp = vpnWhy ? ['refused', 'timeout', 'failed'].includes(vpnWhy) : !NO_HTTP_FALLBACK.has(code);
      if (guess && httpWouldHelp && (!data.getSettings().httpsOnly || shield.httpAllowed(guess.host))) {
        // https war nur geraten und „Nur HTTPS“ ist aus: still mit http weitermachen.
        wc.loadURL(guess.httpUrl).catch(() => {});
        return;
      }
      const params = new URLSearchParams({ code: String(code), desc, url: validatedURL });
      if (httpWouldHelp && ((upgraded && upgraded === host) || guess)) params.set('https', host);
      if (vpnWhy) params.set('vpn', vpnWhy);
      tab.errorUrl = validatedURL;
      wc.loadURL(`cubiq://error/?${params}`).catch(() => {});
      this.update(tab);
    });
    wc.on('certificate-error', () => {
      tab.certError = true;
      this.update(tab);
    });
    wc.on('audio-state-changed', (event) => {
      tab.audible = event.audible;
      this.update(tab);
    });
    wc.on('enter-html-full-screen', () => {
      this.htmlFullscreen = true;
      this.sendWinState();
      this.layout();
    });
    wc.on('leave-html-full-screen', () => {
      this.htmlFullscreen = false;
      this.sendWinState();
      this.layout();
    });
    wc.on('found-in-page', (event, result) => {
      if (tab.id === this.activeId) this.send('find-result', { matches: result.matches, active: result.activeMatchOrdinal });
    });
    wc.on('zoom-changed', (event, direction) => {
      this.zoom(direction === 'in' ? 'in' : 'out', tab);
    });
    wc.on('context-menu', (event, params) => this.contextMenu(tab, params));
    // Seite will das Verlassen verhindern (ungespeicherte Eingaben): nachfragen statt den Nutzer festzuhalten.
    wc.on('will-prevent-unload', (event) => {
      if (this.win.isDestroyed()) return event.preventDefault();
      const choice = dialog.showMessageBoxSync(this.win, {
        type: 'question',
        buttons: [t('leave.leave'), t('leave.stay')],
        defaultId: 1,
        cancelId: 1,
        title: 'Cubiq Browser',
        message: t('leave.question'),
        detail: t('leave.detail'),
      });
      if (choice === 0) event.preventDefault(); // preventDefault heißt hier: Seite trotzdem verlassen
    });
    wc.on('before-input-event', (event, input) => {
      if (require('./shortcuts').handle(this, input)) event.preventDefault();
    });
    wc.on('render-process-gone', (event, details) => {
      if (details.reason === 'clean-exit') return;
      tab.errorUrl = tab.url;
      const params = new URLSearchParams({ code: 'crash', desc: details.reason, url: tab.url || '' });
      wc.loadURL(`cubiq://error/?${params}`).catch(() => {});
    });
    wc.on('destroyed', () => {
      byWebContents.delete(wc.id);
      shield.forgetTab(wc.id);
      if (this.tabs.includes(tab)) this.removeTab(tab, { destroy: false });
    });
  }

  activate(id) {
    const tab = this.tabs.find((x) => x.id === id);
    if (!tab) return;
    const previous = this.activeTab();
    if (previous && previous !== tab) {
      if (!previous.view.webContents.isDestroyed()) previous.view.webContents.stopFindInPage('clearSelection');
      this.leaveHtmlFullscreen(previous);
    }
    this.activeId = id;
    for (const other of this.tabs) other.view.setVisible(other === tab && !this.overlay);
    this.layout();
    this.send('tab-active', id);
    this.setWindowTitle(tab.title);
    // Auf der Neuer-Tab-Seite steht die Schreibmarke gleich in der Adressleiste, sonst in der Seite.
    const current = tab.view.webContents.getURL() || tab.url || '';
    if (current.startsWith(NEWTAB)) this.send('focus-omnibox');
    else if (!this.overlay) tab.view.webContents.focus();
  }

  activeTab() {
    return this.tabs.find((x) => x.id === this.activeId) || null;
  }

  // War ein Tab im Video-Vollbild, kommt mit ihm auch das Fenster wieder heraus (sonst fehlten Tabs und Adressleiste).
  leaveHtmlFullscreen(tab) {
    if (!this.htmlFullscreen) return;
    this.htmlFullscreen = false;
    const wc = tab && tab.view.webContents;
    if (wc && !wc.isDestroyed()) wc.executeJavaScript('document.fullscreenElement && document.exitFullscreen()', true).catch(() => {});
    if (!this.win.isDestroyed() && this.win.isFullScreen()) this.win.setFullScreen(false);
    this.sendWinState();
    this.layout();
  }

  closeTab(id) {
    const tab = this.tabs.find((x) => x.id === id);
    if (!tab) return;
    const url = tab.errorUrl || tab.view.webContents.getURL();
    if (url && !url.startsWith(NEWTAB)) {
      this.closed.push(url);
      if (this.closed.length > 25) this.closed.shift();
    }
    this.removeTab(tab, { destroy: true });
  }

  removeTab(tab, { destroy }) {
    const index = this.tabs.indexOf(tab);
    if (index < 0) return;
    if (this.closing) return;
    if (this.activeId === tab.id) this.leaveHtmlFullscreen(null);
    this.tabs.splice(index, 1);
    if (!this.win.isDestroyed()) this.win.contentView.removeChildView(tab.view);
    const wc = tab.view.webContents;
    if (destroy && !wc.isDestroyed()) wc.close();
    this.send('tab-removed', tab.id);
    if (!this.tabs.length) {
      if (!this.win.isDestroyed()) this.win.close();
      return;
    }
    if (this.activeId === tab.id) {
      const next = this.tabs[Math.min(index, this.tabs.length - 1)];
      this.activate(next.id);
    }
    this.saveSession();
  }

  reopenClosed() {
    const url = this.closed.pop();
    if (url) this.createTab(url);
  }

  moveTab(id, toIndex) {
    const from = this.tabs.findIndex((x) => x.id === id);
    if (from < 0) return;
    const [tab] = this.tabs.splice(from, 1);
    this.tabs.splice(Math.max(0, Math.min(toIndex, this.tabs.length)), 0, tab);
    this.send('tabs-order', this.tabs.map((x) => x.id));
    this.saveSession();
  }

  cycle(step) {
    if (this.tabs.length < 2) return;
    const i = this.tabs.findIndex((x) => x.id === this.activeId);
    const next = this.tabs[(i + step + this.tabs.length) % this.tabs.length];
    this.activate(next.id);
  }

  // ----------------------------------------------------------- Layout

  setChromeHeight(height) {
    const h = Math.max(0, Math.min(400, Math.round(height)));
    if (h === this.chromeHeight) return;
    this.chromeHeight = h;
    this.layout();
  }

  layout() {
    if (this.win.isDestroyed()) return;
    const [width, height] = this.win.getContentSize();
    const top = this.htmlFullscreen ? 0 : this.chromeHeight;
    const tab = this.activeTab();
    if (tab) tab.view.setBounds({ x: 0, y: top, width, height: Math.max(0, height - top) });
  }

  // Für Menüs und Panels der Oberfläche: aktiven Tab kurz als Bild zeigen, damit die Oberfläche darüber zeichnen kann.
  async setOverlay(open) {
    const tab = this.activeTab();
    if (open === this.overlay) return null;
    this.overlay = open;
    if (!tab) return null;
    if (open) {
      let shot = null;
      try {
        const image = await tab.view.webContents.capturePage();
        shot = image.isEmpty() ? null : image.toDataURL();
      } catch {
        shot = null;
      }
      if (this.overlay) tab.view.setVisible(false);
      return shot;
    }
    tab.view.setVisible(true);
    return null;
  }

  // ----------------------------------------------------------- Navigation

  navigate(input, { newTab = false, search = false } = {}) {
    const url = search ? searchUrl(String(input).trim()) : resolveInput(input);
    if (!url) return;
    const tab = this.activeTab();
    if (newTab || !tab) {
      this.createTab(url).schemeGuess = guessedHttps(input, url);
      return;
    }
    tab.errorUrl = null;
    tab.schemeGuess = guessedHttps(input, url);
    tab.view.webContents.loadURL(url).catch(() => {});
    tab.view.webContents.focus();
  }

  nav(action, tabId = this.activeId) {
    const tab = this.tabs.find((x) => x.id === tabId);
    if (!tab) return;
    const wc = tab.view.webContents;
    switch (action) {
      case 'back':
        if (wc.navigationHistory.canGoBack()) wc.navigationHistory.goBack();
        break;
      case 'forward':
        if (wc.navigationHistory.canGoForward()) wc.navigationHistory.goForward();
        break;
      case 'reload':
      case 'hard-reload':
        if (tab.errorUrl) wc.loadURL(tab.errorUrl).catch(() => {});
        else reloadContents(wc, action === 'hard-reload');
        break;
      case 'stop':
        wc.stop();
        break;
      case 'home':
        wc.loadURL(NEWTAB).catch(() => {});
        break;
      default:
        break;
    }
  }

  zoom(direction, tab = this.activeTab()) {
    if (!tab) return;
    const wc = tab.view.webContents;
    const steps = [0.25, 0.33, 0.5, 0.67, 0.75, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4, 5];
    const current = wc.getZoomFactor();
    let next = 1;
    if (direction === 'in') next = steps.find((s) => s > current + 0.001) || 5;
    else if (direction === 'out') next = [...steps].reverse().find((s) => s < current - 0.001) || 0.25;
    wc.setZoomFactor(next);
    tab.zoom = next;
    this.update(tab);
  }

  find(text, options = {}) {
    const tab = this.activeTab();
    if (!tab) return;
    if (!text) {
      tab.view.webContents.stopFindInPage('clearSelection');
      this.send('find-result', { matches: 0, active: 0 });
      return;
    }
    tab.view.webContents.findInPage(text, { forward: options.forward !== false, findNext: Boolean(options.findNext) });
  }

  stopFind() {
    this.activeTab()?.view.webContents.stopFindInPage('keepSelection');
  }

  toggleBookmark(tabId = this.activeId) {
    const tab = this.tabs.find((x) => x.id === tabId);
    if (!tab) return;
    const url = tab.view.webContents.getURL();
    if (!/^https?:\/\//i.test(url) || tab.errorUrl) return;
    const existing = data.findBookmark(url);
    if (existing) data.removeBookmark(existing.id);
    else data.addBookmark(url, tab.title || url);
    this.update(tab);
  }

  openInternal(page, section = '') {
    const hash = /^[a-z]{1,20}$/.test(section) ? `#${section}` : '';
    const base = `cubiq://${page}/`;
    const url = base + hash;
    const existing = this.tabs.find((x) => x.view.webContents.getURL().startsWith(base));
    if (existing) {
      this.activate(existing.id);
      if (hash) existing.view.webContents.loadURL(url).catch(() => {}); // nur der Anker ändert sich – kein Neuladen
      return;
    }
    const tab = this.activeTab();
    if (tab && tab.view.webContents.getURL().startsWith(NEWTAB)) {
      tab.view.webContents.loadURL(url).catch(() => {});
      tab.view.webContents.focus();
    } else {
      this.createTab(url);
    }
  }

  // ----------------------------------------------------------- Übersetzen

  // Lädt die Seite des aktiven Tabs über Google Übersetzer (lang = Zielsprache) oder wieder das Original (lang leer).
  translate(lang) {
    const tab = this.activeTab();
    if (!tab || tab.errorUrl) return;
    const wc = tab.view.webContents;
    if (!lang) {
      if (!tab.translate) return;
      const original = tab.translate.original;
      tab.translate = null;
      wc.loadURL(original).catch(() => {});
      return;
    }
    if (!/^[a-z]{2,3}(-[A-Za-z]{2,4})?$/.test(lang)) return;
    const original = tab.translate ? tab.translate.original : wc.getURL();
    if (!/^https?:\/\//i.test(original) || shield.isLocalHost(shield.hostOf(original))) return;
    tab.translate = { original, lang };
    wc.loadURL(`https://translate.google.com/translate?sl=auto&tl=${encodeURIComponent(lang)}&hl=${encodeURIComponent(lang)}&u=${encodeURIComponent(original)}`).catch(() => {});
    if (data.getSettings().translateTo !== lang) data.setSetting('translateTo', lang);
    this.update(tab);
  }

  // ----------------------------------------------------------- Anmeldung (HTTP Basic/Digest, Proxy)

  askCredentials(info) {
    return new Promise((resolve) => {
      if (this.win.isDestroyed() || this.closing) return resolve(null);
      const id = ++authCounter;
      this.authPending = this.authPending || new Map();
      this.authPending.set(id, resolve);
      this.win.show();
      this.send('auth-request', { id, host: String(info.host || '').slice(0, 200), realm: String(info.realm || '').slice(0, 200), isProxy: Boolean(info.isProxy) });
    });
  }

  answerCredentials(id, credentials) {
    const resolve = this.authPending && this.authPending.get(id);
    if (!resolve) return;
    this.authPending.delete(id);
    resolve(credentials);
  }

  // ----------------------------------------------------------- Kontextmenüs

  contextMenu(tab, params) {
    const wc = tab.view.webContents;
    const items = [];
    const sep = () => items.length && items[items.length - 1].type !== 'separator' && items.push({ type: 'separator' });

    if (params.misspelledWord && params.dictionarySuggestions?.length) {
      for (const s of params.dictionarySuggestions.slice(0, 5)) items.push({ label: s, click: () => wc.replaceMisspelling(s) });
      items.push({ label: t('ctx.addWord'), click: () => wc.session.addWordToSpellCheckerDictionary(params.misspelledWord) });
      sep();
    }
    // Webseiten dürfen keine lokalen Dateien oder internen Seiten öffnen – auch nicht über das Kontextmenü.
    const openable = (u) => /^https?:/i.test(u) || (isInternal(u) && isInternal(wc.getURL()));
    if (params.linkURL && !/^javascript:/i.test(params.linkURL)) {
      if (openable(params.linkURL)) {
        items.push({ label: t('ctx.openLinkTab'), click: () => this.createTab(params.linkURL, { active: false }) });
        if (!this.isPrivate && /^https?:/i.test(params.linkURL)) items.push({ label: t('ctx.openLinkPrivate'), click: () => openWindow({ isPrivate: true, urls: [params.linkURL] }) });
      }
      items.push({ label: t('ctx.copyLink'), click: () => clipboard.writeText(params.linkURL) });
      if (params.linkText && !params.selectionText) items.push({ label: t('ctx.copyLinkText'), click: () => clipboard.writeText(params.linkText) });
      sep();
    }
    if (params.mediaType === 'image' && params.srcURL) {
      if (/^https?:/i.test(params.srcURL)) items.push({ label: t('ctx.openImage'), click: () => this.createTab(params.srcURL, { active: false }) });
      if (/^(https?|data|blob):/i.test(params.srcURL)) items.push({ label: t('ctx.saveImage'), click: () => wc.downloadURL(params.srcURL) });
      items.push({ label: t('ctx.copyImage'), click: () => wc.copyImageAt(params.x, params.y) });
      items.push({ label: t('ctx.copyImageUrl'), click: () => clipboard.writeText(params.srcURL) });
      sep();
    }
    if (params.mediaType === 'video' || params.mediaType === 'audio') {
      items.push({ label: t('ctx.saveMedia'), click: () => wc.downloadURL(params.srcURL), enabled: /^https?:/.test(params.srcURL) });
      items.push({ label: t('ctx.pip'), click: () => wc.executeJavaScript(`(()=>{const v=document.elementFromPoint(${params.x},${params.y});const m=v&&v.closest('video');if(m&&document.pictureInPictureEnabled)m.requestPictureInPicture();})()`, true).catch(() => {}), visible: params.mediaType === 'video' });
      sep();
    }
    if (params.isEditable) {
      items.push({ label: t('ctx.undo'), role: 'undo', enabled: params.editFlags.canUndo });
      items.push({ label: t('ctx.redo'), role: 'redo', enabled: params.editFlags.canRedo });
      sep();
      items.push({ label: t('ctx.cut'), role: 'cut', enabled: params.editFlags.canCut });
      items.push({ label: t('ctx.copy'), role: 'copy', enabled: params.editFlags.canCopy });
      items.push({ label: t('ctx.paste'), role: 'paste', enabled: params.editFlags.canPaste });
      items.push({ label: t('ctx.pastePlain'), role: 'pasteAndMatchStyle', enabled: params.editFlags.canPaste });
      items.push({ label: t('ctx.selectAll'), role: 'selectAll' });
      sep();
    } else if (params.selectionText) {
      const text = params.selectionText.trim();
      const short = text.length > 28 ? `${text.slice(0, 28)}…` : text;
      items.push({ label: t('ctx.copy'), role: 'copy' });
      items.push({
        label: t('ctx.search', { engine: (engines[data.getSettings().searchEngine] || engines.duckduckgo).name, text: short }),
        click: () => this.createTab(searchUrl(text), { active: true }),
      });
      sep();
    }
    if (!params.linkURL && !params.isEditable && !params.selectionText && params.mediaType === 'none') {
      items.push({ label: t('nav.back'), enabled: wc.navigationHistory.canGoBack(), click: () => wc.navigationHistory.goBack() });
      items.push({ label: t('nav.forward'), enabled: wc.navigationHistory.canGoForward(), click: () => wc.navigationHistory.goForward() });
      items.push({ label: t('nav.reload'), click: () => this.nav('reload', tab.id) });
      sep();
      items.push({ label: t('ctx.savePage'), click: () => wc.downloadURL(wc.getURL()), enabled: /^https?:/.test(wc.getURL()) });
      items.push({ label: t('menu.print'), click: () => wc.print() });
      items.push({ label: t('ctx.viewSource'), click: () => this.createTab(`view-source:${wc.getURL()}`), enabled: /^https?:/.test(wc.getURL()) });
      sep();
    }
    items.push({ label: t('ctx.inspect'), click: () => wc.inspectElement(params.x, params.y) });
    Menu.buildFromTemplate(items.filter((i) => i.visible !== false)).popup({ window: this.win });
  }

  tabMenu(id) {
    const tab = this.tabs.find((x) => x.id === id);
    if (!tab) return;
    const wc = tab.view.webContents;
    const index = this.tabs.indexOf(tab);
    const template = [
      { label: t('tab.new'), click: () => this.createTab(NEWTAB, { index: index + 1 }) },
      { type: 'separator' },
      { label: t('nav.reload'), click: () => this.nav('reload', id) },
      { label: t('tab.duplicate'), click: () => this.createTab(tab.errorUrl || wc.getURL(), { index: index + 1 }) },
      { label: wc.isAudioMuted() ? t('tab.unmute') : t('tab.mute'), click: () => this.toggleMute(id) },
      { label: t('tab.copyUrl'), click: () => clipboard.writeText(tab.errorUrl || wc.getURL()) },
      { type: 'separator' },
      { label: t('tab.close'), click: () => this.closeTab(id) },
      { label: t('tab.closeOthers'), enabled: this.tabs.length > 1, click: () => this.tabs.filter((x) => x !== tab).forEach((x) => this.closeTab(x.id)) },
      { label: t('tab.closeRight'), enabled: index < this.tabs.length - 1, click: () => this.tabs.slice(index + 1).forEach((x) => this.closeTab(x.id)) },
      { type: 'separator' },
      { label: t('tab.reopen'), enabled: this.closed.length > 0, click: () => this.reopenClosed() },
    ];
    Menu.buildFromTemplate(template).popup({ window: this.win });
  }

  toggleMute(id = this.activeId) {
    const tab = this.tabs.find((x) => x.id === id);
    if (!tab) return;
    const wc = tab.view.webContents;
    wc.setAudioMuted(!wc.isAudioMuted());
    this.update(tab);
  }

  // ----------------------------------------------------------- Sitzung

  saveSession() {
    if (this.isPrivate) return;
    require('./session-restore').schedule();
  }

  sessionData() {
    const b = this.win.isDestroyed() ? null : this.win.getNormalBounds();
    return {
      bounds: b,
      maximized: !this.win.isDestroyed() && this.win.isMaximized(),
      tabs: this.tabs
        .map((tab) => tab.errorUrl || (tab.view.webContents.isDestroyed() ? tab.url : tab.view.webContents.getURL()) || tab.url)
        .filter((url) => url && !url.startsWith('cubiq://error')),
      active: Math.max(0, this.tabs.findIndex((x) => x.id === this.activeId)),
    };
  }

  destroy() {
    windows.delete(this);
    for (const resolve of (this.authPending || new Map()).values()) resolve(null);
    for (const tab of this.tabs) {
      const wc = tab.view.webContents;
      byWebContents.delete(wc.id);
      if (!wc.isDestroyed()) wc.close();
    }
    this.tabs = [];
    if (this.isPrivate) {
      require('./downloads').cancelPrivate(this.partition);
      sessions.releaseSession(this.session);
    }
    if (CubiqWindow.lastFocused === this) CubiqWindow.lastFocused = null;
  }
}

CubiqWindow.lastFocused = null;

// Neu laden. War die Seite das Ergebnis eines abgeschickten Formulars (POST), würde Electron stumm nichts tun –
// dann wird die Adresse frisch geladen (das Formular wird dabei nicht noch einmal abgeschickt).
function reloadContents(wc, ignoreCache = false) {
  if (wc.isDestroyed()) return;
  if (shield.mainMethod(wc.id) === 'POST') wc.loadURL(wc.getURL()).catch(() => {});
  else if (ignoreCache) wc.reloadIgnoringCache();
  else wc.reload();
}

// Entfernt einen Tab, der nur für einen Download aufging und leer geblieben ist.
function closeBlankTab(wc) {
  const entry = wc && !wc.isDestroyed() ? byWebContents.get(wc.id) : null;
  if (!entry || !entry.tab || entry.win.tabs.length < 2) return;
  if (!wc.getURL() && !wc.navigationHistory.canGoBack()) entry.win.closeTab(entry.tab.id);
}

// Liegt die gespeicherte Fensterposition (noch) auf einem angeschlossenen Bildschirm?
function onScreen(b) {
  if (!b || !Number.isFinite(b.x) || !Number.isFinite(b.y)) return false;
  try {
    return screen.getAllDisplays().some((d) => {
      const a = d.workArea;
      return b.x + 100 < a.x + a.width && b.x + (b.width || 400) - 100 > a.x && b.y >= a.y - 10 && b.y + 60 < a.y + a.height;
    });
  } catch {
    return false;
  }
}

function internalTitle(url) {
  const page = url.replace(/^cubiq:\/\//, '').split(/[/?#]/)[0];
  return i18n.has(`page.${page}`) ? t(`page.${page}`) : 'Cubiq';
}

function openWindow(options) {
  return new CubiqWindow(options);
}

function currentWindow() {
  const focused = BrowserWindow.getFocusedWindow();
  for (const w of windows) if (w.win === focused) return w;
  return CubiqWindow.lastFocused && windows.has(CubiqWindow.lastFocused) ? CubiqWindow.lastFocused : [...windows][0] || null;
}

function fromWebContents(wc) {
  return byWebContents.get(wc.id) || null;
}

function broadcast(channel, payload) {
  for (const w of windows) w.send(channel, payload);
}

function eachTab(fn) {
  for (const w of windows) for (const tab of w.tabs) fn(tab, w);
}

module.exports = {
  CubiqWindow,
  NEWTAB,
  windows,
  openWindow,
  currentWindow,
  fromWebContents,
  broadcast,
  eachTab,
  resolveInput,
  guessedHttps,
  reloadContents,
  closeBlankTab,
  searchUrl,
  isInternal,
};
