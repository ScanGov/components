// Zero-JS windowed pagination and topic filter pill/tab renderers for @scangov/pagination.
// Unifies _includes/pagination.html, public/js/pagination.mjs, and _includes/filter-pill.html.

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Compute visible 1-based page numbers with null gaps for ellipses.
 */
export function paginationWindow(currentPage, totalPages, radius = 2) {
  const out = [];
  let lastShown = 0;
  for (let p = 1; p <= totalPages; p++) {
    if (p === 1 || p === totalPages || (p >= currentPage - radius && p <= currentPage + radius)) {
      if (lastShown && p - lastShown > 1) out.push(null);
      out.push(p);
      lastShown = p;
    }
  }
  return out;
}

/**
 * Render windowed pagination as static links (`mode: "link"`) or client buttons (`mode: "button"`).
 */
export function renderPagination({
  currentPage = 1,
  totalPages = 1,
  hrefs = [],
  basePath = '/page/',
  mode = 'link',
  ariaLabel = 'Page navigation',
  showSummary = true,
  windowRadius = 2,
} = {}) {
  if (totalPages <= 1) return '';
  const current = Math.min(Math.max(Number(currentPage) || 1, 1), totalPages);
  const pageHref = (p) => {
    if (Array.isArray(hrefs) && hrefs[p - 1]) return hrefs[p - 1];
    return p === 1 ? basePath.replace(/page\/?$/, '') || '/' : `${basePath.replace(/\/?$/, '/')}${p}/`;
  };

  const makeControl = (page, text, { disabled = false, active = false, label = '' } = {}) => {
    const aria = [
      label ? `aria-label="${esc(label)}"` : '',
      active ? 'aria-current="page"' : '',
    ].filter(Boolean).join(' ');

    if (mode === 'button') {
      return `<button type="button" class="sg-page-link${active ? ' is-active' : ''}" data-page="${page}"${disabled ? ' disabled' : ''}${aria ? ` ${aria}` : ''}>${esc(text)}</button>`;
    }
    if (disabled) {
      return `<span class="sg-page-link is-disabled" aria-disabled="true">${esc(text)}</span>`;
    }
    return `<a class="sg-page-link${active ? ' is-active' : ''}" href="${esc(pageHref(page))}"${aria ? ` ${aria}` : ''}>${esc(text)}</a>`;
  };

  const steps = paginationWindow(current, totalPages, windowRadius);
  const items = [
    `<li class="sg-page-item">${makeControl(current - 1, 'Previous', { disabled: current <= 1, label: 'Previous page' })}</li>`,
    ...steps.map((step) => (
      step === null
        ? `<li class="sg-page-item"><span class="sg-page-ellipsis" aria-hidden="true">…</span></li>`
        : `<li class="sg-page-item">${makeControl(step, String(step), { active: step === current })}</li>`
    )),
    `<li class="sg-page-item">${makeControl(current + 1, 'Next', { disabled: current >= totalPages, label: 'Next page' })}</li>`,
  ].join('');

  return `<div class="sg-pagination-wrap">`
    + `<nav aria-label="${esc(ariaLabel)}"><ul class="sg-pagination">${items}</ul></nav>`
    + (showSummary ? `<p class="sg-pagination-summary">Page ${current} of ${totalPages}</p>` : '')
    + `</div>`;
}

/**
 * Render ScanGov topic filter pills or folder-style filter tabs (replaces filter-pill.html).
 */
export function renderFilterPills(items = [], { variant = 'pills', ariaLabel = 'Topic filter' } = {}) {
  if (!items.length) return '';
  const isTabs = variant === 'tabs';
  const listHtml = items.map((item) => {
    const active = Boolean(item.active);
    const countHtml = item.count !== undefined && item.count !== null
      ? ` <span class="sg-filter-pill__count">${esc(item.count)}</span>`
      : '';
    return `<li>`
      + `<a class="sg-filter-pill${isTabs ? ' sg-filter-pill--tab' : ''}${active ? ' is-active' : ''}" href="${esc(item.href || '#')}"${active ? ' aria-current="page"' : ''}>`
      + `<span>${esc(item.label)}</span>${countHtml}`
      + `</a></li>`;
  }).join('');

  return `<nav aria-label="${esc(ariaLabel)}">`
    + `<ul class="sg-filter-pills${isTabs ? ' sg-filter-pills--tabs' : ''}">${listHtml}</ul>`
    + `</nav>`;
}
