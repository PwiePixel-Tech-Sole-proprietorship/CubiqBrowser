#!/usr/bin/env node
'use strict';
// Cubiq Browser – schnelle Prüfung ohne Electron-Start (npm run check).
//
// Läuft lokal und in GitHub Actions, braucht nur Node und keine installierten Pakete. Geprüft wird:
//   1. Syntax          node --check für alle .js/.mjs unter src/, server/ und scripts/
//   2. Verweise        alles, was src/ui/index.html, src/pages/*.html und die CSS-Dateien laden, existiert
//   3. CSP             keine Inline-Skripte, keine on…=-Handler, keine javascript:-Adressen in den HTML-Dateien
//   4. Texte           jeder Schlüssel ist auf Deutsch und Englisch vorhanden
//   5. Schlüssel       jeder wörtlich benutzte Schlüssel (t('a.b'), data-i18n="a.b" …) existiert dort, wo er benutzt wird
//   6. Symbole         jedes benutzte Symbol (#i-name) ist in icons.svg.js vorhanden
//   7. Wörter          in keiner versionierten Datei steht eines der verbotenen Wörter
//   8. Version         package.json: gültige Versionsnummer, Startdatei und Programmsymbole sind da
//
// Aufruf:  node scripts/check.js [--strict]      (--strict: Warnungen zählen als Fehler)
// Ende mit Code 1, sobald es einen Fehler gibt.

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'src');
const UI_DIR = path.join(SRC, 'ui');
const PAGES_DIR = path.join(SRC, 'pages');
const RES_DIR = path.join(PAGES_DIR, 'res');
const SHARED_DIR = path.join(SRC, 'shared');
const I18N_FILE = path.join(SHARED_DIR, 'i18n.js');
const ICONS_FILE = path.join(RES_DIR, 'icons.svg.js');

const SKIP_DIRS = new Set(['node_modules', '.git', 'dist']);
const ARGS = new Set(process.argv.slice(2));
const STRICT = ARGS.has('--strict');
const IN_ACTIONS = process.env.GITHUB_ACTIONS === 'true';

if (ARGS.has('--help') || ARGS.has('-h')) {
  console.log('Aufruf: node scripts/check.js [--strict]\n\nPrüft Syntax, Verweise, CSP, Texte, Symbole, verbotene Wörter und die Versionsnummer.\n--strict   Warnungen zählen als Fehler');
  process.exit(0);
}

// ------------------------------------------------------------------ Ausgabe

const totals = { errors: 0, warnings: 0 };
let findings = []; // Meldungen des laufenden Abschnitts

function where(file, line) {
  if (!file) return '';
  return rel(file) + (line ? `:${line}` : '');
}

function report(level, message, file, line) {
  findings.push({ level, message, file, line });
}
const fail = (message, file, line) => report('error', message, file, line);
const warn = (message, file, line) => report(STRICT ? 'error' : 'warning', message, file, line);

// Meldung zusätzlich so ausgeben, dass GitHub sie an der Datei anzeigt.
function annotate(f) {
  if (!IN_ACTIONS) return;
  const esc = (s) => String(s).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
  const prop = (s) => esc(s).replace(/:/g, '%3A').replace(/,/g, '%2C');
  const props = [];
  if (f.file) props.push(`file=${prop(rel(f.file))}`);
  if (f.line) props.push(`line=${f.line}`);
  console.log(`::${f.level === 'error' ? 'error' : 'warning'} ${props.join(',')}::${esc(f.message)}`);
}

function section(number, count, title, fn) {
  findings = [];
  let summary = '';
  try {
    summary = fn() || '';
  } catch (e) {
    fail(`Prüfung abgebrochen: ${e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : e}`);
  }
  const errors = findings.filter((f) => f.level === 'error').length;
  const warnings = findings.length - errors;
  totals.errors += errors;
  totals.warnings += warnings;
  const state = errors ? `${errors} Fehler` : warnings ? `ok, ${plural(warnings, 'Warnung', 'Warnungen')}` : 'ok';
  const head = `[${number}/${count}] ${title} `;
  console.log(`${head}${'.'.repeat(Math.max(3, 34 - head.length))} ${state}${summary ? ` (${summary})` : ''}`);
  for (const f of findings) {
    const place = where(f.file, f.line);
    console.log(`      ${f.level === 'error' ? 'FEHLER ' : 'Warnung'}  ${place ? `${place} – ` : ''}${f.message}`);
  }
  for (const f of findings) annotate(f);
}

function plural(n, one, many) {
  return `${n} ${n === 1 ? one : many}`;
}

// ------------------------------------------------------------------ Dateien

function rel(file) {
  return path.relative(ROOT, file).split(path.sep).join('/');
}

function read(file) {
  return fs.readFileSync(file, 'utf8');
}

function walk(dir, out = []) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  entries.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  for (const entry of entries) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (entry.isFile()) out.push(full);
  }
  return out;
}

const withExt = (files, ...exts) => files.filter((f) => exts.includes(path.extname(f).toLowerCase()));

// Gibt es die Datei genau in dieser Schreibweise? Windows und macOS nehmen es mit Groß-/Kleinschreibung nicht
// genau – Linux und das gepackte Programm schon. Deshalb wird Ordner für Ordner verglichen.
const dirCache = new Map();
function namesIn(dir) {
  if (!dirCache.has(dir)) {
    let names = null;
    try {
      names = new Set(fs.readdirSync(dir));
    } catch {
      names = null;
    }
    dirCache.set(dir, names);
  }
  return dirCache.get(dir);
}
function isFileExact(file) {
  const parts = path.relative(ROOT, file).split(path.sep);
  if (parts[0] === '..') return false;
  let dir = ROOT;
  for (const part of parts) {
    const names = namesIn(dir);
    if (!names || !names.has(part)) return false;
    dir = path.join(dir, part);
  }
  try {
    return fs.statSync(file).isFile();
  } catch {
    return false;
  }
}

