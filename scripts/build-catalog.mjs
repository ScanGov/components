#!/usr/bin/env node
// Builds the zero-dependency browsable ScanGov component library into dist/
// for local preview and GitHub Pages deployment, styled on the same Public Sans,
// JetBrains Mono, hero band, .page-section rhythm, quiet 1px borders, and
// sticky navigation patterns used on scangov.com and reports.scangov.com.

import { copyFileSync, cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { CATEGORY_ORDER, loadPackages, REPO_ROOT } from './lib/packages.mjs';
import {
  renderBootstrapGuidePage,
  renderFrameworksGuidePage,
  renderInstallGuidePage,
  renderScreenReaderGuidePage,
  renderTokensPage,
} from './catalog-guides.mjs';
import { renderTokenSwatches } from '../packages/tokens/index.js';
import { renderGradeCardRow } from '../packages/grade-card/index.js';
import { renderBarChart } from '../packages/bar-chart/index.js';
import { renderCalendar } from '../packages/calendar/index.js';
import { renderDocumentHead } from '../packages/document-head/index.js';
import { renderRobotsTxt, renderSecurityTxt, renderSitemapPreview } from '../packages/eleventy-site-files/index.js';
import { renderFilterableList } from '../packages/page-filter/index.js';
import { renderSiteHeader, renderSidenav } from '../packages/nav-menu/index.js';
import { renderSearchForm, renderSiteSearch } from '../packages/site-search/index.js';
import { renderAudioOverview, renderEmbed, renderFigureImage } from '../packages/embed/index.js';
import { renderConfirmDialog, renderMessage, renderScanState } from '../packages/messages/index.js';
import { renderActionButtons } from '../packages/action-buttons/index.js';
import { renderBreadcrumb, renderProfileBreadcrumb } from '../packages/breadcrumbs/index.js';
import { renderFilterPills, renderPagination } from '../packages/pagination/index.js';
import { renderSortableTable } from '../packages/sortable-table/index.js';
import { renderToolForm } from '../packages/tool-form/index.js';
import { renderPageHeader, renderResourceLinks } from '../packages/page-header/index.js';
import {
  renderConnectCallout,
  renderCtaBand,
  renderNotFoundBlock,
  renderRelatedCallout,
  renderSiteFooter,
} from '../packages/site-footer/index.js';
import { renderDistributionChart } from '../packages/distribution-chart/index.js';
import { renderLineChart } from '../packages/line-chart/index.js';
import { renderPieChart } from '../packages/pie-chart/index.js';
import { renderPassMeter, renderStripPlot } from '../packages/strip-plot/index.js';
import { renderChoroplethMap } from '../packages/choropleth-map/index.js';
import { renderSchemaJsonLd } from '../packages/eleventy-layouts/index.js';

const DIST_DIR = path.join(REPO_ROOT, 'dist');
const PATH_PREFIX = (process.env.CATALOG_PATH_PREFIX || '/').replace(/\/?$/, '/');

const DOC_PAGES = [
  { id: 'overview', title: 'Available components', path: '' },
  { id: 'tokens-ref', title: 'Design system tokens', path: 'tokens/' },
  { id: 'install', title: 'Install and upgrade', path: 'guides/install-and-upgrade/' },
  { id: 'bootstrap', title: 'With and without Bootstrap', path: 'guides/bootstrap/' },
  { id: 'frameworks', title: 'Vue, Svelte, Preact, Node', path: 'guides/frameworks/' },
  { id: 'screen-reader', title: 'Screen reader validation', path: 'guides/screen-reader-reviews/' },
];

const SCANGOV_LOGO_SVG = `<svg class="sg-doc-logo" viewBox="0 0 1500 1500" fill="none" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">
  <path fill-rule="evenodd" clip-rule="evenodd" d="M474.266 408.965H1023.61C1054.76 408.965 1080.01 434.207 1080.01 465.345V1040.42C1080.01 1071.56 1054.76 1096.8 1023.61 1096.8H474.266C443.117 1096.8 417.865 1071.56 417.865 1040.42V465.345C417.865 434.207 443.117 408.965 474.266 408.965ZM474.266 442.793C461.806 442.793 451.706 452.89 451.706 465.345V1040.42C451.706 1052.88 461.806 1062.97 474.266 1062.97H1023.61C1036.07 1062.97 1046.17 1052.88 1046.17 1040.42V465.345C1046.17 452.89 1036.07 442.793 1023.61 442.793H474.266Z" fill="currentColor"/>
  <path d="M636.699 440.538H1061.96V1075.38H636.699V440.538Z" fill="currentColor"/>
  <path fill-rule="evenodd" clip-rule="evenodd" d="M290.4 153H1208.6C1239.75 153 1265 178.242 1265 209.38V337.926C1265 369.064 1239.75 394.306 1208.6 394.306H290.4C259.251 394.306 234 369.064 234 337.926V209.38C234 178.242 259.251 153 290.4 153ZM290.4 186.828C277.941 186.828 267.84 196.925 267.84 209.38V337.926C267.84 350.381 277.941 360.478 290.4 360.478H1208.6C1221.06 360.478 1231.16 350.381 1231.16 337.926V209.38C1231.16 196.925 1221.06 186.828 1208.6 186.828H290.4Z" fill="currentColor"/>
  <path d="M636.699 187.956C636.699 184.842 639.224 182.318 642.339 182.318H1225.52C1228.63 182.318 1231.16 184.842 1231.16 187.956V361.606C1231.16 364.72 1228.63 367.244 1225.52 367.244H642.339C639.224 367.244 636.699 364.72 636.699 361.606V187.956Z" fill="currentColor"/>
  <path fill-rule="evenodd" clip-rule="evenodd" d="M290.4 1104.69H1208.6C1239.75 1104.69 1265 1129.94 1265 1161.07V1289.62C1265 1320.76 1239.75 1346 1208.6 1346H290.4C259.251 1346 234 1320.76 234 1289.62V1161.07C234 1129.94 259.251 1104.69 290.4 1104.69ZM290.4 1138.52C277.941 1138.52 267.84 1148.62 267.84 1161.07V1289.62C267.84 1302.08 277.941 1312.17 290.4 1312.17H1208.6C1221.06 1312.17 1231.16 1302.08 1231.16 1289.62V1161.07C1231.16 1148.62 1221.06 1138.52 1208.6 1138.52H290.4Z" fill="currentColor"/>
  <path d="M636.699 1139.65C636.699 1136.54 639.224 1134.01 642.339 1134.01H1225.52C1228.63 1134.01 1231.16 1136.54 1231.16 1139.65V1313.3C1231.16 1316.41 1228.63 1318.94 1225.52 1318.94H642.339C639.224 1318.94 636.699 1316.41 636.699 1313.3V1139.65Z" fill="currentColor"/>
</svg>`;

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function extractTocItems(html) {
  const items = [];
  const re = /<h2\b[^>]*\bid="([^"]+)"[^>]*>([\s\S]*?)<\/h2>/gi;
  let m;
  while ((m = re.exec(html))) {
    const title = m[2].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
    if (title) items.push({ id: m[1], title });
  }
  return items;
}

