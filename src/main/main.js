'use strict';
// Cubiq Browser – Einstieg (Hauptprozess).

const { app, protocol, Menu, webContents, powerMonitor } = require('electron');

protocol.registerSchemesAsPrivileged([
  { scheme: 'cubiq', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, codeCache: true } },
]);

app.setName('Cubiq Browser');
if (process.platform === 'win32') app.setAppUserModelId('studio.cubiq.browser');
// Eigene Kennung ohne „Electron“ – manche Seiten (z. B. Anmeldungen) weisen eingebettete Browser sonst ab.
app.userAgentFallback = app.userAgentFallback.replace(/\s?Electron\/\S+/i, '').replace(/\s?cubiq[-\s]?browser\/\S+/i, '');

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  start();
}

function urlsFromArgv(argv) {
  return argv.slice(1).filter((a) => /^https?:\/\//i.test(a));
}

function start() {
  const data = require('./data');
  const store = require('./store');
  const shield = require('./shield');
  const vpn = require('./vpn');
  const downloads = require('./downloads');
  const sessions = require('./sessions');
  const sessionRestore = require('./session-restore');
  const ipc = require('./ipc');
  const admin = require('./admin');
  const adengine = require('./adengine');
  const partners = require('./partners');
  const passwords = require('./passwords');
  const addons = require('./addons');
  const win = require('./window');

  let pendingUrls = urlsFromArgv(process.argv);

  app.on('second-instance', (event, argv) => {
    const urls = urlsFromArgv(argv);
    const w = win.currentWindow();
    if (!w) {
      win.openWindow({ urls: urls.length ? urls : null });
      return;
    }
    if (w.win.isMinimized()) w.win.restore();
    w.win.focus();
    for (const url of urls) w.createTab(url);
    if (!urls.length) win.openWindow({});
  });

  app.on('open-url', (event, url) => {
    event.preventDefault();
    if (!app.isReady()) {
      pendingUrls.push(url);
      return;
    }
    const w = win.currentWindow();
    if (w) w.createTab(url);
    else win.openWindow({ urls: [url] });
  });

  // Anmeldung am lokalen VPN-Proxy (Zufalls-Passwort, nur dieser Browser kennt es).
  app.on('login', (event, webContents, details, authInfo, callback) => {
    if (authInfo.isProxy && authInfo.host === '127.0.0.1' && Number(authInfo.port) === vpn.port) {
      event.preventDefault();
      callback(vpn.auth.user, vpn.auth.pass);
      return;
    }
    // Seite oder Proxy verlangt Benutzername und Passwort: im Fenster des Tabs nachfragen.
    const entry = webContents && !webContents.isDestroyed() ? win.fromWebContents(webContents) : null;
    if (!entry || entry.ui || !entry.tab) return; // ohne zugehörigen Tab bricht Electron die Anmeldung ab
    event.preventDefault();
    entry.win.askCredentials(authInfo).then((c) => (c ? callback(c.user, c.pass) : callback()));
  });

  app.on('web-contents-created', (event, contents) => {
    // WebRTC darf die eigene IP nicht am VPN vorbei verraten – gilt für Tabs und Popups gleichermaßen.
    contents.setWebRTCIPHandlingPolicy(ipc.webrtcPolicy());
    contents.on('will-attach-webview', (e) => e.preventDefault());
    // Niemand wird per Weiterleitung auf eine interne Seite geschickt, und kein Rahmen lädt eine.
    contents.on('will-redirect', (e) => {
      if (e.url.startsWith('cubiq:')) e.preventDefault();
    });
    contents.on('will-frame-navigate', (e) => {
      if (!e.isMainFrame && e.url.startsWith('cubiq:')) e.preventDefault();
    });
    contents.on('will-navigate', (e) => {
      if (e.url.startsWith('cubiq:') && !contents.getURL().startsWith('cubiq:') && !contents.getURL().startsWith('file:')) e.preventDefault();
    });
  });

  app.whenReady().then(async () => {
    data.init();
    admin.init();
    passwords.init();
    partners.init();
    downloads.init();
    shield.loadList();
    adengine.init();
    shield.setTopUrlResolver((wcId) => {
      let found = null;
      win.eachTab((tab) => {
        const wc = tab.view.webContents;
        // pendingUrl zählt nur, solange im Tab noch gar nichts geladen ist.
        if (!found && !wc.isDestroyed() && wc.id === wcId) found = wc.getURL() || tab.pendingUrl;
      });
      if (found) return found;
      // Popup-Fenster sind keine Tabs – dort die Adresse direkt vom Inhalt nehmen.
      const other = webContents.fromId(wcId);
      return other && !other.isDestroyed() ? other.getURL() : null;
    });
    shield.setPendingResolver((wcId) => {
      let pending = null;
      win.eachTab((tab) => {
        const wc = tab.view.webContents;
        if (!wc.isDestroyed() && wc.id === wcId) pending = tab.pendingUrl || null;
      });
      return pending;
    });
    ipc.register();

    ipc.applyResolver();

    if (process.platform === 'darwin') {
      Menu.setApplicationMenu(
        Menu.buildFromTemplate([
          { role: 'appMenu' },
          { role: 'editMenu' },
          { role: 'windowMenu' },
        ]),
      );
    } else {
      Menu.setApplicationMenu(null);
    }

    // ------------------------------------------------- Änderungen an alle Fenster und internen Seiten weitergeben

    const toInternalPages = (name, payload) => {
      win.eachTab((tab) => {
        const wc = tab.view.webContents;
        if (!wc.isDestroyed() && wc.getURL().startsWith('cubiq://')) wc.send('internal-event', name, payload);
      });
    };

    data.events.on('settings', (key) => {
      const pub = data.publicSettings();
      win.broadcast('settings', pub);
      toInternalPages('settings', pub);
      if (key === 'shield' || key === 'shieldExceptions') win.eachTab((tab, w) => w.update(tab));
    });
    data.events.on('bookmarks', () => {
      win.broadcast('bookmarks', data.listBookmarks());
      toInternalPages('bookmarks', data.listBookmarks());
      win.eachTab((tab, w) => w.update(tab));
    });
    data.events.on('shortcuts', () => toInternalPages('shortcuts', data.listShortcuts()));
    admin.events.on('change', (state) => toInternalPages('admin', state));
    adengine.events.on('updated', (status) => toInternalPages('shield-engine', status));
    partners.events.on('change', () => toInternalPages('partners', partners.tiles()));
    passwords.events.on('change', (list) => toInternalPages('passwords', list));
    // Tresor gesperrt/entsperrt oder Einträge geändert: Seiten und Schlüssel-Symbol nachziehen.
    passwords.events.on('state', (state) => {
      toInternalPages('passwords-state', state);
      win.broadcast('pw-state', state);
    });
    passwords.events.on('change', () => win.eachTab((tab, w) => w.update(tab)));
    // Tresor: geänderte Dauer gilt sofort; auf Wunsch sperrt er mit dem Computer mit.
    data.events.on('settings', (key) => {
      if (key === 'vaultRemember') passwords.applyRemember();
    });
    for (const what of ['lock-screen', 'suspend']) {
      powerMonitor.on(what, () => {
        if (data.getSettings().vaultLockOnScreen) passwords.lock();
      });
    }
    addons.events.on('change', (list) => {
      win.broadcast('addons', list);
      toInternalPages('addons', list);
    });
    // Add-ons laden (nur in der normalen Sitzung – private Fenster bleiben ohne Add-ons).
    addons.init(sessions.mainSession()).catch((err) => console.error('[addons]', err.message));
    vpn.on('status', (status) => {
      win.broadcast('vpn', status);
      toInternalPages('vpn', status);
    });
    downloads.events.on('changed', () => {
      // Je Fenster getrennt: private Downloads erscheinen nur in privaten Fenstern.
      for (const w of win.windows) {
        const summary = downloads.summary(w.isPrivate);
        w.send('downloads', summary);
        for (const tab of w.tabs) {
          const wc = tab.view.webContents;
          if (!wc.isDestroyed() && wc.getURL().startsWith('cubiq://')) wc.send('internal-event', 'downloads', summary.items);
        }
      }
    });
    downloads.events.on('started', () => win.broadcast('download-started'));

    const blockedTimers = new Map();
    shield.events.on('blocked', (wcId) => {
      if (blockedTimers.has(wcId)) return;
      blockedTimers.set(
        wcId,
        setTimeout(() => {
          blockedTimers.delete(wcId);
          win.eachTab((tab, w) => {
            if (!tab.view.webContents.isDestroyed() && tab.view.webContents.id === wcId) w.update(tab);
          });
        }, 300),
      );
    });

    // ------------------------------------------------- VPN beim Start

    const s = data.getSettings();
    if (s.vpnEnabled && s.vpnAutoConnect) {
      // Erst den Proxy setzen, dann Fenster öffnen (siehe sessions.proxyReady) – der Tunnel baut sich daneben auf.
      await ipc.vpnSetEnabled(true).catch(() => {});
    } else if (s.vpnEnabled) {
      data.setSetting('vpnEnabled', false);
    }

    // ------------------------------------------------- Fenster öffnen

    const restore = s.startup === 'restore' ? sessionRestore.load() : [];
    if (restore.length) {
      restore.forEach((snap, i) => {
        const w = win.openWindow({ urls: snap.tabs, bounds: snap.bounds });
        if (snap.maximized) w.win.maximize();
        const active = w.tabs[snap.active];
        if (active) w.activate(active.id);
        if (i === 0) for (const url of pendingUrls) w.createTab(url);
      });
    } else {
      win.openWindow({ urls: pendingUrls.length ? pendingUrls : null });
    }
    pendingUrls = [];

    // Filterliste des Werbeblockers aktuell halten (kurz nach dem Start, danach alle sechs Stunden prüfen).
    let engineRetry = 0;
    const refreshList = () => {
      const s = data.getSettings();
      shield.autoUpdate(sessions.mainSession());
      if (!s.shield || !s.filterListEnabled) return;
      adengine.autoUpdate((url) => sessions.fetchText(url, { timeout: 45000 })).then((result) => {
        // Kein Netz beim Start, VPN noch nicht verbunden …: nicht bis zum nächsten Takt warten, sondern bald noch
        // einmal versuchen (nach 1, 2, 4, 8, 16 Minuten – danach wieder im normalen Takt).
        if (result !== 'failed') engineRetry = 0;
        else if (engineRetry < 5) setTimeout(refreshList, 60000 * 2 ** engineRetry++).unref();
      });
    };
    setTimeout(refreshList, 4000);
    setInterval(refreshList, 2 * 3600 * 1000).unref(); // nachsehen alle zwei Stunden; geladen wird nur, was fällig ist

    // VPN für alle: Server-Verzeichnis abfragen – nebenher, der Browser wartet nicht darauf.
    // Die Partner-Liste: klappt der Abruf nicht (noch kein Netz, Tunnel noch nicht da), bald noch einmal versuchen.
    let partnerRetry = 0;
    const syncPartners = () => {
      partners.sync().then(
        (res) => {
          if (res.ok || res.error === 'no-directory') partnerRetry = 0;
          else if (partnerRetry < 5) setTimeout(syncPartners, 60000 * 2 ** partnerRetry++).unref();
        },
        () => {},
      );
    };
    const syncVpn = () => {
      ipc.vpnSyncDirectory().catch(() => {});
      syncPartners();
    };
    setTimeout(syncVpn, 2500);
    setInterval(syncVpn, 3 * 3600 * 1000).unref();
    data.events.on('settings', (key, value) => {
      if ((key === 'filterListEnabled' || key === 'shield') && value) refreshList();
    });

    app.on('activate', () => {
      if (!win.windows.size) win.openWindow({});
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });

  // „Beim Beenden alles löschen“: erst alle Fenster schließen (sonst schreiben offene Seiten gleich wieder Cookies),
  // dann löschen, dann wirklich beenden.
  let quitState = 'idle'; // idle | cleaning | done
  app.on('before-quit', (event) => {
    if (quitState === 'done') return;
    if (quitState === 'cleaning') return event.preventDefault();
    sessionRestore.saveNow();
    const s = data.getSettings();
    if (!s || !s.clearOnExit) {
      quitState = 'done';
      return;
    }
    event.preventDefault();
    quitState = 'cleaning';
    const gone = [];
    for (const w of [...win.windows]) {
      for (const tab of w.tabs) {
        const wc = tab.view.webContents;
        if (!wc.isDestroyed()) gone.push(new Promise((resolve) => wc.once('destroyed', resolve)));
      }
      if (!w.win.isDestroyed()) w.win.destroy();
    }
    Promise.race([Promise.all(gone), new Promise((resolve) => setTimeout(resolve, 3000))])
      .then(() => sessions.clearBrowsingData({ history: true, cookies: true, cache: true }))
      .catch(() => {})
      .finally(() => {
        downloads.clearFinished(true);
        store.flush();
        store.remove('session');
        quitState = 'done';
        app.quit();
      });
  });

  app.on('will-quit', () => {
    vpn.disconnect(true);
    store.flush();
  });
}
