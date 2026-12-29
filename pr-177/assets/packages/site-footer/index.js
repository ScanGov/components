// Zero-JS site footer, CTA band, social/connect callout, related links callout,
// and 404 page block renderers for @scangov/site-footer.
// Unifies footer.html, cta.html, feedback.html, connect.html, related.html,
// scangov.html, and 404.html.

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const HEART_SVG = `<svg class="sg-footer-icon" viewBox="0 0 24 24" fill="currentColor" role="img" aria-label="Heart"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>`;
const INFO_CIRCLE_SVG = `<svg class="sg-callout-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="9"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`;

/**
 * Render the multi-column ScanGov site footer (replaces footer.html).
 * Uses native <footer> without redundant role="contentinfo" so it acts as a
 * top-level landmark when placed in <body> and stays valid inside <section> previews.
 */
export function renderSiteFooter({
  columns = [],
  orgName = 'ScanGov',
  orgUrl = 'https://scangov.com',
} = {}) {
  const colsHtml = columns.length
    ? `<div class="sg-site-footer__grid">`
      + columns.map((col) => {
          const items = (col.items || col || []).map((item) => (
            `<li><a class="sg-site-footer__link" href="${esc(item.url || item.href)}">${esc(item.title || item.label)}</a></li>`
          )).join('');
          const heading = col.heading ? `<p class="sg-site-footer__heading">${esc(col.heading)}</p>` : '';
          return `<div class="sg-site-footer__col">${heading}<ul class="sg-site-footer__list">${items}</ul></div>`;
        }).join('')
      + `</div>`
    : '';

  const credit = orgName
    ? `<div class="sg-site-footer__credit"><p>Built with ${HEART_SVG} by <a href="${esc(orgUrl)}" rel="noopener noreferrer">${esc(orgName)}</a></p></div>`
    : '';

  return `<footer class="sg-site-footer">${colsHtml}${credit}</footer>`;
}

/**
 * Render the ScanGov call-to-action band (replaces cta.html and feedback.html).
 * Pass `inline: true` for in-flow placement or previews; default fixed band
 * auto-hides while the hero or footer is in view when client.js is loaded.
 */
export function renderCtaBand({
  primaryHref = 'https://scangov.com/plans/',
  primaryLabel = 'Get started',
  secondaryHref = 'https://scangov.com/demo/',
  secondaryLabel = 'Schedule demo',
  ariaLabel = 'Get started and schedule a demo',
  inline = false,
} = {}) {
  return `<div class="sg-cta-band${inline ? ' sg-cta-band--inline' : ''}" data-sg-cta-band role="region" aria-label="${esc(ariaLabel)}">`
    + `<div class="sg-cta-band__inner">`
    + `<a class="sg-cta-btn sg-cta-btn--primary" href="${esc(primaryHref)}">${esc(primaryLabel)}</a>`
    + (secondaryHref ? `<a class="sg-cta-btn" href="${esc(secondaryHref)}">${esc(secondaryLabel)}</a>` : '')
    + `</div>`
    + `</div>`;
}

/**
 * Render the "Connect with ScanGov" callout with role="note" (replaces connect.html).
 */
export function renderConnectCallout({
  heading = 'Connect with ScanGov',
  headingLevel = 2,
  ariaLabel = 'Social and community links',
  links = [
    { label: 'ScanGov plans', href: 'https://scangov.com/plans' },
    { label: 'GitHub', href: 'https://github.com/ScanGov' },
    { label: 'LinkedIn', href: 'https://www.linkedin.com/company/scangov/' },
    { label: 'RSS feed', href: '/feed.xml' },
  ],
} = {}) {
  const h = Math.min(Math.max(Number(headingLevel) || 2, 2), 6);
  const items = links.map((l) => `<li><a class="sg-connect-pill" href="${esc(l.href)}">${esc(l.label)}</a></li>`).join('');
  return `<div class="sg-callout" role="note">`
    + `<h${h} class="sg-callout__title">${esc(heading)}</h${h}>`
    + `<nav aria-label="${esc(ariaLabel)}"><ul class="sg-connect-list">${items}</ul></nav>`
    + `</div>`;
}

/**
 * Render a related standards/guides note box with role="note" (replaces related.html & scangov.html).
 */
export function renderRelatedCallout(items = [], { heading = 'Related resources', headingLevel = 2, description = '' } = {}) {
  const h = Math.min(Math.max(Number(headingLevel) || 2, 2), 6);
  const list = items.length
    ? `<ul class="sg-callout__list">${items.map((it) => `<li><a href="${esc(it.href)}">${esc(it.label)}</a>${it.summary ? ` — ${esc(it.summary)}` : ''}</li>`).join('')}</ul>`
    : '';
  return `<div class="sg-callout" role="note">`
    + `<h${h} class="sg-callout__title">${esc(heading)}</h${h}>`
    + (description ? `<p class="sg-callout__desc">${esc(description)}</p>` : '')
    + list
    + `</div>`;
}

/**
 * Render the ScanGov 404 recovery block (replaces 404.html, matching page.find.failed).
 */
export function renderNotFoundBlock({
  messageText = "We can't find that page.",
  links = [
    { label: 'ScanGov', href: 'https://scangov.com' },
    { label: 'Project ScanGov', href: 'https://scangov.org' },
    { label: 'ScanGov Standards', href: 'https://standards.scangov.org' },
    { label: 'ScanGov Docs', href: 'https://docs.scangov.org' },
  ],
} = {}) {
  return `<div class="sg-not-found">`
    + `<div class="sg-not-found__notice"><span class="sg-not-found__badge" aria-hidden="true">${INFO_CIRCLE_SVG}</span><span>${esc(messageText)}</span></div>`
    + `<p class="sg-not-found__intro">These links may help:</p>`
    + `<ul class="sg-not-found__list">${links.map((l) => `<li><a href="${esc(l.href)}">${esc(l.label)}</a></li>`).join('')}</ul>`
    + `</div>`;
}