function buildFixtures() {
  return {
    tokens: [
      {
        id: 'swatches',
        label: 'Status and chart tokens',
        html: renderTokenSwatches(),
      },
    ],
    'grade-card': [
      {
        id: 'scorecard',
        label: 'Scorecard row',
        html: renderGradeCardRow([
          { label: 'Overall', value: 'A', status: 'success', footer: 'Score 94%', href: '#preview-overall' },
          { label: 'Accessibility', value: 'B', status: 'warning', footer: 'Score 82%', href: '#preview-a11y' },
          { label: 'Botability', value: 'A', status: 'success', footer: 'Score 100%', href: '#preview-bot' },
          { label: 'Security', value: 'A', status: 'success', href: '#preview-sec', infoHref: '#preview-sec-std', infoLabel: 'More about Security standards' },
          { label: 'Usability', value: 'F', status: 'danger', footer: 'Score 48%', href: '#preview-use' },
        ]),
      },
      {
        id: 'stats',
        label: 'Compact stat tiles',
        html: renderGradeCardRow([
          { label: 'Listed', value: '4,539', size: 'sm', footer: 'On the list' },
          { label: 'Scanned', value: '4,105', size: 'sm', status: 'success', footer: 'Fully graded' },
          { label: 'Grade A', value: '31%', size: 'sm', footer: '1,273 sites' },
          { label: 'No response', value: '434', size: 'sm', status: 'inaccessible', footer: 'Blocked or down' },
        ]),
      },
    ],
    'bar-chart': [
      {
        id: 'failures',
        label: 'Horizontal bars',
        html: renderBarChart({
          id: 'demo-top-failures',
          type: 'bar',
          headingLevel: 3,
          indicator: 'accessibility',
          title: 'Top accessibility issues across county homepages',
          subtitle: '2,345 responding U.S. county sites, failing share',
          valueFormat: 'percent',
          labelHeader: 'Check',
          valueHeader: 'Failing sites',
          rows: [
            { key: 'contrast', label: 'Low text contrast', href: '#std-contrast', value: 41, srText: '961 of 2,345 sites' },
            { key: 'link-name', label: 'Links without descriptive text', href: '#std-links', value: 29, srText: '680 of 2,345 sites' },
            { key: 'label', label: 'Form inputs missing a label', href: '#std-forms', value: 22, srText: '516 of 2,345 sites' },
            { key: 'heading-order', label: 'Skipped heading levels', href: '#std-headings', value: 18, srText: '422 of 2,345 sites' },
          ],
        }),
      },
      {
        id: 'benchmark',
        label: 'Benchmark bars',
        html: renderBarChart({
          id: 'demo-benchmark',
          type: 'benchmarkBar',
          headingLevel: 3,
          title: 'Texas county averages compared with U.S. counties',
          subtitle: '218 responding Texas county sites, score 0 to 100',
          valueFormat: 'score',
          seriesLabel: 'Texas average',
          benchmarkLabel: 'U.S. average',
          rows: [
            { key: 'a11y', label: 'Accessibility', value: 89, benchmark: 86 },
            { key: 'bot', label: 'Botability', value: 84, benchmark: 88 },
            { key: 'sec', label: 'Security', value: 62, benchmark: 69 },
            { key: 'use', label: 'Usability', value: 74, benchmark: 78 },
          ],
        }),
      },
      {
        id: 'stacked',
        label: 'Stacked grade bars',
        html: renderBarChart({
          id: 'demo-stacked',
          type: 'stackedBar',
          headingLevel: 3,
          title: 'Overall grade split by group',
          subtitle: 'Share of fully scanned sites in each grade range',
          unit: 'sites',
          series: [
            { key: 'a', short: 'A', label: 'Grade A (90 to 100)', color: 'success' },
            { key: 'bc', short: 'B-C', label: 'Grade B to C (70 to 89)', color: 'warning' },
            { key: 'df', short: 'D-F', label: 'Grade D to F (below 70)', color: 'danger' },
          ],
          rows: [
            {
              key: 'states',
              label: 'States',
              segments: [
                { key: 'a', share: 0.52, value: 26 },
                { key: 'bc', share: 0.40, value: 20 },
                { key: 'df', share: 0.08, value: 4 },
              ],
            },
            {
              key: 'counties',
              label: 'Counties',
              segments: [
                { key: 'a', share: 0.27, value: 633 },
                { key: 'bc', share: 0.56, value: 1313 },
                { key: 'df', share: 0.17, value: 399 },
              ],
            },
          ],
        }),
      },
    ],
    calendar: [
      {
        id: 'schedule',
        label: 'Interactive list and month views',
        html: renderCalendar(
          [
            {
              id: '101',
              title: 'Quarterly accessibility standards review',
              start: '2026-12-08T10:00',
              end: '2026-12-08T11:30',
              category: 'standards',
              location: 'Conference room B and video stream',
              links: [{ href: '#agenda-101', text: 'Read meeting agenda' }],
            },
            {
              id: '102',
              title: 'County clerk document publishing clinic',
              start: '2026-12-16T14:00',
              end: '2026-12-16T15:00',
              category: 'training',
              location: 'Online workshop',
            },
            {
              id: '103',
              title: 'Annual security disclosure policy renewal',
              start: '2026-12-28',
              allDay: true,
              category: 'standards',
              location: 'All ScanGov properties',
            },
          ],
          {
            headingLevel: 3,
            remember: false,
            categories: {
              standards: 'Standards',
              training: 'Workshops',
            },
          }
        ),
      },
    ],
    'document-head': [
      {
        id: 'head-output',
        label: 'Generated <head> tags',
        html: `<div class="sg-doc-head-preview">`
          + `<p class="sg-doc-note">Emitted directly inside <code>&lt;head&gt;</code> on the server or at build time so crawlers, link previews, and the initial theme paint need no client element.</p>`
          + `<pre class="sg-doc-code" tabindex="0"><code>${esc(renderDocumentHead({
            siteTitle: 'Project ScanGov',
            siteUrl: 'https://scangov.org',
            pageUrl: '/rankings/counties/',
            title: 'County rankings',
            description: 'Accessibility, security, botability, and usability scores across U.S. county sites.',
          }))}</code></pre>`
          + `</div>`,
      },
    ],
    'eleventy-site-files': [
      {
        id: 'sitemap-preview',
        label: 'Rendered sitemap.xml',
        html: `<pre class="sg-doc-code" tabindex="0"><code>${esc(renderSitemapPreview({
          url: 'https://scangov.org',
          entries: [
            { url: '/', lastmod: '2026-12-27T00:00:00.000Z' },
            { url: '/rankings/counties/', lastmod: '2026-12-27T00:00:00.000Z' },
            { url: '/pulse/', lastmod: '2026-12-27T00:00:00.000Z' },
          ],
        }))}</code></pre>`,
      },
      {
        id: 'robots-security-preview',
        label: 'Rendered robots.txt and security.txt',
        html: `<pre class="sg-doc-code" tabindex="0"><code>${esc(
          `# /robots.txt\n${renderRobotsTxt({ url: 'https://scangov.org' })}\n# /.well-known/security.txt\n${renderSecurityTxt({ url: 'https://scangov.org', orgUrl: 'https://scangov.com' })}`
        )}</code></pre>`,
      },
    ],
    'eleventy-layouts': [
      {
        id: 'jsonld-preview',
        label: 'Rendered Schema.org JSON-LD',
        html: `<pre class="sg-doc-code" tabindex="0"><code>${esc(renderSchemaJsonLd({
          siteTitle: 'ScanGov Standards',
          siteUrl: 'https://standards.scangov.org',
          pageUrl: '/accessibility/color-contrast/',
          title: 'Color contrast',
          description: 'Keep body text contrast at 4.5 to 1 or higher across dark and light themes.',
        }))}</code></pre>`,
      },
    ],
    'page-filter': [
      {
        id: 'standards-filter',
        label: 'Collapsible sections filter',
        html: renderFilterableList({
          label: 'Filter standards',
          min: 4,
          placeholder: 'Try contrast, robots, or headings',
          groups: [
            {
              title: 'Accessibility checks',
              open: true,
              items: [
                { label: 'Color contrast', href: '#std-contrast', meta: 'WCAG 1.4.3' },
                { label: 'Descriptive link text', href: '#std-links', meta: 'WCAG 2.4.4' },
                { label: 'Ordered page headings', href: '#std-headings', meta: 'WCAG 1.3.1' },
              ],
            },
            {
              title: 'Botability and security checks',
              open: true,
              items: [
                { label: 'Valid robots.txt file', href: '#std-robots', meta: 'RFC 9309' },
                { label: 'XML sitemap listed', href: '#std-sitemap', meta: 'sitemaps.org' },
                { label: 'Security disclosure policy', href: '#std-security-txt', meta: 'RFC 9116' },
              ],
            },
          ],
        }),
      },
    ],
    'nav-menu': [
      {
        id: 'site-header',
        label: 'Site header and property tabs',
        html: renderSiteHeader({
          siteTitle: 'Project ScanGov',
          siteUrl: 'https://scangov.org',
          brandHref: '#brand-home',
          pageUrl: '/rankings/counties/',
          sitesLabel: 'Preview ScanGov properties',
          mainLabel: 'Preview primary navigation',
          menuName: 'preview-site-nav',
          nav: [
            { title: 'Pulse', url: '/pulse/' },
            {
              title: 'Rankings',
              items: [
                { title: 'States', url: '/rankings/states/' },
                { title: 'Counties', url: '/rankings/counties/' },
                { title: 'Cities', url: '/rankings/cities/' },
              ],
            },
            { title: 'Methodology', url: '/methodology/' },
          ],
        }),
      },
      {
        id: 'sidenav',
        label: 'Sidenav',
        html: renderSidenav([
          {
            title: 'Audit indicators',
            items: [
              { title: 'Accessibility', url: '/standards/accessibility/' },
              { title: 'Botability', url: '/standards/botability/' },
              { title: 'Security', url: '/standards/security/' },
            ],
          },
          { title: 'Scoring guide', url: '/standards/scoring/' },
        ], { currentUrl: '/standards/accessibility/', ariaLabel: 'Preview standards sections' }),
      },
    ],
    'site-search': [
      {
        id: 'live-index',
        label: 'Instant client index search',
        html: renderSiteSearch({
          id: 'preview-search-q',
          ariaLabel: 'Instant standards search',
          syncUrl: false,
          placeholder: 'Try contrast, sitemap, or security',
          value: 'contrast',
          pages: [
            {
              title: 'Color contrast standard',
              url: '#res-contrast',
              text: 'Keep normal body text contrast at 4.5 to 1 or higher and large headings or graphical marks at 3 to 1 or higher across dark and light modes.',
            },
            {
              title: 'XML sitemap standard',
              url: '#res-sitemap',
              text: 'Publish an up-to-date sitemap.xml referenced from robots.txt so crawlers and public audit tools can discover every public service page.',
            },
            {
              title: 'Reflow at 320 CSS pixels',
              url: '#res-reflow',
              text: 'Pages reflow into a single column at 320px width without horizontal scrolling or clipped text contrast.',
            },
          ],
        }),
      },
      {
        id: 'form-only',
        label: 'Zero-JS GET search form',
        html: renderSearchForm({
          id: 'preview-plain-q',
          ariaLabel: 'Directory GET search',
          action: '#search-endpoint',
          placeholder: 'Search county or domain',
        }),
      },
    ],
    embed: [
      {
        id: 'click-to-load',
        label: 'Privacy-safe video embed',
        html: renderEmbed({
          src: 'https://www.youtube-nocookie.com/embed/M7lc1UVf-VE',
          href: 'https://www.youtube.com/watch?v=M7lc1UVf-VE',
          kind: 'video',
          title: 'How ScanGov grades public digital services',
        }),
      },
      {
        id: 'audio-transcript',
        label: 'Native audio and transcript',
        html: renderAudioOverview({
          heading: 'Listen',
          headingLevel: 3,
          description: 'A short audio summary of county accessibility findings with an expandable text transcript.',
          src: 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=',
          mimeType: 'audio/wav',
          transcript: [
            'Across 2,345 responding U.S. county sites, low text contrast and unlabeled form controls account for more than half of all automated accessibility issues.',
            'Fixing shared header, navigation, and form templates resolves those issues across hundreds of pages in one deployment.',
          ],
        }),
      },
      {
        id: 'captioned-figure',
        label: 'Captioned figure image',
        html: renderFigureImage({
          src: 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="640" height="240" viewBox="0 0 640 240"><rect width="640" height="240" fill="#141525"/><rect x="36" y="44" width="180" height="152" rx="8" fill="#98ba2e"/><rect x="236" y="44" width="180" height="152" rx="8" fill="#face00"/><rect x="436" y="44" width="168" height="152" rx="8" fill="#ff8595"/></svg>'),
          alt: 'Three status cards illustrating Grade A green, Grade B yellow, and Grade F red fills',
          width: '640',
          height: '240',
          caption: 'Status card palette tokens verified for 4.5 to 1 text contrast.',
          captionHref: '#tokens-ref',
        }),
      },
    ],
    messages: [
      {
        id: 'status-alerts',
        label: 'Catalog alerts and progress',
        html: renderMessage('goodBot.scan.done', { domain: 'traviscountytx.gov' }, { staticPreview: true })
          + renderMessage('scan.redirect.notice', { domain: 'co.travis.tx.us' }, { staticPreview: true })
          + renderMessage('scan.site.busy', {}, { staticPreview: true })
          + renderMessage('scan.site.failed', { domain: 'example.gov', slug: 'example-gov' }, { staticPreview: true }),
      },
      {
        id: 'scan-state-and-dialog',
        label: 'Scan state and confirm dialog',
        html: renderScanState({
          kind: 'partial',
          heading: 'Partial scan completed',
          headingLevel: 3,
          bodyText: 'The homepage responded, while subpages blocked automated requests after five pages.',
        })
          + `<div style="margin-top:1rem;">`
          + `<button type="button" class="sg-dialog-btn" data-confirm-open="demo-remove-dialog">Open remove-site confirmation dialog</button>`
          + renderConfirmDialog({
              id: 'demo-remove-dialog',
              key: 'site.remove.confirm',
              vars: { domain: 'traviscountytx.gov' },
              headingLevel: 3,
            })
          + `</div>`,
      },
    ],
    'action-buttons': [
      {
        id: 'document-toolbar',
        label: 'Document export and clipboard bar',
        html: renderActionButtons({
          contentSelector: '#demo-exportable-doc',
          filename: 'accessibility-statement',
          editHref: '#edit-statement',
          resetHref: '#reset-statement',
          menuGroupName: 'preview-actions-menu',
        })
          + `<div id="demo-exportable-doc" style="margin-top:1rem;">`
          + `<h3 style="margin:0 0 0.5rem;font-size:1.15rem;">Sample accessibility statement</h3>`
          + `<p style="margin:0;">We test every release against WCAG 2.2 Level AA and welcome feedback from people using assistive technology.</p>`
          + `</div>`,
      },
    ],
    breadcrumbs: [
      {
        id: 'hierarchy',
        label: 'Hierarchy breadcrumb',
        html: renderBreadcrumb([
          { label: 'Rankings', href: '#rankings' },
          { label: 'Counties', href: '#counties' },
          { label: 'Texas', current: true },
        ], { ariaLabel: 'Sample hierarchy breadcrumb' }),
      },
      {
        id: 'profile',
        label: 'Organization and domain profile trail',
        html: renderProfileBreadcrumb({
          orgName: 'Travis County',
          orgHref: '#org-travis',
          domain: 'traviscountytx.gov',
          domainHref: '#domain-travis',
          ariaLabel: 'Sample profile breadcrumb',
        }),
      },
    ],
    pagination: [
      {
        id: 'windowed-pages',
        label: 'Windowed rankings pagination',
        html: renderPagination({
          currentPage: 5,
          totalPages: 29,
          basePath: '#counties-page-',
          ariaLabel: 'Sample rankings pages',
        }),
      },
      {
        id: 'filter-pills',
        label: 'Topic filter pills and tabs',
        html: renderFilterPills([
          { label: 'All checks', count: 58, href: '#all', active: true },
          { label: 'Accessibility', count: 22, href: '#a11y' },
          { label: 'Security', count: 14, href: '#sec' },
          { label: 'Botability', count: 12, href: '#bot' },
        ], { variant: 'pills', ariaLabel: 'Sample topic pills' }),
      },
    ],
    'sortable-table': [
      {
        id: 'standards-grid',
        label: 'Sortable table with WCAG cells',
        html: renderSortableTable({
          caption: 'Sample accessibility checks and failing share',
          regionLabel: 'Sample accessibility checks table',
          columns: [
            { key: 'check', label: 'Check' },
            { key: 'wcag', label: 'WCAG 2.2 criterion' },
            { key: 'failing', label: 'Failing sites', numeric: true, defaultSort: 'descending' },
          ],
          rows: [
            {
              check: { text: 'Color contrast', href: '#check-contrast' },
              wcag: { wcag: { level: 'AA', criteria: [{ id: 'contrast-minimum', num: '1.4.3', name: 'Contrast (Minimum)' }] } },
              failing: { text: '961 (41%)', sortValue: 961 },
            },
            {
              check: { text: 'Reflow at 320px', href: '#check-reflow' },
              wcag: { wcag: { level: 'AA', criteria: [{ id: 'reflow', num: '1.4.10', name: 'Reflow' }] } },
              failing: { text: '312 (13%)', sortValue: 312 },
            },
            {
              check: { text: 'Sitemap in robots.txt', href: '#check-sitemap' },
              wcag: { wcag: null },
              failing: { text: '680 (29%)', sortValue: 680 },
            },
          ],
        }),
      },
    ],
    'tool-form': [
      {
        id: 'bot-scanner',
        label: 'Domain diagnostic form',
        html: renderToolForm({
          id: 'preview-bot-form',
          fieldName: 'site',
          fieldId: 'preview-bot-site',
          label: 'Domain',
          placeholder: 'traviscountytx.gov',
          helpText: 'Enter a public domain to check robots.txt and automated crawler access.',
          submitLabel: 'Check bot access',
          submitId: 'preview-bot-submit',
          resetId: 'preview-bot-reset',
        }),
      },
    ],
    'page-header': [
      {
        id: 'profile-hero',
        label: 'Domain profile hero and metadata',
        html: renderPageHeader({
          title: 'Travis County, Texas',
          headingLevel: 3,
          description: 'Public audit results for traviscountytx.gov across accessibility, botability, security, and usability.',
          tags: [
            { label: 'Texas counties', href: '#tx-counties' },
            { label: 'Grade A', href: '#grade-a' },
          ],
          details: {
            managedBy: 'Travis County',
            managedByHref: '#org-travis',
            status: '200 OK',
            statusHref: '#status-200',
            pagesText: '1 (homepage only)',
            upsellHref: 'https://scangov.com/plans',
            lastScan: 'December 27, 2026',
          },
        })
          + renderResourceLinks([
            { label: 'County rankings methodology', href: '#methodology', note: 'How scores weight each indicator' },
            { label: 'Download raw audit CSV', href: '#csv', note: 'Updated daily' },
          ], { heading: 'Related data and documentation', headingLevel: 3 }),
      },
    ],
    'site-footer': [
      {
        id: 'footer-columns',
        label: 'Multi-column site footer',
        html: renderSiteFooter({
          orgName: 'ScanGov',
          orgUrl: 'https://scangov.com',
          columns: [
            {
              heading: 'Platform',
              items: [
                { title: 'Plans and pricing', url: 'https://scangov.com/plans/' },
                { title: 'Schedule a demo', url: 'https://scangov.com/demo/' },
              ],
            },
            {
              heading: 'Public data',
              items: [
                { title: 'Project ScanGov', url: 'https://scangov.org' },
                { title: 'ScanGov Standards', url: 'https://standards.scangov.org' },
              ],
            },
            {
              heading: 'Resources',
              items: [
                { title: 'Documentation', url: 'https://docs.scangov.org' },
                { title: 'GitHub', url: 'https://github.com/ScanGov' },
              ],
            },
          ],
        }),
      },
      {
        id: 'callouts-and-cta',
        label: 'CTA band, callouts, and 404 helper',
        html: `<div style="display:grid;gap:1.25rem;">`
          + renderCtaBand({ inline: true, ariaLabel: 'Preview get started actions' })
          + renderConnectCallout({ headingLevel: 3, ariaLabel: 'Preview social links' })
          + renderRelatedCallout([
              { label: 'WCAG 2.2 AA checklist', href: '#wcag-guide', summary: 'Required checks for public digital services' },
            ], { headingLevel: 3 })
          + renderNotFoundBlock()
          + `</div>`,
      },
    ],
    'distribution-chart': [
      {
        id: 'histogram',
        label: '10-point score histogram',
        html: renderDistributionChart({
          id: 'demo-score-hist',
          type: 'histogram',
          headingLevel: 3,
          title: 'Overall score distribution across U.S. county sites',
          subtitle: '2,345 responding county homepages, grouped in 10-point bins',
          unit: 'sites',
          bins: [
            { from: 0, to: 9, count: 8 },
            { from: 10, to: 19, count: 14 },
            { from: 20, to: 29, count: 29 },
            { from: 30, to: 39, count: 64 },
            { from: 40, to: 49, count: 118 },
            { from: 50, to: 59, count: 166 },
            { from: 60, to: 69, count: 312 },
            { from: 70, to: 79, count: 528 },
            { from: 80, to: 89, count: 473 },
            { from: 90, to: 100, count: 633 },
          ],
        }),
      },
      {
        id: 'kde-area',
        label: 'Smoothed KDE area curve',
        html: renderDistributionChart({
          id: 'demo-score-area',
          type: 'area',
          headingLevel: 3,
          indicator: 'accessibility',
          title: 'Smoothed accessibility score curve',
          subtitle: '36 sample county sites with state and U.S. average markers',
          points: [
            44, 52, 58, 61, 64, 67, 70, 72, 73, 75, 76, 77,
            78, 79, 80, 81, 82, 83, 84, 85, 86, 86, 87, 88,
            89, 90, 91, 92, 92, 93, 94, 95, 96, 97, 98, 100,
          ],
          markers: [
            { label: 'State avg', value: 84 },
            { label: 'U.S. avg', value: 79 },
          ],
        }),
      },
    ],
    'line-chart': [
      {
        id: 'pulse-multi-series',
        label: 'Multi-indicator score trend (Pulse)',
        html: renderLineChart({
          id: 'demo-pulse-trends',
          headingLevel: 3,
          title: 'Score trends over the past 3 months',
          subtitle: 'Overall and five audit indicators across monthly and on-demand scans',
          valueFormat: 'percent',
          series: [
            { key: 'o', label: 'Overall', color: 'overall', emphasis: true, href: '#trend-overall' },
            { key: 'a', label: 'Accessibility', color: 'accessibility', href: '#trend-accessibility' },
            { key: 'b', label: 'Botability', color: 'botability', href: '#trend-botability' },
            { key: 's', label: 'Security', color: 'security', href: '#trend-security' },
            { key: 'u', label: 'Usability', color: 'usability', href: '#trend-usability' },
            { key: 'r', label: 'Readability', color: 'readability', href: '#trend-readability' },
          ],
          points: [
            { label: '10/2/26', tableLabel: '2026-10-02', o: 84, a: 86, b: 92, s: 75, u: 83, r: null },
            { label: '10/19/26', tableLabel: '2026-10-19', o: 88, a: 91, b: 92, s: 83, u: 86, r: 81 },
            { label: '11/5/26', tableLabel: '2026-11-05', o: 91, a: 95, b: 100, s: 83, u: 88, r: 86 },
            { label: '11/28/26', tableLabel: '2026-11-28', o: 94, a: 95, b: 100, s: 92, u: 91, r: 90 },
            { label: '12/29/26', tableLabel: '2026-12-29', o: 96, a: 100, b: 100, s: 92, u: 95, r: 94 },
          ],
        }),
      },
      {
        id: 'single-indicator-trend',
        label: 'Single-indicator trend',
        html: renderLineChart({
          id: 'demo-a11y-trend',
          headingLevel: 3,
          title: 'Accessibility score over the past 3 months',
          subtitle: 'Single-series indicator view (legend omitted automatically)',
          valueFormat: 'percent',
          yScaleValues: [75, 100],
          series: [
            { key: 'a', label: 'Accessibility', color: 'accessibility', href: '#trend-a11y-details' },
          ],
          points: [
            { label: '10/2/26', tableLabel: '2026-10-02', a: 86 },
            { label: '10/19/26', tableLabel: '2026-10-19', a: 91 },
            { label: '11/5/26', tableLabel: '2026-11-05', a: 95 },
            { label: '11/28/26', tableLabel: '2026-11-28', a: 95 },
            { label: '12/29/26', tableLabel: '2026-12-29', a: 100 },
          ],
        }),
      },
    ],
    'pie-chart': [
      {
        id: 'grade-bands',
        label: 'Status grade split',
        html: renderPieChart({
          id: 'demo-grade-pie',
          headingLevel: 3,
          title: 'Responding county sites by overall grade',
          subtitle: '2,345 fully scanned county sites',
          labelHeader: 'Grade band',
          valueHeader: 'Sites',
          rows: [
            { label: 'Grade A (90 to 100)', value: 633, color: 'success', href: '#grade-a' },
            { label: 'Grade B to C (70 to 89)', value: 1313, color: 'warning', href: '#grade-bc' },
            { label: 'Grade D to F (below 70)', value: 399, color: 'danger', href: '#grade-df' },
          ],
        }),
      },
      {
        id: 'domain-endings',
        label: 'Single-hue oklab slices',
        html: renderPieChart({
          id: 'demo-tld-pie',
          headingLevel: 3,
          title: 'County sites by top-level domain',
          subtitle: '2,345 responding county sites',
          labelHeader: 'Domain ending',
          valueHeader: 'Sites',
          rows: [
            { label: '.gov', value: 1196 },
            { label: '.org', value: 562 },
            { label: '.us', value: 351 },
            { label: '.com and .net', value: 236 },
          ],
        }),
      },
    ],
    'strip-plot': [
      {
        id: 'state-dots',
        label: '0-to-100 site strip plot',
        html: renderStripPlot({
          id: 'demo-delaware-strip',
          headingLevel: 3,
          title: 'State agency and county scores',
          subtitle: '12 scanned digital properties, score 0 to 100',
          showGradeColumn: true,
          markers: [
            { label: 'Group avg', value: 84 },
            { label: 'U.S. avg', value: 78 },
          ],
          points: [
            { label: 'traviscountytx.gov', value: 96, grade: 'A', href: '#site-travis' },
            { label: 'bexar.org', value: 92, grade: 'A', href: '#site-bexar' },
            { label: 'dallascounty.org', value: 88, grade: 'B', href: '#site-dallas' },
            { label: 'tarrantcountytx.gov', value: 86, grade: 'B', href: '#site-tarrant' },
            { label: 'harriscountytx.gov', value: 84, grade: 'B', href: '#site-harris' },
            { label: 'elpasotexas.gov', value: 91, grade: 'A', href: '#site-elpaso' },
            { label: 'collincountytx.gov', value: 81, grade: 'B', href: '#site-collin' },
            { label: 'dentoncounty.gov', value: 77, grade: 'C', href: '#site-denton' },
            { label: 'fortbendcountytx.gov', value: 74, grade: 'C', href: '#site-fortbend' },
            { label: 'hidalgoelections.gov', value: 68, grade: 'D', href: '#site-hidalgo' },
            { label: 'nuecesco.com', value: 63, grade: 'D', href: '#site-nueces' },
            { label: 'lubbockcounty.gov', value: 54, grade: 'F', href: '#site-lubbock' },
          ],
        }),
      },
      {
        id: 'pass-meters',
        label: 'Topic pass-count meters',
        html: `<div style="display:flex;flex-wrap:wrap;gap:1.5rem;align-items:center;">`
          + `<div><strong>Accessibility:</strong> ${renderPassMeter({ passed: 21, total: 22 })}</div>`
          + `<div><strong>Botability:</strong> ${renderPassMeter({ passed: 9, total: 12 })}</div>`
          + `<div><strong>Security:</strong> ${renderPassMeter({ passed: 5, total: 12 })}</div>`
          + `</div>`,
      },
    ],
    'choropleth-map': [
      {
        id: 'grade-map',
        label: 'Categorical grade map with partial hatch',
        html: renderChoroplethMap({
          id: 'demo-county-grade-map',
          headingLevel: 3,
          scale: 'grade',
          title: 'Regional county audit grades',
          subtitle: 'Six sample counties showing Grade A, B-C, D-F, and partial scan hatching',
          viewBox: '0 0 360 210',
          outline: 'M12 14 H348 V196 H12 Z',
          regions: [
            { id: 'nw', name: 'Northridge County', d: 'M12 14 H124 V105 H12 Z', value: 95, grade: 'A', href: '#county-nw' },
            { id: 'nc', name: 'Clearwater County', d: 'M124 14 H236 V105 H124 Z', value: 84, grade: 'B', href: '#county-nc' },
            { id: 'ne', name: 'Pinehurst County', d: 'M236 14 H348 V105 H236 Z', partial: true, href: '#county-ne' },
            { id: 'sw', name: 'Redwood County', d: 'M12 105 H124 V196 H12 Z', value: 91, grade: 'A', href: '#county-sw' },
            { id: 'sc', name: 'Mesquite County', d: 'M124 105 H236 V196 H124 Z', value: 76, grade: 'C', href: '#county-sc' },
            { id: 'se', name: 'Bayview County', d: 'M236 105 H348 V196 H236 Z', value: 58, grade: 'F', href: '#county-se' },
          ],
          dots: [
            { label: 'Northridge Seat', cx: 68, cy: 58, value: 97, status: 'success' },
            { label: 'Mesquite Seat', cx: 180, cy: 150, value: 78, status: 'warning' },
          ],
        }),
      },
      {
        id: 'sequential-map',
        label: 'Sequential oklab score ramp',
        html: renderChoroplethMap({
          id: 'demo-county-seq-map',
          headingLevel: 3,
          scale: 'sequential',
          title: 'Average accessibility score by district',
          subtitle: 'Continuous oklab blue ramp from 55 to 96',
          viewBox: '0 0 360 210',
          min: 55,
          max: 96,
          regions: [
            { id: 'd1', name: 'District 1', d: 'M12 14 H124 V105 H12 Z', value: 96, href: '#dist-1' },
            { id: 'd2', name: 'District 2', d: 'M124 14 H236 V105 H124 Z', value: 84, href: '#dist-2' },
            { id: 'd3', name: 'District 3', d: 'M236 14 H348 V105 H236 Z', value: 71, href: '#dist-3' },
            { id: 'd4', name: 'District 4', d: 'M12 105 H124 V196 H12 Z', value: 90, href: '#dist-4' },
            { id: 'd5', name: 'District 5', d: 'M124 105 H236 V196 H124 Z', value: 78, href: '#dist-5' },
            { id: 'd6', name: 'District 6', d: 'M236 105 H348 V196 H236 Z', value: 55, href: '#dist-6' },
          ],
        }),
      },
    ],
  };
}

const CATALOG_CSS = `/* ScanGov component catalog — aligned with Luke's scangov.com and reports.scangov.com design system */

@font-face {
  font-family: "Public Sans";
  src: url("./fonts/public-sans/ttf/PublicSans-Light.ttf") format("truetype");
  font-weight: 300;
  font-style: normal;
  font-display: swap;
}

@font-face {
  font-family: "Public Sans";
  src: url("./fonts/public-sans/ttf/PublicSans-Regular.ttf") format("truetype");
  font-weight: 400;
  font-style: normal;
  font-display: swap;
}

@font-face {
  font-family: "Public Sans";
  src: url("./fonts/public-sans/ttf/PublicSans-Bold.ttf") format("truetype");
  font-weight: 700;
  font-style: normal;
  font-display: swap;
}

@font-face {
  font-family: "Public Sans";
  src: url("./fonts/public-sans/ttf/PublicSans-ExtraBold.ttf") format("truetype");
  font-weight: 800;
  font-style: normal;
  font-display: swap;
}

@font-face {
  font-family: "Public Sans Regular";
  src: url("./fonts/public-sans/ttf/PublicSans-Regular.ttf") format("truetype");
  font-display: swap;
}

@font-face {
  font-family: "Public Sans Bold";
  src: url("./fonts/public-sans/ttf/PublicSans-Bold.ttf") format("truetype");
  font-display: swap;
}

@font-face {
  font-family: "JetBrains Mono";
  src: local("JetBrains Mono"), url("./fonts/jetbrains-mono/JetBrainsMono-Regular.ttf") format("truetype");
  font-weight: 400;
  font-style: normal;
  font-display: swap;
}

@font-face {
  font-family: "JetBrains Mono";
  src: url("./fonts/jetbrains-mono/JetBrainsMono-Medium.ttf") format("truetype");
  font-weight: 500;
  font-style: normal;
  font-display: swap;
}

@font-face {
  font-family: "JetBrains Mono";
  src: url("./fonts/jetbrains-mono/JetBrainsMono-ExtraBold.ttf") format("truetype");
  font-weight: 800;
  font-style: normal;
  font-display: swap;
}

@font-face {
  font-family: "JetBrains Mono Regular";
  src: local("JetBrains Mono"), url("./fonts/jetbrains-mono/JetBrainsMono-Regular.ttf") format("truetype");
  font-display: swap;
}

*,
*::before,
*::after {
  box-sizing: border-box;
}

html {
  font-size: 100%;
  scroll-padding-top: 1.5rem;
}

body {
  margin: 0;
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  background: var(--sg-bg);
  color: var(--sg-text);
  font-family: var(--sg-font-sans);
  font-size: 1rem;
  line-height: 1.6;
  /* 2%, not more: the dark link color keeps 7:1 on it (WCAG 1.4.6). */
  --sg-doc-panel-bg: color-mix(in srgb, var(--sg-text) 2%, var(--sg-bg));
}

a {
  color: var(--sg-link);
  text-decoration: underline;
  text-underline-offset: 0.18em;
}

a:hover {
  text-decoration: none;
}

:focus-visible {
  outline: 3px solid var(--sg-focus-ring);
  outline-offset: 2px;
  border-radius: 2px;
}

code,
pre {
  font-family: var(--sg-font-mono);
}

code {
  font-size: 0.875em;
}

:not(pre) > code {
  background: var(--sg-doc-panel-bg);
  border: 1px solid var(--sg-border);
  border-radius: 0.25rem;
  padding: 0.12em 0.38em;
  color: inherit;
}

.sg-doc-container {
  width: 100%;
  max-width: 84rem;
  margin: 0 auto;
  padding: 0 2rem;
}

@media (max-width: 48rem) {
  .sg-doc-container {
    padding: 0 1.25rem;
  }
}

/* Cross-property top strip (matches nav.html on scangov.com and reports.scangov.com) */
.sg-doc-sitesbar {
  border-bottom: 1px solid var(--sg-border);
  padding-top: 0.35rem;
}

.sg-doc-sitesbar__inner {
  max-width: 84rem;
  margin: 0 auto;
  padding: 0 2rem;
  display: flex;
  justify-content: flex-end;
}

.sg-doc-sitetabs {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  list-style: none;
  margin: 0;
  padding: 0;
  font-size: 0.8125rem;
}

.sg-doc-sitetabs a {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.25rem 0.7rem;
  border: 1px solid var(--sg-border);
  border-bottom: 0;
  border-radius: var(--sg-radius) var(--sg-radius) 0 0;
  color: var(--sg-text);
  text-decoration: none;
  transition: background-color 0.2s ease, color 0.2s ease, border-color 0.2s ease;
}

.sg-doc-sitetabs a:hover {
  background: var(--sg-primary);
  border-color: var(--sg-primary);
  color: var(--sg-primary-text);
}

.sg-doc-sitetabs a.is-current {
  background: var(--sg-primary);
  border-color: var(--sg-primary);
  color: var(--sg-primary-text);
  font-weight: 700;
}

[data-sg-theme="light"] .sg-doc-sitetabs a.is-current {
  background: var(--sg-text);
  border-color: var(--sg-text);
  color: var(--sg-bg);
}

@media (max-width: 52rem) {
  .sg-doc-sitesbar {
    display: none;
  }
}

/* Main navbar */
.sg-doc-topnav {
  border-bottom: 1px solid var(--sg-border);
  background: var(--sg-bg);
}

.sg-doc-topnav__inner {
  max-width: 84rem;
  margin: 0 auto;
  padding: 0.95rem 2rem;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 1rem 1.5rem;
}

@media (max-width: 48rem) {
  .sg-doc-topnav__inner {
    padding: 0.85rem 1.25rem;
  }
}

.sg-doc-brand {
  display: inline-flex;
  align-items: center;
  gap: 0.65rem;
  color: var(--sg-text);
  font-weight: 700;
  font-size: 1.1875rem;
  letter-spacing: -0.01em;
  text-decoration: none;
}

.sg-doc-logo {
  width: 1.85rem;
  height: 1.85rem;
  flex: none;
}

.sg-doc-navlinks {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.35rem 1.15rem;
  list-style: none;
  margin: 0;
  padding: 0;
  font-size: 0.9375rem;
}

.sg-doc-navlinks a {
  color: var(--sg-text);
  text-decoration: none;
  padding: 0.3rem 0.15rem;
}

.sg-doc-navlinks a:hover {
  color: var(--sg-link);
}

/* Full-width hero / jumbotron band above the columns (matches report.html and jumbotron-default.html) */
.sg-doc-hero {
  padding: 3rem 0 2.25rem;
  margin-bottom: 2.75rem;
  border-bottom: 1px solid var(--sg-border);
}

@media (max-width: 48rem) {
  .sg-doc-hero {
    padding: 2rem 0 1.75rem;
    margin-bottom: 2rem;
  }
}

.sg-doc-breadcrumb {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
  list-style: none;
  margin: 0 0 0.9rem;
  padding: 0;
  font-family: var(--sg-font-mono);
  font-size: 0.85rem;
  color: var(--sg-text-muted);
}

.sg-doc-breadcrumb a {
  text-decoration: none;
}

.sg-doc-breadcrumb a:hover {
  text-decoration: underline;
}

.sg-doc-breadcrumb li + li::before {
  content: "/";
  margin-right: 0.45rem;
  color: var(--sg-text-muted);
}

.sg-doc-hero h1 {
  font-family: var(--sg-font-bold);
  font-weight: 700;
  font-size: clamp(2rem, 1.5rem + 1.6vw, 2.65rem);
  line-height: 1.16;
  letter-spacing: -0.015em;
  text-wrap: balance;
  margin: 0 0 0.85rem;
}

.sg-doc-lead {
  margin: 0;
  color: var(--sg-text);
  font-weight: 300;
  font-size: 1.25rem;
  line-height: 1.55;
  max-width: 50rem;
}

.sg-doc-meta-list {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem 1.5rem;
  list-style: none;
  margin: 1.15rem 0 0;
  padding: 0;
  font-family: var(--sg-font-mono);
  font-size: 0.85rem;
  color: var(--sg-text-muted);
}

/* Body columns: open borderless left sidenav + spacious main column + sticky right TOC */
.sg-doc-body {
  flex: 1 0 auto;
}

.sg-doc-grid-layout {
  display: grid;
  grid-template-columns: 14.5rem minmax(0, 1fr) 12.5rem;
  gap: 3rem;
  align-items: start;
}

.sg-doc-grid-layout--wide {
  grid-template-columns: 14.5rem minmax(0, 1fr);
}

@media (max-width: 76rem) {
  .sg-doc-grid-layout {
    grid-template-columns: 14rem minmax(0, 1fr);
    gap: 2.25rem;
  }

  .sg-doc-toc-col {
    display: none;
  }
}

@media (max-width: 56rem) {
  .sg-doc-grid-layout,
  .sg-doc-grid-layout--wide {
    grid-template-columns: minmax(0, 1fr);
    gap: 2rem;
  }

  .sg-doc-sidebar {
    order: 2;
    padding-top: 2rem;
    border-top: 1px solid var(--sg-border);
  }
}

/* Open borderless sidenav (matches components/_includes/sidenav.html) */
.sg-doc-sidebar {
  position: sticky;
  top: 1.5rem;
  max-height: calc(100vh - 3rem);
  overflow-y: auto;
  overscroll-behavior: contain;
  scroll-padding-block: 1rem;
  padding: 0.2rem 0.45rem 1rem 0.2rem;
}

@media (max-width: 56rem) {
  .sg-doc-sidebar {
    position: static;
    max-height: none;
    overflow-y: visible;
    padding: 0;
  }
}

.sg-doc-side-group + .sg-doc-side-group {
  margin-top: 1.65rem;
}

.sg-doc-side-heading {
  margin: 0 0 0.45rem;
  padding: 0 0.5rem;
  font-size: 0.8125rem;
  font-weight: 700;
  color: var(--sg-text-muted);
}

.sg-doc-side-list {
  list-style: none;
  margin: 0;
  padding: 0;
}

.sg-doc-side-list li {
  border-bottom: 1px solid var(--sg-border);
}

.sg-doc-side-link {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.5rem 0.6rem;
  margin: 0.125rem 0;
  border-radius: var(--sg-radius-sm);
  color: var(--sg-text);
  text-decoration: none;
  font-size: 0.9rem;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.sg-doc-side-link:hover {
  color: var(--sg-link);
}

.sg-doc-side-link[aria-current="page"] {
  background: var(--sg-primary);
  color: var(--sg-primary-text);
  font-weight: 700;
}

[data-sg-theme="light"] .sg-doc-side-link[aria-current="page"] {
  background: var(--sg-text);
  color: var(--sg-bg);
}

.sg-doc-side-ver {
  font-family: var(--sg-font-mono);
  font-size: 0.75rem;
}

/* Right "On this page" rail (matches components/_includes/toc.html) */
.sg-doc-toc {
  position: sticky;
  top: 1.5rem;
  font-size: 0.875rem;
}

.sg-doc-toc__heading {
  margin: 0 0 0.75rem;
  padding-bottom: 0.65rem;
  border-bottom: 1px solid var(--sg-border);
  font-weight: 700;
  color: var(--sg-text);
}

.sg-doc-toc ul {
  list-style: none;
  margin: 0;
  padding: 0;
}

.sg-doc-toc li + li {
  margin-top: 0.45rem;
}

.sg-doc-toc a {
  display: block;
  padding: 0.15rem 0.35rem;
  border-radius: 0.25rem;
  color: var(--sg-text-muted);
  text-decoration: none;
}

.sg-doc-toc a:hover,
.sg-doc-toc a.is-active {
  color: var(--sg-text);
  background: var(--sg-doc-panel-bg);
}

/* Main column and .page-section spacing rhythm (3rem breathing room + hairline divider) */
.sg-doc-main {
  min-width: 0;
}

.sg-doc-section {
  padding-bottom: 2.75rem;
  margin-bottom: 2.75rem;
  border-bottom: 1px solid var(--sg-border);
}

.sg-doc-section:last-child {
  padding-bottom: 0;
  margin-bottom: 0;
  border-bottom: 0;
}

.sg-doc-main h2 {
  font-family: var(--sg-font-bold);
  font-weight: 700;
  font-size: 1.5rem;
  line-height: 1.25;
  letter-spacing: -0.01em;
  margin: 0 0 0.9rem;
}

.sg-doc-note {
  margin: 0 0 1.25rem;
  font-size: 0.975rem;
  color: var(--sg-text-muted);
  max-width: 46rem;
}

.sg-doc-prose-list {
  margin: 0 0 1.5rem;
  padding-left: 1.35rem;
  max-width: 46rem;
}

.sg-doc-prose-list li + li {
  margin-top: 0.55rem;
}

/* ScanGov secondary button (.btn-outline-primary style: quiet 1px border, page fill, subtle shadow) */
.sg-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  min-height: 2.25rem;
  padding: 0.4rem 0.875rem;
  border-radius: var(--sg-radius);
  border: 1px solid var(--sg-border-strong);
  background: var(--sg-bg);
  color: var(--sg-text);
  box-shadow: var(--sg-shadow-sm);
  font-family: inherit;
  font-size: 0.875rem;
  font-weight: 400;
  cursor: pointer;
  text-decoration: none;
  transition: background-color 0.2s ease, color 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease;
}

.sg-btn--sm {
  min-height: 1.95rem;
  padding: 0.25rem 0.65rem;
  font-size: 0.8125rem;
}

.sg-btn:hover {
  background: var(--sg-text);
  border-color: var(--sg-text);
  color: var(--sg-bg);
}

.sg-btn[aria-pressed="true"] {
  background: var(--sg-primary);
  border-color: var(--sg-primary);
  color: var(--sg-primary-text);
  font-weight: 700;
}

[data-sg-theme="light"] .sg-btn[aria-pressed="true"] {
  background: var(--sg-text);
  border-color: var(--sg-text);
  color: var(--sg-bg);
}

/* Badges */
.sg-doc-badges {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.sg-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.3rem 0.65rem;
  border-radius: var(--sg-radius-sm);
  font-size: 0.8125rem;
  font-weight: 400;
  line-height: 1.3;
  border: 1px solid var(--sg-border);
  background: var(--sg-doc-panel-bg);
  color: var(--sg-text);
}

.sg-badge--mono {
  font-family: var(--sg-font-mono);
}

.sg-badge--success {
  background: var(--sg-status-success-bg);
  color: var(--sg-status-success-fg);
  border-color: rgba(0, 0, 0, 0.18);
  font-weight: 700;
}

.sg-badge--warning {
  background: var(--sg-status-warning-bg);
  color: var(--sg-status-warning-fg);
  border-color: rgba(0, 0, 0, 0.22);
  font-weight: 700;
}

.sg-badge--danger {
  background: var(--sg-status-danger-bg);
  color: var(--sg-status-danger-fg);
  border-color: rgba(0, 0, 0, 0.22);
  font-weight: 700;
}

/* Spacious cards (matches .card.p-4 on scangov.com and reports.scangov.com) */
.sg-doc-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(22rem, 1fr));
  gap: 1.35rem;
}

