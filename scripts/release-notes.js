#!/usr/bin/env node
'use strict';
// Cubiq Browser – schreibt die Notizen für ein Release.
//
// Oben stehen die Änderungen seit der letzten Version (aus den Betreffzeilen der Commits, nach Art gruppiert),
// darunter fest die Abschnitte „Installation“ und „Dateien“. Braucht nur Node und Git, keine Pakete.
//
// Aufruf:
//   node scripts/release-notes.js [--tag v1.2.3] [--assets ordner] [--signed true|false] [--repo besitzer/name] [--output datei]
//
//   --tag      Tag der Version (Vorgabe: v + Version aus package.json). Gibt es den Tag noch nicht, zählt HEAD.
//   --assets   Ordner mit den fertigen Dateien – daraus entstehen die Dateinamen und die Tabelle „Dateien“.
//   --signed   true, wenn das Windows-Setup digital signiert ist (ändert den Hinweis zu SmartScreen).
//   --repo     für Links auf Commits und den Vergleich (Vorgabe: GITHUB_REPOSITORY).
//   --output   Zieldatei; ohne Angabe landet der Text auf der Standardausgabe.

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const MAX_ENTRIES = 60;

// ------------------------------------------------------------------ Eingaben

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const m = /^--([a-z-]+)(?:=(.*))?$/.exec(argv[i]);
    if (!m) throw new Error(`Unbekanntes Argument: ${argv[i]}`);
    if (m[2] !== undefined) out[m[1]] = m[2];
    else if (i + 1 < argv.length && !argv[i + 1].startsWith('--')) out[m[1]] = argv[++i];
    else out[m[1]] = 'true';
  }
  return out;
}

function git(args, fallback) {
  try {
    return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch (e) {
    if (fallback !== undefined) return fallback;
    throw e;
  }
}

// ------------------------------------------------------------------ Versionen

function parseVersion(tag) {
  const m = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/.exec(tag);
  if (!m) return null;
  return { main: [Number(m[1]), Number(m[2]), Number(m[3])], pre: m[4] ? m[4].split('.') : [] };
}

// Reihenfolge nach SemVer: 1.0.0-beta.1 < 1.0.0-beta.2 < 1.0.0 < 1.0.1
function compareVersions(a, b) {
  for (let i = 0; i < 3; i++) if (a.main[i] !== b.main[i]) return a.main[i] - b.main[i];
  if (!a.pre.length || !b.pre.length) return (a.pre.length ? 0 : 1) - (b.pre.length ? 0 : 1);
  for (let i = 0; i < Math.max(a.pre.length, b.pre.length); i++) {
    const x = a.pre[i];
    const y = b.pre[i];
    if (x === undefined) return -1;
    if (y === undefined) return 1;
    const nx = /^\d+$/.test(x);
    const ny = /^\d+$/.test(y);
    if (nx && ny && Number(x) !== Number(y)) return Number(x) - Number(y);
    if (nx !== ny) return nx ? -1 : 1;
    if (x !== y) return x < y ? -1 : 1;
  }
  return 0;
}

// Die Version davor: der höchste ältere Tag, der in der Geschichte dieses Stands liegt. Für eine fertige Version
// zählen Vorabversionen nicht – 1.2.0 listet alles seit 1.1.x, nicht nur seit 1.2.0-beta.3.
function previousTag(tag, ref) {
  const current = parseVersion(tag);
  const head = git(['rev-parse', `${ref}^{commit}`], '');
  const tags = git(['tag', '--list', 'v*', '--merged', ref], '')
    .split('\n')
    .map((t) => t.trim())
    .filter((t) => t && t !== tag)
    .map((t) => ({ tag: t, version: parseVersion(t) }))
    .filter((t) => t.version && git(['rev-parse', `refs/tags/${t.tag}^{commit}`], '') !== head);
  if (!current) {
    const described = git(['describe', '--tags', '--abbrev=0', '--match', 'v*', `${ref}^`], '');
    return described || null;
  }
  const older = tags.filter((t) => compareVersions(t.version, current) < 0).sort((a, b) => compareVersions(b.version, a.version));
  if (!older.length) return null;
  if (!current.pre.length) {
    const stable = older.find((t) => !t.version.pre.length);
    if (stable) return stable.tag;
  }
  return older[0].tag;
}

// ------------------------------------------------------------------ Commits einordnen

// Erst die üblichen Kürzel (feat:, fix: …), dann deutsche und englische Anfangswörter.
const GROUPS = [
  { title: 'Neu', types: ['feat', 'feature'], words: /^(neu|neue|neuer|neues|hinzugefügt|ergänzt|add|adds|added|new)\b/i },
  { title: 'Behoben', types: ['fix', 'bugfix', 'hotfix'], words: /^(fix|fixes|fixed|behoben|behebt|korrigiert|repariert|bugfix)\b/i },
  { title: 'Sicherheit und Datenschutz', types: ['security', 'sec'], words: /^(sicherheit|security|datenschutz)\b/i },
  { title: 'Verbessert', types: ['perf', 'refactor', 'style', 'improve'], words: /^(verbessert|optimiert|schneller|überarbeitet|aktualisiert|improve|improved|improves|update|updated|updates)\b/i },
  { title: 'Dokumentation', types: ['docs', 'doc'], words: /^(doku|dokumentation|readme|docs)\b/i },
  { title: 'Technik', types: ['chore', 'ci', 'build', 'test', 'tests', 'deps', 'release', 'revert'], words: /^(workflow|workflows|actions|ci|build|tests?|abhängigkeiten)\b/i },
];
const OTHER = 'Weitere Änderungen';

// Commits, die nur die Versionsnummer setzen, gehören nicht in die Notizen.
const SKIP = [/^(version|release|bump version( to)?)\s+v?\d+\.\d+\.\d+\S*$/i, /^v?\d+\.\d+\.\d+\S*$/];

function classify(subject) {
  const conventional = /^([a-z]+)(?:\(([^)]+)\))?!?:\s*(.+)$/i.exec(subject);
  if (conventional) {
    const type = conventional[1].toLowerCase();
    const group = GROUPS.find((g) => g.types.includes(type));
    if (group) return { group: group.title, text: (conventional[2] ? `**${conventional[2]}:** ` : '') + conventional[3] };
  }
  // Sonst zählt das erste Wort – bei „Bereich: Text“ auch das erste Wort hinter dem Doppelpunkt.
  const area = /^[^:]{1,40}:\s+(.+)$/.exec(subject);
  const group = GROUPS.find((g) => g.words.test(subject)) || (area && GROUPS.find((g) => g.words.test(area[1])));
  return { group: group ? group.title : OTHER, text: subject };
}

