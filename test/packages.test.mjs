import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';

import {
  evaluateA11yStatus,
  evaluateScreenReaderStatus,
  loadPackages,
  releaseArtifactInfo,
  REPO_ROOT,
} from '../scripts/lib/packages.mjs';
import { statusFromGrade, TOKEN_GROUPS } from '../packages/tokens/index.js';
import { renderGradeCard } from '../packages/grade-card/index.js';
import { renderBarChart } from '../packages/bar-chart/index.js';
import { expandRepeats, parseIcs, renderCalendar, writeIcs, writeRss } from '../packages/calendar/index.js';
import { renderDocumentHead } from '../packages/document-head/index.js';
import { renderRobotsTxt, renderSecurityTxt } from '../packages/eleventy-site-files/index.js';
import { renderSchemaJsonLd } from '../packages/eleventy-layouts/index.js';
import { renderFilterableList } from '../packages/page-filter/index.js';
import { renderSiteHeader, renderSidenav } from '../packages/nav-menu/index.js';
import { renderSearchForm, renderSiteSearch } from '../packages/site-search/index.js';
import { renderAudioOverview, renderEmbed, renderFigureImage } from '../packages/embed/index.js';
import { formatMessageText, renderConfirmDialog, renderMessage, renderScanState } from '../packages/messages/index.js';
import { renderActionButtons } from '../packages/action-buttons/index.js';
import { renderBreadcrumb, renderProfileBreadcrumb } from '../packages/breadcrumbs/index.js';
import { paginationWindow, renderFilterPills, renderPagination } from '../packages/pagination/index.js';
import { renderSortableTable, renderWcagCell, wcagSortKey } from '../packages/sortable-table/index.js';
import { renderToolForm } from '../packages/tool-form/index.js';
import { renderPageHeader, renderResourceLinks, renderScanDetails } from '../packages/page-header/index.js';
import {
  renderConnectCallout,
  renderCtaBand,
  renderNotFoundBlock,
  renderRelatedCallout,
  renderSiteFooter,
} from '../packages/site-footer/index.js';
import { densityCurve, renderDistributionChart } from '../packages/distribution-chart/index.js';
import { computeYScale, renderLineChart, smoothLinePath } from '../packages/line-chart/index.js';
import { renderPieChart } from '../packages/pie-chart/index.js';
import { renderPassMeter, renderStripPlot } from '../packages/strip-plot/index.js';
import { renderChoroplethMap } from '../packages/choropleth-map/index.js';

const EXPECTED_PACKAGES = [
  'action-buttons',
  'bar-chart',
  'breadcrumbs',
  'calendar',
  'choropleth-map',
  'distribution-chart',
  'document-head',
  'eleventy-layouts',
  'eleventy-site-files',
  'embed',
  'grade-card',
  'line-chart',
  'messages',
  'nav-menu',
  'page-filter',
  'page-header',
  'pagination',
  'pie-chart',
  'site-footer',
  'site-search',
  'sortable-table',
  'strip-plot',
  'tokens',
  'tool-form',
];

