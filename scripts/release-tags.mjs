#!/usr/bin/env node
// Creates missing `<slug>-v<version>` git tags for all packages in packages/*
// (or a specified subset of slugs) so `.github/workflows/release-component.yml`
// builds and attaches the installable `.tgz` tarballs to GitHub Releases.
//
// Usage:
//   node scripts/release-tags.mjs              # dry-run: prints tags to create
//   node scripts/release-tags.mjs --create     # creates local git tags only
//   node scripts/release-tags.mjs --push       # creates local git tags and pushes them to origin

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PKGS_DIR = path.join(ROOT, 'packages');

const args = process.argv.slice(2);
const doPush = args.includes('--push');
const doCreate = doPush || args.includes('--create');
const filterSlugs = new Set(args.filter((a) => !a.startsWith('--')));

const existingTags = new Set(
  execFileSync('git', ['tag', '-l'], { cwd: ROOT, encoding: 'utf8' })
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean),
);

const slugs = fs.readdirSync(PKGS_DIR, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name)
  .filter((slug) => !filterSlugs.size || filterSlugs.has(slug))
  .sort();

const toTag = [];
for (const slug of slugs) {
  const pkgPath = path.join(PKGS_DIR, slug, 'package.json');
  if (!fs.existsSync(pkgPath)) continue;
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  const tag = `${slug}-v${pkg.version}`;
  if (!existingTags.has(tag)) {
    toTag.push({ slug, name: pkg.name, version: pkg.version, tag });
  }
}

if (!toTag.length) {
  console.log('All package version tags already exist locally.');
  process.exit(0);
}

for (const item of toTag) {
  if (doCreate) {
    execFileSync('git', ['tag', item.tag], { cwd: ROOT, stdio: 'inherit' });
    console.log(`Created tag ${item.tag} (${item.name})`);
  } else {
    console.log(`[dry-run] Would create tag ${item.tag} (${item.name})`);
  }
}

if (doPush) {
  execFileSync('git', ['push', 'origin', ...toTag.map((t) => t.tag)], { cwd: ROOT, stdio: 'inherit' });
  console.log(`Pushed ${toTag.length} tag(s) to origin.`);
} else if (!doCreate) {
  console.log(`\nRun 'node scripts/release-tags.mjs --push' when ready to publish ${toTag.length} release tag(s).`);
}