function inside(base, file) {
  const r = path.relative(base, file);
  return r !== '' && !r.startsWith('..') && !path.isAbsolute(r);
}

// Zeilennummer zu einer Stelle im Text.
function lineCounter(text) {
  const starts = [0];
  for (let i = text.indexOf('\n'); i !== -1; i = text.indexOf('\n', i + 1)) starts.push(i + 1);
  return (index) => {
    let lo = 0;
    let hi = starts.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (starts[mid] <= index) lo = mid;
      else hi = mid - 1;
    }
    return lo + 1;
  };
}

// ------------------------------------------------------------------ JavaScript grob lesen

// Ersetzt Kommentare (und auf Wunsch auch den Inhalt von Zeichenketten, Vorlagen und regulären Ausdrücken) durch
// Leerzeichen. Länge und Zeilen bleiben gleich, Stellen im Ergebnis passen also zum Original. Kein vollständiger
// Parser – für „Klammern zählen“ und „Beispiele in Kommentaren überspringen“ reicht es.
const REGEX_AFTER_WORD = new Set(['return', 'typeof', 'case', 'in', 'of', 'delete', 'void', 'throw', 'new', 'else', 'do', 'instanceof', 'yield', 'await']);

function maskJs(src, maskStrings) {
  const out = src.split('');
  const n = src.length;
  const blank = (from, to) => {
    for (let k = from; k < to && k < n; k++) if (out[k] !== '\n' && out[k] !== '\r') out[k] = ' ';
  };
  const WORD = /[A-Za-z_$][\w$]*/y;
  let valueBefore = false; // steht vor der aktuellen Stelle ein Wert? Dann ist „/“ eine Division.

  function quoted(i) {
    const quote = src[i];
    let j = i + 1;
    while (j < n && src[j] !== quote && src[j] !== '\n') j += src[j] === '\\' ? 2 : 1;
    return Math.min(j + 1, n);
  }

  // Vorlage `…${ausdruck}…`: der Text wird (auf Wunsch) geleert, die Ausdrücke darin bleiben Code.
  function template(i) {
    let j = i + 1;
    let textStart = j;
    while (j < n && src[j] !== '`') {
      if (src[j] === '\\') j += 2;
      else if (src[j] === '$' && src[j + 1] === '{') {
        if (maskStrings) blank(textStart, j);
        j = code(j + 2, true);
        textStart = j;
      } else j += 1;
    }
    if (maskStrings) blank(textStart, j);
    return Math.min(j + 1, n);
  }

  function regexEnd(i) {
    let j = i + 1;
    let inClass = false;
    while (j < n) {
      const c = src[j];
      if (c === '\n') return -1;
      if (c === '\\') {
        j += 2;
        continue;
      }
      if (c === '[') inClass = true;
      else if (c === ']') inClass = false;
      else if (c === '/' && !inClass) break;
      j += 1;
    }
    if (j >= n) return -1;
    j += 1;
    while (j < n && /[a-z]/.test(src[j])) j += 1;
    return j;
  }

  // Liest Code ab i. In einer Vorlage (${ … }) endet es an der passenden schließenden Klammer.
  function code(i, inTemplate) {
    let depth = 0;
    while (i < n) {
      const c = src[i];
      const d = src[i + 1];
      if (c === '/' && d === '/') {
        let e = src.indexOf('\n', i);
        if (e === -1) e = n;
        blank(i, e);
        i = e;
      } else if (c === '/' && d === '*') {
        let e = src.indexOf('*/', i + 2);
        e = e === -1 ? n : e + 2;
        blank(i, e);
        i = e;
      } else if (c === '"' || c === "'") {
        const e = quoted(i);
        if (maskStrings) blank(i + 1, e - 1);
        i = e;
        valueBefore = true;
      } else if (c === '`') {
        i = template(i);
        valueBefore = true;
      } else if (c === '/') {
        const e = valueBefore ? -1 : regexEnd(i);
        if (e === -1) {
          i += 1;
          valueBefore = false;
        } else {
          if (maskStrings) blank(i + 1, e - 1);
          i = e;
          valueBefore = true;
        }
      } else if (/[A-Za-z_$]/.test(c)) {
        WORD.lastIndex = i;
        const word = WORD.exec(src)[0];
        valueBefore = !REGEX_AFTER_WORD.has(word);
        i += word.length;
      } else if (/[0-9]/.test(c)) {
        valueBefore = true;
        i += 1;
      } else if (c === '{') {
        depth += 1;
        valueBefore = false;
        i += 1;
      } else if (c === '}') {
        if (inTemplate && depth === 0) return i + 1;
        depth -= 1;
        valueBefore = true;
        i += 1;
      } else if (c === ')' || c === ']') {
        valueBefore = true;
        i += 1;
      } else {
        if (!/\s/.test(c)) valueBefore = false;
        i += 1;
      }
    }
    return n;
  }

  code(0, false);
  return out.join('');
}

// Ende der Klammer, die an der Stelle „open“ aufgeht (Stelle hinter der schließenden Klammer), sonst -1.
// „structure“ ist der Quelltext ohne Kommentare und Zeichenketten (maskJs(…, true)).
function balancedEnd(structure, open) {
  const pairs = { '(': ')', '[': ']', '{': '}' };
  const stack = [];
  for (let i = open; i < structure.length; i++) {
    const c = structure[i];
    if (pairs[c]) stack.push(pairs[c]);
    else if (c === ')' || c === ']' || c === '}') {
      if (stack.pop() !== c) return -1;
      if (!stack.length) return i + 1;
    }
  }
  return -1;
}

