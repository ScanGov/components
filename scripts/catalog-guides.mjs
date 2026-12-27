// Content generators for the ScanGov component library documentation pages:
//   /tokens/                         — complete --sg-* design token reference
//   /guides/install-and-upgrade/     — installing, upgrading, and releasing via GitHub
//   /guides/bootstrap/               — using components with and without Bootstrap 5
//   /guides/frameworks/              — Node SSR, plain HTML, Vue 3, Svelte 5, and Preact
//   /guides/screen-reader-reviews/   — flipping screenReader.validatedVersion in GitHub

import { TOKEN_GROUPS } from '../packages/tokens/tokens-data.js';

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function codeBlock(id, label, code) {
  return `<div class="sg-doc-source-block">`
    + `<div class="sg-doc-codebar">`
    + `<span class="sg-doc-filename">${esc(label)}</span>`
    + `<button type="button" class="sg-btn sg-btn--sm" data-copy-target="${esc(id)}">Copy</button>`
    + `</div>`
    + `<pre class="sg-doc-code" tabindex="0"><code id="${esc(id)}">${esc(code)}</code></pre>`
    + `</div>`;
}

function tokenSwatchCell(token) {
  if (token.kind === 'pair') {
    const fg = token.fgToken ? `var(${token.fgToken})` : 'var(--sg-text)';
    return `<span class="sg-token-chip" style="background:var(${esc(token.name)});color:${fg};">Aa</span>`;
  }
  if (token.kind === 'surface') {
    return `<span class="sg-token-chip" style="background:var(${esc(token.name)});color:var(--sg-text);">Aa</span>`;
  }
  if (token.kind === 'text') {
    const onStatus = token.name.includes('status-success')
      ? 'var(--sg-status-success-bg)'
      : token.name.includes('status-warning')
        ? 'var(--sg-status-warning-bg)'
        : token.name.includes('status-danger')
          ? 'var(--sg-status-danger-bg)'
          : token.name.includes('status-inaccessible')
            ? 'var(--sg-status-inaccessible-bg)'
            : token.name === '--sg-primary-text'
              ? 'var(--sg-primary)'
              : 'var(--sg-bg)';
    return `<span class="sg-token-chip" style="background:${onStatus};color:var(${esc(token.name)});">Aa</span>`;
  }
  if (token.kind === 'mark' || token.kind === 'border') {
    return `<span class="sg-token-bar" style="background:var(${esc(token.name)});" aria-hidden="true"></span>`;
  }
  return `<span class="sg-doc-note" style="margin:0;">Value</span>`;
}

export function renderTokensPage() {
  const sections = TOKEN_GROUPS.map((group) => {
    const rows = group.tokens.map((t) => (
      `<tr>`
      + `<td>${tokenSwatchCell(t)}</td>`
      + `<th scope="row"><code>${esc(t.name)}</code></th>`
      + `<td><code>${esc(t.dark)}</code></td>`
      + `<td><code>${esc(t.light)}</code></td>`
      + `<td><code>${esc(t.bootstrap)}</code></td>`
      + `<td>${esc(t.usage)}</td>`
      + `</tr>`
    )).join('');

    return `<section class="sg-doc-section" id="${esc(group.id)}">`
      + `<h2 id="heading-${esc(group.id)}">${esc(group.title)}</h2>`
      + `<p class="sg-doc-note">${esc(group.description)}</p>`
      + `<div class="sg-doc-table-wrap" tabindex="0" role="region" aria-label="${esc(group.title)}">`
      + `<table class="sg-doc-table">`
      + `<caption class="sg-visually-hidden">${esc(group.title)}</caption>`
      + `<thead><tr>`
      + `<th scope="col">Live</th>`
      + `<th scope="col">Token</th>`
      + `<th scope="col">Dark default</th>`
      + `<th scope="col">Light theme</th>`
      + `<th scope="col">Bootstrap variable</th>`
      + `<th scope="col">How components use it</th>`
      + `</tr></thead>`
      + `<tbody>${rows}</tbody>`
      + `</table></div></section>`;
  }).join('');

  const cascadeCode = `/* 1. Global tokens (@scangov/tokens/tokens.css) */
:root, [data-sg-theme="dark"], [data-bs-theme="dark"] {
  --sg-primary: #4fb8f0;
  --sg-status-success-bg: #7e9c1d;
}

/* 2. Optional Bootstrap bridge (@scangov/tokens/bootstrap-bridge.css) */
:root { --sg-primary: var(--bs-primary, #4fb8f0); }

/* 3. Component class or zero-specificity element hook */
.sg-grade-card--success { background-color: var(--sg-status-success-bg); }
:where(sg-calendar)     { --sg-cal-accent: var(--sg-primary); }

/* 4. Local override on one container or site (no !important needed) */
.county-theme sg-calendar { --sg-cal-accent: #1d6f42; }`;

  return `
    <h1>Design system tokens</h1>
    <p class="sg-doc-lead">
      Every ScanGov component reads CSS custom properties prefixed with <code>--sg-</code> from
      <code>@scangov/tokens/tokens.css</code>. Toggle the theme button in the header to inspect live
      swatches in both dark and light modes.
    </p>

    <section class="sg-doc-section">
      <h2 id="token-inheritance">How classes inherit design tokens</h2>
      <p class="sg-doc-note">
        Components never hard-code colors when a token exists, and interactive widgets expose zero-specificity
        <code>:where(...)</code> hooks so a site or section can override one accent without fighting selector weight.
      </p>
      ${codeBlock('tokens-cascade-code', 'Token inheritance cascade', cascadeCode)}
    </section>

    ${sections}
  `;
}

