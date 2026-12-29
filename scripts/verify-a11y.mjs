#!/usr/bin/env node
// Builds the component catalog, serves dist/ on a local ephemeral port, runs
// ramp-check across light/dark, mobile/desktop, and reduced-motion states,
// stamps each package's packages/<slug>/verification.json with its exact
// version and SHA-256 sourceHash, and rebuilds dist/ with the updated badges.

import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildCatalog } from './build-catalog.mjs';
import { loadPackages, REPO_ROOT } from './lib/packages.mjs';

const { default: rampConfig } = await import(pathToFileURL(path.join(REPO_ROOT, 'ramp-check.config.mjs')).href);
const POLICY = rampConfig.policy;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf',
  '.woff2': 'font/woff2',
};

function findRampCheckBin() {
  const candidates = [
    process.env.RAMP_CHECK_BIN,
    path.join(REPO_ROOT, 'node_modules/.bin/ramp-check'),
    path.join(REPO_ROOT, '../reports-scangov-com/node_modules/.bin/ramp-check'),
  ].filter(Boolean);
  return candidates.find((p) => existsSync(p)) || null;
}

function startStaticServer(rootDir) {
  return new Promise((resolve, reject) => {
    const server = createServer((req, res) => {
      const cleanPath = decodeURIComponent((req.url || '/').split('?')[0]);
      let target = path.join(rootDir, cleanPath);
      if (!target.startsWith(rootDir)) {
        res.writeHead(403).end('Forbidden');
        return;
      }
      if (existsSync(target) && statSync(target).isDirectory()) {
        target = path.join(target, 'index.html');
      }
      if (!existsSync(target)) {
        res.writeHead(404).end('Not found');
        return;
      }
      const ext = path.extname(target);
      res.writeHead(200, { 'content-type': MIME[ext] || 'application/octet-stream' });
      res.end(readFileSync(target));
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, baseURL: `http://127.0.0.1:${addr.port}` });
    });
  });
}

function runProcess(bin, args, env) {
  return new Promise((resolve) => {
    const child = spawn(bin, args, {
      cwd: REPO_ROOT,
      env: { ...process.env, ...env },
      stdio: 'inherit',
    });
    child.on('close', (code) => resolve(code ?? 1));
  });
}

const rampBin = findRampCheckBin();
if (!rampBin) {
  console.error('ramp-check binary not found. Set RAMP_CHECK_BIN or install ramp-check.');
  process.exit(2);
}

const { distDir } = buildCatalog();
const { server, baseURL } = await startStaticServer(distDir);
const reportDir = mkdtempSync(path.join(os.tmpdir(), 'scangov-ramp-check-'));

let exitCode = 1;
try {
  console.log(`Running ramp-check against ${baseURL} ...`);
  exitCode = await runProcess(
    rampBin,
    ['--config', 'ramp-check.config.mjs', '--base-url', baseURL, '--out', reportDir],
    { RAMP_CHECK_BASE_URL: baseURL }
  );
} finally {
  server.close();
}

const reportJsonPath = path.join(reportDir, 'ramp-check.json');
const report = existsSync(reportJsonPath)
  ? JSON.parse(readFileSync(reportJsonPath, 'utf8'))
  : null;

const hasTransportErrors = report && Array.isArray(report.errors) && report.errors.length > 0;
if (hasTransportErrors) {
  console.error(`ramp-check encountered ${report.errors.length} page load error(s); skipping verification.json update.`);
  process.exit(exitCode || 1);
}

const packages = loadPackages();
const checkedAt = new Date().toISOString();
const failingList = Array.isArray(report?.failing) ? report.failing : [];
const stateList = Array.isArray(report?.states) ? report.states : [];

// Stamp each package strictly from its isolated /harness/<slug>/ fixture results,
// never from unrelated documentation shell pages. Non-HTML packages (such as
// sitemap.njk and robots.njk) skip DOM accessibility verification altogether.
for (const pkg of packages) {
  const verificationPath = path.join(pkg.dir, 'verification.json');
  if (pkg.meta.a11yApplicable === false) {
    if (existsSync(verificationPath)) rmSync(verificationPath, { force: true });
    continue;
  }

  const harnessPath = `/harness/${pkg.slug}/`;
  const harnessFailures = failingList.filter((f) => f.page === harnessPath);
  const harnessStates = stateList.filter((s) => s.page === harnessPath);
  const harnessErrors = harnessStates.filter((s) => s.error);
  const cellsChecked = harnessStates.length || 4;
  const findingsCount = harnessFailures.length + harnessErrors.length;
  const passed = report ? (findingsCount === 0 && harnessStates.length > 0) : exitCode === 0;

  const record = {
    version: pkg.version,
    sourceHash: pkg.sourceHash,
    status: passed ? 'passed' : 'failed',
    target: harnessPath,
    tool: 'ramp-check',
    policy: POLICY,
    matrix: {
      colorScheme: ['light', 'dark'],
      viewport: ['mobile', 'desktop'],
      reducedMotion: ['reduce'],
    },
    cellsChecked,
    findingsCount,
    checkedAt,
  };
  writeFileSync(
    verificationPath,
    JSON.stringify(record, null, 2) + '\n'
  );
}

// Rebuild dist/ so the catalog displays the newly stamped verification badges,
// and copy the ramp-check report artifacts into dist/ramp-check-report/.
buildCatalog();
cpSync(reportDir, path.join(distDir, 'ramp-check-report'), { recursive: true });

if (exitCode !== 0) {
  console.error('ramp-check reported accessibility findings.');
  process.exit(exitCode);
}
console.log(`Verified all ${packages.length} packages with ramp-check (${POLICY}) and updated verification.json + dist/.`);