// Wertet ein Stück Quelltext (ein Objekt aus festen Texten) in einer leeren Umgebung aus. Greift es auf Variablen
// zu, schlägt das fehl – dann wird es mit einer Warnung übersprungen.
function evaluate(code) {
  return vm.runInNewContext(`(${code}\n)`, Object.create(null), { timeout: 2000 });
}

const jsCache = new Map();
function js(file) {
  if (!jsCache.has(file)) {
    const text = read(file);
    jsCache.set(file, { text, code: maskJs(text, false), structure: maskJs(text, true), lineOf: lineCounter(text) });
  }
  return jsCache.get(file);
}

// ------------------------------------------------------------------ HTML grob lesen

function decodeEntities(value) {
  return value.replace(/&(amp|quot|lt|gt|#39|apos);/g, (m, name) => ({ amp: '&', quot: '"', lt: '<', gt: '>', '#39': "'", apos: "'" })[name]);
}

// Liefert alle Tags mit Attributen und Zeilennummer; Kommentare werden übersprungen, der Inhalt von
// <script> und <style> hängt als „text“ am Tag.
function parseHtml(text) {
  const tags = [];
  const n = text.length;
  const lineOf = lineCounter(text);
  const NAME = /<(\/?)([A-Za-z][^\s/>]*)/y;
  const ATTR = /\s*([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/y;
  const END = /\s*\/?>/y;
  let i = 0;
  while (i < n) {
    const lt = text.indexOf('<', i);
    if (lt === -1) break;
    if (text.startsWith('<!--', lt)) {
      const e = text.indexOf('-->', lt + 4);
      i = e === -1 ? n : e + 3;
      continue;
    }
    NAME.lastIndex = lt;
    const m = NAME.exec(text);
    if (!m) {
      i = lt + 1;
      continue;
    }
    const tag = { name: m[2].toLowerCase(), closing: m[1] === '/', attrs: [], line: lineOf(lt), text: '' };
    let p = NAME.lastIndex;
    while (p < n) {
      END.lastIndex = p;
      if (END.exec(text)) {
        p = END.lastIndex;
        break;
      }
      ATTR.lastIndex = p;
      const a = ATTR.exec(text);
      if (!a || ATTR.lastIndex === p) {
        p += 1;
        continue;
      }
      const raw = a[2] !== undefined ? a[2] : a[3] !== undefined ? a[3] : a[4] !== undefined ? a[4] : '';
      tag.attrs.push({ name: a[1].toLowerCase(), value: decodeEntities(raw), line: lineOf(a.index + a[0].indexOf(a[1])) });
      p = ATTR.lastIndex;
    }
    if (!tag.closing && (tag.name === 'script' || tag.name === 'style')) {
      const close = new RegExp(`</${tag.name}\\b`, 'ig');
      close.lastIndex = p;
      const c = close.exec(text);
      const end = c ? c.index : n;
      tag.text = text.slice(p, end);
      p = end;
    }
    tags.push(tag);
    i = p;
  }
  return tags;
}

const attrOf = (tag, name) => {
  const a = tag.attrs.find((x) => x.name === name);
  return a ? a.value : null;
};

const htmlCache = new Map();
function html(file) {
  if (!htmlCache.has(file)) htmlCache.set(file, parseHtml(read(file)));
  return htmlCache.get(file);
}

function htmlFiles() {
  const files = [];
  const index = path.join(UI_DIR, 'index.html');
  if (fs.existsSync(index)) files.push(index);
  let pages = [];
  try {
    pages = fs.readdirSync(PAGES_DIR).filter((name) => name.toLowerCase().endsWith('.html')).sort();
  } catch {
    pages = [];
  }
  for (const name of pages) files.push(path.join(PAGES_DIR, name));
  return files;
}

const isPage = (file) => path.dirname(file) === PAGES_DIR;

// ------------------------------------------------------------------ Verweise auflösen

// Wohin zeigt ein Verweis aus einer Datei?
//   { skip: true }              nichts zu prüfen (Anker, data:, mailto: …)
//   { file }                    lokale Datei, die es geben muss
//   { external: true }          Adresse im Netz
//   { problem: 'Text' }         so kann es nicht funktionieren
function resolveRef(from, value) {
  const v = String(value || '').trim();
  if (!v || v.startsWith('#') || v.startsWith('?')) return { skip: true };
  if (/^javascript:/i.test(v)) return { problem: 'javascript:-Adressen sind nicht erlaubt (CSP)' };
  if (/^(data|blob|about|mailto|tel):/i.test(v)) return { skip: true };
  if (/^(https?:)?\/\//i.test(v)) return { external: true };

  const internal = /^cubiq:\/\/([^/?#]*)\/?([^?#]*)/i.exec(v);
  if (internal) {
    const host = internal[1].toLowerCase();
    let rest;
    try {
      rest = decodeURIComponent(internal[2]);
    } catch {
      rest = internal[2];
    }
    if (host === 'res' || host === 'shared') {
      const base = host === 'res' ? RES_DIR : SHARED_DIR;
      if (!rest) return { problem: `cubiq://${host}/ ohne Dateiname` };
      const file = path.join(base, rest);
      if (!inside(base, file)) return { problem: `${v} zeigt aus dem Ordner heraus` };
      return { file };
    }
    if (!/^[a-z0-9-]+$/.test(host)) return { problem: `${v} ist keine gültige interne Adresse` };
    return { file: path.join(PAGES_DIR, `${host}.html`), page: host };
  }
  if (/^[a-z][a-z0-9+.-]*:/i.test(v)) return { skip: true }; // anderes Schema – hier nicht zu beurteilen

  // Relativer Pfad
  const clean = v.replace(/[?#].*$/, '');
  if (isPage(from) && path.extname(from).toLowerCase() === '.html') {
    return { problem: `relativer Pfad „${v}“ – interne Seiten laufen unter cubiq://<seite>/, dort klappt das nicht. Nimm cubiq://res/… oder cubiq://shared/…` };
  }
  if (clean.startsWith('/')) return { problem: `Pfad „${v}“ beginnt mit / – bitte relativ oder mit cubiq:// angeben` };
  let decoded;
  try {
    decoded = decodeURIComponent(clean);
  } catch {
    decoded = clean;
  }
  const file = path.resolve(path.dirname(from), decoded);
  if (!inside(SRC, file)) return { problem: `„${v}“ zeigt aus src/ heraus und fehlt im gepackten Programm` };
  return { file };
}

function checkRef(from, value, line, loads) {
  const target = resolveRef(from, value);
  if (target.skip) return null;
  if (target.problem) {
    fail(target.problem, from, line);
    return null;
  }
  if (target.external) {
    if (loads) fail(`lädt von außen: ${value} – der Browser bringt alles selbst mit (keine fremden Quellen)`, from, line);
    return null;
  }
  if (!isFileExact(target.file)) {
    const hint = fs.existsSync(target.file) ? ' (Groß-/Kleinschreibung stimmt nicht)' : '';
    fail(`${value} fehlt – erwartet wird ${rel(target.file)}${hint}`, from, line);
    return null;
  }
  return target.file;
}

// Welche Attribute laden etwas? (<a href> ist nur ein Link und darf ins Netz zeigen.)
const LOADING = { script: ['src'], link: ['href'], img: ['src'], source: ['src'], audio: ['src'], video: ['src', 'poster'], iframe: ['src'], embed: ['src'], object: ['data'], track: ['src'], input: ['src'] };
const LINKING = { a: ['href'], area: ['href'], form: ['action'] };

// Skripte, die eine HTML-Datei lädt (nur vorhandene lokale Dateien).
function scriptsOf(file) {
  const scripts = [];
  for (const tag of html(file)) {
    if (tag.closing || tag.name !== 'script') continue;
    const src = attrOf(tag, 'src');
    if (!src) continue;
    const target = resolveRef(file, src);
    if (target.file && isFileExact(target.file)) scripts.push(target.file);
  }
  return scripts;
}

// ------------------------------------------------------------------ 1. Syntax

function checkSyntax() {
  const files = withExt([...walk(SRC), ...walk(path.join(ROOT, 'server')), ...walk(path.join(ROOT, 'scripts'))], '.js', '.mjs', '.cjs');
  if (!files.length) fail('Keine JavaScript-Dateien gefunden – stimmt der Ordner?');
  for (const file of files) {
    const result = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
    if (result.error) {
      fail(`node --check ließ sich nicht starten: ${result.error.message}`, file);
      continue;
    }
    if (result.status === 0) continue;
    const lines = String(result.stderr || '').split(/\r?\n/);
    const message = lines.find((l) => /^\w*Error\b/.test(l)) || lines.find((l) => l.trim()) || 'Syntaxfehler';
    const at = /:(\d+)\s*$/.exec(lines[0] || '');
    fail(message.trim(), file, at ? Number(at[1]) : undefined);
  }
  return plural(files.length, 'Datei', 'Dateien');
}

// ------------------------------------------------------------------ 2. Verweise

function checkReferences() {
  const files = htmlFiles();
  if (!files.includes(path.join(UI_DIR, 'index.html'))) fail('src/ui/index.html fehlt');
  if (files.length < 2) warn('Unter src/pages liegt noch keine HTML-Seite');
  let count = 0;

  for (const file of files) {
    for (const tag of html(file)) {
      if (tag.closing) continue;
      for (const [table, loads] of [[LOADING, true], [LINKING, false]]) {
        for (const name of table[tag.name] || []) {
          const a = tag.attrs.find((x) => x.name === name);
          if (!a) continue;
          count += 1;
          checkRef(file, a.value, a.line, loads);
        }
      }
      // srcset: mehrere Adressen, jeweils mit Größenangabe dahinter
      const srcset = tag.attrs.find((x) => x.name === 'srcset');
      if (srcset) {
        for (const part of srcset.value.split(',')) {
          const url = part.trim().split(/\s+/)[0];
          if (!url) continue;
          count += 1;
          checkRef(file, url, srcset.line, true);
        }
      }
    }
  }

  // CSS: url(…) und @import
  for (const file of withExt(walk(SRC), '.css')) {
    const text = read(file).replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '));
    const lineOf = lineCounter(text);
    const refs = /url\(\s*(?:"([^"]*)"|'([^']*)'|([^'")\s]+))\s*\)|@import\s+(?:"([^"]*)"|'([^']*)')/gi;
    for (let m = refs.exec(text); m; m = refs.exec(text)) {
      const value = m[1] !== undefined ? m[1] : m[2] !== undefined ? m[2] : m[3] !== undefined ? m[3] : m[4] !== undefined ? m[4] : m[5];
      count += 1;
      checkRef(file, value, lineOf(m.index), true);
    }
  }

  // JavaScript: fest eingetragene Dateien unter cubiq://res/ und cubiq://shared/
  for (const file of withExt(walk(SRC), '.js', '.mjs')) {
    const { code, lineOf } = js(file);
    const refs = /cubiq:\/\/(?:res|shared)\/[\w./%-]*\.[A-Za-z0-9]+(?![\w./%-]|\$\{)/g;
    for (let m = refs.exec(code); m; m = refs.exec(code)) {
      count += 1;
      checkRef(file, m[0], lineOf(m.index), true);
    }
  }

  return `${plural(files.length, 'HTML-Datei', 'HTML-Dateien')}, ${plural(count, 'Verweis', 'Verweise')}`;
}

// ------------------------------------------------------------------ 3. CSP

const SCRIPT_TYPES = new Set(['', 'module', 'text/javascript', 'application/javascript', 'text/ecmascript', 'application/ecmascript']);

function checkCsp() {
  const files = htmlFiles();
  for (const file of files) {
    for (const tag of html(file)) {
      if (tag.closing) continue;
      if (tag.name === 'script') {
        const type = (attrOf(tag, 'type') || '').trim().toLowerCase();
        const runs = SCRIPT_TYPES.has(type);
        if (runs && attrOf(tag, 'src') === null) {
          fail('Inline-Skript – die CSP blockt das. Den Code in eine eigene .js-Datei legen und mit <script src="…"> laden', file, tag.line);
        } else if (runs && tag.text.trim()) {
          fail('<script src="…"> mit zusätzlichem Inhalt – der Inhalt wird nie ausgeführt', file, tag.line);
        }
      }
      for (const a of tag.attrs) {
        if (/^on[a-z]+$/.test(a.name)) {
          fail(`${a.name}="…" an <${tag.name}> – die CSP blockt Inline-Handler. Stattdessen addEventListener im Skript`, file, a.line);
        }
        if (/^\s*javascript:/i.test(a.value) && !(LOADING[tag.name] || []).includes(a.name) && !(LINKING[tag.name] || []).includes(a.name)) {
          fail(`javascript:-Adresse in ${a.name} an <${tag.name}> – die CSP blockt das`, file, a.line);
        }
      }
    }
  }
  return plural(files.length, 'HTML-Datei', 'HTML-Dateien');
}

// ------------------------------------------------------------------ 4. + 5. Texte

// Liest die Wörterbücher aus: das Grundwörterbuch aus src/shared/i18n.js und alles, was einzelne Dateien mit
// CubiqI18n.add({ de: {…}, en: {…} }) ergänzen. Das Modul selbst gibt seine Schlüssel nicht heraus, deshalb wird
// das Objekt aus dem Quelltext geholt und anschließend gegen das geladene Modul (require) geprüft.
let texts = null;

function loadTexts() {
  if (texts) return texts;
  texts = { ok: false, base: {}, adds: new Map(), all: {}, origin: new Map() };
  if (!fs.existsSync(I18N_FILE)) {
    fail('src/shared/i18n.js fehlt');
    return texts;
  }

  let api = null;
  try {
    api = require(I18N_FILE);
    for (const name of ['t', 'has', 'add']) {
      if (typeof api[name] !== 'function') throw new Error(`CubiqI18n.${name} fehlt`);
    }
  } catch (e) {
    fail(`lässt sich nicht laden: ${e.message}`, I18N_FILE);
    return texts;
  }

  const source = js(I18N_FILE);
  const start = /\b(?:const|let|var)\s+dict\s*=\s*\{/.exec(source.structure);
  const end = start ? balancedEnd(source.structure, start.index + start[0].length - 1) : -1;
  if (end === -1) {
    fail('„const dict = { … }“ nicht gefunden – das Grundwörterbuch lässt sich nicht auslesen', I18N_FILE);
    return texts;
  }
  try {
    texts.base = normalize(evaluate(source.text.slice(start.index + start[0].length - 1, end)));
  } catch (e) {
    fail(`Grundwörterbuch lässt sich nicht auswerten: ${e.message}`, I18N_FILE, source.lineOf(start.index));
    return texts;
  }
  if (!texts.base.de || !texts.base.en) {
    fail('Im Grundwörterbuch fehlt „de“ oder „en“', I18N_FILE);
    return texts;
  }

  // Gegenprobe: stimmt das Ausgelesene mit dem, was das Modul wirklich liefert?
  let mismatch = 0;
  for (const lang of ['de', 'en']) {
    for (const [key, text] of Object.entries(texts.base[lang])) {
      if (api.t(lang, key) !== text || (lang === 'de' && !api.has(key))) mismatch += 1;
    }
  }
  if (mismatch) warn(`${plural(mismatch, 'ausgelesener Text weicht', 'ausgelesene Texte weichen')} vom geladenen Modul ab – die Prüfung der Texte ist dann unzuverlässig`, I18N_FILE);

  // Ergänzungen einzelner Dateien
  for (const file of withExt(walk(SRC), '.js', '.mjs')) {
    if (file === I18N_FILE) continue;
    const { text, structure, lineOf } = js(file);
    const call = /[\w$]*[iI]18n[\w$]*\s*\.\s*add\s*\(/g;
    for (let m = call.exec(structure); m; m = call.exec(structure)) {
      const open = m.index + m[0].length - 1;
      const close = balancedEnd(structure, open);
      const line = lineOf(m.index);
      if (close === -1) {
        warn('CubiqI18n.add( … ) – Ende nicht gefunden, übersprungen', file, line);
        continue;
      }
      let extra;
      try {
        extra = normalize(evaluate(text.slice(open + 1, close - 1)));
      } catch (e) {
        warn(`CubiqI18n.add( … ) lässt sich nicht auswerten (${e.message}) – diese Texte werden nicht geprüft`, file, line);
        continue;
      }
      const mine = texts.adds.get(file) || {};
      for (const lang of Object.keys(extra)) mine[lang] = Object.assign(mine[lang] || {}, extra[lang]);
      texts.adds.set(file, mine);
    }
  }

  // Alles zusammen, mit Herkunft je Schlüssel
  const put = (lang, key, text, file) => {
    texts.all[lang] = texts.all[lang] || {};
    const id = `${lang}\n${key}`;
    if (key in texts.all[lang] && texts.all[lang][key] !== text) {
      warn(`„${key}“ (${lang}) steht mit unterschiedlichem Text auch in ${rel(texts.origin.get(id))}`, file);
    }
    texts.all[lang][key] = text;
    if (!texts.origin.has(id)) texts.origin.set(id, file);
  };
  for (const lang of Object.keys(texts.base)) for (const [key, text] of Object.entries(texts.base[lang])) put(lang, key, text, I18N_FILE);
  for (const [file, extra] of texts.adds) {
    for (const lang of Object.keys(extra)) for (const [key, text] of Object.entries(extra[lang])) put(lang, key, text, file);
  }
  texts.ok = true;
  return texts;
}

// Nur { sprache: { schlüssel: 'Text' } } übernehmen; alles andere ist ein Fehler im Wörterbuch.
function normalize(value) {
  const out = {};
  if (!value || typeof value !== 'object') throw new Error('kein Objekt');
  for (const lang of Object.keys(value)) {
    const table = value[lang];
    if (!table || typeof table !== 'object') throw new Error(`„${lang}“ ist kein Objekt`);
    out[lang] = {};
    for (const key of Object.keys(table)) {
      if (typeof table[key] !== 'string') throw new Error(`„${key}“ (${lang}) ist kein Text`);
      out[lang][key] = table[key];
    }
  }
  return out;
}

const placeholders = (text) => [...new Set(text.match(/\{\w+\}/g) || [])].sort().join(' ');

function checkTexts() {
  const t = loadTexts();
  if (!t.ok) return '';
  const langs = Object.keys(t.all).sort();
  for (const lang of langs) {
    if (lang !== 'de' && lang !== 'en') warn(`Unerwartete Sprache „${lang}“ – erwartet werden de und en`, t.origin.get(`${lang}\n${Object.keys(t.all[lang])[0]}`));
  }
  const de = t.all.de || {};
  const en = t.all.en || {};
  const origin = (lang, key) => t.origin.get(`${lang}\n${key}`);

  for (const key of Object.keys(de)) {
    if (!(key in en)) fail(`„${key}“ fehlt auf Englisch (en)`, origin('de', key));
  }
  for (const key of Object.keys(en)) {
    if (!(key in de)) fail(`„${key}“ fehlt auf Deutsch (de)`, origin('en', key));
  }
  // Je Datei gilt dasselbe: was eine Seite ergänzt, muss sie in beiden Sprachen ergänzen.
  for (const [file, extra] of t.adds) {
    const a = extra.de || {};
    const b = extra.en || {};
    for (const key of Object.keys(a)) if (!(key in b) && key in en) warn(`„${key}“ steht hier nur auf Deutsch – Englisch kommt aus einer anderen Datei`, file);
    for (const key of Object.keys(b)) if (!(key in a) && key in de) warn(`„${key}“ steht hier nur auf Englisch – Deutsch kommt aus einer anderen Datei`, file);
  }
  for (const key of Object.keys(de)) {
    if (!(key in en)) continue;
    if (!de[key].trim() || !en[key].trim()) warn(`„${key}“ ist leer`, origin('de', key));
    else if (placeholders(de[key]) !== placeholders(en[key])) {
      warn(`„${key}“: Platzhalter unterscheiden sich (de: ${placeholders(de[key]) || '–'} / en: ${placeholders(en[key]) || '–'})`, origin('de', key));
    }
  }
  return `${plural(Object.keys(de).length, 'Schlüssel', 'Schlüssel')}, davon ${Object.keys(t.base.de).length} im Grundwörterbuch`;
}

// Sieht aus wie ein Schlüssel: mindestens zwei Teile mit Punkt dazwischen (ui.menu, set.data.range.all …).
const KEY_RE = /^[A-Za-z][\w-]*(?:\.[\w-]+)+$/;

// Wörtlich benutzte Schlüssel in einer JavaScript-Datei.
function usesInJs(file) {
  const { code, structure, lineOf } = js(file);
  if (!/i18n/i.test(code)) return [];
  const uses = [];
  // [Ausdruck, muss ein echter Aufruf sein (nicht bloß Text in einer Zeichenkette)]
  const patterns = [
    [/(?<![\w$.])t\(\s*(['"`])((?:(?!\1)[^\\\n])*)\1/g, true], // t('a.b')
    [/[\w$]*[iI]18n[\w$]*\s*\.\s*t\(\s*(?:[^,()\n]|\([^()\n]*\))+,\s*(['"`])((?:(?!\1)[^\\\n])*)\1/g, true], // CubiqI18n.t(lang, 'a.b')
    [/[\w$]*[iI]18n[\w$]*\s*\.\s*has\(\s*(['"`])((?:(?!\1)[^\\\n])*)\1/g, true], // i18n.has('a.b')
    [/data-i18n(?:-[a-z]+)*(?:\s*=\s*\\?(["'])|(["'])\s*,\s*["'])([^"'\\\s<>]+)/g, false], // data-i18n="a.b" in HTML-Text, setAttribute('data-i18n', 'a.b')
    [/\.dataset\.i18n\w*\s*=\s*(["'])([^"'\\\n]+)\1/g, true], // el.dataset.i18n = 'a.b'
  ];
  for (const [re, isCall] of patterns) {
    for (let m = re.exec(code); m; m = re.exec(code)) {
      if (isCall && structure[m.index] !== code[m.index]) continue; // steht in einer Zeichenkette
      const key = m[m.length - 1];
      const line = lineOf(m.index);
      if (key.includes('${')) {
        if (m[1] === '`') uses.push({ pattern: key, line });
      } else if (KEY_RE.test(key)) {
        uses.push({ key, line });
      }
    }
  }
  return uses;
}

function usesInHtml(file) {
  const uses = [];
  for (const tag of html(file)) {
    for (const a of tag.attrs) {
      if (a.name === 'data-i18n' || a.name.startsWith('data-i18n-')) uses.push({ key: a.value.trim(), line: a.line });
    }
  }
  return uses;
}

function checkKeys() {
  const t = loadTexts();
  if (!t.ok) {
    warn('übersprungen – die Wörterbücher ließen sich nicht lesen');
    return '';
  }
  const baseKeys = new Set([...Object.keys(t.base.de || {}), ...Object.keys(t.base.en || {})]);
  const keysOf = (file) => {
    const extra = t.adds.get(file) || {};
    return [...Object.keys(extra.de || {}), ...Object.keys(extra.en || {})];
  };
  const definedIn = (key) => [...t.adds.keys()].filter((file) => keysOf(file).includes(key));
  const seen = new Set();
  let count = 0;

  const check = (file, uses, known, place) => {
    for (const use of uses) {
      const id = `${file}:${use.line}:${use.key || use.pattern}`;
      if (seen.has(id)) continue;
      seen.add(id);
      count += 1;
      if (use.pattern) {
        // t(`dl.${state}`): wenigstens ein Schlüssel muss auf das Muster passen
        const fixed = use.pattern.split(/\$\{[^}]*\}/);
        if (fixed.some((part) => part.includes('${'))) continue; // verschachtelte Vorlage – nicht zu beurteilen
        const re = new RegExp(`^${fixed.map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.+')}$`);
        if (![...known].some((key) => re.test(key))) warn(`kein Schlüssel passt auf „${use.pattern}“`, file, use.line);
        continue;
      }
      if (known.has(use.key)) continue;
      const elsewhere = definedIn(use.key);
      if (elsewhere.length) fail(`Schlüssel „${use.key}“ ist ${place} nicht bekannt – er steht nur in ${elsewhere.map(rel).join(', ')}`, file, use.line);
      else fail(`Schlüssel „${use.key || '(leer)'}“ gibt es nicht`, file, use.line);
    }
  };

  // Jede HTML-Datei kennt das Grundwörterbuch und das, was ihre eigenen Skripte ergänzen.
  const loaded = new Set();
  for (const file of htmlFiles()) {
    const scripts = scriptsOf(file);
    const known = new Set(baseKeys);
    for (const script of scripts) for (const key of keysOf(script)) known.add(key);
    const place = `auf ${rel(file)}`;
    check(file, usesInHtml(file), known, place);
    for (const script of scripts) {
      loaded.add(script);
      if (script !== I18N_FILE) check(script, usesInJs(script), known, place);
    }
  }
  // Alles andere (Hauptprozess, Preloads, noch nicht eingebundene Skripte): Grundwörterbuch plus eigene Ergänzungen.
  for (const file of withExt(walk(SRC), '.js', '.mjs')) {
    if (loaded.has(file) || file === I18N_FILE) continue;
    const known = new Set(baseKeys);
    for (const key of keysOf(file)) known.add(key);
    check(file, usesInJs(file), known, 'in dieser Datei');
  }
  return plural(count, 'benutzte Stelle', 'benutzte Stellen');
}

// ------------------------------------------------------------------ 6. Symbole

function checkIcons() {
  if (!fs.existsSync(ICONS_FILE)) {
    fail('src/pages/res/icons.svg.js fehlt');
    return '';
  }
  const source = js(ICONS_FILE);
  const start = /\b(?:const|let|var)\s+icons\s*=\s*\{/.exec(source.structure);
  const end = start ? balancedEnd(source.structure, start.index + start[0].length - 1) : -1;
  let icons;
  try {
    if (end === -1) throw new Error('„const icons = { … }“ nicht gefunden');
    icons = new Set(Object.keys(evaluate(source.text.slice(start.index + start[0].length - 1, end))));
  } catch (e) {
    warn(`Symbole lassen sich nicht auslesen (${e.message}) – übersprungen`, ICONS_FILE);
    return '';
  }

  let count = 0;
  const seen = new Set();
  const use = (file, name, line) => {
    const id = `${file}:${line}:${name}`;
    if (seen.has(id)) return;
    seen.add(id);
    count += 1;
    if (!icons.has(name)) fail(`Symbol „#i-${name}“ gibt es in icons.svg.js nicht`, file, line);
  };
  for (const file of htmlFiles()) {
    for (const tag of html(file)) {
      for (const a of tag.attrs) {
        const m = (a.name === 'href' || a.name === 'xlink:href') && /^#i-([\w-]+)$/.exec(a.value);
        if (m) use(file, m[1], a.line);
      }
    }
  }
  for (const file of withExt(walk(SRC), '.js', '.mjs')) {
    if (file === ICONS_FILE) continue;
    const { code, lineOf } = js(file);
    const re = /#i-([A-Za-z][\w-]*)(?!\$\{|[\w-])/g;
    for (let m = re.exec(code); m; m = re.exec(code)) use(file, m[1], lineOf(m.index));
  }
  return `${plural(icons.size, 'Symbol', 'Symbole')}, ${plural(count, 'benutzte Stelle', 'benutzte Stellen')}`;
}

// ------------------------------------------------------------------ 7. Verbotene Wörter

// Die Wörter sind aus Teilen zusammengesetzt, damit diese Datei sich nicht selbst meldet.
const glue = (...parts) => parts.join('');
const BETWEEN = '[\\s_-]*';
const FORBIDDEN = [
  { name: glue('Cl', 'aude'), re: new RegExp(glue('cl', 'aude'), 'i') },
  { name: glue('Anth', 'ropic'), re: new RegExp(glue('anth', 'ropic'), 'i') },
  { name: glue('AI', '-generated'), re: new RegExp(glue('\\bai', BETWEEN, 'generated\\b'), 'i') },
  { name: glue('generated ', 'by AI'), re: new RegExp(glue('\\bgenerated\\s+(?:by|with)\\s+(?:an?\\s+)?', 'ai\\b'), 'i') },
  { name: glue('KI', '-generiert'), re: new RegExp(glue('\\bki', BETWEEN, '(?:generiert|erzeugt|erstellt)'), 'i') },
  { name: glue('Co-Auth', 'ored-By'), re: new RegExp(glue('co', BETWEEN, 'auth', 'ored', BETWEEN, 'by'), 'i') },
];
const MAX_SCAN_BYTES = 8 * 1024 * 1024;

// Versionierte Dateien (und neue, die nicht in .gitignore stehen). Ohne Git: alle Dateien im Ordner.
function versionedFiles() {
  const result = spawnSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (result.status === 0 && !result.error) {
    return { git: true, files: result.stdout.split('\0').filter(Boolean).map((p) => path.join(ROOT, p)) };
  }
  return { git: false, files: walk(ROOT) };
}

function checkWords() {
  const { git, files } = versionedFiles();
  if (!git) warn('Git ist nicht verfügbar – es werden alle Dateien im Ordner geprüft (ohne node_modules und dist)');
  let scanned = 0;
  for (const file of files) {
    const shown = rel(file);
    for (const word of FORBIDDEN) {
      if (word.re.test(shown)) fail(`Dateiname enthält das verbotene Wort „${word.name}“`, file);
    }
    let buffer;
    try {
      const stat = fs.statSync(file);
      if (!stat.isFile()) continue;
      if (stat.size > MAX_SCAN_BYTES) {
        warn('größer als 8 MB – Inhalt nicht geprüft', file);
        continue;
      }
      buffer = fs.readFileSync(file);
    } catch {
      continue; // gelöscht, aber noch im Index
    }
    if (buffer.subarray(0, 8000).includes(0)) continue; // Binärdatei
    scanned += 1;
    const text = buffer.toString('utf8');
    if (!FORBIDDEN.some((word) => word.re.test(text))) continue;
    const lines = text.split('\n');
    let shownHits = 0;
    for (let i = 0; i < lines.length; i++) {
      for (const word of FORBIDDEN) {
        if (!word.re.test(lines[i])) continue;
        shownHits += 1;
        if (shownHits <= 5) fail(`verbotenes Wort „${word.name}“`, file, i + 1);
      }
    }
    if (shownHits > 5) fail(`… und ${shownHits - 5} weitere Stellen mit verbotenen Wörtern`, file);
    if (!shownHits) fail('verbotenes Wort über einen Zeilenumbruch hinweg', file);
  }
  return plural(scanned, 'Textdatei', 'Textdateien');
}

// ------------------------------------------------------------------ 8. Version

// Offizieller Ausdruck von semver.org.
const SEMVER = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?(?:\+([0-9a-zA-Z-]+(?:\.[0-9a-zA-Z-]+)*))?$/;

function readJson(file) {
  try {
    return JSON.parse(read(file));
  } catch (e) {
    fail(`ist kein gültiges JSON: ${e.message}`, file);
    return null;
  }
}

function checkVersion() {
  const pkgFile = path.join(ROOT, 'package.json');
  if (!fs.existsSync(pkgFile)) {
    fail('package.json fehlt');
    return '';
  }
  const pkg = readJson(pkgFile);
  if (!pkg) return '';
  const version = pkg.version;
  if (typeof version !== 'string' || !SEMVER.test(version)) {
    fail(`Version „${version}“ ist keine gültige Versionsnummer (erwartet: 1.2.3 oder 1.2.3-beta.1)`, pkgFile);
  } else if (version.includes('+')) {
    warn(`Version „${version}“ enthält Build-Angaben (+…) – daraus lässt sich kein Release-Tag bilden`, pkgFile);
  }

  // Startdatei und Programmsymbole – ohne sie scheitert der Bau erst nach Minuten.
  if (!pkg.main) fail('„main“ fehlt', pkgFile);
  else if (!isFileExact(path.join(ROOT, pkg.main))) fail(`Startdatei ${pkg.main} fehlt`, pkgFile);
  const build = pkg.build || {};
  for (const platform of ['win', 'linux', 'mac']) {
    const icon = build[platform] && build[platform].icon;
    if (typeof icon === 'string' && !isFileExact(path.join(ROOT, icon))) fail(`Symbol für ${platform} fehlt: ${icon}`, pkgFile);
  }

  // Lockfile und Server
  const lockFile = path.join(ROOT, 'package-lock.json');
  if (fs.existsSync(lockFile)) {
    const lock = readJson(lockFile);
    if (lock && lock.version !== version) {
      warn(`package-lock.json nennt Version ${lock.version}, package.json ${version} – „npm install --package-lock-only“ gleicht das an`, lockFile);
    }
  }
  const serverFile = path.join(ROOT, 'server', 'package.json');
  if (fs.existsSync(serverFile)) {
    const server = readJson(serverFile);
    if (server && (typeof server.version !== 'string' || !SEMVER.test(server.version))) {
      fail(`Version „${server.version}“ ist keine gültige Versionsnummer`, serverFile);
    }
  }
  return typeof version === 'string' ? `Version ${version}` : '';
}

// ------------------------------------------------------------------ Ablauf

const CHECKS = [
  ['Syntax', checkSyntax],
  ['Verweise', checkReferences],
  ['CSP', checkCsp],
  ['Texte de/en', checkTexts],
  ['Benutzte Schlüssel', checkKeys],
  ['Symbole', checkIcons],
  ['Verbotene Wörter', checkWords],
  ['Version', checkVersion],
];

console.log('Cubiq Browser – Prüfung\n');
CHECKS.forEach(([title, fn], index) => section(index + 1, CHECKS.length, title, fn));

console.log('');
if (totals.errors) {
  console.log(`Ergebnis: ${plural(totals.errors, 'Fehler', 'Fehler')}${totals.warnings ? `, ${plural(totals.warnings, 'Warnung', 'Warnungen')}` : ''}. Bitte beheben.`);
  process.exit(1);
}
console.log(`Ergebnis: alles in Ordnung${totals.warnings ? ` (${plural(totals.warnings, 'Warnung', 'Warnungen')})` : ''}.`);
