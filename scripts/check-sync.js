#!/usr/bin/env node
// Reports drift between components' shared files and each sibling site
// repo's own copy. components has no build step of its own — every site
// gets its CSS/_includes via manual `cp` (see README.md) — so nothing
// currently catches a sibling falling behind after a components edit.
// Run: node scripts/check-sync.js

import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
// Repos that still consume raw files from components via `cp`. Repos migrated to
// version-pinned `@scangov/*` release tarballs (such as my.scangov.com) skip raw
// file drift checks below while remaining in the button/handler accessibility scan.
const cpSiblings = ['docs', 'scangov', 'standards', 'scangov-com', 'data'];
const siblings = [...cpSiblings, 'my.scangov.com'];

// Files/siblings that are deliberately out of sync with components — verified
// by hand, not drift. Keyed by relFile -> Set of sibling names to skip.
const knownDrift = {
  'sitemap.njk': new Set(['data', 'scangov']), // data: lastmod from dataset update times, dataset pages listed by hand; scangov: sitemap index with per-section child files
  'robots.njk': new Set(['data']), // adds sitemap: false
  'security.njk': new Set(['data']), // adds sitemap: false
  'security-root.njk': new Set(['data']), // adds sitemap: false
  '_includes/js.html': new Set(['scangov']), // full domain-search autocomplete widget, Jekyll-style templating
  '_includes/header.html': new Set(['docs', 'scangov', 'standards', 'scangov-com', 'data']), // JSON-LD schema differs per site type; og:image intentionally shared across sites
  '_includes/breadcrumb-profile.html': new Set(['scangov']), // status-color dot tied to scangov's domain data
  '_includes/actions.html': new Set(['data']), // intentionally drops scangov.org from its share list
  '_includes/404.html': new Set(['data']), // adds a "ScanGov Data" breadcrumb link
  '_includes/audio.html': new Set(['standards']), // audio block deliberately disabled
  '_includes/jumbotron-default.html': new Set(['docs', 'standards', 'scangov-com', 'scangov']), // #lunrsearchresults div, search-only sites; scangov: display-6 headings and plain description paragraphs
  '_includes/pagination.html': new Set(['scangov']), // no "Page X of Y" line under the page links
  '_includes/jumbotron.html': new Set(['docs', 'scangov', 'scangov-com']), // fully custom homepage heroes
  '_includes/connect.html': new Set(['scangov-com']), // plans link is relative so it stays on the current host
  '_includes/layouts/docs.html': new Set(['standards', 'docs']), // standards: breadcrumb/related blocks; docs: video transcripts and the features link
  '_includes/search.html': new Set(['docs', 'scangov', 'standards', 'scangov-com']), // Lunr vs domain-search markup
  '_includes/details.html': new Set(['scangov']), // adds a Sites: {{ siteCount }} counter tied to its directory pages
  '_includes/style.html': new Set(['docs', 'standards', 'scangov-com', 'data']), // docs/standards add plyr.css (audio)+code.css (syntax highlighting); scangov-com inlines CSS at build time; data adds data.css (copy-button styles)
};

function walk(dir, base = dir) {
  let files = [];
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) {
      files = files.concat(walk(full, base));
    } else {
      files.push(path.relative(base, full));
    }
  }
  return files;
}

const trackedFiles = [
  'public/css/scangov.css',
  'public/js/action-buttons.js',
  // Messages (see the messages skill in ScanGov/skills). A site that has not
  // moved to the catalog yet has no copy, which is skipped below.
  '_data/messages.json',
  { source: '_data/messages.json', sibling: 'src/shared/messages.json' },
  'public/js/messages.js',
  'public/js/field-errors.js',
  // The compare tool: scangov-com's tool page and scangov's domain Compare view.
  'public/js/compare.js',
  '_data/abbreviations.json',
  '_data/glossary.json',
  '_data/transcripts.json',
  '_config/plain-language.js',
  { source: 'content-lint/check-messages.js', sibling: 'scripts/check-messages.cjs' },
  { source: 'scripts/scan-state-alert.mjs', sibling: 'src/shared/scanstatealert.mjs' },
  // Root templates are copied into each site's content/ directory (see README.md).
  ...['sitemap.njk', 'robots.njk', 'security.njk', 'security-root.njk'].map((f) => ({ source: f, sibling: path.join('content', f) })),
  ...walk(path.join(root, '_includes')).map((f) => path.join('_includes', f)),
  ...walk(path.join(root, 'public/assets/img/favicon')).map((f) => path.join('public/assets/img/favicon', f)),
];

let outOfSync = 0;
let checked = 0;

for (const tracked of trackedFiles) {
  // Entries are either a path that is the same in components and the sibling,
  // or { source, sibling } when the sibling keeps the file somewhere else.
  const relFile = typeof tracked === 'string' ? tracked : tracked.source;
  const siblingRel = typeof tracked === 'string' ? tracked : tracked.sibling;
  const sourcePath = path.join(root, relFile);
  const sourceContent = readFileSync(sourcePath);

  for (const sibling of cpSiblings) {
    const siblingPath = path.join(root, '..', sibling, siblingRel);
    if (!existsSync(siblingPath)) continue; // sibling doesn't use this file — not a drift
    if (knownDrift[relFile]?.has(sibling)) continue; // verified intentional, see knownDrift above
    checked++;
    const siblingContent = readFileSync(siblingPath);
    if (!siblingContent.equals(sourceContent)) {
      outOfSync++;
      console.log(`OUT OF SYNC: ${relFile} in ${sibling}`);
    }
  }
}

