// Zero-JS search form and <sg-search> container renderers for @scangov/site-search.
// Without client JavaScript, the form submits a standard GET ?q= query to action.
// With @scangov/site-search/client loaded, <sg-search> searches a static JSON index
// or an in-memory .pages array and announces match counts politely.

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Render a standalone accessible search form (replaces search.html).
 */
export function renderSearchForm({
  id = 'sg-search-input',
  action = '/search/',
  paramName = 'q',
  label = 'Search',
  ariaLabel = '',
  hideLabel = true,
  placeholder = 'Search',
  submitLabel = 'Go',
  value = '',
} = {}) {
  const labelClass = hideLabel ? 'sg-visually-hidden' : 'sg-search-label';
  const landmarkLabel = ariaLabel || label || 'Site search';
  return `<form class="sg-search-form" role="search" aria-label="${esc(landmarkLabel)}" action="${esc(action)}" method="get">`
    + `<label class="${labelClass}" for="${esc(id)}">${esc(label)}</label>`
    + `<div class="sg-search-group">`
    + `<input class="sg-search-input" id="${esc(id)}" name="${esc(paramName)}" type="search" autocomplete="off" placeholder="${esc(placeholder)}" value="${esc(value)}">`
    + `<button type="submit" class="sg-search-submit">${esc(submitLabel)}</button>`
    + `</div>`
    + `</form>`;
}

/**
 * Render the full <sg-search> progressive-enhancement block with status region
 * and ordered results list.
 */
export function renderSiteSearch({
  src = '',
  pages = null,
  syncUrl = true,
  ...formOptions
} = {}) {
  const attrs = [
    src ? `src="${esc(src)}"` : '',
    syncUrl === false ? 'sync-url="off"' : '',
  ].filter(Boolean).join(' ');
  const embedded = Array.isArray(pages)
    ? `<script type="application/json" data-sg-search-pages>${JSON.stringify(pages).replace(/</g, '\\u003c')}</script>`
    : '';
  return `<sg-search${attrs ? ` ${attrs}` : ''}>`
    + renderSearchForm(formOptions)
    + embedded
    + `<p class="sg-search-status" data-status role="status" aria-live="polite"></p>`
    + `<ol class="sg-search-results" data-results></ol>`
    + `</sg-search>`;
}