@media (max-width: 30rem) {
  .sg-doc-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

.sg-doc-card {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 1.15rem;
  padding: 1.5rem;
  border: 1px solid var(--sg-border);
  border-radius: var(--sg-radius-lg);
  background: var(--sg-bg);
  box-shadow: var(--sg-shadow);
  transition: box-shadow 0.22s ease, filter 0.22s ease, border-color 0.22s ease;
}

.sg-doc-card:has(.sg-doc-card__link):hover {
  box-shadow: var(--sg-shadow-hover);
  border-color: var(--sg-border-strong);
}

.sg-doc-card h3 {
  margin: 0 0 0.5rem;
  font-family: var(--sg-font-bold);
  font-size: 1.15rem;
  line-height: 1.3;
}

.sg-doc-card__link {
  color: var(--sg-text);
  text-decoration: none;
}

.sg-doc-card__link::after {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: var(--sg-radius-lg);
}

.sg-doc-card__link:hover {
  color: var(--sg-link);
}

.sg-doc-card p {
  margin: 0;
  font-size: 0.9375rem;
  line-height: 1.55;
  color: var(--sg-text-muted);
}

/* Verification and Bootstrap panels */
.sg-doc-verify-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(17rem, 1fr));
  gap: 1.25rem;
  margin-bottom: 1.25rem;
}

