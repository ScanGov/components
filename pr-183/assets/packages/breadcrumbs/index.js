// Zero-JS breadcrumb renderers for @scangov/breadcrumbs:
// - renderBreadcrumb(items): standard hierarchical breadcrumb trail
// - renderProfileBreadcrumb(opts): ScanGov organization / scanned domain breadcrumb

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function slugify(value) {
  return String(value ?? '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const POINTER_SVG = `<svg class="sg-breadcrumb__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg>`;

/**
 * Render a standard hierarchical breadcrumb trail (replaces breadcrumb-default.html).
 *
 * @param {Array<{label: string, href?: string, current?: boolean}>} items
 * @param {object} [options]
 * @param {string} [options.ariaLabel="Breadcrumb"]
 */
export function renderBreadcrumb(items = [], { ariaLabel = 'Breadcrumb' } = {}) {
  if (!items.length) return '';
  const listHtml = items.map((item, idx) => {
    const isCurrent = item.current ?? idx === items.length - 1;
    const content = item.href && !isCurrent
      ? `<a class="sg-breadcrumb__link" href="${esc(item.href)}">${esc(item.label)}</a>`
      : `<span class="sg-breadcrumb__current">${esc(item.label)}</span>`;
    return `<li class="sg-breadcrumb__item"${isCurrent ? ' aria-current="page"' : ''}>${content}</li>`;
  }).join('');

  return `<nav class="sg-breadcrumb-nav" aria-label="${esc(ariaLabel)}">`
    + `<ol class="sg-breadcrumb">${listHtml}</ol>`
    + `</nav>`;
}

/**
 * Render the monospace organization / domain profile breadcrumb (replaces breadcrumb-profile.html).
 */
export function renderProfileBreadcrumb({
  orgName = '',
  orgHref = '',
  domain = '',
  domainHref = '',
  orgPage = false,
  ariaLabel = 'Profile breadcrumb',
} = {}) {
  const resolvedOrgHref = orgHref || (orgName ? `/org/${slugify(orgName)}/` : '');
  const resolvedDomainHref = domainHref || (domain ? `/profile/${slugify(domain)}/overall/` : '');

  if (orgPage && orgName) {
    return `<nav class="sg-breadcrumb-nav sg-breadcrumb-nav--profile" aria-label="${esc(ariaLabel)}">`
      + `<ol class="sg-breadcrumb sg-breadcrumb--profile">`
      + `<li class="sg-breadcrumb__item" aria-current="page">${POINTER_SVG}<a class="sg-breadcrumb__link" href="${esc(resolvedOrgHref)}">${esc(orgName)}</a></li>`
      + `</ol>`
      + `</nav>`;
  }

  return `<nav class="sg-breadcrumb-nav sg-breadcrumb-nav--profile" aria-label="${esc(ariaLabel)}">`
    + `<ol class="sg-breadcrumb sg-breadcrumb--profile">`
    + (orgName ? `<li class="sg-breadcrumb__item">${POINTER_SVG}<a class="sg-breadcrumb__link" href="${esc(resolvedOrgHref)}">${esc(orgName)}</a></li>` : '')
    + (domain ? `<li class="sg-breadcrumb__item" aria-current="page">${!orgName ? POINTER_SVG : ''}<a class="sg-breadcrumb__link" href="${esc(resolvedDomainHref)}">${esc(domain)}</a></li>` : '')
    + `</ol>`
    + `</nav>`;
}
