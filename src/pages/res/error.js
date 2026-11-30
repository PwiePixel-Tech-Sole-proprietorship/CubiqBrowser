/* global CubiqI18n */
// Cubiq Browser – Fehlerseite (cubiq://error/?code=…&desc=…&url=…[&https=<host>]).
// Erklärt in einfachen Worten, warum eine Seite nicht geladen wurde, und bietet „Erneut versuchen“ an.
// Achtung: Adresse, Beschreibung und Rechnername aus der Abfrage kommen von außen. Sie werden nur als Text
// eingesetzt (textContent) – nie als HTML und nie als Link.

(function () {
  'use strict';

  CubiqI18n.add({
    de: {
      'err.retry': 'Erneut versuchen',
      'err.reload': 'Seite neu laden',
      'err.retrying': 'Lädt …',
      'err.codeLine': 'Technischer Code: {code}',
      'err.crashCode': 'Absturz ({reason})',

      'err.generic.title': 'Seite nicht erreichbar',
      'err.generic.text': 'Diese Seite ließ sich gerade nicht laden.',
      'err.offline.title': 'Keine Internetverbindung',
      'err.offline.text': 'Dein Gerät ist gerade nicht mit dem Internet verbunden. Sobald die Verbindung wieder da ist, lädt die Seite von selbst.',
      'err.dns.title': 'Diese Adresse wurde nicht gefunden',
      'err.dns.text': 'Unter „{host}“ gibt es keinen Server. Meist ist die Adresse vertippt – oder die Seite gibt es nicht mehr.',
      'err.refused.title': 'Verbindung abgelehnt',
      'err.refused.text': '„{host}“ ist erreichbar, nimmt aber gerade keine Verbindung an. Oft ist die Seite nur kurz gestört.',
      'err.timeout.title': 'Die Seite antwortet nicht',
      'err.timeout.text': '„{host}“ hat zu lange gebraucht, um zu antworten. Die Seite ist vielleicht überlastet oder deine Verbindung ist gerade langsam.',
      'err.reset.title': 'Verbindung unterbrochen',
      'err.reset.text': 'Die Verbindung zu „{host}“ ist beim Laden abgerissen. Das passiert zum Beispiel, wenn das Netz wechselt.',
      'err.cert.title': 'Diese Verbindung ist nicht sicher',
      'err.cert.text': 'Das Sicherheitszertifikat von „{host}“ ist ungültig. Jemand könnte sich als diese Seite ausgeben, um mitzulesen – deshalb lädt Cubiq sie nicht.',
      'err.ssl.title': 'Keine sichere Verbindung möglich',
      'err.ssl.text': '„{host}“ und Cubiq konnten sich nicht auf eine sichere Verschlüsselung einigen. Die Seite wurde deshalb nicht geladen.',
      'err.blocked.title': 'Seite wurde blockiert',
      'err.blocked.text': 'Der Zugriff auf „{host}“ wurde blockiert, bevor die Seite laden konnte.',
      'err.redirects.title': 'Zu viele Weiterleitungen',
      'err.redirects.text': '„{host}“ leitet immer wieder weiter und kommt nie an. Das liegt an der Seite selbst – oft hilft es, ihre Cookies zu löschen.',
      'err.badurl.title': 'Adresse nicht gültig',
      'err.badurl.text': 'Mit dieser Adresse kann Cubiq nichts anfangen. Prüfe, ob sie vollständig und richtig geschrieben ist.',
      'err.http.failTitle': 'Die Seite meldet einen Fehler',
      'err.http.failText': '„{host}“ hat geantwortet, aber statt der Seite nur einen Fehler geschickt.',
      'err.crash.title': 'Dieser Tab ist abgestürzt',
      'err.crash.text': 'Die Seite hat einen Fehler ausgelöst und wurde beendet. Deine anderen Tabs laufen normal weiter.',
      'err.crash.oom': 'Die Seite hat mehr Arbeitsspeicher gebraucht, als frei war, und wurde beendet. Deine anderen Tabs laufen normal weiter.',
      'err.proxy.title': 'Proxy nicht erreichbar',
      'err.proxy.text': 'Dein Gerät ist so eingestellt, dass es über einen Proxy-Server ins Internet geht – und der antwortet nicht.',
      'err.vpnTarget.title': 'Über Cubiq VPN nicht erreichbar',
      'err.vpnTarget.text': 'Der Tunnel steht, aber dein VPN-Server konnte „{host}“ nicht erreichen. Vielleicht ist die Adresse vertippt oder die Seite ist gerade nicht da.',
      'err.vpnBlocked.title': 'Vom VPN-Server nicht erlaubt',
      'err.vpnBlocked.text': 'Dein VPN-Server leitet Verbindungen zu „{host}“ nicht weiter – entweder liegt das Ziel in einem privaten Netz oder der Port ist auf dem Server gesperrt. Ohne Cubiq VPN ist die Adresse vielleicht erreichbar.',
      'err.https.title': 'Keine verschlüsselte Verbindung möglich',
      'err.https.text': 'Cubiq lädt Seiten nur verschlüsselt (HTTPS). „{host}“ lässt sich so nicht erreichen – vielleicht bietet die Seite gar keine Verschlüsselung an.',

      'err.vpn.title': 'Cubiq VPN ist nicht verbunden',
      'err.vpn.text': 'Cubiq VPN ist an, aber nicht verbunden – solange geht bewusst nichts am Tunnel vorbei. So bleibt deine IP-Adresse geschützt, auch wenn der Tunnel gerade fehlt.',
      'err.vpn.settings': 'VPN-Einstellungen öffnen',
      'err.vpn.connecting': 'Der Tunnel zu {server} wird gerade aufgebaut. Sobald er steht, lädt die Seite von selbst.',
      'err.vpn.connectingPlain': 'Der Tunnel wird gerade aufgebaut. Sobald er steht, lädt die Seite von selbst.',
      'err.vpn.auth': 'Der Server hat den Zugangsschlüssel abgelehnt. Prüfe ihn in den Einstellungen.',
      'err.vpn.retrying': 'Der Server ist gerade nicht erreichbar. Cubiq versucht es weiter – oder du wählst in den Einstellungen einen anderen Server.',
      'err.vpn.idle': 'Der Tunnel ist nicht aufgebaut. In den Einstellungen kannst du neu verbinden, einen anderen Server wählen oder Cubiq VPN ausschalten.',
      'err.vpn.back': 'Der Tunnel steht wieder – die Seite wird neu geladen.',
      'err.vpn.backManual': 'Der Tunnel steht inzwischen wieder. Mit „Erneut versuchen“ lädt die Seite durch den Tunnel.',
      'err.vpn.nowOff': 'Cubiq VPN ist jetzt aus. Mit „Erneut versuchen“ lädt die Seite ohne Tunnel – Webseiten sehen dann deine eigene IP-Adresse.',

      'err.http.title': 'Ohne Verschlüsselung öffnen?',
      'err.http.text': 'Du kannst „{host}“ auch unverschlüsselt (http://) öffnen. Dann können andere im selben Netz mitlesen und die Seite verändern – gib dort keine Passwörter oder Zahlungsdaten ein. Cubiq merkt sich die Ausnahme für diese Seite; in den Einstellungen kannst du sie wieder entfernen.',
      'err.http.open': 'Trotzdem ohne Verschlüsselung öffnen',

      'err.tip.wifi': 'Prüfe, ob WLAN oder Netzwerkkabel verbunden sind.',
      'err.tip.router': 'Starte den Router neu, wenn auch andere Geräte nicht ins Internet kommen.',
      'err.tip.flight': 'Schau nach, ob der Flugmodus an ist.',
      'err.tip.typo': 'Prüfe die Adresse auf Tippfehler.',
      'err.tip.search': 'Suche in der Adressleiste nach dem Namen der Seite, statt die Adresse zu tippen.',
      'err.tip.later': 'Versuch es in ein paar Minuten noch einmal.',
      'err.tip.connection': 'Prüfe, ob andere Seiten laden – wenn nicht, liegt es an deiner Verbindung.',
      'err.tip.local': 'Läuft der Server auf deinem eigenen Rechner? Dann prüfe, ob er gestartet ist und der Port stimmt.',
      'err.tip.clock': 'Prüfe Datum und Uhrzeit deines Geräts – eine falsche Uhr macht Zertifikate ungültig.',
      'err.tip.publicWifi': 'In einem öffentlichen WLAN (Hotel, Bahn, Café) musst du dich oft erst auf dessen Startseite anmelden.',
      'err.tip.noSecrets': 'Gib auf dieser Seite keine Passwörter oder Zahlungsdaten ein, solange die Warnung erscheint.',
      'err.tip.sslOld': 'Meist liegt das an veralteter Technik auf der Seite. Dagegen kannst nur der Betreiber etwas tun.',
      'err.tip.firewall': 'Prüfe, ob eine Firewall, ein Virenschutz oder eine Kindersicherung die Seite sperrt.',
      'err.tip.cookies': 'Lösche in den Einstellungen unter „Browserdaten“ die Cookies und versuch es erneut.',
      'err.tip.proxy': 'Prüfe die Proxy-Einstellungen deines Betriebssystems oder frag die Person, die dein Netz betreut.',
      'err.tip.crashAgain': 'Stürzt die Seite immer wieder ab, schließe andere Tabs oder starte den Browser neu.',
    },
    en: {
      'err.retry': 'Try again',
      'err.reload': 'Reload page',
      'err.retrying': 'Loading …',
      'err.codeLine': 'Technical code: {code}',
      'err.crashCode': 'crash ({reason})',

      'err.generic.title': 'Page unavailable',
      'err.generic.text': 'This page could not be loaded right now.',
      'err.offline.title': 'No internet connection',
      'err.offline.text': 'Your device is not connected to the internet right now. As soon as the connection is back, the page loads by itself.',
      'err.dns.title': 'This address was not found',
      'err.dns.text': 'There is no server at “{host}”. Usually the address has a typo – or the site no longer exists.',
      'err.refused.title': 'Connection refused',
      'err.refused.text': '“{host}” can be reached but is not accepting connections right now. Often the site is just briefly down.',
      'err.timeout.title': 'The site is not responding',
      'err.timeout.text': '“{host}” took too long to respond. The site may be overloaded, or your connection is slow right now.',
      'err.reset.title': 'Connection interrupted',
      'err.reset.text': 'The connection to “{host}” dropped while loading. This happens, for example, when your network changes.',
      'err.cert.title': 'This connection is not secure',
      'err.cert.text': 'The security certificate of “{host}” is not valid. Someone could be pretending to be this site to read along – so Cubiq does not load it.',
      'err.ssl.title': 'No secure connection possible',
      'err.ssl.text': '“{host}” and Cubiq could not agree on secure encryption, so the page was not loaded.',
      'err.blocked.title': 'Page was blocked',
      'err.blocked.text': 'Access to “{host}” was blocked before the page could load.',
      'err.redirects.title': 'Too many redirects',
      'err.redirects.text': '“{host}” keeps redirecting and never arrives. The site itself causes this – clearing its cookies often helps.',
      'err.badurl.title': 'Address not valid',
      'err.badurl.text': 'Cubiq cannot make sense of this address. Check that it is complete and spelled correctly.',
      'err.http.failTitle': 'The site reports an error',
      'err.http.failText': '“{host}” responded, but sent only an error instead of the page.',
      'err.crash.title': 'This tab crashed',
      'err.crash.text': 'The page caused an error and was closed. Your other tabs keep running normally.',
      'err.crash.oom': 'The page needed more memory than was available and was closed. Your other tabs keep running normally.',
      'err.proxy.title': 'Proxy not reachable',
      'err.proxy.text': 'Your device is set up to reach the internet through a proxy server – and that server is not responding.',
      'err.vpnTarget.title': 'Not reachable through Cubiq VPN',
      'err.vpnTarget.text': 'The tunnel is up, but your VPN server could not reach “{host}”. Maybe the address has a typo or the site is down right now.',
      'err.vpnBlocked.title': 'Not allowed by the VPN server',
      'err.vpnBlocked.text': 'Your VPN server does not forward connections to “{host}” – the destination is either in a private network or the port is blocked on the server. Without Cubiq VPN the address may be reachable.',
      'err.https.title': 'No encrypted connection possible',
      'err.https.text': 'Cubiq only loads pages encrypted (HTTPS). “{host}” cannot be reached that way – the site may not offer encryption at all.',

      'err.vpn.title': 'Cubiq VPN is not connected',
      'err.vpn.text': 'Cubiq VPN is on but not connected – until it is, nothing bypasses the tunnel, on purpose. That keeps your IP address protected even while the tunnel is missing.',
      'err.vpn.settings': 'Open VPN settings',
      'err.vpn.connecting': 'The tunnel to {server} is being set up. As soon as it is up, the page loads by itself.',
      'err.vpn.connectingPlain': 'The tunnel is being set up. As soon as it is up, the page loads by itself.',
      'err.vpn.auth': 'The server rejected the access key. Check it in the settings.',
      'err.vpn.retrying': 'The server cannot be reached right now. Cubiq keeps trying – or pick another server in the settings.',
      'err.vpn.idle': 'The tunnel is not up. In the settings you can reconnect, pick another server or turn Cubiq VPN off.',
      'err.vpn.back': 'The tunnel is back – reloading the page.',
      'err.vpn.backManual': 'The tunnel is back up by now. “Try again” loads the page through the tunnel.',
      'err.vpn.nowOff': 'Cubiq VPN is off now. “Try again” loads the page without the tunnel – websites then see your own IP address.',

      'err.http.title': 'Open without encryption?',
      'err.http.text': 'You can also open “{host}” unencrypted (http://). Others on the same network can then read along and change the page – do not enter passwords or payment details there. Cubiq remembers the exception for this site; you can remove it again in the settings.',
      'err.http.open': 'Open without encryption anyway',

      'err.tip.wifi': 'Check that Wi-Fi or the network cable is connected.',
      'err.tip.router': 'Restart the router if other devices cannot get online either.',
      'err.tip.flight': 'Check whether airplane mode is on.',
      'err.tip.typo': 'Check the address for typos.',
      'err.tip.search': 'Search for the name of the site in the address bar instead of typing the address.',
      'err.tip.later': 'Try again in a few minutes.',
      'err.tip.connection': 'Check whether other sites load – if not, the problem is your connection.',
      'err.tip.local': 'Is the server running on your own computer? Then check that it is started and the port is right.',
      'err.tip.clock': 'Check the date and time of your device – a wrong clock makes certificates invalid.',
      'err.tip.publicWifi': 'On public Wi-Fi (hotel, train, café) you often have to sign in on its start page first.',
      'err.tip.noSecrets': 'Do not enter passwords or payment details on this site while the warning appears.',
      'err.tip.sslOld': 'This is usually caused by outdated technology on the site. Only its operator can fix that.',
      'err.tip.firewall': 'Check whether a firewall, antivirus or parental control is blocking the site.',
      'err.tip.cookies': 'Clear the cookies under “Browsing data” in the settings and try again.',
      'err.tip.proxy': 'Check the proxy settings of your operating system, or ask whoever looks after your network.',
      'err.tip.crashAgain': 'If the page keeps crashing, close other tabs or restart the browser.',
    },
  });

  const $ = (sel, root = document) => root.querySelector(sel);

  const bridge = window.cubiq;
  const call = (method, ...args) => (bridge ? bridge.call(method, ...args) : Promise.reject(new Error('no-bridge')));

  // ---------------------------------------------------------------- Was ist passiert? (aus der Adresse dieser Seite)

  const params = new URLSearchParams(window.location.search);
  const raw = {
    code: (params.get('code') || '').slice(0, 20),
    desc: (params.get('desc') || '').slice(0, 120),
    url: (params.get('url') || '').slice(0, 8000),
    https: (params.get('https') || '').slice(0, 255).toLowerCase(),
    // Vom Kern: woran es im Tunnel lag (down | dns | blocked | port | refused | timeout | failed).
    vpn: (params.get('vpn') || '').slice(0, 12).toLowerCase(),
  };
  const isCrash = raw.code === 'crash';
  const code = isCrash ? 0 : Number.parseInt(raw.code, 10);

  function parseUrl(url) {
    try {
      return new URL(url);
    } catch {
      return null;
    }
  }

  const target = parseUrl(raw.url);
  const isWeb = Boolean(target && (target.protocol === 'http:' || target.protocol === 'https:'));
  const host = target ? target.hostname.toLowerCase() : '';

  // Wie im Kern: Rechner im eigenen Netz.
  function isLocalHost(name) {
    return (
      name === 'localhost' ||
      name.endsWith('.localhost') ||
      name.endsWith('.local') ||
      /^127\./.test(name) ||
      /^10\./.test(name) ||
      /^192\.168\./.test(name) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(name) ||
      /^169\.254\./.test(name) ||
      name === '[::1]' ||
      /^[\d.]+$/.test(name)
    );
  }

  // Fehlergruppen nach dem Netzwerk-Code von Chromium; die Beschreibung (ERR_…) hilft bei Codes, die hier fehlen.
  const GROUPS = {
    offline: [-106],
    dns: [-105, -137],
    refused: [-102, -104, -109],
    timeout: [-118, -7],
    reset: [-100, -101, -103, -15, -21, -320, -324],
    ssl: [-107, -113, -126, -148, -172],
    proxy: [-111, -130, -336, -115, -120, -121, -127, -136, -140],
    blocked: [-20, -22, -27, -10, -138],
    redirects: [-310],
    badurl: [-300, -301, -302],
    http: [-379],
  };

  function groupOf() {
    if (isCrash) return 'crash';
    if (Number.isFinite(code)) {
      if (code <= -200 && code >= -219) return 'cert';
      for (const [name, codes] of Object.entries(GROUPS)) if (codes.includes(code)) return name;
    }
    const desc = raw.desc.toUpperCase();
    if (/^ERR_CERT_/.test(desc)) return 'cert';
    if (/^ERR_SSL_|_SSL_/.test(desc)) return 'ssl';
    if (/PROXY|TUNNEL|SOCKS/.test(desc)) return 'proxy';
    if (/TIMED_OUT/.test(desc)) return 'timeout';
    if (/NAME_NOT_RESOLVED|NAME_RESOLUTION/.test(desc)) return 'dns';
    if (/INTERNET_DISCONNECTED/.test(desc)) return 'offline';
    if (/BLOCKED/.test(desc)) return 'blocked';
    return 'generic';
  }

  const group = groupOf();

  // „Nur HTTPS“ hat umgestellt und die Seite kann kein HTTPS: Der Kern nennt dann den Rechnernamen. Angeboten wird
  // der Weg ohne Verschlüsselung nur, wenn Name und Adresse wirklich zusammenpassen.
  const httpFallback = (() => {
    if (!raw.https || !target || target.protocol !== 'https:' || host !== raw.https) return null;
    if (!/^https:\/\//i.test(raw.url)) return null;
    return { host, httpUrl: `http://${raw.url.slice('https://'.length)}` };
  })();

  // Darstellung je Gruppe: Symbol, Farbton, Tipps. Texte: err.<gruppe>.title / err.<gruppe>.text.
  const VIEWS = {
    generic: { icon: 'globe', tips: ['err.tip.connection', 'err.tip.later'] },
    offline: { icon: 'globe', tone: 'caution', tips: ['err.tip.wifi', 'err.tip.flight', 'err.tip.router'] },
    dns: { icon: 'search', tips: ['err.tip.typo', 'err.tip.search', 'err.tip.connection'] },
    refused: { icon: 'server', tips: ['err.tip.later', 'err.tip.typo'] },
    timeout: { icon: 'history', tips: ['err.tip.later', 'err.tip.connection'] },
    reset: { icon: 'bolt', tips: ['err.tip.connection', 'err.tip.later'] },
    cert: { icon: 'warn', tone: 'danger', tips: ['err.tip.clock', 'err.tip.publicWifi', 'err.tip.noSecrets'] },
    ssl: { icon: 'unlock', tone: 'caution', tips: ['err.tip.sslOld'] },
    blocked: { icon: 'shield', tips: ['err.tip.firewall'] },
    redirects: { icon: 'reload', tips: ['err.tip.cookies'] },
    badurl: { icon: 'find', tips: ['err.tip.typo'] },
    http: { icon: 'server', title: 'err.http.failTitle', text: 'err.http.failText', tips: ['err.tip.later'] },
    crash: { icon: 'warn', tone: 'caution', tips: ['err.tip.crashAgain'] },
    proxy: { icon: 'server', tone: 'caution', tips: ['err.tip.proxy'] },
    vpnTarget: { icon: 'vpn', tips: ['err.tip.typo', 'err.tip.later'] },
    vpnBlocked: { icon: 'shield', tone: 'caution', tips: [] },
    vpn: { icon: 'vpn', tone: 'caution', tips: [] },
    https: { icon: 'unlock', tone: 'caution', tips: [] },
  };
  // Mit Cubiq VPN läuft alles durch den Tunnel. Fehlt er, meldet Chromium einen Proxy-Fehler (https), eine leere
  // Fehlerantwort (http) oder eine abgerissene Verbindung – bei diesen Gruppen ist das VPN die wahrscheinliche Ursache.
  // Rechner im eigenen Netz gehen am Tunnel vorbei und sind davon ausgenommen.
  const VPN_GROUPS = new Set(['proxy', 'http', 'reset']);
  const viaTunnel = isWeb && !isLocalHost(host);
  // Bei diesen Gruppen erklärt „kein HTTPS“ den Fehler besser als der einzelne Netzwerk-Code.
  const HTTPS_GROUPS = new Set(['refused', 'timeout', 'reset', 'ssl', 'http', 'generic']);

  const state = {
    lang: 'de',
    vpnEnabled: false,
    vpn: null, // Status von Cubiq VPN: { state, error, server }
    vpnWasDown: false, // die Seite wurde mit „VPN nicht verbunden“ angezeigt
    retrying: false,
    tried: false, // „Erneut versuchen“ wurde schon einmal gedrückt
    autoRetried: false,
    autoPending: false, // gleich wird von selbst neu geladen (der Tunnel ist gerade zurückgekommen)
  };

  const t = (key, vars) => CubiqI18n.t(state.lang, key, vars);

  // ---------------------------------------------------------------- Anzeige

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  function currentView() {
    const vpnUp = Boolean(state.vpn && state.vpn.state === 'connected');
    if (state.vpnWasDown) return 'vpn';
    if (state.vpnEnabled && !vpnUp && viaTunnel && VPN_GROUPS.has(group)) return 'vpn';
    // Der Tunnel stand, aber der VPN-Server kam nicht ans Ziel – der Kern nennt den Grund.
    if (raw.vpn === 'dns' && host) return 'dns';
    if (raw.vpn === 'blocked' || raw.vpn === 'port') return 'vpnBlocked';
    if (httpFallback && HTTPS_GROUPS.has(group)) return 'https';
    if (['refused', 'timeout', 'failed'].includes(raw.vpn)) return 'vpnTarget';
    if (group === 'proxy') return state.vpnEnabled && viaTunnel ? 'vpnTarget' : 'proxy';
    // Ohne Rechnernamen passen die Sätze mit „{host}“ nicht – dann die allgemeine Erklärung.
    if (!host && !['crash', 'offline', 'badurl', 'generic'].includes(group)) return 'generic';
    return group;
  }

  // Die Adresse als reiner Text; nur der Rechnername wird hervorgehoben, damit man sieht, wohin es gehen sollte.
  function renderUrl() {
    const box = $('#url');
    box.replaceChildren();
    if (!raw.url) {
      box.hidden = true;
      return;
    }
    box.hidden = false;
    const shown = raw.url.length > 600 ? `${raw.url.slice(0, 600)}…` : raw.url;
    if (isWeb && !target.username && !target.password) {
      const prefix = `${target.protocol}//`;
      const start = `${prefix}${target.host}`;
      if (shown.toLowerCase().startsWith(start.toLowerCase())) {
        box.append(prefix, el('b', '', shown.slice(prefix.length, start.length)), shown.slice(start.length));
        return;
      }
    }
    box.textContent = shown;
  }

  function renderVpnNote(view) {
    const note = $('#vpn-note');
    note.hidden = view !== 'vpn';
    if (note.hidden) return;
    const badge = $('#vpn-badge');
    const text = $('#vpn-text');
    const status = state.vpn || {};
    const server = status.server && status.server.name ? String(status.server.name).slice(0, 80) : '';
    if (!state.vpnEnabled) {
      badge.className = 'badge badge-plain';
      badge.textContent = t('vpn.off');
      text.textContent = t('err.vpn.nowOff');
    } else if (status.state === 'connected') {
      badge.className = 'badge badge-live';
      badge.textContent = t('vpn.connected');
      text.textContent = t(state.autoPending || state.retrying ? 'err.vpn.back' : 'err.vpn.backManual');
    } else if (status.state === 'connecting') {
      badge.className = 'badge badge-caution';
      badge.textContent = t('vpn.connecting');
      text.textContent = server ? t('err.vpn.connecting', { server }) : t('err.vpn.connectingPlain');
    } else if (status.state === 'error') {
      badge.className = 'badge badge-danger';
      badge.textContent = t(status.error === 'auth' ? 'vpn.errAuth' : 'vpn.errRetry');
      text.textContent = t(status.error === 'auth' ? 'err.vpn.auth' : 'err.vpn.retrying');
    } else {
      badge.className = 'badge badge-plain';
      badge.textContent = t('vpn.off');
      text.textContent = t('err.vpn.idle');
    }
  }

  function render() {
    const view = currentView();
    const spec = VIEWS[view] || VIEWS.generic;
    document.documentElement.lang = state.lang;
    CubiqI18n.apply(document, state.lang);

    const icon = $('#icon');
    icon.className = `err-icon${spec.tone ? ` is-${spec.tone}` : ''}`;
    icon.firstElementChild.firstElementChild.setAttribute('href', `#i-${spec.icon}`);

    const shownHost = host.length > 80 ? `${host.slice(0, 80)}…` : host;
    const title = t(spec.title || `err.${view}.title`);
    let text = t(spec.text || `err.${view}.text`, { host: shownHost });
    if (view === 'crash' && raw.desc === 'oom') text = t('err.crash.oom');
    $('#title').textContent = title;
    $('#text').textContent = text;
    if (document.title !== title) document.title = title;

    renderUrl();

    const tips = spec.tips.slice();
    if (view === 'refused' && isLocalHost(host)) tips.unshift('err.tip.local');
    const list = $('#tips');
    list.replaceChildren(...tips.map((key) => el('li', '', t(key))));
    list.hidden = tips.length === 0;

    renderVpnNote(view);

    // Ohne Verschlüsselung öffnen: nur anbieten, wenn der Kern es vorgesehen hat – und nicht, solange das VPN fehlt.
    const httpNote = $('#http-note');
    httpNote.hidden = !httpFallback || view === 'vpn';
    if (httpFallback) $('#http-text').textContent = t('err.http.text', { host: shownHost });

    $('#retry-label').textContent = t(state.retrying ? 'err.retrying' : isCrash ? 'err.reload' : 'err.retry');
    $('#retry').disabled = state.retrying;

    let codeText = '';
    if (isCrash) codeText = t('err.crashCode', { reason: raw.desc || '?' });
    else if (raw.desc && raw.code) codeText = `${raw.desc} (${raw.code})`;
    else codeText = raw.desc || raw.code;
    const codeLine = $('#code');
    codeLine.hidden = !codeText;
    codeLine.textContent = codeText ? t('err.codeLine', { code: codeText }) : '';
  }

  // ---------------------------------------------------------------- Aktionen

  let retryTimer = 0;
  async function retry() {
    if (state.retrying) return;
    state.retrying = true;
    render();
    try {
      // Der Kern lädt die gemerkte Adresse neu. Kennt er sie nicht mehr (etwa nach „Zurück“ auf diese Seite),
      // passiert beim ersten Mal nichts – beim zweiten Versuch wird die Adresse deshalb direkt geöffnet.
      if (state.tried && isWeb) await call('nav.open', raw.url, false);
      else await call('error.retry');
    } catch {
      /* der Knopf wird gleich wieder freigegeben */
    }
    state.tried = true;
    // Lädt die Seite, verschwindet diese hier von selbst. Sonst den Knopf nach kurzer Zeit wieder freigeben.
    clearTimeout(retryTimer);
    retryTimer = setTimeout(() => {
      state.retrying = false;
      render();
    }, 2500);
  }

  function autoRetry() {
    if (state.autoRetried || state.retrying) return;
    state.autoRetried = true;
    retry();
  }

  async function openInsecure() {
    if (!httpFallback) return;
    const button = $('#http-open');
    button.disabled = true;
    try {
      await call('error.allowHttp', httpFallback.host, httpFallback.httpUrl);
    } catch {
      /* unten wieder freigeben */
    }
    setTimeout(() => {
      button.disabled = false;
    }, 2500);
  }

  function onVpnStatus(status) {
    const wasUp = Boolean(state.vpn && state.vpn.state === 'connected');
    state.vpn = status || null;
    const isUp = Boolean(status && status.state === 'connected');
    // Der Tunnel ist gerade zurückgekommen, während „VPN nicht verbunden“ angezeigt wird: einmal von selbst neu laden.
    if (currentView() === 'vpn' && isUp && !wasUp && state.vpnEnabled && !state.autoRetried && !state.retrying) {
      state.autoPending = true;
      setTimeout(autoRetry, 600);
    }
    render();
  }

  // ---------------------------------------------------------------- Start

  function wire() {
    $('#retry').addEventListener('click', retry);
    $('#http-open').addEventListener('click', openInsecure);
    $('#vpn-settings').addEventListener('click', () => call('nav.internal', 'settings', 'vpn').catch(() => {}));
    // Kein Internet: sobald das Gerät wieder online ist, einmal von selbst neu laden.
    window.addEventListener('online', () => {
      if (group === 'offline') autoRetry();
    });
  }

  async function init() {
    wire();
    try {
      const s = await call('settings.get');
      state.lang = s && s.language === 'en' ? 'en' : 'de';
      state.vpnEnabled = Boolean(s && s.vpnEnabled);
    } catch {
      /* ohne Einstellungen bleibt es bei Deutsch */
    }
    if (state.vpnEnabled) {
      try {
        state.vpn = await call('vpn.status');
      } catch {
        state.vpn = null;
      }
    }
    // Merken, dass die Seite als „VPN nicht verbunden“ gezeigt wurde – sonst würde der Text umspringen,
    // sobald der Tunnel wieder steht, noch bevor neu geladen ist.
    state.vpnWasDown = currentView() === 'vpn' || (raw.vpn === 'down' && state.vpnEnabled);
    render();
    $('#retry').focus({ preventScroll: true });

    if (bridge) {
      bridge.on('settings', (s) => {
        state.lang = s && s.language === 'en' ? 'en' : 'de';
        state.vpnEnabled = Boolean(s && s.vpnEnabled);
        render();
      });
      bridge.on('vpn', onVpnStatus);
    }
  }

  init();
})();