export function renderInstallGuidePage(packages) {
  const allDeps = `{\n  "dependencies": {\n${packages.map((p) => `    ${p.release.dependencyLine}`).join(',\n')}\n  }\n}`;
  const barPkg = packages.find((p) => p.slug === 'bar-chart') || packages[0];
  const tokensPkg = packages.find((p) => p.slug === 'tokens') || packages[0];

  return `
    <h1>Install and upgrade components</h1>
    <p class="sg-doc-lead">
      Each component is versioned and packed independently as a tarball attached to a GitHub Release on
      <code>ScanGov/components</code>. Other ScanGov repositories install exact versions with plain
      <code>npm</code> and need no npm registry account or authentication token.
    </p>

    <section class="sg-doc-section">
      <h2 id="install-repo">Install a component in a ScanGov repository</h2>
      <p class="sg-doc-note">
        Add <code>@scangov/tokens</code> and the component tarball addresses you need to the consuming repository's
        <code>package.json</code>, then run <code>npm install</code>. Standard <code>package-lock.json</code>
        records a cryptographic integrity hash for each tarball.
      </p>
      ${codeBlock('guide-install-json', 'package.json (all currently available packages)', allDeps)}
    </section>

    <section class="sg-doc-section">
      <h2 id="upgrade-one">Upgrade one component to a newer release</h2>
      <p class="sg-doc-note">
        Because each component has its own package name and release tag, you can upgrade
        <code>${esc(barPkg.name)}</code> without changing <code>${esc(tokensPkg.name)}</code> or any other package in the same repository.
      </p>
      ${codeBlock(
        'guide-upgrade-cmd',
        'Upgrade one component in a consuming repo',
        `# Example: upgrade @scangov/bar-chart from v0.1.0 to v0.2.0\nnpm install @scangov/bar-chart@https://github.com/ScanGov/components/releases/download/bar-chart-v0.2.0/scangov-bar-chart-0.2.0.tgz`
      )}
    </section>

    <section class="sg-doc-section">
      <h2 id="local-dev">Test local changes across sibling repositories before tagging</h2>
      <p class="sg-doc-note">
        While developing locally across <code>~/dev/scangov/*</code>, point <code>package.json</code> at the local package folder, test, and switch to the GitHub Release address once tagged.
      </p>
      ${codeBlock(
        'guide-local-file',
        'Local cross-repo dependency',
        `"dependencies": {\n  "@scangov/bar-chart": "file:../components/packages/bar-chart"\n}`
      )}
    </section>

    <section class="sg-doc-section">
      <h2 id="publish-release">Publish a new component version on GitHub</h2>
      <ol class="sg-doc-prose-list">
        <li>Update <code>"version"</code> in <code>packages/&lt;slug&gt;/package.json</code> (for example <code>0.2.0</code>).</li>
        <li>Run <code>npm test</code> and <code>npm run verify:a11y</code> so <code>verification.json</code> stamps the new version and file hash.</li>
        <li>Commit and push to <code>main</code>, then tag and push <code>&lt;slug&gt;-v&lt;version&gt;</code>. The <code>Release component</code> GitHub Action packs the tarball and creates the GitHub Release automatically.</li>
      </ol>
      ${codeBlock(
        'guide-release-tag',
        'Tagging an independent component release',
        `git tag bar-chart-v0.2.0\ngit push origin bar-chart-v0.2.0`
      )}
    </section>
  `;
}

export function renderBootstrapGuidePage() {
  const withoutBs = `<!doctype html>
<html lang="en" data-sg-theme="dark">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>County scorecard</title>
  <link rel="stylesheet" href="/css/tokens.css">
  <link rel="stylesheet" href="/css/grade-card.css">
  <link rel="stylesheet" href="/css/bar-chart.css">
</head>
<body>
  <a class="sg-skip-link" href="#main-content">Skip to main content</a>
  <main id="main-content">
    <div class="sg-grade-grid">
      <!-- Output of renderGradeCard(...) -->
    </div>
  </main>
</body>
</html>`;

  const withBs = `<!-- Existing Bootstrap 5 + scangov.css site (scangov.org, scangov.com, standards, docs, my.scangov.com) -->
<link rel="stylesheet" href="/assets/bootstrap/css/bootstrap.min.css">
<link rel="stylesheet" href="/css/scangov.css">
<link rel="stylesheet" href="/css/tokens.css">
<link rel="stylesheet" href="/css/bootstrap-bridge.css">
<link rel="stylesheet" href="/css/grade-card.css">
<link rel="stylesheet" href="/css/bar-chart.css">

<!-- Components sit cleanly inside Bootstrap grid rows or standalone .sg-* containers -->
<div class="container">
  <div class="row g-3">
    <div class="col-6 col-lg-3 d-flex align-items-stretch">
      <!-- renderGradeCard({ label: 'Overall', value: 'A', status: 'success' }) -->
    </div>
  </div>
</div>`;

  return `
    <h1>Using components with and without Bootstrap</h1>
    <p class="sg-doc-lead">
      Every component owns its own <code>.sg-*</code> classes, inline icons, and native HTML disclosures,
      so it works standalone on non-Bootstrap properties (such as county hosting sites) and drops cleanly
      into existing Bootstrap 5 ScanGov properties.
    </p>

    <section class="sg-doc-section">
      <h2 id="without-bootstrap">Without Bootstrap (standalone)</h2>
      <p class="sg-doc-note">
        Load <code>@scangov/tokens/tokens.css</code> plus only the component stylesheets the page uses.
        No Bootstrap CSS, Bootstrap JavaScript bundle, or icon font is required.
      </p>
      ${codeBlock('guide-no-bs', 'Standalone HTML shell without Bootstrap', withoutBs)}
    </section>

    <section class="sg-doc-section">
      <h2 id="with-bootstrap">With Bootstrap 5 and scangov.css</h2>
      <p class="sg-doc-note">
        <code>tokens.css</code> responds to both <code>[data-sg-theme="light"|"dark"]</code> and Bootstrap's
        <code>[data-bs-theme="light"|"dark"]</code> attribute automatically. Adding
        <code>@scangov/tokens/bootstrap-bridge.css</code> maps any page-level <code>--bs-*</code> overrides
        directly into <code>--sg-*</code> variables while keeping component selectors isolated from Bootstrap utilities
        and PurgeCSS passes.
      </p>
      ${codeBlock('guide-with-bs', 'Bootstrap 5 integration with bootstrap-bridge.css', withBs)}
    </section>

    <section class="sg-doc-section">
      <h2 id="conflict-free">How component classes stay conflict-free</h2>
      <ul class="sg-doc-prose-list">
        <li><strong>Scoped prefixes:</strong> Every selector starts with <code>.sg-</code> or a custom element tag such as <code>sg-calendar</code>, avoiding collisions with Bootstrap's <code>.card</code>, <code>.table</code>, <code>.btn</code>, and <code>.accordion</code> rules.</li>
        <li><strong>Native interactive primitives:</strong> Expandable chart tables use native <code>&lt;details&gt;</code> and <code>&lt;summary&gt;</code> instead of <code>data-bs-toggle="collapse"</code>, so interactive disclosures work even on pages that omit <code>bootstrap.bundle.min.js</code>.</li>
        <li><strong>Inline icons:</strong> Components embed small decorative Scalable Vector Graphics (SVG) icons with <code>fill: currentColor</code> rather than external icon-font classes.</li>
      </ul>
    </section>
  `;
}

export function renderFrameworksGuidePage() {
  const nodeSsr = `// Node or Architect Lambda handler (for example in my.scangov.com)
import { renderDocumentHead } from '@scangov/document-head';
import { renderGradeCardRow } from '@scangov/grade-card';
import { renderBarChart } from '@scangov/bar-chart';

export async function handler() {
  const head = renderDocumentHead({
    siteTitle: 'ScanGov',
    siteUrl: 'https://my.scangov.com',
    pageUrl: '/public/jones/report',
    title: 'Public report',
    stylesheets: ['/css/tokens.css', '/css/grade-card.css', '/css/bar-chart.css'],
  });
  const cards = renderGradeCardRow([
    { label: 'Overall', value: 'A', status: 'success', footer: 'Score 94%' },
    { label: 'Accessibility', value: 'B', status: 'warning', footer: 'Score 82%' },
  ]);
  const chart = renderBarChart({
    id: 'failing-checks',
    title: 'Top failing checks',
    rows: [{ key: 'contrast', label: 'Low text contrast', value: 4 }],
  });
  return {
    statusCode: 200,
    headers: { 'content-type': 'text/html; charset=utf-8' },
    body: \`<!doctype html><html lang="en"><head>\${head}</head><body><main id="main-content">\${cards}\${chart}</main></body></html>\`,
  };
}`;

  const vueExample = `// vite.config.js — tell Vue that <sg-*> tags are native Custom Elements
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

export default defineConfig({
  plugins: [
    vue({
      template: {
        compilerOptions: {
          isCustomElement: (tag) => tag.startsWith('sg-'),
        },
      },
    }),
  ],
});

<!-- DashboardView.vue -->
<script setup>
import '@scangov/tokens/tokens.css';
import '@scangov/grade-card/grade-card.css';
import '@scangov/bar-chart/bar-chart.css';
import '@scangov/bar-chart/client';
import '@scangov/calendar/calendar.css';
import '@scangov/calendar/client';

const chartSpec = {
  id: 'vue-failures',
  title: 'Failing checks by category',
  valueFormat: 'count',
  rows: [
    { key: 'contrast', label: 'Low text contrast', value: 14 },
    { key: 'labels', label: 'Missing form labels', value: 6 },
  ],
};

const meetingData = {
  categories: { review: 'Reviews' },
  events: [{ id: 1, title: 'Quarterly audit review', start: '2026-12-18T10:00', category: 'review' }],
};
</script>

<template>
  <!-- Zero-JS template component: bind directly to .sg-* classes -->
  <div class="sg-grade-card sg-grade-card--success">
    <div class="sg-grade-card__header"><span>Overall</span></div>
    <div class="sg-grade-card__body"><div class="sg-grade-card__value">A</div></div>
  </div>

  <!-- Interactive or data-bound Custom Elements: pass objects via .prop syntax -->
  <sg-bar-chart .spec="chartSpec" />
  <sg-calendar remember="off" .eventsData="meetingData" />
</template>`;

  const svelteExample = `<!-- Dashboard.svelte (Svelte 5) -->
<script>
  import '@scangov/tokens/tokens.css';
  import '@scangov/grade-card/grade-card.css';
  import '@scangov/bar-chart/bar-chart.css';
  import '@scangov/bar-chart/client';
  import '@scangov/calendar/calendar.css';
  import '@scangov/calendar/client';

  let { grade = 'A', chartSpec, meetingData } = $props();
</script>

<svelte:head>
  <title>Scorecard - ScanGov</title>
</svelte:head>

<div class="sg-grade-card sg-grade-card--success">
  <div class="sg-grade-card__header"><span>Overall</span></div>
  <div class="sg-grade-card__body"><div class="sg-grade-card__value">{grade}</div></div>
</div>

<!-- Svelte 5 automatically assigns matching setters on Custom Elements -->
<sg-bar-chart spec={chartSpec}></sg-bar-chart>
<sg-calendar remember="off" eventsData={meetingData}></sg-calendar>`;

  const preactExample = `// ScorecardApp.jsx (Preact 10+)
import '@scangov/tokens/tokens.css';
import '@scangov/grade-card/grade-card.css';
import '@scangov/bar-chart/bar-chart.css';
import '@scangov/bar-chart/client';
import '@scangov/calendar/calendar.css';
import '@scangov/calendar/client';

export function ScorecardApp({ chartSpec, meetingData, onViewChange }) {
  return (
    <section>
      <div class="sg-grade-card sg-grade-card--success">
        <div class="sg-grade-card__header"><span>Overall</span></div>
        <div class="sg-grade-card__body"><div class="sg-grade-card__value">A</div></div>
      </div>

      {/* Preact sets properties and binds CustomEvent listeners natively */}
      <sg-bar-chart spec={chartSpec} />
      <sg-calendar remember="off" eventsData={meetingData} onsg-view-change={onViewChange} />
    </section>
  );
}`;

  return `
    <h1>Using components outside 11ty</h1>
    <p class="sg-doc-lead">
      Every package works in Node server applications, plain HTML sites, Vue 3, Svelte 5, and Preact without
      framework wrapper packages. Display components use plain HTML and <code>.sg-*</code> CSS so they render
      on the first paint; interactive widgets add standard Custom Elements.
    </p>

    <section class="sg-doc-section">
      <h2 id="node-ssr">Node and Architect server rendering</h2>
      <p class="sg-doc-note">
        Import the pure JavaScript renderers directly in server handlers (such as <code>my.scangov.com</code>)
        to send pre-rendered HTML with zero client hydration cost.
      </p>
      ${codeBlock('fw-node-code', 'Server-rendered HTML in Node / Architect', nodeSsr)}
    </section>

    <section class="sg-doc-section">
      <h2 id="vue-3">Vue 3</h2>
      <p class="sg-doc-note">
        Register the <code>sg-</code> tag prefix as a native Custom Element in Vite, bind zero-JS components
        directly with <code>.sg-*</code> classes, and pass arrays or chart specs to Custom Elements with
        Vue's <code>.prop</code> modifier.
      </p>
      ${codeBlock('fw-vue-code', 'Vue 3 configuration and component usage', vueExample)}
    </section>

    <section class="sg-doc-section">
      <h2 id="svelte-5">Svelte 5</h2>
      <p class="sg-doc-note">
        Svelte 5 detects property setters on defined Custom Elements automatically, so <code>spec=&#123;chartSpec&#125;</code>
        and <code>eventsData=&#123;meetingData&#125;</code> pass rich objects without string serialization.
      </p>
      ${codeBlock('fw-svelte-code', 'Svelte 5 component usage', svelteExample)}
    </section>

    <section class="sg-doc-section">
      <h2 id="preact">Preact</h2>
      <p class="sg-doc-note">
        Preact 10+ supports Custom Element object properties and custom events (such as <code>onsg-view-change</code>) out of the box.
      </p>
      ${codeBlock('fw-preact-code', 'Preact component usage', preactExample)}
    </section>
  `;
}

export function renderScreenReaderGuidePage(packages) {
  const jsonExample = `{
  "slug": "grade-card",
  "title": "Grade and stat card",
  ...
  "screenReader": {
    "validatedVersion": "0.1.0",
    "reviewedAt": "2027-01-03",
    "reviewer": "Aaron",
    "assistiveTech": "VoiceOver + Safari 18 (macOS)",
    "notes": "Verified grade letter, status label, and standards info link."
  }
}`;

  const editRows = packages.map((p) => (
    `<tr>`
    + `<th scope="row"><code>${esc(p.name)}</code></th>`
    + `<td><code>v${esc(p.version)}</code></td>`
    + `<td><code>${esc(p.meta.a11yApplicable === false ? 'N/A' : (p.meta.screenReader?.validatedVersion || 'null'))}</code></td>`
    + `<td>${p.meta.a11yApplicable === false ? 'Not applicable (build-time template)' : `<a href="${esc(p.release.githubEditMetaUrl)}">Edit packages/${esc(p.slug)}/component.json in GitHub</a>`}</td>`
    + `</tr>`
  )).join('');

  return `
    <h1>Manual screen reader validation</h1>
    <p class="sg-doc-lead">
      Automated checks catch contrast, reflow, motion, and keyboard reachability issues, while human screen
      reader testing confirms real reading order and spoken announcements. Each package tracks manual sign-off
      against its exact version number inside GitHub.
    </p>

    <section class="sg-doc-section">
      <h2 id="mark-validated">Mark a component version as validated in GitHub</h2>
      <ol class="sg-doc-prose-list">
        <li>Open <code>packages/&lt;slug&gt;/component.json</code> in GitHub (use the direct edit links in the following table or on any component page).</li>
        <li>In the <code>"screenReader"</code> block at the bottom of the file, set <code>"validatedVersion"</code> to match the current <code>"version"</code> in <code>package.json</code> (for example <code>"0.1.0"</code>).</li>
        <li>Fill in <code>"reviewedAt"</code>, <code>"reviewer"</code>, <code>"assistiveTech"</code>, and any short <code>"notes"</code>, then commit to <code>main</code>. GitHub Pages rebuilds the catalog with the green <strong>Screen reader validated</strong> badge.</li>
      </ol>
      ${codeBlock('sr-json-flag', 'packages/<slug>/component.json', jsonExample)}
    </section>

    <section class="sg-doc-section">
      <h2 id="version-bumps">What happens when a component version bumps</h2>
      <p class="sg-doc-note">
        You never need to remember to clear the flag on a future upgrade. As soon as <code>packages/&lt;slug&gt;/package.json</code>
        increments from <code>"0.1.0"</code> to <code>"0.1.1"</code> or <code>"0.2.0"</code>, <code>validatedVersion</code>
        no longer matches the package version, and the catalog automatically downgrades the badge to
        <strong>Needs screen reader review for v0.2.0 (last validated v0.1.0)</strong>.
      </p>
    </section>

    <section class="sg-doc-section">
      <h2 id="github-edit-links">Direct GitHub edit links by package</h2>
      <div class="sg-doc-table-wrap" tabindex="0" role="region" aria-label="GitHub component.json edit links">
        <table class="sg-doc-table">
          <caption class="sg-visually-hidden">Component versions and direct GitHub edit links for screen reader validation</caption>
          <thead>
            <tr>
              <th scope="col">Package</th>
              <th scope="col">Current version</th>
              <th scope="col">validatedVersion in file</th>
              <th scope="col">Edit file in GitHub</th>
            </tr>
          </thead>
          <tbody>${editRows}</tbody>
        </table>
      </div>
    </section>

    <section class="sg-doc-section">
      <h2 id="review-checklist">Screen reader review checklist</h2>
      <ul class="sg-doc-prose-list">
        <li><strong>Heading and landmark structure:</strong> Headings step in order without skips and figure captions name the population clearly.</li>
        <li><strong>Spoken labels and values:</strong> Grade cards, buttons, icons, and links announce clear names without relying on color or visual position.</li>
        <li><strong>Keyboard and focus flow:</strong> Every control is reachable with Tab or arrow keys, focus never traps, and disclosures return focus cleanly.</li>
        <li><strong>Polite live announcements:</strong> View switches, filters, and clipboard actions announce brief updates via <code>role="status"</code> without interrupting navigation.</li>
        <li><strong>Data table parity:</strong> Every chart's expandable <code>&lt;details&gt;</code> data table exposes <code>&lt;caption&gt;</code>, <code>scope="col"</code>, and <code>scope="row"</code> cells matching the visual marks.</li>
      </ul>
    </section>

    <section class="sg-doc-section">
      <h2 id="cli-helper">Optional command-line helper</h2>
      <p class="sg-doc-note">
        If you are already working in a terminal checkout, this script updates the exact same <code>screenReader</code> fields in <code>component.json</code>:
      </p>
      ${codeBlock(
        'sr-cli-helper',
        'Update component.json from the command line',
        `npm run record:sr -- grade-card --reviewer "Aaron" --at "VoiceOver + Safari 18 (macOS)" --notes "Verified grade letter and info link."`
      )}
    </section>
  `;
}
