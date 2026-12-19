#!/usr/bin/env node
/*
 * Message lint for ScanGov sites. Enforces the messages skill
 * (ScanGov/skills, ui-components plugin). Runs in CI before every deploy.
 *
 * Two checks:
 *   catalog  the repo's own messages.json (_data/ or src/shared/): every entry
 *            has a known type, severity, outcome and placeholders, and its
 *            words follow the skill's Words rules.
 *   code     every .js, .mjs, .html and .njk file: no browser popups, no
 *            spinner but the CD icon, no hand-built message markup, no
 *            role="alert" on a callout, no message keys missing from the
 *            catalog, no message read from the URL, no raw error text, and
 *            action-buttons.js words that match the catalog.
 *
 * Old code problems are listed in message-lint-baseline.json at the repo root.
 * Only problems that are not on that list fail. A listed problem that is gone
 * also fails, so the list only shrinks: remove it with --prune-baseline.
 *
 * Usage:
 *   node check-messages.js [--repo DIR] [--catalog FILE] [--exclude PATH]...
 *   node check-messages.js --init-baseline    write the list (only if none exists)
 *   node check-messages.js --prune-baseline   drop problems that are fixed
 *
 * A line can opt out with a reason: // message-lint-ignore: <why>
 * Exit code 1 on any failure.
 */

'use strict';

const fs = require('fs');
const path = require('path');

// Flesch-Kincaid grade, the same formula as check-content.js. Kept here so this
// file runs on its own (my.scangov.com keeps a copy in scripts/check-messages.cjs).
function countSyllables(word) {
  const w = word.toLowerCase().replace(/[^a-z]/g, '');
  if (!w) return 0;
  const groups = w.match(/[aeiouy]+/g);
  let count = groups ? groups.length : 1;
  if (w.endsWith('e') && count > 1) count -= 1;
  return Math.max(count, 1);
}
function fleschKincaidGrade(text) {
  const sentences = text.split(/[.!?]+/).map((s) => s.trim()).filter(Boolean);
  const words = text.split(/\s+/).filter(Boolean);
  if (!sentences.length || !words.length) return null;
  const syllables = words.reduce((sum, w) => sum + countSyllables(w), 0);
  return 0.39 * (words.length / sentences.length) + 11.8 * (syllables / words.length) - 15.59;
}

// ---- Arguments ----
const args = process.argv.slice(2);
function option(name) { const i = args.indexOf(name); return i === -1 ? null : args[i + 1]; }
const repo = path.resolve(option('--repo') || process.cwd());
const excludes = args.flatMap((a, i) => (a === '--exclude' ? [args[i + 1]] : []));
const INIT = args.includes('--init-baseline');
const PRUNE = args.includes('--prune-baseline');
const BASELINE = path.join(repo, 'message-lint-baseline.json');

// ---- The catalog ----
// The repo's own copy is checked. Without one (a site that has not moved to
// the catalog yet), keys are checked against the catalog next to this script.
const ownCatalog = ['_data/messages.json', 'src/shared/messages.json'].map((f) => path.join(repo, f)).find((f) => fs.existsSync(f));
const catalogPath = option('--catalog') ? path.resolve(option('--catalog')) : ownCatalog || [path.join(__dirname, '../_data/messages.json')].find((f) => fs.existsSync(f));
const catalog = catalogPath ? JSON.parse(fs.readFileSync(catalogPath, 'utf8')) : null;

const failures = [];
const warnings = [];
function fail(file, line, rule, message) {
  if (failures.some((f) => f.file === file && f.line === line && f.rule === rule && f.message === message)) return;
  failures.push({ file, line, rule, message });
}

