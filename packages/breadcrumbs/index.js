// Zero-JS breadcrumb renderers for @scangov/breadcrumbs:
// - renderBreadcrumb(items, options): standard or profile hierarchical breadcrumb trail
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

const POINTER_SVG = `<svg class="sg-breadcrumb__icon" viewBox="0 0 512 512" fill="currentColor" aria-hidden="true" focusable="false"><path d="M480 96c17.7 0 32 14.3 32 32s-14.3 32-32 32l-208 0 0-64 208 0zM320 288c17.7 0 32 14.3 32 32s-14.3 32-32 32l-64 0c-17.7 0-32-14.3-32-32s14.3-32 32-32l64 0zm64-64c0 17.7-14.3 32-32 32l-48 0c-17.7 0-32-14.3-32-32s14.3-32 32-32l48 0c17.7 0 32 14.3 32 32zM288 384c17.7 0 32 14.3 32 32s-14.3 32-32 32l-64 0c-17.7 0-32-14.3-32-32s14.3-32 32-32l64 0zm-88-96l.6 0c-5.4 9.4-8.6 20.3-8.6 32c0 13.2 4 25.4 10.8 35.6C177.9 364.3 160 388.1 160 416c0 11.7 3.1 22.6 8.6 32l-8.6 0C71.6 448 0 376.4 0 288l0-61.7c0-42.4 16.9-83.1 46.9-113.1l11.6-11.6C82.5 77.5 115.1 64 149 64l27 0c35.3 0 64 28.7 64 64l0 88c0 22.1-17.9 40-40 40s-40-17.9-40-40l0-56c0-8.8-7.2-16-16-16s-16 7.2-16 16l0 56c0 39.8 32.2 72 72 72z"/></svg>`;

/**
 * Render a hierarchical breadcrumb trail (replaces breadcrumb-default.html & app breadcrumb bars).
 *
 * @param {Array<{label?: string, href?: string, html?: string, current?: boolean}>} items
 * @param {object} [options]
 * @param {string} [options.ariaLabel="Breadcrumb"]
 * @param {'default'|'profile'} [options.variant="default"]
 * @param {boolean} [options.showPointer=false]
 */
export function renderBreadcrumb(items = [], {
  ariaLabel = 'Breadcrumb',
  variant = 'default',
  showPointer = false,
} = {}) {
  if (!items.length) return '';
  const isProfile = variant === 'profile';
  const listHtml = items.map((item, idx) => {
    const isCurrent = item.current ?? (!item.html && !item.href && idx === items.length - 1);
    const lead = showPointer && idx === 0 ? POINTER_SVG : '';
    let content;
    if (item.html) {
      content = item.html;
    } else if (item.href && !isCurrent) {
      content = `<a class="sg-breadcrumb__link" href="${esc(item.href)}">${esc(item.label)}</a>`;
    } else {
      content = `<span class="sg-breadcrumb__current">${esc(item.label)}</span>`;
    }
    return `<li class="sg-breadcrumb__item"${isCurrent ? ' aria-current="page"' : ''}>${lead}${content}</li>`;
  }).join('');

  return `<nav class="sg-breadcrumb-nav${isProfile ? ' sg-breadcrumb-nav--profile' : ''}" aria-label="${esc(ariaLabel)}">`
    + `<ol class="sg-breadcrumb${isProfile ? ' sg-breadcrumb--profile' : ''}">${listHtml}</ol>`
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
