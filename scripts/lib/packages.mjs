// Package discovery, SHA-256 source hashing, GitHub Release tarball metadata,
// and version-locked accessibility + screen-reader verification helpers.

import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

export const REPO_ROOT = path.resolve(import.meta.dirname, '../..');
export const PACKAGES_DIR = path.join(REPO_ROOT, 'packages');
export const GITHUB_REPO = 'ScanGov/components';
export const GITHUB_BRANCH = 'main';

export const CATEGORY_ORDER = [
  { id: 'foundations', title: 'Foundations', description: 'Shared CSS custom properties, status palettes, Bootstrap variable bridge, and theme helpers.' },
  { id: 'ui', title: 'UI components', description: 'Pre-rendered cards, interactive widgets, and progressive-enhancement controls.' },
  { id: 'data-viz', title: 'Data visualization', description: 'Build-time and interactive charts with accessible data table twins.' },
  { id: 'templates', title: 'Document templates', description: 'Immediate-render HTML and server templates that never wait on client scripts.' },
  { id: 'eleventy', title: '11ty site templates', description: 'Eleventy-specific templates for sitemaps, robots.txt, and security disclosure files.' },
];

/**
 * Deterministic SHA-256 hash of a package's version and shipped source files.
 * Excludes `screenReader`, `screenReaderReviews`, and `verification.json` so
 * recording a human review or automated check does not invalidate the source hash.
 */
export function computePackageSourceHash(pkgDir, pkgJson, componentMeta) {
  const hash = createHash('sha256');
  hash.update(`name:${pkgJson.name}\nversion:${pkgJson.version}\n`);
  const metaCopy = { ...componentMeta };
  delete metaCopy.screenReader;
  delete metaCopy.screenReaderReviews;
  hash.update(`meta:${JSON.stringify(metaCopy)}\n`);

  const files = [...(componentMeta.sourceFiles || [])].sort();
  for (const rel of files) {
    const full = path.join(pkgDir, rel);
    if (!existsSync(full)) continue;
    hash.update(`file:${rel}\n`);
    hash.update(readFileSync(full));
    hash.update('\n');
  }
  return hash.digest('hex');
}