test('discovers all 24 component packages with valid metadata, token maps, and release URLs', () => {
  const pkgs = loadPackages();
  const slugs = pkgs.map((p) => p.slug);
  assert.deepEqual(slugs, EXPECTED_PACKAGES);

  assert.ok(TOKEN_GROUPS.length >= 5);
  assert.ok(existsSync(path.join(REPO_ROOT, 'packages/tokens/bootstrap-bridge.css')));

  for (const pkg of pkgs) {
    assert.ok(Array.isArray(pkg.meta.classTokens) && pkg.meta.classTokens.length > 0, `${pkg.slug} has classTokens`);
    assert.ok(Array.isArray(pkg.meta.props) && pkg.meta.props.length > 0, `${pkg.slug} has props`);
    assert.ok(pkg.meta.examples && pkg.meta.examples.html && pkg.meta.examples.vue && pkg.meta.examples.svelte && pkg.meta.examples.preact, `${pkg.slug} has framework examples`);
  }

  for (const nonHtmlSlug of ['eleventy-site-files', 'eleventy-layouts']) {
    const p = pkgs.find((item) => item.slug === nonHtmlSlug);
    assert.equal(p.a11y.state, 'not-applicable');
    assert.equal(p.screenReader.state, 'not-applicable');
  }

  const bar = pkgs.find((p) => p.slug === 'bar-chart');
  const info = releaseArtifactInfo('bar-chart', bar.pkgJson);
  assert.equal(info.tag, 'bar-chart-v0.1.0');
  assert.equal(info.tarballName, 'scangov-bar-chart-0.1.0.tgz');
  assert.equal(
    info.tarballUrl,
    'https://github.com/ScanGov/components/releases/download/bar-chart-v0.1.0/scangov-bar-chart-0.1.0.tgz'
  );
  assert.equal(
    info.githubEditMetaUrl,
    'https://github.com/ScanGov/components/edit/main/packages/bar-chart/component.json'
  );
});

