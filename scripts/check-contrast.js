#!/usr/bin/env node
// Checks the color token pairs in public/css/scangov.css against WCAG 2.2
// AAA: 7:1 for text (1.4.6), 3:1 for non-text marks and focus rings (1.4.11).
// Reads the dark block (`:root, [data-bs-theme=dark]`) and the light block
// (`[data-bs-theme=light]`, which inherits anything it does not set), resolves
// var() references, and fails when a pair falls short.
// Run: node scripts/check-contrast.js [path/to/scangov.css]

import { readFileSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const cssPath = process.argv[2] || path.join(root, 'public/css/scangov.css');
const css = readFileSync(cssPath, 'utf8');

// Text pairs: [foreground, background]. Literal colors are allowed.
const TEXT = [
  ['--bs-body-color', '--bs-body-bg'],
  ['--bs-body-color', '--bs-body-secondary-bg'],
  ['--bs-link-color', '--bs-body-bg'],
  ['--bs-link-color', '--bs-body-secondary-bg'],
  ['--bs-secondary-color', '--bs-body-bg'],
  ['--bs-secondary-color', '--bs-body-secondary-bg'],
  ['--bs-tertiary-color', '--bs-body-bg'],
  ['--bs-text-muted', '--bs-body-bg'],
  ['--bs-text-muted', '--bs-body-secondary-bg'],
  ['--bs-code-color', '--bs-body-bg'],
  ['--bs-code-color', '--bs-body-secondary-bg'],
  ['--bs-primary-text', '--bs-primary'],
  ['--bs-body-bg', '--bs-text-bg-primary'],
  ['--bs-primary-text-emphasis', '--bs-primary-bg-subtle'],
  ['--bs-text-success', '--bs-success'],
  ['--bs-text-warning', '--bs-warning'],
  ['--bs-text-danger', '--bs-danger'],
  ['--sg-on-inaccessible', '--sg-inaccessible-bg'],
  ['--bs-form-invalid-color', '--bs-body-bg'],
  ['--bs-form-valid-color', '--bs-body-bg'],
];

// Non-text pairs: marks, fills and the focus ring against the page.
const NON_TEXT = [
  ['--bs-link-color', '--bs-body-bg'],
  ['--bs-link-color', '--bs-body-secondary-bg'],
  ['--bs-success', '--bs-body-bg'],
  ['--bs-warning', '--bs-body-bg'],
  ['--bs-danger', '--bs-body-bg'],
  ['--bs-inaccessible', '--bs-body-bg'],
  ['--sg-chart-series-1', '--bs-body-bg'],
  ['--sg-chart-muted', '--bs-body-bg'],
  ['--sg-indicator-accessibility', '--bs-body-bg'],
  ['--sg-indicator-botability', '--bs-body-bg'],
  ['--sg-indicator-security', '--bs-body-bg'],
  ['--sg-indicator-usability', '--bs-body-bg'],
  ['--sg-indicator-readability', '--bs-body-bg'],
];

function block(selector) {
  const start = css.indexOf(selector);
  if (start < 0) throw new Error(`No "${selector}" block in ${cssPath}`);
  const open = css.indexOf('{', start);
  const close = css.indexOf('\n}', open);
  const body = css.slice(open + 1, close).replace(/\/\*[\s\S]*?\*\//g, '');
  const vars = {};
  for (const m of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) vars[m[1]] = m[2].trim();
  return vars;
}

const dark = block(':root, [data-bs-theme=dark] {');
const light = { ...dark, ...block('[data-bs-theme=light] {') };

function resolve(vars, value, seen = new Set()) {
  if (value.startsWith('--')) value = `var(${value})`;
  const m = value.match(/^var\((--[\w-]+)\)$/);
  if (!m) return value;
  if (seen.has(m[1]) || !(m[1] in vars)) return null;
  seen.add(m[1]);
  return resolve(vars, vars[m[1]], seen);
}

function rgb(hex) {
  let h = hex.replace('#', '');
  if (h.length === 3) h = [...h].map((c) => c + c).join('');
  if (!/^[0-9a-f]{6}$/i.test(h)) return null;
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
}

function luminance([r, g, b]) {
  const lin = (v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function ratio(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

let failures = 0;
let checked = 0;
for (const [theme, vars] of [['dark', dark], ['light', light]]) {
  for (const [kind, pairs, min] of [['text', TEXT, 7], ['non-text', NON_TEXT, 3]]) {
    for (const [fg, bg] of pairs) {
      const fv = resolve(vars, fg);
      const bv = resolve(vars, bg);
      const fc = fv && rgb(fv);
      const bc = bv && rgb(bv);
      if (!fc || !bc) {
        failures++;
        console.log(`✘ ${theme} ${kind}: ${fg} on ${bg} is not a plain hex color (${fv} on ${bv})`);
        continue;
      }
      checked++;
      const r = ratio(fc, bc);
      if (r < min) {
        failures++;
        console.log(`✘ ${theme} ${kind}: ${fg} ${fv} on ${bg} ${bv} = ${r.toFixed(2)}:1, needs ${min}:1`);
      }
    }
  }
}

if (failures) {
  console.log(`\ncheck-contrast: ${failures} failing of ${checked + failures} pairs`);
  process.exit(1);
}
console.log(`check-contrast passed: ${checked} pairs (text 7:1, non-text 3:1, light and dark)`);
