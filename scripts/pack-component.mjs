#!/usr/bin/env node
// Packs one or all component packages into GitHub Release tarballs (.tgz)
// without publishing anything to the public npm registry.
//
// Usage:
//   node scripts/pack-component.mjs <slug>
//   node scripts/pack-component.mjs --all

import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadPackages, REPO_ROOT } from './lib/packages.mjs';

const args = process.argv.slice(2);
const packAll = args.includes('--all');
const requested = args.filter((a) => !a.startsWith('--'));

if (!packAll && requested.length === 0) {
  console.error('Usage: node scripts/pack-component.mjs <slug> | --all');
  process.exit(2);
}

const packages = loadPackages();
const selected = packAll
  ? packages
  : requested.map((slug) => {
      const match = packages.find((p) => p.slug === slug || p.name === slug);
      if (!match) {
        console.error(`Unknown component package: ${slug}`);
        process.exit(2);
      }
      return match;
    });

const outRoot = path.join(REPO_ROOT, 'dist/releases');
const results = [];

for (const pkg of selected) {
  const destDir = path.join(outRoot, pkg.release.tag);
  mkdirSync(destDir, { recursive: true });
  execFileSync('npm', ['pack', '--pack-destination', destDir, '--quiet'], {
    cwd: pkg.dir,
    env: {
      ...process.env,
      npm_config_cache: process.env.npm_config_cache || path.join(os.tmpdir(), 'scangov-npm-pack-cache'),
    },
    stdio: 'inherit',
  });
  results.push(pkg);
  console.log(`Packed ${pkg.name}@${pkg.version} -> ${path.relative(REPO_ROOT, path.join(destDir, pkg.release.tarballName))}`);
  console.log(`  Tag: ${pkg.release.tag}`);
  console.log(`  package.json: ${pkg.release.dependencyLine}`);
}
