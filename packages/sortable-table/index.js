// Zero-JS accessible data table and WCAG success-criterion cell renderers
// for @scangov/sortable-table. Replaces tablesort-vendor.js, tablesort-init.js,
// public/templates/tables.html, and _includes/wcag-cell.html.

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Compute zero-padded 6-digit sort key so WCAG 1.4.3 ("010403") sorts before
 * 1.4.10 ("010410"). Unmapped criteria sort last ("999999").
 */
export function wcagSortKey(wcagInfo) {
  if (!wcagInfo || !Array.isArray(wcagInfo.criteria) || !wcagInfo.criteria.length || wcagInfo.related) {
    return '999999';
  }
  const first = String(wcagInfo.criteria[0].num || '');
  const parts = first.split('.').map((p) => p.padStart(2, '0'));
  return parts.join('') || '999999';
}

/**
 * Render a `<td>` cell for the WCAG column of an accessibility standards table.
 */
export function renderWcagCell(wcagInfo, { className = '' } = {}) {
  const cls = className ? ` class="${esc(className)}"` : '';
  const sortKey = wcagSortKey(wcagInfo);
  if (sortKey === '999999') {
    return `<td${cls} data-sort="999999"><span class="sg-wcag-cell sg-wcag-cell--none">Not a direct WCAG match</span></td>`;
  }
  const lines = wcagInfo.criteria.map((criterion) => (
    `<div class="sg-wcag-cell">`
    + `<a href="https://www.w3.org/WAI/WCAG22/Understanding/${esc(criterion.id)}">${esc(criterion.num)} ${esc(criterion.name)}</a>`
    + `, Level ${esc(wcagInfo.level)}`
    + `</div>`
  )).join('');
  return `<td${cls} data-sort="${esc(sortKey)}">${lines}</td>`;
}

/**
 * Render an accessible ScanGov data table wrapped in a keyboard-scrollable region
 * and <sg-sortable-table> progressive enhancement.
 *
 * @param {object} options
 * @param {string} options.caption - Visually hidden (or visible) table caption
 * @param {boolean} [options.showCaption=false]
 * @param {boolean} [options.dense=false]
 * @param {string} [options.regionLabel]
 * @param {Array<{key: string, label: string, sortable?: boolean, numeric?: boolean, defaultSort?: 'ascending'|'descending'}>} options.columns
 * @param {Array<Record<string, any>>} options.rows
 */
export function renderSortableTable({
  caption = 'Data table',
  showCaption = false,
  dense = false,
  regionLabel = '',
  columns = [],
  rows = [],
} = {}) {
  const theadCells = columns.map((col) => {
    const attrs = [
      'scope="col"',
      col.numeric ? 'class="sg-table-num"' : '',
      col.sortable !== false ? `data-sort-col="${esc(col.key)}"` : '',
      col.numeric ? 'data-sort-type="number"' : '',
      col.defaultSort ? `aria-sort="${esc(col.defaultSort)}"` : '',
    ].filter(Boolean).join(' ');
    return `<th ${attrs}>${esc(col.label)}</th>`;
  }).join('');

  const tbodyRows = rows.map((row) => {
    const cells = columns.map((col, colIdx) => {
      const cell = row[col.key];
      if (cell && typeof cell === 'object' && cell.wcag !== undefined) {
        return renderWcagCell(cell.wcag, { className: col.numeric ? 'sg-table-num' : '' });
      }
      const isObj = cell && typeof cell === 'object';
      const text = isObj ? cell.text : cell;
      const html = isObj && cell.html
        ? cell.html
        : (isObj && cell.href ? `<a href="${esc(cell.href)}">${esc(text)}</a>` : esc(text));
      const sortAttr = isObj && cell.sortValue !== undefined ? ` data-sort="${esc(cell.sortValue)}"` : '';
      const cls = col.numeric ? ' class="sg-table-num"' : '';
      if (colIdx === 0) {
        return `<th scope="row"${cls}${sortAttr}>${html}</th>`;
      }
      return `<td${cls}${sortAttr}>${html}</td>`;
    }).join('');
    return `<tr>${cells}</tr>`;
  }).join('');

  const capClass = showCaption ? 'sg-table-caption' : 'sg-visually-hidden';
  return `<sg-sortable-table class="sg-sortable-table">`
    + `<div class="sg-table-responsive" tabindex="0" role="region" aria-label="${esc(regionLabel || caption)}">`
    + `<table class="sg-table${dense ? ' sg-table--dense' : ''}">`
    + `<caption class="${capClass}">${esc(caption)}</caption>`
    + `<thead><tr>${theadCells}</tr></thead>`
    + `<tbody>${tbodyRows}</tbody>`
    + `</table>`
    + `</div>`
    + `<p class="sg-visually-hidden" data-sort-status role="status" aria-live="polite"></p>`
    + `</sg-sortable-table>`;
}