// Button classes: only primary and secondary (see the buttons skill in ScanGov/skills).
// Scans each sibling's templates, includes and client scripts for any other btn-* class.
const allowedButtonClasses = new Set(['btn', 'btn-primary', 'btn-outline-primary', 'btn-sm', 'btn-danger', 'btn-close', 'btn-check', 'btn-group']);
const buttonSkip = ['node_modules', '_site', '.git', 'assets', 'e2e', 'test-results', 'docs'];
let badButtons = 0;
function scanButtons(dir, repo) {
  for (const entry of readdirSync(dir)) {
    if (buttonSkip.includes(entry) || entry.endsWith('.min.js') || entry.startsWith('bundle')) continue;
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) {
      scanButtons(full, repo);
    } else if (/\.(html|njk|md|mjs|js)$/.test(entry)) {
      readFileSync(full, 'utf8').split('\n').forEach((line, i) => {
        for (const m of line.matchAll(/(?<![\w-])btn-[a-z-]+/g)) {
          if (allowedButtonClasses.has(m[0])) continue;
          badButtons++;
          console.log(`DISALLOWED BUTTON CLASS: ${m[0]} in ${repo}/${path.relative(path.join(root, '..', repo), full)}:${i + 1}`);
        }
      });
    }
  }
}
for (const sibling of siblings) {
  const dir = path.join(root, '..', sibling);
  if (existsSync(dir)) scanButtons(dir, sibling);
}
if (badButtons > 0) outOfSync += badButtons;

// Action buttons: no inline handlers or javascript: links (see the buttons skill).
// Use a real <a href> or a <button> with data-action and public/js/action-buttons.js.
let inlineHandlers = 0;
function scanHandlers(dir, repo) {
  for (const entry of readdirSync(dir)) {
    if (buttonSkip.includes(entry) || entry.endsWith('.min.js') || entry.startsWith('bundle') || entry === 'tests' || entry === 'test') continue;
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) {
      scanHandlers(full, repo);
    } else if (/\.(html|njk|md|mjs|js)$/.test(entry)) {
      readFileSync(full, 'utf8').split('\n').forEach((line, i) => {
        if (/javascript:void|[ "]onclick=/.test(line)) {
          inlineHandlers++;
          console.log(`INLINE HANDLER: ${repo}/${path.relative(path.join(root, '..', repo), full)}:${i + 1}`);
        }
      });
    }
  }
}
for (const sibling of siblings) {
  const dir = path.join(root, '..', sibling);
  if (existsSync(dir)) scanHandlers(dir, sibling);
}
if (inlineHandlers > 0) outOfSync += inlineHandlers;

// A button or link styled as a button that shows only an icon needs aria-label (and title).
// Looks at each <a> or <button> with a btn class; if nothing is left once icons are removed
// and it has no aria-label, it is flagged. Template expressions are skipped.
let unlabeled = 0;
function scanLabels(dir, repo) {
  for (const entry of readdirSync(dir)) {
    if (buttonSkip.includes(entry) || entry.endsWith('.min.js') || entry.startsWith('bundle') || entry === 'tests' || entry === 'test') continue;
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) {
      scanLabels(full, repo);
    } else if (/\.(html|njk|md|mjs|js)$/.test(entry)) {
      const text = readFileSync(full, 'utf8');
      for (const m of text.matchAll(/<(a|button)\b([^>]*\bclass="[^"]*\bbtn\b[^"]*"[^>]*)>([\s\S]*?)<\/\1>/g)) {
        const [, , attributes, inner] = m;
        if (/aria-label=|aria-labelledby=/.test(attributes)) continue;
        if (/\{\{|\{%|\$\{/.test(inner)) continue;
        const visible = inner.replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<i\b[^>]*>\s*<\/i>/g, '').replace(/<[^>]+>/g, '').trim();
        if (visible) continue;
        if (!/<i\b|<svg\b/.test(inner)) continue;
        unlabeled++;
        const line = text.slice(0, m.index).split('\n').length;
        console.log(`ICON-ONLY BUTTON WITHOUT aria-label: ${repo}/${path.relative(path.join(root, '..', repo), full)}:${line}`);
      }
    }
  }
}
for (const sibling of siblings) {
  const dir = path.join(root, '..', sibling);
  if (existsSync(dir)) scanLabels(dir, sibling);
}
if (unlabeled > 0) outOfSync += unlabeled;

if (outOfSync === 0) {
  console.log(`check-sync: all ${checked} file/repo pairs in sync.`);
} else {
  console.log(`check-sync: ${outOfSync} of ${checked} file/repo pairs out of sync.`);
  process.exit(1);
}
