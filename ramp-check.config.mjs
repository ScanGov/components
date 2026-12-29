// ramp-check configuration for the ScanGov component library.
// Audits:
//   1. Isolated component fixture pages (/harness/<slug>/) for HTML/UI packages —
//      used to compute each component's standalone verification.json status.
//   2. All catalog and documentation pages (/, /tokens/, /guides/*, /components/*) —
//      ensuring the documentation site itself stays WCAG 2.2 AA clean.

import { loadPackages } from './scripts/lib/packages.mjs';

const pkgs = loadPackages();
const harnessPages = pkgs
  .filter((pkg) => pkg.meta.a11yApplicable !== false)
  .map((pkg) => `/harness/${pkg.slug}/`);

const catalogPages = [
  '/',
  '/tokens/',
  '/guides/install-and-upgrade/',
  '/guides/bootstrap/',
  '/guides/frameworks/',
  '/guides/screen-reader-reviews/',
  ...pkgs.map((pkg) => `/components/${pkg.slug}/`),
];

export default {
  baseURL: process.env.RAMP_CHECK_BASE_URL || 'http://127.0.0.1:8788',
  pages: [...harnessPages, ...catalogPages],
  matrix: {
    colorScheme: ['light', 'dark'],
    reducedMotion: ['reduce'],
    viewport: ['mobile', 'desktop'],
  },
  // Every WCAG 2.2 level blocks, AAA included (docs/plans/wcag-aaa.md).
  policy: 'wcag-aaa',
  consistency: { nav: 'nav.sg-doc-topnav' },
  out: 'dist/ramp-check-report',
};
