#!/usr/bin/env node
// Sets `screenReader.validatedVersion` to the exact current version in
// packages/<slug>/component.json. You can make the same change directly in the
// GitHub web editor without running this script.
//
// Usage:
//   node scripts/record-sr-review.mjs <slug> --reviewer "Aaron" --at "VoiceOver + Safari 18 (macOS)" --notes "..."

import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { loadPackages } from './lib/packages.mjs';

const args = process.argv.slice(2);
const slug = args[0];

function opt(flag, fallback = '') {
  const i = args.indexOf(flag);
  return i !== -1 && args[i + 1] ? args[i + 1] : fallback;
}

if (!slug || slug.startsWith('--')) {
  console.error('Usage: node scripts/record-sr-review.mjs <slug> --reviewer "Name" --at "VoiceOver + Safari" [--notes "..."]');
  process.exit(2);
}

const packages = loadPackages();
const pkg = packages.find((p) => p.slug === slug || p.name === slug);
if (!pkg) {
  console.error(`Unknown component package: ${slug}`);
  process.exit(2);
}

const reviewer = opt('--reviewer');
const assistiveTech = opt('--at');
const notes = opt('--notes', '');
const reviewedAt = opt('--date', new Date().toISOString().slice(0, 10));

if (!reviewer || !assistiveTech) {
  console.error('Both --reviewer and --at (assistive technology and browser) are required.');
  process.exit(2);
}

const metaPath = path.join(pkg.dir, 'component.json');
const meta = JSON.parse(readFileSync(metaPath, 'utf8'));
meta.screenReader = {
  validatedVersion: pkg.version,
  reviewedAt,
  reviewer,
  assistiveTech,
  notes,
};
delete meta.screenReaderReviews;

writeFileSync(metaPath, JSON.stringify(meta, null, 2) + '\n');
console.log(`Set screenReader.validatedVersion = "${pkg.version}" in packages/${pkg.slug}/component.json`);