// ---- Catalog rules ----
const BANNED = [
  [/\bplease\b/i, '"Please"'], [/\boops\b/i, '"Oops"'], [/\boh no\b/i, '"Oh no"'], [/\bsorry\b/i, '"Sorry"'],
  [/\berror:/i, '"Error:"'], [/\bfail(ed|ure)?\b/i, '"failed"'], [/\binvalid\b/i, '"invalid"'], [/\bunexpected\b/i, '"unexpected"'],
  [/something went wrong/i, '"something went wrong"'], [/\burls?\b/i, '"URL" (say "web address" or "page")'],
  [/\bsso\b/i, '"SSO" (say "sign in with your organization")'], [/\bapi\b/i, '"API"'], [/\bservers?\b/i, '"server"'],
  [/\bauditor\b/i, '"auditor"'], [/\bconfiguration\b/i, '"configuration"'], [/\bjson\b/i, '"JSON"'], [/\bnetwork\b/i, '"network"'],
  [/\b[1-5]\d\d\b/, 'an HTTP code']
];
const MAX_SENTENCE_WORDS = 20;
const MAX_GRADE = 6;

function checkWords(where, words, type, file) {
  if (typeof words !== 'string' || !words.trim()) { fail(file, 0, 'catalog', `${where}: no words`); return; }
  for (const [pattern, label] of BANNED) if (pattern.test(words)) fail(file, 0, 'catalog-words', `${where}: uses ${label}`);
  if (words.includes('!')) fail(file, 0, 'catalog-words', `${where}: has an exclamation mark`);
  if (/\p{Extended_Pictographic}/u.test(words)) fail(file, 0, 'catalog-words', `${where}: has an emoji`);
  if (!/^[A-Z{"]/.test(words)) fail(file, 0, 'catalog-words', `${where}: should start with a capital letter (sentence case)`);
  for (const sentence of words.split(/(?<=[.?])\s+/)) {
    const count = sentence.split(/\s+/).filter(Boolean).length;
    if (count > MAX_SENTENCE_WORDS) fail(file, 0, 'catalog-words', `${where}: a sentence has ${count} words (${MAX_SENTENCE_WORDS} at most)`);
  }
  if (type !== 'instant' && !/[.?]$|\.\.\.$/.test(words.trim())) fail(file, 0, 'catalog-words', `${where}: should end with a period`);
}

function checkCatalog(file) {
  const types = new Set(catalog.types || []);
  const outcomes = new Set(catalog.outcomes || []);
  const severities = new Set(Object.keys(catalog.severities || {}));
  const placeholders = new Set(catalog.placeholders || []);
  const all = [];
  for (const [key, entry] of Object.entries(catalog.entries || {})) {
    const parts = key.split('.');
    if (parts.length !== 3 || !parts.every((p) => /^[a-z][a-zA-Z]*$/.test(p))) fail(file, 0, 'catalog', `${key}: key should be {area}.{action}.{outcome} in camelCase`);
    if (!outcomes.has(parts[2])) fail(file, 0, 'catalog', `${key}: outcome "${parts[2]}" is not one of ${[...outcomes].join(', ')}`);
    if (!types.has(entry.type)) fail(file, 0, 'catalog', `${key}: unknown type "${entry.type}"`);
    if (!severities.has(entry.severity)) fail(file, 0, 'catalog', `${key}: unknown severity "${entry.severity}"`);
    if (typeof entry.client !== 'boolean') fail(file, 0, 'catalog', `${key}: "client" should be true or false`);
    if (!Array.isArray(entry.sites) || !entry.sites.length) fail(file, 0, 'catalog', `${key}: "sites" should list where it shows`);
    if (typeof entry.trigger !== 'string' || !entry.trigger.trim()) fail(file, 0, 'catalog', `${key}: "trigger" should say when it shows`);
    if (entry.one && Object.keys(entry.one).some((k) => !['text', 'title', 'action'].includes(k))) fail(file, 0, 'catalog', `${key}: "one" can only change text, title and action`);
    const variants = [entry, ...(entry.one ? [Object.assign({}, entry, entry.one)] : [])];
    for (const v of variants) {
      checkWords(key + ' text', v.text, entry.type, file);
      if (v.title !== undefined) checkWords(key + ' title', v.title, 'title', file);
      for (const field of [v.text, v.title, v.action && v.action.href]) {
        for (const m of String(field || '').matchAll(/\{(\w+)\}/g)) if (!placeholders.has(m[1])) fail(file, 0, 'catalog', `${key}: unknown placeholder {${m[1]}}`);
      }
      if (v.action) {
        if (!v.action.label) fail(file, 0, 'catalog', `${key}: action has no label`);
        else if (/^(yes|ok|okay|submit|click here|go)$/i.test(v.action.label)) fail(file, 0, 'catalog-words', `${key}: action label "${v.action.label}" should name the action`);
        else if (/[.!]$/.test(v.action.label)) fail(file, 0, 'catalog-words', `${key}: action label should not end with a period`);
      }
    }
    if (entry.type === 'confirm' && (!entry.title || !entry.action || !entry.action.label)) fail(file, 0, 'catalog', `${key}: a confirm needs a title and an action label`);
    all.push(String(entry.text || '').replace(/\{\w+\}/g, 'site'));
  }
  // Reading level, over all the messages together (one short message alone
  // gives a meaningless grade).
  const grade = fleschKincaidGrade(all.join(' '));
  if (grade !== null && grade > MAX_GRADE) fail(file, 0, 'catalog-words', `reading grade of all messages is ${grade.toFixed(1)} (${MAX_GRADE} at most)`);
  return grade;
}

// ---- Code rules ----
const SKIP_DIRS = new Set(['node_modules', '_site', '.git', 'assets', 'vendor', 'dist', 'test-results', 'playwright-report', 'e2e', 'tests', 'test', '.message-lint', '.content-lint', 'content-lint']);
// The helpers build message markup on purpose; built files are checked at their source.
const SKIP_FILES = new Set([
  '_includes/message.html', '_includes/message-words.html', '_includes/confirm-dialog.html',
  'public/js/messages.js', 'public/js/field-errors.js', 'public/js/action-buttons.js',
  'scripts/messages-runtime.js', 'scripts/build-messages.js', 'scripts/check-messages.cjs',
  'src/shared/message.mjs',
  // components: pattern demo pages show message markup on purpose.
  ...(fs.existsSync(path.join(repo, 'scripts/build-messages.js')) ? ['public/templates'] : [])
]);
const OUTCOMES = (catalog && catalog.outcomes ? catalog.outcomes : ['done', 'failed', 'invalid', 'empty', 'busy', 'confirm', 'notice']).join('|');
const KEY = new RegExp(`['"\`]([a-z][a-zA-Z]*\\.[a-z][a-zA-Z]*\\.(?:${OUTCOMES}))['"\`]`, 'g');
const URL_NAMES = '(?:msg|message|error|notice|success|removed|saved|flash)';

const RULES = [
  {
    id: 'native-popup',
    why: 'browser alert(), confirm() or prompt(): use a toast, a field error or sgMessages.confirm',
    test: (line) => [...line.matchAll(/(?<![\w.$])(?:window\.)?(alert|confirm|prompt)\s*\(/g)].some((m) => !/function\s+$/.test(line.slice(0, m.index)))
  },
  {
    id: 'spinner',
    why: 'every spinner is fa-compact-disc fa-spin',
    test: (line) => /\bspinner-border\b|\bfa-spinner\b/.test(line) || [...line.matchAll(/fa-spin(?![\w-])/g)].some((m) => {
      const start = Math.max(line.lastIndexOf('"', m.index), line.lastIndexOf("'", m.index), line.lastIndexOf('`', m.index));
      const ends = ['"', "'", '`'].map((q) => line.indexOf(q, m.index)).filter((i) => i !== -1);
      const end = ends.length ? Math.min(...ends) : line.length;
      return !line.slice(start + 1, end).includes('fa-compact-disc');
    })
  },
  {
    id: 'callout-role',
    why: 'role="alert" on a callout: use role="note" or no role',
    test: (line) => /role=\\?["']alert\\?["']/.test(line) && /\balert-(info|primary|secondary|light|dark)\b/.test(line)
  },
  {
    id: 'hand-built',
    why: 'message markup built by hand: use message.html, sgMessages.render or sgActions.say',
    test: (line) => /\balert-(danger|warning|success)\b/.test(line)
      || /\balert-(\$\{|\{\{|['"]\s*\+)/.test(line)
      || (/\balert-info\b/.test(line) && /role=\\?["']status\\?["']/.test(line))
  },
  {
    id: 'url-message',
    why: 'message read from or put in the URL: carry it in the session flash',
    test: (line) => new RegExp(`req\\.query\\.${URL_NAMES}\\b|[?&]${URL_NAMES}=`).test(line)
      || (/params|URLSearchParams|location\.search/i.test(line) && new RegExp(`\\.get\\(\\s*['"]${URL_NAMES}['"]\\s*\\)`).test(line))
  },
  {
    id: 'raw-error',
    why: 'raw error text shown to people: map it to a catalog key and log the detail',
    test: (line) => /\b(alert|fail|toast|showAlert|say)\s*\([^;]*\b(err|error|e|data|job|response|auditResponse)\.(message|error)\b/.test(line)
      || /(innerHTML|textContent)\s*[+]?=[^;]*\b(err|error|e|job|auditResponse)\.(message|error)\b/.test(line)
  }
];

function isComment(line) { return /^\s*(\/\/|\/\*|\*|\{#|<!--)/.test(line); }

function walk(dir, out) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    const rel = path.relative(repo, full).split(path.sep).join('/');
    if (SKIP_FILES.has(rel) || excludes.some((e) => rel === e || rel.startsWith(e.replace(/\/$/, '') + '/'))) continue;
    if (entry.isDirectory()) { if (!SKIP_DIRS.has(entry.name)) walk(full, out); continue; }
    if (!/\.(js|mjs|html|njk)$/.test(entry.name) || /\.min\.js$|vendor|^bundle|^chart/.test(entry.name)) continue;
    out.push(rel);
  }
  return out;
}

function scanCode() {
  const found = [];
  for (const rel of walk(repo, [])) {
    const lines = fs.readFileSync(path.join(repo, rel), 'utf8').split('\n');
    lines.forEach((line, i) => {
      if (line.length > 2000 || isComment(line)) return;
      const ignore = line.match(/message-lint-ignore(:\s*(\S.*))?/);
      if (ignore) {
        if (!ignore[2]) fail(rel, i + 1, 'ignore', 'message-lint-ignore needs a reason: // message-lint-ignore: <why>');
        return;
      }
      const text = line.trim().slice(0, 300);
      for (const rule of RULES) if (rule.test(line)) found.push({ rule: rule.id, file: rel, line: i + 1, text });
      if (catalog) for (const m of line.matchAll(KEY)) {
        if (!catalog.entries[m[1]]) found.push({ rule: 'unknown-key', file: rel, line: i + 1, text, key: m[1] });
      }
    });
  }
  return found;
}

// action-buttons.js keeps a copy of its words for pages without messages.js.
function checkActionWords() {
  const file = 'public/js/action-buttons.js';
  const full = path.join(repo, file);
  if (!catalog || !fs.existsSync(full)) return;
  const source = fs.readFileSync(full, 'utf8');
  const block = source.match(/const WORDS = (\{[\s\S]*?\n {2}\});/);
  if (!block) return;
  let words;
  try { words = Function('"use strict"; return (' + block[1] + ');')(); } catch (error) { fail(file, 0, 'words-copy', 'could not read the WORDS list'); return; }
  for (const [key, [type, severity, text]] of Object.entries(words)) {
    const entry = catalog.entries[key];
    if (!entry) fail(file, 0, 'words-copy', `${key} is not in the catalog`);
    else if (entry.type !== type || entry.severity !== severity || entry.text !== text) fail(file, 0, 'words-copy', `${key} does not match the catalog word for word`);
  }
}

// ---- Baseline ----
const keyOf = (p) => p.rule + '\u0000' + p.file + '\u0000' + p.text;
function tally(problems) {
  const counts = new Map();
  for (const p of problems) {
    const k = keyOf(p);
    const item = counts.get(k) || { rule: p.rule, file: p.file, text: p.text, count: 0 };
    item.count++;
    counts.set(k, item);
  }
  return counts;
}
function writeBaseline(items) {
  const problems = [...items].sort((a, b) => a.file.localeCompare(b.file) || a.rule.localeCompare(b.rule) || a.text.localeCompare(b.text));
  fs.writeFileSync(BASELINE, JSON.stringify({
    about: 'Message problems from before the message lint (see the messages skill in ScanGov/skills). Never add to this list: fix the problem instead. When you fix one, run check-messages.js --prune-baseline. Delete this file when it is empty.',
    problems
  }, null, 2) + '\n');
}

// ---- Run ----
const relCatalog = ownCatalog ? path.relative(repo, ownCatalog) : null;
let grade = null;
if (catalog && ownCatalog) grade = checkCatalog(relCatalog);
if (!catalog) warnings.push('No messages.json found: message keys are not checked.');
checkActionWords();
const found = scanCode();
const now = tally(found);

if (INIT) {
  if (fs.existsSync(BASELINE)) { console.error('message-lint-baseline.json already exists. Never add to it: fix the problem instead.'); process.exit(1); }
  writeBaseline(now.values());
  console.log(`Wrote message-lint-baseline.json with ${found.length} known problems in ${new Set(found.map((p) => p.file)).size} files.`);
  process.exit(0);
}

const base = fs.existsSync(BASELINE) ? JSON.parse(fs.readFileSync(BASELINE, 'utf8')).problems : [];
const allowed = new Map(base.map((p) => [keyOf(p), p]));

if (PRUNE) {
  const kept = [];
  for (const [k, p] of allowed) {
    const current = now.get(k);
    if (current) kept.push(Object.assign({}, p, { count: Math.min(p.count, current.count) }));
  }
  if (!kept.length) { if (fs.existsSync(BASELINE)) fs.unlinkSync(BASELINE); console.log('Every known problem is fixed. Deleted message-lint-baseline.json.'); }
  else { writeBaseline(kept); console.log(`message-lint-baseline.json now lists ${kept.reduce((n, p) => n + p.count, 0)} known problems.`); }
  process.exit(0);
}

// New problems: more of a kind than the list allows.
const used = new Map();
for (const p of found) {
  const k = keyOf(p);
  const n = (used.get(k) || 0) + 1;
  used.set(k, n);
  if (n > (allowed.get(k) ? allowed.get(k).count : 0)) {
    const rule = RULES.find((r) => r.id === p.rule);
    fail(p.file, p.line, p.rule, p.rule === 'unknown-key' ? `"${p.key}" is not in the catalog` : rule.why);
  }
}
// Fixed problems still on the list: the list must shrink.
let stale = 0;
for (const [k, p] of allowed) {
  const current = now.get(k) ? now.get(k).count : 0;
  if (current < p.count) { stale += p.count - current; fail(p.file, 0, 'baseline', `fixed, but still in message-lint-baseline.json (${p.rule}): run check-messages.js --prune-baseline`); }
}

for (const w of warnings) console.log('warn   ' + w);
for (const f of failures) console.log(`error  ${f.file}${f.line ? ':' + f.line : ''}  [${f.rule}]  ${f.message}`);
const known = base.reduce((n, p) => n + p.count, 0);
const summary = [
  ownCatalog ? `catalog ${relCatalog}: ${Object.keys(catalog.entries).length} messages, reading grade ${grade === null ? '-' : grade.toFixed(1)}` : null,
  `${found.length} code problems, ${known} known in the baseline`,
  `${failures.length} failing`
].filter(Boolean).join('; ');
console.log((failures.length ? 'message-lint failed: ' : 'message-lint passed: ') + summary);
process.exit(failures.length ? 1 : 0);
