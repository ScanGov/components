#!/usr/bin/env node
// Reading-layout lint (WCAG AAA 1.4.8): no justified text in the shared CSS
// or the pattern pages. Justified text leaves uneven gaps between words that
// make lines hard to read.
// Run: node scripts/check-css.js [file ...]

import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const files = process.argv.slice(2).length
  ? process.argv.slice(2)
  : [
      path.join(root, 'public/css/scangov.css'),
      ...readdirSync(path.join(root, 'public/templates'))
        .filter((f) => f.endsWith('.html'))
        .map((f) => path.join(root, 'public/templates', f)),
      ...readdirSync(path.join(root, '_includes'))
        .filter((f) => f.endsWith('.html'))
        .map((f) => path.join(root, '_includes', f)),
    ];

let failures = 0;
for (const file of files) {
  readFileSync(file, 'utf8').split('\n').forEach((line, i) => {
    if (/text-align\s*:\s*justify|\btext-justify\b/i.test(line)) {
      failures++;
      console.log(`✘ ${path.relative(root, file)}:${i + 1}: justified text (AAA 1.4.8)`);
    }
  });
}

if (failures) {
  console.log(`\ncheck-css: ${failures} problem${failures === 1 ? '' : 's'}`);
  process.exit(1);
}
console.log(`check-css passed: ${files.length} files, no justified text`);
