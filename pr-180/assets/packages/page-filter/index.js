// Zero-JS pre-rendered HTML generator for @scangov/page-filter.
// Without client JavaScript, every section and list item renders cleanly on the page.
// With @scangov/page-filter/client loaded, <sg-filter> prepends a search input,
// Open/Close all disclosure button, and polite match counter.

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Render a pre-rendered list or grouped <details> sections wrapped in <sg-filter>.
 *
 * @param {object} options
 * @param {string} [options.label="Filter this page"]
 * @param {number} [options.min=12] - Minimum leaf <li> count before the filter bar activates
 * @param {string} [options.placeholder=""]
 * @param {Array<{title: string, open?: boolean, items: Array<{label: string, href?: string, meta?: string}>}>} [options.groups]
 * @param {Array<{label: string, href?: string, meta?: string}>} [options.items]
 */
export function renderFilterableList({
  label = 'Filter this page',
  min = 12,
  placeholder = '',
  groups = [],
  items = [],
} = {}) {
  const attrs = [
    `label="${esc(label)}"`,
    `min="${Number.isFinite(min) ? min : 12}"`,
    placeholder ? `placeholder="${esc(placeholder)}"` : '',
  ].filter(Boolean).join(' ');

  const renderItem = (item) => {
    const title = item.href
      ? `<a href="${esc(item.href)}">${esc(item.label)}</a>`
      : esc(item.label);
    const meta = item.meta ? ` <span class="sg-filter-meta">${esc(item.meta)}</span>` : '';
    return `<li>${title}${meta}</li>`;
  };

  let inner = '';
  if (groups.length > 0) {
    inner = groups.map((group) => (
      `<details class="sg-filter-section"${group.open ? ' open' : ''}>`
      + `<summary class="sg-filter-summary">${esc(group.title)}</summary>`
      + `<ul class="sg-filter-list">${(group.items || []).map(renderItem).join('')}</ul>`
      + `</details>`
    )).join('\n');
  } else {
    inner = `<ul class="sg-filter-list">${(items || []).map(renderItem).join('')}</ul>`;
  }

  return `<sg-filter ${attrs}>\n${inner}\n</sg-filter>`;
}
