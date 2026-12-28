// <sg-sortable-table> — Zero-dependency accessible column sorting.
// Upgrades `th[data-sort-col]` headers into keyboard `<button>` controls,
// updates `aria-sort="ascending" | "descending" | "none"`, respects `data-sort`
// (such as zero-padded WCAG criterion keys), and announces sort changes politely.

const SORT_SVG = `<svg class="sg-sort-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m5 6 3-3 3 3"/><path d="m5 10 3 3 3-3"/></svg>`;

function cellValue(cell, isNumber) {
  if (!cell) return isNumber ? -Infinity : '';
  const raw = cell.hasAttribute('data-sort')
    ? cell.getAttribute('data-sort')
    : cell.textContent;
  const clean = String(raw ?? '').trim();
  if (isNumber) {
    const num = Number(clean.replace(/[,%$\s]/g, ''));
    return Number.isFinite(num) ? num : -Infinity;
  }
  return clean;
}

export class SgSortableTableElement extends HTMLElement {
  connectedCallback() {
    this.table = this.querySelector('table');
    this.status = this.querySelector('[data-sort-status]');
    if (!this.table) return;

    const headers = [...this.table.querySelectorAll('thead th[data-sort-col]')];
    headers.forEach((th, index) => {
      if (th.querySelector('.sg-sort-btn')) return;
      if (!th.hasAttribute('aria-sort')) th.setAttribute('aria-sort', 'none');
      const label = th.textContent.trim();
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sg-sort-btn';
      btn.innerHTML = `<span>${label.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</span>${SORT_SVG}`;
      btn.addEventListener('click', () => this.sortByColumn(th, index, label));
      th.textContent = '';
      th.appendChild(btn);
    });
  }

  sortByColumn(activeTh, colIndex, label) {
    const tbody = this.table?.tBodies?.[0];
    if (!tbody) return;

    const current = activeTh.getAttribute('aria-sort');
    const isNumber = activeTh.getAttribute('data-sort-type') === 'number';
    const nextDir = current === 'ascending'
      ? 'descending'
      : current === 'descending'
        ? 'ascending'
        : (isNumber ? 'descending' : 'ascending');

    for (const th of this.table.querySelectorAll('thead th[data-sort-col]')) {
      th.setAttribute('aria-sort', th === activeTh ? nextDir : 'none');
    }

    const rows = [...tbody.rows];
    const dirFactor = nextDir === 'ascending' ? 1 : -1;
    rows.sort((a, b) => {
      const av = cellValue(a.cells[colIndex], isNumber);
      const bv = cellValue(b.cells[colIndex], isNumber);
      if (isNumber) return (av - bv) * dirFactor;
      return String(av).localeCompare(String(bv), undefined, { numeric: true, sensitivity: 'base' }) * dirFactor;
    });

    tbody.append(...rows);
    if (this.status) {
      this.status.textContent = `Sorted by ${label}, ${nextDir}.`;
    }
    this.dispatchEvent(new CustomEvent('sg-sort', {
      bubbles: true,
      detail: { column: activeTh.getAttribute('data-sort-col'), direction: nextDir, label },
    }));
  }
}

if (typeof customElements !== 'undefined' && !customElements.get('sg-sortable-table')) {
  customElements.define('sg-sortable-table', SgSortableTableElement);
}