test('pre-renders core UI, templates, and 11ty packages without DOM', () => {
  assert.equal(statusFromGrade('A'), 'success');
  assert.equal(statusFromGrade(82), 'warning');
  assert.equal(statusFromGrade(45), 'danger');

  const cardHtml = renderGradeCard({
    label: 'Overall',
    value: 'A',
    status: 'success',
    footer: 'Score 96%',
    href: '/profile/example-gov/overall/',
  });
  assert.match(cardHtml, /class="sg-grade-card sg-grade-card--success sg-grade-card--interactive"/);

  // Calendar + iCalendar + RSS
  const calEvents = [{ id: 1, title: 'Review session', start: '2026-12-15T09:00', category: 'audit' }];
  assert.match(renderCalendar(calEvents), /<sg-calendar>/);
  const ics = writeIcs(calEvents, { name: 'County Meetings', domain: 'county.gov' });
  assert.match(ics, /BEGIN:VCALENDAR/);
  const parsed = parseIcs(ics);
  assert.equal(parsed.events.length, 1);
  assert.equal(parsed.events[0].title, 'Review session');
  assert.deepEqual(
    expandRepeats({ start: '2026-12-01', allDay: true }, 'FREQ=WEEKLY;COUNT=3', { until: '2026-12-31' }),
    ['2026-12-01', '2026-12-08', '2026-12-15']
  );
  assert.match(writeRss(calEvents, { title: 'Meetings', link: 'https://county.gov/calendar/' }), /<rss/);

  // Page filter, nav menu, site search, embed
  assert.match(renderFilterableList({ items: [{ label: 'Contrast', href: '#c' }] }), /<sg-filter/);
  assert.match(renderSiteHeader({ siteTitle: 'ScanGov Docs', nav: [{ title: 'Guides', url: '/guides/' }] }), /<sg-nav>/);
  assert.match(renderSidenav([{ title: 'Overview', url: '/' }], { currentUrl: '/' }), /aria-current="page"/);
  assert.match(renderSiteSearch({ placeholder: 'Search standards', pages: [{ title: 'Contrast', url: '/c/', text: '4.5:1' }] }), /<sg-search/);
  assert.match(renderSearchForm({ action: '/search/' }), /role="search"/);
  assert.match(renderEmbed({ src: 'https://www.youtube-nocookie.com/embed/abc', title: 'Demo' }), /<sg-embed/);
  assert.match(renderAudioOverview({ src: '/a.mp3', transcript: ['Hello world.'] }), /<details class="sg-transcript">/);
  assert.match(renderFigureImage({ src: '/a.png', alt: 'Chart', caption: 'Figure 1' }), /<figcaption/);

  // Messages & action buttons
  assert.equal(formatMessageText('copy.link.done'), 'Link copied');
  assert.match(renderMessage('goodBot.scan.done', { domain: 'county.gov' }), /<code>county\.gov<\/code>/);
  assert.match(renderScanState({ kind: 'redirected', heading: 'Redirected' }), /data-kind="redirected"/);
  assert.match(renderConfirmDialog({ id: 'rm-dlg', key: 'site.remove.confirm', vars: { domain: 'county.gov' } }), /<dialog class="sg-dialog"/);
  assert.match(renderActionButtons({ contentSelector: '#doc', filename: 'policy' }), /<sg-action-buttons/);

  // Breadcrumbs, pagination, sortable-table, tool-form
  assert.match(renderBreadcrumb([{ label: 'Home', href: '/' }, { label: 'Counties' }]), /aria-current="page"/);
  assert.match(renderProfileBreadcrumb({ orgName: 'Travis County', domain: 'traviscountytx.gov' }), /traviscountytx\.gov/);
  assert.deepEqual(paginationWindow(5, 12, 1), [1, null, 4, 5, 6, null, 12]);
  assert.match(renderPagination({ currentPage: 3, totalPages: 10 }), /Page 3 of 10/);
  assert.match(renderFilterPills([{ label: 'All', active: true, count: 12 }]), /is-active/);

  assert.equal(wcagSortKey({ level: 'AA', criteria: [{ num: '1.4.3', id: 'contrast-minimum', name: 'Contrast' }] }), '010403');
  assert.equal(wcagSortKey({ level: 'AA', criteria: [{ num: '1.4.10', id: 'reflow', name: 'Reflow' }] }), '010410');
  assert.ok(wcagSortKey({ criteria: [{ num: '1.4.3' }] }) < wcagSortKey({ criteria: [{ num: '1.4.10' }] }));
  assert.match(renderWcagCell(null), /Not a direct WCAG match/);
  assert.match(
    renderSortableTable({
      caption: 'Scores',
      columns: [{ key: 'site', label: 'Site' }, { key: 'score', label: 'Score', numeric: true }],
      rows: [{ site: 'county.gov', score: 95 }],
    }),
    /<sg-sortable-table/
  );
  assert.match(renderToolForm({ label: 'Domain', submitLabel: 'Scan' }), /id="submitbutton"/);

  // Page header, site footer, document head, 11ty files & schema
  assert.match(renderPageHeader({ title: 'County report', details: { lastScan: 'Today' } }), /Last scan:/);
  assert.match(renderScanDetails({ managedBy: 'County' }), /Managed by:/);
  assert.match(renderResourceLinks([{ label: 'Methodology', href: '/m/' }]), /Methodology/);
  assert.match(renderSiteFooter({ orgName: 'ScanGov' }), /<footer class="sg-site-footer">/);
  assert.match(renderCtaBand({ inline: true }), /sg-cta-band--inline/);
  assert.match(renderConnectCallout(), /role="note"/);
  assert.match(renderRelatedCallout([{ label: 'Guide', href: '/g/' }]), /role="note"/);
  assert.match(renderNotFoundBlock(), /We can&#39;t find that page\./);

  const headHtml = renderDocumentHead({
    siteTitle: 'Project ScanGov',
    siteUrl: 'https://scangov.org',
    pageUrl: '/pulse/',
    title: 'Pulse',
  });
  assert.match(headHtml, /<link rel="canonical" href="https:\/\/scangov\.org\/pulse\/">/);
  assert.match(renderRobotsTxt({ url: 'https://scangov.org' }), /Sitemap: https:\/\/scangov\.org\/sitemap\.xml/);
  assert.match(renderSecurityTxt({ url: 'https://scangov.org', orgUrl: 'https://scangov.com' }), /Canonical: https:\/\/scangov\.org\/\.well-known\/security\.txt/);
  assert.match(renderSchemaJsonLd({ title: 'Color contrast', pageUrl: '/contrast/' }), /"@type":"BreadcrumbList"/);
});

test('pre-renders all data-viz packages with native <details> data table twins and zero Bootstrap JS', () => {
  const barHtml = renderBarChart({
    id: 'unit-bar',
    type: 'benchmarkBar',
    title: 'Accessibility scores',
    valueFormat: 'score',
    rows: [{ key: 'tx', label: 'Texas', value: 89, benchmark: 86 }],
  });
  assert.match(barHtml, /<details class="sg-chart-details">/);
  assert.doesNotMatch(barHtml, /data-bs-toggle/);

  assert.equal(densityCurve([50, 60, 70, 80, 90], 100, 20).length, 21);
  const histHtml = renderDistributionChart({
    id: 'unit-hist',
    type: 'histogram',
    title: 'Score histogram',
    points: [55, 72, 84, 91, 96],
  });
  assert.match(histHtml, /class="sg-hist"/);
  assert.match(histHtml, /<details class="sg-chart-details">/);

  const areaHtml = renderDistributionChart({
    id: 'unit-area',
    type: 'area',
    title: 'Score curve',
    points: [55, 72, 84, 91, 96],
    markers: [{ label: 'Avg', value: 80 }],
  });
  assert.match(areaHtml, /class="sg-area-svg"/);

  const yScale = computeYScale([92, 100], { valueFormat: 'percent' });
  assert.equal(yScale.min, 90);
  assert.equal(yScale.max, 100);
  assert.ok(yScale.yRatio(100) > 0 && yScale.yRatio(100) < 0.1, '100% leaves top clearance');
  assert.match(smoothLinePath([[0, 100], [50, 60], [100, 60]], 0.2), /^M0\.0 100\.0 C/);

  const lineHtml = renderLineChart({
    id: 'unit-line',
    title: 'Score trends over the past 3 months',
    hideTitle: true,
    series: [
      { key: 'o', label: 'Overall', color: 'overall', emphasis: true, href: '/profile/example-gov/overview' },
      { key: 'r', label: 'Readability', color: 'readability', href: '/profile/example-gov/details?attr=readability' },
    ],
    points: [
      { timestamp: 1790985600000, o: 91, r: null },
      { timestamp: 1793577600000, o: 95, r: 88 },
      { timestamp: 1796169600000, o: 98, r: 94 },
    ],
  });
  assert.match(lineHtml, /class="sg-chart sg-chart--line"/);
  assert.match(lineHtml, /<figcaption class="sg-visually-hidden"/);
  assert.match(lineHtml, /class="sg-line-dot sg-line-dot--link sg-line-tone--overall/);
  assert.match(lineHtml, /data-href="\/profile\/example-gov\/overview"/);
  assert.match(lineHtml, /data-localdate="1796169600000"/);
  assert.match(lineHtml, /No score/);
  assert.match(lineHtml, /<details class="sg-chart-details">/);
  assert.doesNotMatch(lineHtml, /data-bs-toggle/);

  const pieHtml = renderPieChart({
    id: 'unit-pie',
    title: 'Grade split',
    rows: [
      { label: 'Grade A', value: 60, color: 'success' },
      { label: 'Grade B', value: 40, color: 'warning' },
    ],
  });
  assert.match(pieHtml, /class="sg-pie"/);
  assert.match(pieHtml, /<details class="sg-chart-details">/);

  const stripHtml = renderStripPlot({
    id: 'unit-strip',
    title: 'Agency strip plot',
    points: [{ label: 'agency.gov', value: 94, grade: 'A', href: '/a/' }],
  });
  assert.match(stripHtml, /class="sg-strip-track"/);
  assert.match(renderPassMeter({ passed: 11, total: 12 }), /11 \/ 12/);

  const mapHtml = renderChoroplethMap({
    id: 'unit-map',
    title: 'County map',
    regions: [
      { id: 'c1', name: 'Alpha County', d: 'M0 0 H10 V10 H0 Z', value: 92, grade: 'A' },
      { id: 'c2', name: 'Beta County', d: 'M10 0 H20 V10 H10 Z', partial: true },
    ],
  });
  assert.match(mapHtml, /class="sg-map"/);
  assert.match(mapHtml, /sg-swatch--hatch/);
  assert.match(mapHtml, /<details class="sg-chart-details">/);
});

test('version-locks GitHub screenReader.validatedVersion flag and flags bumped versions as stale', () => {
  const unreviewed = evaluateScreenReaderStatus({
    version: '0.1.0',
    screenReader: { validatedVersion: null, reviewer: '', assistiveTech: '' },
  });
  assert.equal(unreviewed.state, 'unreviewed');

  const validated = evaluateScreenReaderStatus({
    version: '0.1.0',
    screenReader: {
      validatedVersion: '0.1.0',
      reviewedAt: '2027-01-03',
      reviewer: 'Aaron',
      assistiveTech: 'VoiceOver + Safari 18',
    },
  });
  assert.equal(validated.state, 'reviewed');

  const bumped = evaluateScreenReaderStatus({
    version: '0.2.0',
    screenReader: {
      validatedVersion: '0.1.0',
      reviewedAt: '2027-01-03',
      reviewer: 'Aaron',
      assistiveTech: 'VoiceOver + Safari 18',
    },
  });
  assert.equal(bumped.state, 'stale');
});

test('flags automated a11y + ramp-check record as stale when version or source hash changes', () => {
  const record = { version: '0.1.0', sourceHash: 'abc123', status: 'passed', policy: 'wcag22-aa', cellsChecked: 4 };
  assert.equal(evaluateA11yStatus({ version: '0.1.0', sourceHash: 'abc123', verification: record }).state, 'passed');
  assert.equal(evaluateA11yStatus({ version: '0.1.1', sourceHash: 'abc123', verification: record }).state, 'stale');
  assert.equal(evaluateA11yStatus({ version: '0.1.0', sourceHash: 'def456', verification: record }).state, 'stale');
});

test('catalog builder honors CATALOG_PATH_PREFIX for GitHub Pages and PR preview URLs', () => {
  execFileSync(process.execPath, [path.join(REPO_ROOT, 'scripts/build-catalog.mjs')], {
    cwd: REPO_ROOT,
    env: { ...process.env, CATALOG_PATH_PREFIX: '/components/pr-42/' },
  });
  const indexHtml = readFileSync(path.join(REPO_ROOT, 'dist/index.html'), 'utf8');
  assert.match(indexHtml, /href="\/components\/pr-42\/assets\/tokens\.css"/);
  assert.match(indexHtml, /href="\/components\/pr-42\/tokens\/"/);
  assert.match(indexHtml, /href="\/components\/pr-42\/components\/bar-chart\/"/);
  assert.match(indexHtml, /href="\/components\/pr-42\/guides\/install-and-upgrade\/"/);
  assert.ok(existsSync(path.join(REPO_ROOT, 'dist/.nojekyll')));

  // Restore root-relative build for local preview
  execFileSync(process.execPath, [path.join(REPO_ROOT, 'scripts/build-catalog.mjs')], {
    cwd: REPO_ROOT,
  });
});

test('all packages and catalog scripts do not mention disallowed framework', () => {
  const disallowed = new RegExp(`\\b${['re', 'act'].join('')}\\b`, 'i');
  function walk(dir) {
    for (const entry of readdirSync(dir)) {
      const full = path.join(dir, entry);
      if (statSync(full).isDirectory()) walk(full);
      else if (/\.(js|mjs|css|json|njk|html|yml)$/.test(entry)) {
        const text = readFileSync(full, 'utf8');
        assert.equal(disallowed.test(text), false, `Unexpected match in ${path.relative(REPO_ROOT, full)}`);
      }
    }
  }
  walk(path.join(REPO_ROOT, 'packages'));
  walk(path.join(REPO_ROOT, '.github/workflows'));
  assert.equal(disallowed.test(readFileSync(path.join(REPO_ROOT, 'scripts/build-catalog.mjs'), 'utf8')), false);
  assert.equal(disallowed.test(readFileSync(path.join(REPO_ROOT, 'scripts/catalog-guides.mjs'), 'utf8')), false);
});