.sg-doc-panel {
  border: 1px solid var(--sg-border);
  border-radius: var(--sg-radius-lg);
  background: var(--sg-doc-panel-bg);
  padding: 1.35rem 1.5rem;
}

.sg-doc-panel__label {
  font-size: 0.8125rem;
  font-weight: 700;
  color: var(--sg-text-muted);
  margin: 0 0 0.55rem;
}

.sg-doc-panel__detail {
  margin: 0.65rem 0 0;
  font-size: 0.925rem;
  line-height: 1.55;
  color: var(--sg-text-muted);
}

/* A link that wraps mid-sentence overlaps the next one's box, so keyboard
   checks read it as covered (WCAG 2.4.12). Keep each link in one piece. */
.sg-doc-panel__detail a {
  display: inline-block;
}

.sg-doc-install-card {
  border: 1px solid var(--sg-border);
  border-radius: var(--sg-radius-lg);
  background: var(--sg-doc-panel-bg);
  overflow: hidden;
}

.sg-doc-install-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.85rem;
  padding: 1rem 1.35rem;
}

.sg-doc-install-row + .sg-doc-install-row {
  border-top: 1px solid var(--sg-border);
}

.sg-doc-install-row code {
  background: none;
  border: 0;
  padding: 0;
  overflow-wrap: anywhere;
  font-size: 0.85rem;
}