// Betreffzeilen sind fremder Text: kein HTML, keine versehentlichen Erwähnungen.
function escapeText(text) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/(^|[\s(])@([A-Za-z0-9][\w-]*)/g, '$1`@$2`');
}

function readCommits(range) {
  const raw = git(['log', '--no-merges', '--format=%H%x1f%s%x1e', range], '');
  return raw
    .split('\x1e')
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => {
      const [hash, subject] = entry.split('\x1f');
      return { hash, subject: (subject || '').trim() };
    })
    .filter((c) => c.subject && !SKIP.some((re) => re.test(c.subject)));
}

// ------------------------------------------------------------------ Dateien

function formatSize(bytes) {
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} B`;
}

const PURPOSES = [
  [/setup.*\.exe$/i, 'Windows – Setup (empfohlen)'],
  [/portable.*\.exe$/i, 'Windows – ohne Installation'],
  [/\.exe$/i, 'Windows'],
  [/\.appimage$/i, 'Linux – AppImage'],
  [/\.deb$/i, 'Linux – Paket für Debian und Ubuntu'],
  [/^sha256sums/i, 'Prüfsummen aller Dateien'],
  [/\.blockmap$/i, 'Technische Begleitdatei – nicht zum Herunterladen gedacht'],
  [/^latest.*\.yml$/i, 'Technische Begleitdatei – nicht zum Herunterladen gedacht'],
];

function listAssets(dir) {
  if (!dir) return [];
  let names;
  try {
    names = fs.readdirSync(dir);
  } catch {
    return [];
  }
  const order = (name) => {
    const index = PURPOSES.findIndex(([re]) => re.test(name));
    return index === -1 ? PURPOSES.length : index;
  };
  return names
    .filter((name) => fs.statSync(path.join(dir, name)).isFile())
    .map((name) => ({ name, size: fs.statSync(path.join(dir, name)).size, purpose: (PURPOSES.find(([re]) => re.test(name)) || [null, ''])[1] }))
    .sort((a, b) => order(a.name) - order(b.name) || a.name.localeCompare(b.name));
}

// ------------------------------------------------------------------ Text

function build(options) {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const tag = options.tag || `v${pkg.version}`;
  const version = tag.replace(/^v/, '');
  const signed = options.signed === 'true';
  const server = (process.env.GITHUB_SERVER_URL || 'https://github.com').replace(/\/+$/, '');
  const repo = options.repo || process.env.GITHUB_REPOSITORY || '';
  const repoUrl = /^[\w.-]+\/[\w.-]+$/.test(repo) ? `${server}/${repo}` : '';

  let ref = `refs/tags/${tag}`;
  if (!git(['rev-parse', '--verify', '--quiet', `${ref}^{commit}`], '')) {
    process.stderr.write(`Hinweis: Den Tag ${tag} gibt es hier noch nicht – es zählt der aktuelle Stand (HEAD).\n`);
    ref = 'HEAD';
  }
  const previous = previousTag(tag, ref);
  const commits = readCommits(previous ? `${previous}..${ref}` : ref);

  const assets = listAssets(options.assets);
  const find = (re, fallback) => {
    const hit = assets.find((a) => re.test(a.name));
    return hit ? hit.name : assets.length ? null : fallback; // ohne Ordner: die üblichen Namen annehmen
  };
  const setup = find(/setup.*\.exe$/i, `CubiqBrowser-Setup-${version}.exe`);
  const portable = find(/portable.*\.exe$/i, `CubiqBrowser-Portable-${version}.exe`);
  const appImage = find(/\.appimage$/i, `CubiqBrowser-${version}.AppImage`);
  const deb = find(/\.deb$/i, `cubiq-browser_${version}_amd64.deb`);
  const sums = find(/^sha256sums/i, 'SHA256SUMS.txt');

  const out = [];
  const line = (text = '') => out.push(text);

  // --- Änderungen
  line(previous ? `## Änderungen seit ${previous.replace(/^v/, '')}` : '## Änderungen');
  line();
  if (!previous) {
    line('Erste veröffentlichte Version des Cubiq Browsers.');
    line();
  }
  if (!commits.length) {
    if (previous) {
      line('Keine inhaltlichen Änderungen – diese Version wurde nur neu gebaut.');
      line();
    }
  } else {
    const shown = commits.slice(0, MAX_ENTRIES);
    const grouped = new Map();
    for (const commit of shown) {
      const { group, text } = classify(commit.subject);
      if (!grouped.has(group)) grouped.set(group, []);
      const short = commit.hash.slice(0, 7);
      const link = repoUrl ? `[${short}](${repoUrl}/commit/${commit.hash})` : short;
      grouped.get(group).push(`- ${escapeText(text)} (${link})`);
    }
    for (const title of [...GROUPS.map((g) => g.title), OTHER]) {
      if (!grouped.has(title)) continue;
      line(`### ${title}`);
      line();
      for (const entry of grouped.get(title)) line(entry);
      line();
    }
    if (commits.length > shown.length) {
      line(`… und ${commits.length - shown.length} weitere Änderungen.`);
      line();
    }
  }
  if (previous && repoUrl) {
    line(`[Alle Änderungen im Vergleich](${repoUrl}/compare/${encodeURIComponent(previous)}...${encodeURIComponent(tag)})`);
    line();
  }

  // --- Installation
  line('## Installation');
  line();
  if (setup || portable) {
    line('### Windows');
    line();
    if (setup) {
      line(`1. Unten bei „Assets“ **${setup}** herunterladen.`);
      line('2. Die Datei ausführen und dem Setup folgen.');
      line('3. Cubiq Browser über das Startmenü oder die Verknüpfung öffnen.');
      line();
    }
    if (portable) {
      line(`${setup ? 'Lieber ohne Installation? ' : ''}**${portable}** herunterladen und einfach starten.`);
      line();
    }
    line('#### Hinweis zu Windows SmartScreen');
    line();
    if (signed) {
      line('Die Windows-Dateien sind digital signiert; Windows zeigt den Herausgeber vor dem Start an.');
      line('SmartScreen kann bei einem neuen Zertifikat trotzdem eine Zeit lang warnen („Der Computer wurde durch Windows geschützt“). Unter „Weitere Informationen“ steht dann der Herausgeber. Fahre nur fort, wenn dort der erwartete Name steht und du die Datei von dieser Seite geladen hast.');
    } else {
      line('**Diese Version ist nicht digital signiert.** Windows kennt den Herausgeber deshalb nicht und zeigt beim Start meist die blaue Meldung „Der Computer wurde durch Windows geschützt“. Auch der Browser, mit dem du die Datei lädst, kann vorher warnen.');
      line();
      line('Was die Meldung bedeutet: Windows kann nicht prüfen, von wem die Datei stammt und ob sie verändert wurde. Das ist kein Virenfund – aber auch keine Entwarnung. Bei einer unsignierten Datei musst du selbst entscheiden, ob du der Quelle vertraust.');
      line();
      line('Wenn du die Datei direkt von dieser Seite geladen hast und fortfahren möchtest:');
      line();
      line('1. In der Meldung auf **„Weitere Informationen“** klicken.');
      line('2. **„Trotzdem ausführen“** wählen.');
      line();
      line('Stammt die Datei von woanders (Download-Portal, Weiterleitung, Anhang), führe sie nicht aus und lade sie hier neu.');
    }
    line();
    if (sums && (setup || portable)) {
      line(`Ob dein Download unverändert angekommen ist, zeigt die Prüfsumme. In PowerShell:`);
      line();
      line('```powershell');
      line(`Get-FileHash .\\${setup || portable} -Algorithm SHA256`);
      line('```');
      line();
      line(`Der Wert muss mit der Zeile in **${sums}** übereinstimmen. Das ersetzt keine Signatur: Es zeigt nur, dass deine Datei dieselbe ist wie die hier veröffentlichte.`);
      line();
    }
  }
  if (appImage || deb) {
    line('### Linux');
    line();
    if (deb) {
      line('Debian, Ubuntu und Verwandte:');
      line();
      line('```bash');
      line(`sudo apt install ./${deb}`);
      line('```');
      line();
    }
    if (appImage) {
      line('Andere Distributionen – AppImage ausführbar machen und starten:');
      line();
      line('```bash');
      line(`chmod +x ${appImage}`);
      line(`./${appImage}`);
      line('```');
      line();
      line(`Startet das AppImage nicht, fehlt meist FUSE 2 (unter Ubuntu das Paket \`libfuse2\` bzw. \`libfuse2t64\`)${deb ? ' – oder du nimmst das .deb-Paket' : ''}.`);
      line();
    }
  }
  if (!setup && !portable && !appImage && !deb) {
    line('Zu dieser Version liegen keine fertigen Programme bei.');
    line();
  }

  // --- Dateien
  if (assets.length) {
    line('## Dateien');
    line();
    line('| Datei | Wofür | Größe |');
    line('| --- | --- | --- |');
    for (const asset of assets) line(`| \`${asset.name}\` | ${asset.purpose || '–'} | ${formatSize(asset.size)} |`);
    line();
  }

  // --- Kurzfassung auf Englisch
  line('<details>');
  line('<summary>English</summary>');
  line();
  if (setup) line(`**Windows:** download \`${setup}\` below, run it and follow the setup.${portable ? ` \`${portable}\` runs without installing.` : ''}`);
  else if (portable) line(`**Windows:** download \`${portable}\` below and run it.`);
  if (setup || portable) {
    line();
    if (signed) {
      line('The Windows files are digitally signed. SmartScreen may still warn for a while when a certificate is new; check the publisher under “More info” before you continue.');
    } else {
      line('**This release is not digitally signed.** Windows SmartScreen will usually show “Windows protected your PC”. That means Windows cannot verify who published the file – it is neither a virus detection nor an all-clear. If you downloaded the file from this page and want to continue, click **“More info”** and then **“Run anyway”**. Do not run copies from other sources.');
    }
    line();
  }
  if (deb || appImage) {
    const parts = [];
    if (deb) parts.push(`\`sudo apt install ./${deb}\``);
    if (appImage) parts.push(`\`chmod +x ${appImage} && ./${appImage}\``);
    line(`**Linux:** ${parts.join(' or ')}`);
    line();
  }
  if (sums) {
    line(`SHA-256 checksums of all files are in \`${sums}\`.`);
    line();
  }
  line('</details>');

  return `${out.join('\n').replace(/\n{3,}/g, '\n\n')}\n`;
}

// ------------------------------------------------------------------ Ablauf

function main() {
  let options;
  try {
    options = parseArgs(process.argv.slice(2));
  } catch (e) {
    process.stderr.write(`${e.message}\n`);
    process.exit(2);
  }
  if (options.help) {
    process.stdout.write('Aufruf: node scripts/release-notes.js [--tag v1.2.3] [--assets ordner] [--signed true|false] [--repo besitzer/name] [--output datei]\n');
    return;
  }
  if (options.tag && !/^[\w.+-]+$/.test(options.tag)) {
    process.stderr.write(`Ungültiger Tag: ${options.tag}\n`);
    process.exit(2);
  }
  const text = build(options);
  if (options.output) fs.writeFileSync(options.output, text);
  else process.stdout.write(text);
}

main();