export function releaseArtifactInfo(slug, pkgJson) {
  const version = pkgJson.version;
  const tag = `${slug}-v${version}`;
  const cleanName = pkgJson.name.replace(/^@/, '').replace(/\//g, '-');
  const tarballName = `${cleanName}-${version}.tgz`;
  const tarballUrl = `https://github.com/${GITHUB_REPO}/releases/download/${tag}/${tarballName}`;
  return {
    tag,
    tarballName,
    tarballUrl,
    dependencyLine: `"${pkgJson.name}": "${tarballUrl}"`,
    upgradeCommand: `npm install ${pkgJson.name}@${tarballUrl}`,
    githubEditMetaUrl: `https://github.com/${GITHUB_REPO}/edit/${GITHUB_BRANCH}/packages/${slug}/component.json`,
    githubBlobMetaUrl: `https://github.com/${GITHUB_REPO}/blob/${GITHUB_BRANCH}/packages/${slug}/component.json`,
  };
}

/**
 * Evaluate automated a11y + ramp-check verification status for the exact
 * current version and source file hash.
 */
export function evaluateA11yStatus({ version, sourceHash, verification, a11yApplicable = true, a11yNotApplicableReason = '', a11yNotApplicableLabel = '' }) {
  if (a11yApplicable === false) {
    return {
      state: 'not-applicable',
      badgeTone: 'neutral',
      label: a11yNotApplicableLabel || 'N/A (XML & text endpoints)',
      detail: a11yNotApplicableReason || 'Non-HTML machine-readable output; browser DOM accessibility checks do not apply.',
    };
  }
  if (!verification || typeof verification !== 'object') {
    return {
      state: 'unverified',
      badgeTone: 'neutral',
      label: `Not yet run for v${version}`,
      detail: 'Run npm run verify:a11y to execute ramp-check across light, dark, mobile, and desktop.',
    };
  }
  if (verification.version !== version) {
    return {
      state: 'stale',
      badgeTone: 'warning',
      label: `Stale (checked v${verification.version}, current v${version})`,
      detail: 'Version changed since the last automated ramp-check run.',
      verification,
    };
  }
  if (verification.sourceHash !== sourceHash) {
    return {
      state: 'stale',
      badgeTone: 'warning',
      label: `Stale (source changed in v${version})`,
      detail: 'Package source changed after the last automated ramp-check run.',
      verification,
    };
  }
  if (verification.status === 'passed') {
    return {
      state: 'passed',
      badgeTone: 'success',
      label: `Passes a11y + ramp-check (v${version})`,
      detail: `${verification.policy || 'wcag22-aa'} across ${verification.cellsChecked || 4} matrix states (${verification.checkedAt?.slice(0, 10) || 'verified'}).`,
      verification,
    };
  }
  return {
    state: 'failed',
    badgeTone: 'danger',
    label: `Fails a11y + ramp-check (v${version})`,
      detail: `${verification.findingsCount || 'One or more'} blocking findings reported by ramp-check.`,
    verification,
  };
}

/**
 * Evaluate manual screen reader review status strictly against `package.json` version.
 * Supports the GitHub-editable `screenReader.validatedVersion` flag in component.json
 * (and legacy `screenReaderReviews` arrays).
 */
export function evaluateScreenReaderStatus({ version, screenReader = null, screenReaderReviews = [], a11yApplicable = true, a11yNotApplicableLabel = '' }) {
  if (a11yApplicable === false) {
    return {
      state: 'not-applicable',
      badgeTone: 'neutral',
      label: a11yNotApplicableLabel || 'N/A (XML & text endpoints)',
      detail: 'Screen reader validation applies only to HTML user interfaces.',
    };
  }
  if (screenReader && typeof screenReader === 'object') {
    const validated = screenReader.validatedVersion
      ? String(screenReader.validatedVersion).replace(/^v/, '').trim()
      : '';
    if (validated) {
      const at = Array.isArray(screenReader.assistiveTech)
        ? screenReader.assistiveTech.join(', ')
        : String(screenReader.assistiveTech || '').trim();
      const who = String(screenReader.reviewer || '').trim();
      const when = String(screenReader.reviewedAt || '').trim();
      if (validated === version) {
        const parts = [
          at || 'Screen reader check',
          who ? `by ${who}` : '',
          when ? `on ${when}` : '',
        ].filter(Boolean);
        return {
          state: 'reviewed',
          badgeTone: 'success',
          label: `Screen reader validated (v${version})`,
          detail: `${parts.join(' ')}.`,
          review: screenReader,
        };
      }
      return {
        state: 'stale',
        badgeTone: 'warning',
        label: `Needs screen reader review for v${version}`,
        detail: `Last validated version was v${validated}${when ? ` (${when})` : ''}. Set screenReader.validatedVersion to "${version}" after testing.`,
        previousReview: screenReader,
      };
    }
  }

  // Fallback support for array-formatted reviews
  const reviews = Array.isArray(screenReaderReviews) ? screenReaderReviews : [];
  const matching = reviews.filter((r) => r && r.version === version);
  const approved = matching.find((r) => (r.status || 'approved') === 'approved');
  if (approved) {
    const at = Array.isArray(approved.testedWith) ? approved.testedWith.join(', ') : String(approved.testedWith || 'Screen reader');
    return {
      state: 'reviewed',
      badgeTone: 'success',
      label: `Screen reader validated (v${version})`,
      detail: `${at} by ${approved.reviewer || 'team'} on ${approved.date || 'record'}.`,
      review: approved,
    };
  }
  if (reviews.length > 0) {
    const latest = reviews[reviews.length - 1];
    return {
      state: 'stale',
      badgeTone: 'warning',
      label: `Needs screen reader review for v${version}`,
      detail: `Last validated version was v${latest.version}.`,
      previousReview: latest,
    };
  }

  return {
    state: 'unreviewed',
    badgeTone: 'warning',
    label: `Not screen reader reviewed (v${version})`,
    detail: `Set "validatedVersion": "${version}" in component.json after testing with a screen reader.`,
  };
}

export function loadPackages(packagesDir = PACKAGES_DIR) {
  if (!existsSync(packagesDir)) return [];
  const slugs = readdirSync(packagesDir)
    .filter((entry) => statSync(path.join(packagesDir, entry)).isDirectory())
    .sort();

  const list = [];
  for (const slug of slugs) {
    const dir = path.join(packagesDir, slug);
    const pkgJsonPath = path.join(dir, 'package.json');
    const metaPath = path.join(dir, 'component.json');
    if (!existsSync(pkgJsonPath) || !existsSync(metaPath)) continue;

    const pkgJson = JSON.parse(readFileSync(pkgJsonPath, 'utf8'));
    const meta = JSON.parse(readFileSync(metaPath, 'utf8'));
    const verificationPath = path.join(dir, 'verification.json');
    const verification = existsSync(verificationPath)
      ? JSON.parse(readFileSync(verificationPath, 'utf8'))
      : null;

    const sourceHash = computePackageSourceHash(dir, pkgJson, meta);
    const release = releaseArtifactInfo(slug, pkgJson);
    const sources = (meta.sourceFiles || []).map((rel) => ({
      name: rel,
      content: readFileSync(path.join(dir, rel), 'utf8'),
    }));

    const a11y = evaluateA11yStatus({
      version: pkgJson.version,
      sourceHash,
      verification,
      a11yApplicable: meta.a11yApplicable !== false,
      a11yNotApplicableReason: meta.a11yNotApplicableReason || '',
      a11yNotApplicableLabel: meta.a11yNotApplicableLabel || '',
    });
    const screenReader = evaluateScreenReaderStatus({
      version: pkgJson.version,
      screenReader: meta.screenReader,
      screenReaderReviews: meta.screenReaderReviews,
      a11yApplicable: meta.a11yApplicable !== false,
      a11yNotApplicableLabel: meta.a11yNotApplicableLabel || '',
    });

    list.push({
      slug,
      dir,
      name: pkgJson.name,
      version: pkgJson.version,
      description: pkgJson.description,
      pkgJson,
      meta,
      sourceHash,
      release,
      sources,
      a11y,
      screenReader,
    });
  }
  return list;
}