/* Token swatch cells */
.sg-token-chip {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 2.75rem;
  height: 1.85rem;
  padding: 0 0.45rem;
  border-radius: var(--sg-radius-sm);
  border: 1px solid var(--sg-border-strong);
  font-weight: 700;
  font-size: 0.8125rem;
}

.sg-token-bar {
  display: inline-block;
  width: 2.75rem;
  height: 1.1rem;
  border-radius: var(--sg-radius-sm);
  border: 1px solid var(--sg-border-strong);
  vertical-align: middle;
}

/* Interactive preview stage — spacious canvas, quiet compact controls */
.sg-doc-stage {
  border: 1px solid var(--sg-border);
  border-radius: var(--sg-radius-lg);
  overflow: hidden;
  background: var(--sg-bg);
  box-shadow: var(--sg-shadow);
}

.sg-doc-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem 1.25rem;
  padding: 0.85rem 1.35rem;
  border-bottom: 1px solid var(--sg-border);
  background: var(--sg-doc-panel-bg);
}

.sg-doc-toolgroup {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.35rem;
}

.sg-doc-toolgroup__label {
  font-size: 0.8125rem;
  font-weight: 700;
  color: var(--sg-text-muted);
  margin-right: 0.3rem;
}

.sg-doc-canvas-outer {
  padding: 2.25rem 2rem;
  background: var(--sg-bg);
  color: var(--sg-text);
  overflow-x: auto;
}

@media (max-width: 48rem) {
  .sg-doc-canvas-outer {
    padding: 1.35rem 1.1rem;
  }
}

.sg-doc-canvas-inner {
  margin: 0 auto;
  min-width: 0;
}

.sg-doc-canvas-inner[data-width="768"] {
  max-width: 48rem;
}

.sg-doc-canvas-inner[data-width="320"] {
  max-width: 20rem;
}

.sg-doc-fixture[hidden] {
  display: none;
}

/* Usage and source tabs — clean single frame, no double-boxed code blocks */
.sg-doc-tabs {
  border: 1px solid var(--sg-border);
  border-radius: var(--sg-radius-lg);
  overflow: hidden;
  background: var(--sg-bg);
  box-shadow: var(--sg-shadow);
}

.sg-doc-tablist {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  padding: 0.65rem 1rem;
  border-bottom: 1px solid var(--sg-border);
  background: var(--sg-doc-panel-bg);
}

.sg-doc-tab {
  min-height: 2.1rem;
  padding: 0.35rem 0.85rem;
  border-radius: var(--sg-radius);
  border: 1px solid transparent;
  background: transparent;
  color: var(--sg-text);
  font-family: inherit;
  font-size: 0.875rem;
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.sg-doc-tab:hover {
  background: var(--sg-doc-panel-bg);
  border-color: var(--sg-border);
}

.sg-doc-tab[aria-selected="true"] {
  background: var(--sg-primary);
  border-color: var(--sg-primary);
  color: var(--sg-primary-text);
  font-weight: 700;
}

[data-sg-theme="light"] .sg-doc-tab[aria-selected="true"] {
  background: var(--sg-text);
  border-color: var(--sg-text);
  color: var(--sg-bg);
}

.sg-doc-tabpanel {
  padding: 1.35rem 1.5rem;
}

.sg-doc-tabpanel[hidden] {
  display: none;
}

.sg-doc-codebar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  margin-bottom: 0.75rem;
}

.sg-doc-filename {
  font-family: var(--sg-font-mono);
  font-size: 0.8125rem;
  color: var(--sg-text-muted);
}

.sg-doc-code {
  margin: 0;
  padding: 1.15rem 1.25rem;
  border-radius: var(--sg-radius);
  border: 1px solid var(--sg-border);
  background: var(--sg-doc-panel-bg);
  color: var(--sg-text);
  font-size: 0.85rem;
  line-height: 1.6;
  max-width: 100%;
  overflow-x: auto;
}

.sg-doc-source-block + .sg-doc-source-block {
  margin-top: 1.5rem;
}

/* Filter bar */
.sg-doc-filter {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem 1rem;
  margin-bottom: 1.75rem;
}

.sg-doc-filter label {
  font-weight: 700;
}

.sg-doc-filter input {
  flex: 1 1 16rem;
  max-width: 26rem;
  min-height: 2.6rem;
  padding: 0.5rem 0.9rem;
  border-radius: var(--sg-radius);
  border: 1px solid var(--sg-border-strong);
  background: var(--sg-bg);
  color: var(--sg-text);
  box-shadow: var(--sg-shadow-sm);
  font: inherit;
}

/* Airy horizontal-rule tables (matches scangov.css .table:not(.table-sm)) */
.sg-doc-table-wrap {
  position: relative;
  overflow-x: auto;
  border: 1px solid var(--sg-border);
  border-radius: var(--sg-radius-lg);
}

.sg-doc-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.925rem;
}

.sg-doc-table th,
.sg-doc-table td {
  padding: 0.85rem 1.05rem;
  border-bottom: 1px solid var(--sg-border);
  text-align: start;
  vertical-align: top;
}

.sg-doc-table tbody tr:last-child th,
.sg-doc-table tbody tr:last-child td {
  border-bottom: 0;
}

.sg-doc-table tbody tr:hover > * {
  background: var(--sg-doc-panel-bg);
}

.sg-doc-table th[scope="col"] {
  background: var(--sg-doc-panel-bg);
  font-weight: 700;
  white-space: nowrap;
}

/* Footer (matches footer.html across ScanGov sites) */
.sg-doc-footer {
  margin-top: 5rem;
  border-top: 1px solid var(--sg-border);
  padding: 2.5rem 0;
  color: var(--sg-text-muted);
  font-size: 0.875rem;
}

.sg-doc-footer__inner {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 1rem 2rem;
}

.sg-doc-footer__links {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem 1.35rem;
  list-style: none;
  margin: 0;
  padding: 0;
}

.sg-doc-footer__links a {
  color: var(--sg-text-muted);
  text-decoration: none;
}

.sg-doc-footer__links a:hover {
  color: var(--sg-link);
  text-decoration: underline;
}
`;

const CATALOG_JS = `// Zero-dependency interactive controls for the ScanGov component library:
// theme toggle, live preview variant/surface/width switchers, accessible
// keyboard tablist, scroll-spy table of contents, filter, and clipboard copy.

