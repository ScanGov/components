// Zero-JS page hero band, scan metadata list, info-icon link, tag badges,
// and resource link renderers for @scangov/page-header.
// Unifies jumbotron-default.html, details.html, last-scan.html, info-icon.html,
// post-badges.html, post-links.html, and who-list.html.

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const INFO_SVG = `<svg class="sg-info-icon__svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="9"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`;

/**
 * Render an inline accessible info icon link (replaces info-icon.html).
 */
export function renderInfoIcon({
  href = 'https://docs.scangov.org/scans/',
  label = 'More about scan timing',
} = {}) {
  return `<a class="sg-info-icon" href="${esc(href)}" aria-label="${esc(label)}" title="${esc(label)}">${INFO_SVG}</a>`;
}

/**
 * Render the monospace scan metadata list under a profile or pulse heading
 * (replaces details.html and last-scan.html).
 */
export function renderScanDetails({
  managedBy = '',
  managedByHref = '',
  status = '',
  statusHref = '',
  pagesText = '',
  upsellHref = '',
  upsellLabel = 'Get full site scan',
  lastScan = '',
  infoHref = 'https://docs.scangov.org/scans/',
  infoLabel = 'How often ScanGov scans this site',
} = {}) {
  const rows = [];
  if (managedBy) {
    const org = managedByHref ? `<a href="${esc(managedByHref)}">${esc(managedBy)}</a>` : esc(managedBy);
    rows.push(`<li>Managed by: ${org}</li>`);
  }
  if (status) {
    const st = statusHref ? `<a href="${esc(statusHref)}">${esc(status)}</a>` : esc(status);
    rows.push(`<li>Status: ${st}</li>`);
  }
  if (pagesText) {
    const up = upsellHref ? ` &middot; <a href="${esc(upsellHref)}">${esc(upsellLabel)}</a>` : '';
    rows.push(`<li>Pages: ${esc(pagesText)}${up}</li>`);
  }
  if (lastScan) {
    const info = infoHref ? ` ${renderInfoIcon({ href: infoHref, label: infoLabel })}` : '';
    rows.push(`<li>Last scan: <span>${esc(lastScan)}</span>${info}</li>`);
  }
  if (!rows.length) return '';
  return `<ul class="sg-scan-details">${rows.join('')}</ul>`;
}

/**
 * Render topic or standard badges above a title (replaces post-badges.html).
 */
export function renderTagBadges(tags = []) {
  if (!tags.length) return '';
  const items = tags.map((tag) => {
    const label = typeof tag === 'string' ? tag : tag.label;
    const href = typeof tag === 'object' ? tag.href : '';
    return href
      ? `<a class="sg-tag-badge" href="${esc(href)}">${esc(label)}</a>`
      : `<span class="sg-tag-badge">${esc(label)}</span>`;
  }).join('');
  return `<div class="sg-tag-badges">${items}</div>`;
}

/**
 * Render related reference links at the bottom of a guide or standard (replaces post-links.html & who-list.html).
 */
export function renderResourceLinks(links = [], { heading = 'References and audiences', headingLevel = 2 } = {}) {
  if (!links.length) return '';
  const h = Math.min(Math.max(Number(headingLevel) || 2, 2), 6);
  const items = links.map((l) => (
    `<li><a href="${esc(l.href)}">${esc(l.label)}</a>${l.note ? ` — <span class="sg-resource-note">${esc(l.note)}</span>` : ''}</li>`
  )).join('');
  return `<div class="sg-resource-links">`
    + (heading ? `<h${h} class="sg-resource-links__heading">${esc(heading)}</h${h}>` : '')
    + `<ul class="sg-resource-links__list">${items}</ul>`
    + `</div>`;
}

/**
 * Render the full ScanGov hero / jumbotron band (replaces jumbotron-default.html).
 */
export function renderPageHeader({
  title = '',
  description = '',
  descriptionHtml = '',
  headingLevel = 1,
  tags = [],
  details = null,
  breadcrumbHtml = '',
  extraHtml = '',
  noBorder = false,
} = {}) {
  const h = Math.min(Math.max(Number(headingLevel) || 1, 1), 6);
  const lead = descriptionHtml
    ? `<p class="sg-page-hero__lead">${descriptionHtml}</p>`
    : (description ? `<p class="sg-page-hero__lead">${esc(description)}</p>` : '');
  const detailsHtml = details ? renderScanDetails(details) : '';

  return `<div class="sg-page-hero${noBorder ? ' sg-page-hero--borderless' : ''}">`
    + breadcrumbHtml
    + renderTagBadges(tags)
    + (title ? `<h${h} class="sg-page-hero__title">${esc(title)}</h${h}>` : '')
    + lead
    + detailsHtml
    + extraHtml
    + `</div>`;
}