(function () {
  const statusEl = document.getElementById('sg-doc-live-status');
  function announce(text) {
    if (!statusEl) return;
    statusEl.textContent = '';
    window.setTimeout(() => { statusEl.textContent = text; }, 40);
  }

  // Page-wide theme toggle
  const themeBtn = document.querySelector('[data-doc-theme-toggle]');
  function updateThemeButton() {
    if (!themeBtn) return;
    const current = document.documentElement.getAttribute('data-sg-theme') || 'dark';
    const next = current === 'dark' ? 'light' : 'dark';
    themeBtn.textContent = current === 'dark' ? 'Light theme' : 'Dark theme';
    themeBtn.setAttribute('aria-label', 'Switch page to ' + next + ' theme');
  }
  if (themeBtn) {
    try {
      const saved = localStorage.getItem('sg-doc-theme');
      if (saved === 'light' || saved === 'dark') {
        document.documentElement.setAttribute('data-sg-theme', saved);
        document.documentElement.setAttribute('data-bs-theme', saved);
      }
    } catch {}
    updateThemeButton();
    themeBtn.addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-sg-theme') || 'dark';
      const next = current === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-sg-theme', next);
      document.documentElement.setAttribute('data-bs-theme', next);
      try { localStorage.setItem('sg-doc-theme', next); } catch {}
      updateThemeButton();
      announce('Switched page to ' + next + ' theme.');
    });
  }

  // Copy buttons
  document.addEventListener('click', async (event) => {
    const copyBtn = event.target.closest('[data-copy-target]');
    if (!copyBtn) return;
    const target = document.getElementById(copyBtn.getAttribute('data-copy-target'));
    if (!target) return;
    try {
      await navigator.clipboard.writeText(target.textContent || '');
      const original = copyBtn.textContent;
      copyBtn.textContent = 'Copied';
      announce('Code copied to clipboard.');
      window.setTimeout(() => { copyBtn.textContent = original; }, 1800);
    } catch {
      announce('Select the code block to copy it manually.');
    }
  });

  // Preview fixture, surface theme, and viewport width controls
  document.addEventListener('click', (event) => {
    const fixtureBtn = event.target.closest('[data-fixture-btn]');
    if (fixtureBtn) {
      const targetId = fixtureBtn.getAttribute('data-fixture-btn');
      for (const b of document.querySelectorAll('[data-fixture-btn]')) {
        b.setAttribute('aria-pressed', String(b === fixtureBtn));
      }
      for (const panel of document.querySelectorAll('[data-fixture-panel]')) {
        panel.hidden = panel.getAttribute('data-fixture-panel') !== targetId;
      }
      announce('Showing ' + fixtureBtn.textContent.trim() + ' example.');
      return;
    }

    const surfaceBtn = event.target.closest('[data-preview-theme]');
    if (surfaceBtn) {
      const mode = surfaceBtn.getAttribute('data-preview-theme');
      const outer = document.querySelector('.sg-doc-canvas-outer');
      if (!outer) return;
      if (mode === 'inherit') {
        outer.removeAttribute('data-sg-theme');
        outer.removeAttribute('data-bs-theme');
      } else {
        outer.setAttribute('data-sg-theme', mode);
        outer.setAttribute('data-bs-theme', mode);
      }
      for (const b of document.querySelectorAll('[data-preview-theme]')) {
        b.setAttribute('aria-pressed', String(b === surfaceBtn));
      }
      announce('Preview surface set to ' + surfaceBtn.textContent.trim() + '.');
      return;
    }

    const widthBtn = event.target.closest('[data-preview-width]');
    if (widthBtn) {
      const w = widthBtn.getAttribute('data-preview-width');
      const inner = document.querySelector('.sg-doc-canvas-inner');
      if (!inner) return;
      if (w === 'full') inner.removeAttribute('data-width');
      else inner.setAttribute('data-width', w);
      for (const b of document.querySelectorAll('[data-preview-width]')) {
        b.setAttribute('aria-pressed', String(b === widthBtn));
      }
      announce('Preview width set to ' + widthBtn.textContent.trim() + '.');
    }
  });

  // WAI-ARIA tablists
  for (const tablist of document.querySelectorAll('[role="tablist"]')) {
    const tabs = [...tablist.querySelectorAll('[role="tab"]')];
    function activate(nextTab, focus) {
      for (const tab of tabs) {
        const selected = tab === nextTab;
        tab.setAttribute('aria-selected', String(selected));
        tab.tabIndex = selected ? 0 : -1;
        const panel = document.getElementById(tab.getAttribute('aria-controls'));
        if (panel) panel.hidden = !selected;
      }
      if (focus) nextTab.focus();
    }
    tablist.addEventListener('click', (event) => {
      const tab = event.target.closest('[role="tab"]');
      if (tab && tablist.contains(tab)) activate(tab, false);
    });
    tablist.addEventListener('keydown', (event) => {
      const idx = tabs.indexOf(document.activeElement);
      if (idx === -1) return;
      let nextIdx = -1;
      if (event.key === 'ArrowRight') nextIdx = (idx + 1) % tabs.length;
      else if (event.key === 'ArrowLeft') nextIdx = (idx - 1 + tabs.length) % tabs.length;
      else if (event.key === 'Home') nextIdx = 0;
      else if (event.key === 'End') nextIdx = tabs.length - 1;
      if (nextIdx !== -1) {
        event.preventDefault();
        activate(tabs[nextIdx], true);
      }
    });
  }

  // Right-rail "On this page" scroll spy (matches components/_includes/toc.html)
  const tocLinks = [...document.querySelectorAll('.sg-doc-toc a[href^="#"]')];
  if (tocLinks.length > 0 && 'IntersectionObserver' in window) {
    const targets = tocLinks
      .map((link) => document.getElementById(link.getAttribute('href').slice(1)))
      .filter(Boolean);
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        for (const link of tocLinks) {
          link.classList.toggle('is-active', link.getAttribute('href') === '#' + entry.target.id);
        }
      }
    }, { rootMargin: '0px 0px -70% 0px', threshold: 0 });
    for (const el of targets) observer.observe(el);
  }

  // Index filter
  const filterInput = document.getElementById('sg-catalog-filter');
  if (filterInput) {
    const cards = [...document.querySelectorAll('[data-component-card]')];
    const sections = [...document.querySelectorAll('[data-category-section]')];
    const filterStatus = document.getElementById('sg-catalog-filter-status');
    filterInput.addEventListener('input', () => {
      const words = filterInput.value.toLowerCase().split(/\\s+/).filter(Boolean);
      let matched = 0;
      for (const card of cards) {
        const hay = card.textContent.toLowerCase();
        const hit = words.every((w) => hay.includes(w));
        card.hidden = !hit;
        if (hit) matched++;
      }
      for (const sec of sections) {
        const anyVisible = [...sec.querySelectorAll('[data-component-card]')].some((c) => !c.hidden);
        sec.hidden = words.length > 0 && !anyVisible;
      }
      if (filterStatus) {
        filterStatus.textContent = words.length
          ? matched + ' of ' + cards.length + ' components match.'
          : '';
      }
    });
  }
})();
`;

function badgeHtml(tone, text, extraClass = '') {
  const toneClass = tone && tone !== 'neutral' ? ` sg-badge--${tone}` : '';
  return `<span class="sg-badge${toneClass}${extraClass ? ` ${extraClass}` : ''}">${esc(text)}</span>`;
}

function splitHeroAndBody(rawHtml) {
  // Extracts leading breadcrumb (optional), <h1>, and .sg-doc-lead into the spacious top hero band.
  let rest = rawHtml.trim();
  let breadcrumb = '';
  const bcMatch = rest.match(/^<nav aria-label="Breadcrumb">[\s\S]*?<\/nav>\s*/);
  if (bcMatch) {
    breadcrumb = bcMatch[0];
    rest = rest.slice(bcMatch[0].length).trim();
  }
  let h1 = '';
  const h1Match = rest.match(/^<h1>([\s\S]*?)<\/h1>\s*/);
  if (h1Match) {
    h1 = h1Match[0];
    rest = rest.slice(h1Match[0].length).trim();
  }
  let lead = '';
  const leadMatch = rest.match(/^<p class="sg-doc-lead">([\s\S]*?)<\/p>\s*/);
  if (leadMatch) {
    lead = leadMatch[0];
    rest = rest.slice(leadMatch[0].length).trim();
  }
  let meta = '';
  const metaMatch = rest.match(/^<ul class="sg-doc-meta-list">[\s\S]*?<\/ul>\s*/);
  if (metaMatch) {
    meta = metaMatch[0];
    rest = rest.slice(metaMatch[0].length).trim();
  }
  return {
    heroInner: `${breadcrumb}${h1}${lead}${meta}`,
    bodyHtml: rest,
  };
}

function renderShell({
  title,
  packages,
  activeDocId = '',
  activeSlug = '',
  mainContent,
  wideLayout = false,
  extraCss = [],
  extraModules = [],
}) {
  const grouped = CATEGORY_ORDER.map((cat) => ({
    ...cat,
    items: packages.filter((p) => p.meta.category === cat.id),
  })).filter((cat) => cat.items.length > 0);

  const docLinks = DOC_PAGES.map((doc) => {
    const href = `${PATH_PREFIX}${doc.path}`;
    const current = !activeSlug && doc.id === activeDocId ? ' aria-current="page"' : '';
    return `<li><a class="sg-doc-side-link" href="${esc(href)}"${current}><span>${esc(doc.title)}</span></a></li>`;
  }).join('');

  const docsGroup = `<div class="sg-doc-side-group">`
    + `<p class="sg-doc-side-heading">Documentation</p>`
    + `<ul class="sg-doc-side-list">${docLinks}</ul>`
    + `</div>`;

  const sidebarHtml = docsGroup + grouped.map((cat) => {
    const links = cat.items.map((p) => {
      const href = `${PATH_PREFIX}components/${p.slug}/`;
      const current = p.slug === activeSlug ? ' aria-current="page"' : '';
      return `<li><a class="sg-doc-side-link" href="${esc(href)}"${current}>`
        + `<span>${esc(p.meta.title)}</span>`
        + `<span class="sg-doc-side-ver">v${esc(p.version)}</span>`
        + `</a></li>`;
    }).join('');
    return `<div class="sg-doc-side-group">`
      + `<p class="sg-doc-side-heading">${esc(cat.title)}</p>`
      + `<ul class="sg-doc-side-list">${links}</ul>`
      + `</div>`;
  }).join('');

  const cssLinks = [
    `${PATH_PREFIX}assets/tokens.css`,
    `${PATH_PREFIX}assets/catalog.css`,
    ...extraCss.map((href) => `${PATH_PREFIX}${href}`),
  ].map((href) => `  <link rel="stylesheet" href="${esc(href)}">`).join('\n');

  const moduleScripts = extraModules
    .map((src) => `  <script type="module" src="${esc(`${PATH_PREFIX}${src}`)}"></script>`)
    .join('\n');

  const { heroInner, bodyHtml } = splitHeroAndBody(mainContent);
  const tocItems = wideLayout ? [] : extractTocItems(bodyHtml);
  const showToc = tocItems.length >= 2;
  const gridClass = showToc ? 'sg-doc-grid-layout' : 'sg-doc-grid-layout sg-doc-grid-layout--wide';

  const tocColHtml = showToc
    ? `<div class="sg-doc-toc-col">`
      + `<nav class="sg-doc-toc" aria-label="On this page">`
      + `<p class="sg-doc-toc__heading">On this page</p>`
      + `<ul>${tocItems.map((item) => `<li><a href="#${esc(item.id)}">${esc(item.title)}</a></li>`).join('')}</ul>`
      + `</nav></div>`
    : '';

  return `<!doctype html>
<html lang="en" dir="ltr" data-sg-theme="dark" data-bs-theme="dark">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="dark light">
  <title>${esc(title)} - ScanGov Components</title>
${cssLinks}
  <script>
    (function () {
      try {
        var saved = localStorage.getItem('sg-doc-theme');
        var desired = (saved === 'light' || saved === 'dark')
          ? saved
          : (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
        document.documentElement.setAttribute('data-sg-theme', desired);
        document.documentElement.setAttribute('data-bs-theme', desired);
      } catch (e) {}
    })();
  </script>
</head>
<body>
  <a class="sg-skip-link" href="#main-content">Skip to main content</a>
  <header>
    <nav class="sg-doc-sitesbar" aria-label="ScanGov sites">
      <div class="sg-doc-sitesbar__inner">
        <ul class="sg-doc-sitetabs">
          <li><a href="https://scangov.com">ScanGov</a></li>
          <li><a href="https://standards.scangov.org">Standards</a></li>
          <li><a href="https://scangov.org">Project</a></li>
          <li><a href="https://docs.scangov.org">Docs</a></li>
          <li><a href="https://data.scangov.org">Data</a></li>
          <li><a href="${esc(PATH_PREFIX)}" class="is-current">Components</a></li>
        </ul>
      </div>
    </nav>
    <nav class="sg-doc-topnav" aria-label="Component library">
      <div class="sg-doc-topnav__inner">
        <a class="sg-doc-brand" href="${esc(PATH_PREFIX)}">
          ${SCANGOV_LOGO_SVG}
          <span>ScanGov Components</span>
        </a>
        <ul class="sg-doc-navlinks">
          <li><a href="${esc(PATH_PREFIX)}">Components</a></li>
          <li><a href="${esc(`${PATH_PREFIX}tokens/`)}">Design tokens</a></li>
          <li><a href="${esc(`${PATH_PREFIX}guides/install-and-upgrade/`)}">Install &amp; upgrade</a></li>
          <li><a href="${esc(`${PATH_PREFIX}guides/bootstrap/`)}">Bootstrap</a></li>
          <li><a href="${esc(`${PATH_PREFIX}guides/frameworks/`)}">Frameworks</a></li>
          <li><a href="${esc(`${PATH_PREFIX}guides/screen-reader-reviews/`)}">Screen reader</a></li>
          <li><button type="button" class="sg-btn sg-btn--sm" data-doc-theme-toggle>Light theme</button></li>
        </ul>
      </div>
    </nav>
  </header>

  <main id="main-content" tabindex="-1" class="sg-doc-body">
    <div class="sg-doc-hero">
      <div class="sg-doc-container">
        ${heroInner}
      </div>
    </div>

    <div class="sg-doc-container">
      <div class="${gridClass}">
        <nav aria-label="Documentation and components" class="sg-doc-sidebar">
          ${sidebarHtml}
        </nav>
        <div class="sg-doc-main">
          ${bodyHtml}
        </div>
        ${tocColHtml}
      </div>
    </div>
  </main>

  <footer class="sg-doc-footer">
    <div class="sg-doc-container sg-doc-footer__inner">
      <span>ScanGov component library</span>
      <ul class="sg-doc-footer__links">
        <li><a href="https://github.com/ScanGov/components">GitHub repository</a></li>
        <li><a href="https://scangov.com">scangov.com</a></li>
        <li><a href="https://standards.scangov.org">standards.scangov.org</a></li>
        <li><a href="https://scangov.org">scangov.org</a></li>
        <li><a href="https://docs.scangov.org">docs.scangov.org</a></li>
      </ul>
    </div>
  </footer>

  <p id="sg-doc-live-status" class="sg-visually-hidden" role="status" aria-live="polite"></p>
  <script src="${esc(`${PATH_PREFIX}assets/catalog.js`)}" defer></script>
${moduleScripts}
</body>
</html>
`;
}

function renderIndexPage(packages) {
  const sectionsHtml = CATEGORY_ORDER.map((cat) => {
    const items = packages.filter((p) => p.meta.category === cat.id);
    if (!items.length) return '';
    const cards = items.map((p) => {
      const href = `${PATH_PREFIX}components/${p.slug}/`;
      const a11yCardText = p.a11y.state === 'passed'
        ? 'a11y + ramp-check pass'
        : p.a11y.state === 'not-applicable'
          ? (p.meta.a11yNotApplicableLabel || 'N/A (XML & text)')
          : `a11y: ${p.a11y.state}`;
      const srCardText = p.screenReader.state === 'reviewed'
        ? 'Screen reader validated'
        : p.screenReader.state === 'not-applicable'
          ? 'Screen reader N/A'
          : 'Screen reader pending';
      return `<article class="sg-doc-card" data-component-card>`
        + `<div>`
        + `<h3><a class="sg-doc-card__link" href="${esc(href)}">${esc(p.meta.title)}</a></h3>`
        + `<p>${esc(p.meta.summary)}</p>`
        + `</div>`
        + `<div class="sg-doc-badges">`
        + badgeHtml('neutral', `${p.name} v${p.version}`, 'sg-badge--mono')
        + badgeHtml(p.a11y.badgeTone, a11yCardText)
        + badgeHtml(p.screenReader.badgeTone, srCardText)
        + `</div>`
        + `</article>`;
    }).join('');
    return `<section class="sg-doc-section" data-category-section>`
      + `<h2 id="cat-${esc(cat.id)}">${esc(cat.title)}</h2>`
      + `<p class="sg-doc-note">${esc(cat.description)}</p>`
      + `<div class="sg-doc-grid">${cards}</div>`
      + `</section>`;
  }).join('');

  const matrixRows = packages.map((p) => (
    `<tr>`
    + `<th scope="row"><a href="${esc(`${PATH_PREFIX}components/${p.slug}/`)}">${esc(p.meta.title)}</a><br><code>${esc(p.name)}</code></th>`
    + `<td><code>v${esc(p.version)}</code></td>`
    + `<td>${esc(p.meta.deliveryLabel)}</td>`
    + `<td>${badgeHtml(p.a11y.badgeTone, p.a11y.label)}</td>`
    + `<td>${badgeHtml(p.screenReader.badgeTone, p.screenReader.label)}</td>`
    + `</tr>`
  )).join('');

  const quickGuides = `<section class="sg-doc-section">`
    + `<h2 id="guides-and-references">Guides and references</h2>`
    + `<div class="sg-doc-grid">`
    + `<div class="sg-doc-card"><div><h3><a class="sg-doc-card__link" href="${esc(`${PATH_PREFIX}guides/install-and-upgrade/`)}">Install and upgrade</a></h3><p>Pin individual GitHub Release tarballs in package.json and upgrade one component at a time.</p></div></div>`
    + `<div class="sg-doc-card"><div><h3><a class="sg-doc-card__link" href="${esc(`${PATH_PREFIX}tokens/`)}">Design system tokens</a></h3><p>Inspect every --sg-* token across dark and light modes and see how classes inherit them.</p></div></div>`
    + `<div class="sg-doc-card"><div><h3><a class="sg-doc-card__link" href="${esc(`${PATH_PREFIX}guides/bootstrap/`)}">With and without Bootstrap</a></h3><p>Run components standalone or bridge existing Bootstrap 5 and scangov.css variables.</p></div></div>`
    + `<div class="sg-doc-card"><div><h3><a class="sg-doc-card__link" href="${esc(`${PATH_PREFIX}guides/frameworks/`)}">Vue, Svelte, Preact, Node</a></h3><p>Use pre-rendered markup and Custom Elements across server handlers and client frameworks.</p></div></div>`
    + `</div></section>`;

  const mainContent = `
    <h1>ScanGov component library</h1>
    <p class="sg-doc-lead">
      Independently versioned components, data visualizations, and templates distributed through GitHub Releases,
      checked against Web Content Accessibility Guidelines (WCAG) 2.2 AA and ramp-check, with per-version manual
      screen reader tracking.
    </p>

    <div class="sg-doc-filter">
      <label for="sg-catalog-filter">Filter components</label>
      <input id="sg-catalog-filter" type="search" autocomplete="off" placeholder="Search by name, package, or delivery mode">
      <span id="sg-catalog-filter-status" role="status" class="sg-doc-note" style="margin:0;"></span>
    </div>

    ${sectionsHtml}

    ${quickGuides}

    <section class="sg-doc-section" id="release-matrix">
      <h2 id="verification-matrix">Verification and version matrix</h2>
      <p class="sg-doc-note">
        We run automated checks on each version across dark and light themes, 320px mobile and desktop screens,
        and reduced motion. Manual screen reader validation is stored in each package's
        <code>component.json</code> and resets automatically when the version changes.
      </p>
      <div class="sg-doc-table-wrap" tabindex="0" role="region" aria-label="Component verification and version matrix">
        <table class="sg-doc-table">
          <caption class="sg-visually-hidden">Component versions, delivery modes, and accessibility verification status</caption>
          <thead>
            <tr>
              <th scope="col">Component</th>
              <th scope="col">Version</th>
              <th scope="col">Delivery</th>
              <th scope="col">Automated a11y + ramp-check</th>
              <th scope="col">Manual screen reader review</th>
            </tr>
          </thead>
          <tbody>${matrixRows}</tbody>
        </table>
      </div>
    </section>
  `;

  return renderShell({
    title: 'Available components',
    packages,
    activeDocId: 'overview',
    wideLayout: true,
    mainContent,
  });
}

function renderComponentPage(pkg, packages, fixtures) {
  const category = CATEGORY_ORDER.find((c) => c.id === pkg.meta.category);
  const pkgFixtures = fixtures[pkg.slug] || [];

  const fixtureButtons = pkgFixtures.length > 1
    ? `<div class="sg-doc-toolgroup" role="group" aria-label="Example variant">`
      + `<span class="sg-doc-toolgroup__label">Example</span>`
      + pkgFixtures.map((f, i) => (
        `<button type="button" class="sg-btn sg-btn--sm" data-fixture-btn="${esc(f.id)}" aria-pressed="${i === 0 ? 'true' : 'false'}">${esc(f.label)}</button>`
      )).join('')
      + `</div>`
    : '';

  const fixturePanels = pkgFixtures.map((f, i) => (
    `<div class="sg-doc-fixture" data-fixture-panel="${esc(f.id)}"${i === 0 ? '' : ' hidden'}>${f.html}</div>`
  )).join('');

  const srMetaNote = pkg.screenReader.review?.notes
    ? `<p class="sg-doc-panel__detail">Notes: ${esc(pkg.screenReader.review.notes)}</p>`
    : '';

  const srGithubAction = pkg.meta.a11yApplicable === false
    ? ''
    : `<p class="sg-doc-panel__detail">`
      + `Set <code>"validatedVersion": "${esc(pkg.version)}"</code> in `
      + `<a href="${esc(pkg.release.githubEditMetaUrl)}">packages/${esc(pkg.slug)}/component.json on GitHub</a> `
      + `(<a href="${esc(`${PATH_PREFIX}guides/screen-reader-reviews/`)}">review guide</a>).`
      + `</p>`;

  const tabs = [
    { id: 'html', label: 'HTML / Template', code: pkg.meta.examples?.html || '' },
    { id: 'eleventy', label: '11ty & Node', code: pkg.meta.examples?.eleventy || '' },
    { id: 'vue', label: 'Vue 3', code: pkg.meta.examples?.vue || '' },
    { id: 'svelte', label: 'Svelte 5', code: pkg.meta.examples?.svelte || '' },
    { id: 'preact', label: 'Preact', code: pkg.meta.examples?.preact || '' },
    { id: 'source', label: `Source (${pkg.sources.length})` },
  ];

  const tabButtons = tabs.map((t, i) => (
    `<button type="button" role="tab" class="sg-doc-tab" id="tab-${esc(t.id)}" aria-controls="panel-${esc(t.id)}" aria-selected="${i === 0 ? 'true' : 'false'}" tabindex="${i === 0 ? '0' : '-1'}">${esc(t.label)}</button>`
  )).join('');

  const tabPanels = tabs.map((t, i) => {
    if (t.id === 'source') {
      const blocks = pkg.sources.map((src, sIdx) => {
        const codeId = `src-code-${pkg.slug}-${sIdx}`;
        return `<div class="sg-doc-source-block">`
          + `<div class="sg-doc-codebar">`
          + `<span class="sg-doc-filename">packages/${esc(pkg.slug)}/${esc(src.name)} (v${esc(pkg.version)})</span>`
          + `<button type="button" class="sg-btn sg-btn--sm" data-copy-target="${esc(codeId)}">Copy file</button>`
          + `</div>`
          + `<pre class="sg-doc-code" tabindex="0"><code id="${esc(codeId)}">${esc(src.content)}</code></pre>`
          + `</div>`;
      }).join('');
      return `<div role="tabpanel" class="sg-doc-tabpanel" id="panel-source" aria-labelledby="tab-source"${i === 0 ? '' : ' hidden'}>${blocks}</div>`;
    }
    const codeId = `usage-code-${pkg.slug}-${t.id}`;
    return `<div role="tabpanel" class="sg-doc-tabpanel" id="panel-${esc(t.id)}" aria-labelledby="tab-${esc(t.id)}"${i === 0 ? '' : ' hidden'}>`
      + `<div class="sg-doc-codebar">`
      + `<span class="sg-doc-filename">${esc(t.label)} usage</span>`
      + `<button type="button" class="sg-btn sg-btn--sm" data-copy-target="${esc(codeId)}">Copy snippet</button>`
      + `</div>`
      + `<pre class="sg-doc-code" tabindex="0"><code id="${esc(codeId)}">${esc(t.code)}</code></pre>`
      + `</div>`;
  }).join('');

  const bootstrapSection = pkg.meta.bootstrapUsage
    ? `<section class="sg-doc-section">`
      + `<h2 id="bootstrap-usage">Using with and without Bootstrap</h2>`
      + `<div class="sg-doc-verify-grid">`
      + `<div class="sg-doc-panel"><p class="sg-doc-panel__label">Without Bootstrap (standalone)</p><p class="sg-doc-panel__detail">${esc(pkg.meta.bootstrapUsage.withoutBootstrap)}</p></div>`
      + `<div class="sg-doc-panel"><p class="sg-doc-panel__label">With Bootstrap 5 and scangov.css</p><p class="sg-doc-panel__detail">${esc(pkg.meta.bootstrapUsage.withBootstrap)}</p></div>`
      + `</div></section>`
    : '';

  const classTokensRows = (pkg.meta.classTokens || []).map((row) => (
    `<tr>`
    + `<th scope="row"><code>${esc(row.selector)}</code></th>`
    + `<td><code>${esc(row.tokens)}</code></td>`
    + `<td>${esc(row.notes)}</td>`
    + `</tr>`
  )).join('');

  const classTokensSection = classTokensRows
    ? `<section class="sg-doc-section">`
      + `<h2 id="token-inheritance">Classes and design token inheritance</h2>`
      + `<p class="sg-doc-note">See the <a href="${esc(`${PATH_PREFIX}tokens/`)}">design tokens reference</a> for every dark and light token value.</p>`
      + `<div class="sg-doc-table-wrap" tabindex="0" role="region" aria-label="Classes and token inheritance for ${esc(pkg.meta.title)}">`
      + `<table class="sg-doc-table">`
      + `<caption class="sg-visually-hidden">CSS classes and inherited design system tokens for ${esc(pkg.meta.title)}</caption>`
      + `<thead><tr><th scope="col">Class or selector</th><th scope="col">Inherited tokens</th><th scope="col">Behavior and overrides</th></tr></thead>`
      + `<tbody>${classTokensRows}</tbody>`
      + `</table></div></section>`
    : '';

  const propsRows = (pkg.meta.props || []).map((prop) => (
    `<tr>`
    + `<th scope="row"><code>${esc(prop.name)}</code></th>`
    + `<td><code>${esc(prop.type)}</code></td>`
    + `<td><code>${esc(prop.default)}</code></td>`
    + `<td>${esc(prop.description)}</td>`
    + `</tr>`
  )).join('');

  const installCodeId = `install-dep-${pkg.slug}`;
  const upgradeCodeId = `upgrade-cmd-${pkg.slug}`;
  const mainContent = `
    <nav aria-label="Breadcrumb">
      <ol class="sg-doc-breadcrumb">
        <li><a href="${esc(PATH_PREFIX)}">Components</a></li>
        <li>${esc(category?.title || pkg.meta.category)}</li>
        <li aria-current="page">${esc(pkg.meta.title)}</li>
      </ol>
    </nav>

    <h1>${esc(pkg.meta.title)}</h1>
    <p class="sg-doc-lead">${esc(pkg.meta.summary)}</p>
    <ul class="sg-doc-meta-list">
      <li>Package: ${esc(pkg.name)}</li>
      <li>Version: v${esc(pkg.version)}</li>
      <li>Release tag: ${esc(pkg.release.tag)}</li>
      <li>Delivery: ${esc(pkg.meta.deliveryLabel)}</li>
    </ul>

    <section class="sg-doc-section">
      <h2 id="interactive-preview">Interactive preview</h2>
      <div class="sg-doc-stage">
        <div class="sg-doc-toolbar">
          ${fixtureButtons}
          <div class="sg-doc-toolgroup" role="group" aria-label="Preview surface theme">
            <span class="sg-doc-toolgroup__label">Surface</span>
            <button type="button" class="sg-btn sg-btn--sm" data-preview-theme="inherit" aria-pressed="true">Match page</button>
            <button type="button" class="sg-btn sg-btn--sm" data-preview-theme="dark" aria-pressed="false">Dark</button>
            <button type="button" class="sg-btn sg-btn--sm" data-preview-theme="light" aria-pressed="false">Light</button>
          </div>
          <div class="sg-doc-toolgroup" role="group" aria-label="Preview width">
            <span class="sg-doc-toolgroup__label">Width</span>
            <button type="button" class="sg-btn sg-btn--sm" data-preview-width="full" aria-pressed="true">Full</button>
            <button type="button" class="sg-btn sg-btn--sm" data-preview-width="768" aria-pressed="false">768px</button>
            <button type="button" class="sg-btn sg-btn--sm" data-preview-width="320" aria-pressed="false">320px</button>
          </div>
        </div>
        <div class="sg-doc-canvas-outer">
          <div class="sg-doc-canvas-inner">
            ${fixturePanels}
          </div>
        </div>
      </div>
    </section>

    <section class="sg-doc-section">
      <h2 id="verification-and-install">Verification, install, and upgrade</h2>
      <div class="sg-doc-verify-grid">
        <div class="sg-doc-panel">
          <p class="sg-doc-panel__label">Automated accessibility + ramp-check</p>
          <div>${badgeHtml(pkg.a11y.badgeTone, pkg.a11y.label)}</div>
          <p class="sg-doc-panel__detail">${esc(pkg.a11y.detail)}</p>
        </div>
        <div class="sg-doc-panel">
          <p class="sg-doc-panel__label">Manual screen reader review (v${esc(pkg.version)})</p>
          <div>${badgeHtml(pkg.screenReader.badgeTone, pkg.screenReader.label)}</div>
          <p class="sg-doc-panel__detail">${esc(pkg.screenReader.detail)}</p>
          ${srMetaNote}
          ${srGithubAction}
        </div>
      </div>

      <div class="sg-doc-install-card">
        <div class="sg-doc-install-row">
          <div>
            <div class="sg-doc-panel__label">Add to package.json (GitHub Release tarball)</div>
            <code id="${esc(installCodeId)}">${esc(pkg.release.dependencyLine)}</code>
          </div>
          <button type="button" class="sg-btn sg-btn--sm" data-copy-target="${esc(installCodeId)}">Copy dependency</button>
        </div>
        <div class="sg-doc-install-row">
          <div>
            <div class="sg-doc-panel__label">Install or upgrade to v${esc(pkg.version)} via CLI</div>
            <code id="${esc(upgradeCodeId)}">${esc(pkg.release.upgradeCommand)}</code>
          </div>
          <button type="button" class="sg-btn sg-btn--sm" data-copy-target="${esc(upgradeCodeId)}">Copy command</button>
        </div>
      </div>
    </section>

    <section class="sg-doc-section">
      <h2 id="usage-and-source">Usage and source code</h2>
      <div class="sg-doc-tabs">
        <div role="tablist" aria-label="Framework examples and package source" class="sg-doc-tablist">
          ${tabButtons}
        </div>
        ${tabPanels}
      </div>
    </section>

    ${bootstrapSection}
    ${classTokensSection}

    <section class="sg-doc-section">
      <h2 id="properties">Properties and options</h2>
      <div class="sg-doc-table-wrap" tabindex="0" role="region" aria-label="Properties and options for ${esc(pkg.meta.title)}">
        <table class="sg-doc-table">
          <caption class="sg-visually-hidden">Properties and options for ${esc(pkg.meta.title)}</caption>
          <thead>
            <tr>
              <th scope="col">Name</th>
              <th scope="col">Type</th>
              <th scope="col">Default</th>
              <th scope="col">Description</th>
            </tr>
          </thead>
          <tbody>${propsRows}</tbody>
        </table>
      </div>
    </section>
  `;

  const extraCss = (pkg.meta.stylesheets || [])
    .filter((f) => !(pkg.slug === 'tokens' && f === 'tokens.css'))
    .map((f) => `assets/packages/${pkg.slug}/${f}`);
  const extraModules = (pkg.meta.clientScripts || [])
    .map((f) => `assets/packages/${pkg.slug}/${f}`);

  return renderShell({
    title: `${pkg.meta.title} (v${pkg.version})`,
    packages,
    activeSlug: pkg.slug,
    mainContent,
    extraCss,
    extraModules,
  });
}

function renderHarnessPage(pkg, fixtures) {
  const pkgFixtures = fixtures[pkg.slug] || [];
  const extraCss = (pkg.meta.stylesheets || [])
    .filter((f) => !(pkg.slug === 'tokens' && f === 'tokens.css'))
    .map((f) => `${PATH_PREFIX}assets/packages/${pkg.slug}/${f}`);
  const stylesheets = [`${PATH_PREFIX}assets/tokens.css`, ...extraCss];

  // For document-head, test renderDocumentHead() itself as the real <head> + skip link.
  const headHtml = pkg.slug === 'document-head'
    ? renderDocumentHead({
        siteTitle: 'ScanGov Components',
        siteUrl: 'https://components.scangov.org',
        pageUrl: `/harness/${pkg.slug}/`,
        title: `${pkg.meta.title} test fixture`,
        description: pkg.meta.summary,
        stylesheets,
      })
    : [
        '<meta charset="utf-8">',
        '<meta name="viewport" content="width=device-width, initial-scale=1">',
        '<meta name="color-scheme" content="dark light">',
        `<title>${esc(pkg.meta.title)} test fixture - ScanGov Components</title>`,
        ...stylesheets.map((href) => `<link rel="stylesheet" href="${esc(href)}">`),
      ].join('\n  ');

  const moduleScripts = (pkg.meta.clientScripts || [])
    .map((f) => `  <script type="module" src="${esc(`${PATH_PREFIX}assets/packages/${pkg.slug}/${f}`)}"></script>`)
    .join('\n');

  const sections = pkg.slug === 'document-head'
    ? `<section aria-labelledby="fixture-head"><h2 id="fixture-head">Skip link and main target</h2><p>Tab from the top of the document to verify the skip link lands on main content.</p></section>`
    : pkgFixtures.map((f) => (
        `<section aria-labelledby="fixture-${esc(f.id)}" style="margin-bottom:2rem;">`
        + `<h2 id="fixture-${esc(f.id)}">${esc(f.label)}</h2>`
        + f.html
        + `</section>`
      )).join('\n');

  return `<!doctype html>
<html lang="en" dir="ltr">
<head>
  ${headHtml}
  <style>
    *, *::before, *::after { box-sizing: border-box; }
    body { margin: 0; padding: 1.5rem; background: var(--sg-bg); color: var(--sg-text); font-family: var(--sg-font-sans); line-height: 1.55; }
    main { max-width: 64rem; margin: 0 auto; }
  </style>
</head>
<body>
  <a class="sg-skip-link" href="#main-content">Skip to main content</a>
  <main id="main-content" tabindex="-1">
    <h1>${esc(pkg.meta.title)} fixture</h1>
    ${sections}
  </main>
${moduleScripts}
</body>
</html>
`;
}

export function buildCatalog() {
  const packages = loadPackages();
  const fixtures = buildFixtures();

  // Clean inside dist/ rather than deleting the dist/ directory root so a
  // running static file server keeps a valid directory handle across rebuilds.
  mkdirSync(DIST_DIR, { recursive: true });
  for (const entry of readdirSync(DIST_DIR)) {
    rmSync(path.join(DIST_DIR, entry), { recursive: true, force: true });
  }
  mkdirSync(path.join(DIST_DIR, 'assets/packages'), { recursive: true });

  // Prevent GitHub Pages Jekyll processing so nested assets serve verbatim.
  writeFileSync(path.join(DIST_DIR, '.nojekyll'), '');

  // Copy ScanGov's Public Sans and JetBrains Mono fonts into dist/assets/fonts/
  const fontsDir = path.join(REPO_ROOT, 'public/assets/fonts');
  if (existsSync(fontsDir)) {
    cpSync(fontsDir, path.join(DIST_DIR, 'assets/fonts'), { recursive: true });
  }

  // Shared tokens + catalog assets
  copyFileSync(
    path.join(REPO_ROOT, 'packages/tokens/tokens.css'),
    path.join(DIST_DIR, 'assets/tokens.css')
  );
  writeFileSync(path.join(DIST_DIR, 'assets/catalog.css'), CATALOG_CSS);
  writeFileSync(path.join(DIST_DIR, 'assets/catalog.js'), CATALOG_JS);

  // Copy each package's browser assets and render component pages
  for (const pkg of packages) {
    const assetDir = path.join(DIST_DIR, 'assets/packages', pkg.slug);
    mkdirSync(assetDir, { recursive: true });
    const filesToCopy = new Set([
      ...(pkg.meta.sourceFiles || []),
      ...(pkg.pkgJson.files || []),
    ]);
    for (const file of filesToCopy) {
      const srcPath = path.join(pkg.dir, file);
      if (!existsSync(srcPath)) continue;
      const dstPath = path.join(assetDir, file);
      mkdirSync(path.dirname(dstPath), { recursive: true });
      copyFileSync(srcPath, dstPath);
    }

    const pageDir = path.join(DIST_DIR, 'components', pkg.slug);
    mkdirSync(pageDir, { recursive: true });
    writeFileSync(
      path.join(pageDir, 'index.html'),
      renderComponentPage(pkg, packages, fixtures)
    );

    if (pkg.meta.a11yApplicable !== false) {
      const harnessDir = path.join(DIST_DIR, 'harness', pkg.slug);
      mkdirSync(harnessDir, { recursive: true });
      writeFileSync(
        path.join(harnessDir, 'index.html'),
        renderHarnessPage(pkg, fixtures)
      );
    }
  }

  // Render documentation and token reference pages
  const guidePages = [
    { id: 'tokens-ref', title: 'Design system tokens', dir: 'tokens', wide: true, html: renderTokensPage() },
    { id: 'install', title: 'Install and upgrade', dir: 'guides/install-and-upgrade', wide: false, html: renderInstallGuidePage(packages) },
    { id: 'bootstrap', title: 'With and without Bootstrap', dir: 'guides/bootstrap', wide: false, html: renderBootstrapGuidePage() },
    { id: 'frameworks', title: 'Using components outside 11ty', dir: 'guides/frameworks', wide: false, html: renderFrameworksGuidePage() },
    { id: 'screen-reader', title: 'Manual screen reader validation', dir: 'guides/screen-reader-reviews', wide: false, html: renderScreenReaderGuidePage(packages) },
  ];

  for (const page of guidePages) {
    const outDir = path.join(DIST_DIR, page.dir);
    mkdirSync(outDir, { recursive: true });
    writeFileSync(
      path.join(outDir, 'index.html'),
      renderShell({
        title: page.title,
        packages,
        activeDocId: page.id,
        wideLayout: page.wide,
        mainContent: page.html,
      })
    );
  }

  writeFileSync(path.join(DIST_DIR, 'index.html'), renderIndexPage(packages));
  writeFileSync(
    path.join(DIST_DIR, 'catalog.json'),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        pathPrefix: PATH_PREFIX,
        components: packages.map((p) => ({
          slug: p.slug,
          name: p.name,
          version: p.version,
          category: p.meta.category,
          delivery: p.meta.delivery,
          sourceHash: p.sourceHash,
          release: p.release,
          a11y: { state: p.a11y.state, label: p.a11y.label },
          screenReader: {
            state: p.screenReader.state,
            label: p.screenReader.label,
            validatedVersion: p.meta.screenReader?.validatedVersion || null,
          },
        })),
      },
      null,
      2
    ) + '\n'
  );

  return { distDir: DIST_DIR, count: packages.length, guidesCount: guidePages.length };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { distDir, count, guidesCount } = buildCatalog();
  console.log(`Built component catalog (${count} packages, ${guidesCount} documentation pages) -> ${path.relative(REPO_ROOT, distDir)}/`);
}
