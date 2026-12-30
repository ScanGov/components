// <sg-sortable-table> — Zero-dependency accessible column sorting.
// Upgrades `th[data-sort-col]` headers OR `<table data-sortable>` headers into
// keyboard `<button>` controls, updates `aria-sort="ascending" | "descending" | "none"`,
// respects cell `data-sort` (such as signed numbers and zero-padded WCAG keys),
// and announces sort changes politely.

const SORT_SVG = `<svg class="sg-sort-icon" viewBox="0 0 320 512" fill="currentColor" aria-hidden="true" focusable="false"><path class="sg-sort-icon__up" d="M182.6 41.4c-12.5-12.5-32.8-12.5-45.3 0l-128 128c-9.2 9.2-11.9 22.9-6.9 34.9s16.6 19.8 29.6 19.8l256 0c12.9 0 24.6-7.8 29.6-19.8s2.2-25.7-6.9-34.9l-128-128z"/><path class="sg-sort-icon__down" d="M182.6 470.6c-12.5 12.5-32.8 12.5-45.3 0l-128-128c-9.2-9.2-11.9-22.9-6.9-34.9s16.6-19.8 29.6-19.8l256 0c12.9 0 24.6 7.8 29.6 19.8s2.2 25.7-6.9 34.9l-128 128z"/></svg>`;

function parseSignedNumber(raw) {
  const trimmed = String(raw ?? '').trim().replace(/[,%$\s]/g, '');
  if (!trimmed || !/^-?\d+(\.\d+)?$/.test(trimmed)) return null;
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : null;
}

function cellRawValue(cell) {
  if (!cell) return '';
  const raw = cell.hasAttribute('data-sort')
    ? cell.getAttribute('data-sort')
    : cell.textContent;
  return String(raw ?? '').trim();
}

export function enhanceSortableTable(table, statusEl = null, hostEl = null) {
  if (!table || table.__sgSortableEnhanced) return;
  table.__sgSortableEnhanced = true;

  const explicitHeaders = [...table.querySelectorAll('thead th[data-sort-col]')];
  const allHeaders = [...table.querySelectorAll('thead th')];
  const sortableHeaders = explicitHeaders.length
    ? explicitHeaders
    : (table.hasAttribute('data-sortable')
        ? allHeaders.filter((th) => th.getAttribute('data-sort-method') !== 'none' && !th.hasAttribute('data-no-sort'))
        : []);

  if (!sortableHeaders.length) return;

  const sortByColumn = (activeTh, colIndex, label, forcedDir = '') => {
    const tbody = table.tBodies?.[0];
    if (!tbody) return;

    const current = activeTh.getAttribute('aria-sort');
    const isNumber = activeTh.getAttribute('data-sort-type') === 'number'
      || activeTh.getAttribute('data-sort-method') === 'number';
    const defaultReverse = activeTh.hasAttribute('data-sort-reverse');

    const nextDir = forcedDir || (
      current === 'ascending'
        ? 'descending'
        : current === 'descending'
          ? 'ascending'
          : ((isNumber || defaultReverse) ? 'descending' : 'ascending')
    );

    for (const th of sortableHeaders) {
      th.setAttribute('aria-sort', th === activeTh ? nextDir : 'none');
    }

    const rows = [...tbody.rows];
    const dirFactor = nextDir === 'ascending' ? 1 : -1;
    rows.sort((a, b) => {
      const aRaw = cellRawValue(a.cells[colIndex]);
      const bRaw = cellRawValue(b.cells[colIndex]);
      const aNum = parseSignedNumber(aRaw);
      const bNum = parseSignedNumber(bRaw);
      if (isNumber || (aNum !== null && bNum !== null)) {
        const av = aNum ?? -Infinity;
        const bv = bNum ?? -Infinity;
        return (av - bv) * dirFactor;
      }
      return aRaw.localeCompare(bRaw, undefined, { numeric: true, sensitivity: 'base' }) * dirFactor;
    });

    tbody.append(...rows);
    if (statusEl) {
      statusEl.textContent = `Sorted by ${label}, ${nextDir}.`;
    }
    (hostEl || table).dispatchEvent(new CustomEvent('sg-sort', {
      bubbles: true,
      detail: { column: activeTh.getAttribute('data-sort-col') || label, direction: nextDir, label },
    }));
  };

  let defaultSortTarget = null;
  allHeaders.forEach((th, colIndex) => {
    if (!sortableHeaders.includes(th)) return;
    if (th.querySelector('.sg-sort-btn')) return;

    // Remove legacy font-icon placeholders (<i class="fa-solid fa-sort">) before wrapping
    th.querySelectorAll('i.fa-sort, svg.fa-sort').forEach((icon) => icon.remove());

    if (!th.hasAttribute('aria-sort')) th.setAttribute('aria-sort', 'none');
    const label = th.textContent.replace(/\s+/g, ' ').trim();
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sg-sort-btn';
    btn.innerHTML = `<span>${label.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</span>${SORT_SVG}`;
    btn.addEventListener('click', () => sortByColumn(th, colIndex, label));
    th.textContent = '';
    th.appendChild(btn);

    if (th.hasAttribute('data-sort-default') && !defaultSortTarget) {
      defaultSortTarget = {
        th,
        colIndex,
        label,
        dir: th.hasAttribute('data-sort-reverse') ? 'descending' : 'ascending',
      };
    }
  });

  if (defaultSortTarget) {
    sortByColumn(defaultSortTarget.th, defaultSortTarget.colIndex, defaultSortTarget.label, defaultSortTarget.dir);
  }
}

export class SgSortableTableElement extends HTMLElement {
  connectedCallback() {
    this.table = this.querySelector('table');
    this.status = this.querySelector('[data-sort-status]');
    if (!this.status) {
      this.status = document.createElement('p');
      this.status.className = 'sg-visually-hidden';
      this.status.setAttribute('data-sort-status', '');
      this.status.setAttribute('role', 'status');
      this.status.setAttribute('aria-live', 'polite');
      this.appendChild(this.status);
    }
    if (this.table) {
      enhanceSortableTable(this.table, this.status, this);
    }
  }
}

function initStandaloneSortableTables(root = document) {
  if (!root?.querySelectorAll) return;
  root.querySelectorAll('table[data-sortable]').forEach((table) => {
    if (!table.closest('sg-sortable-table')) {
      enhanceSortableTable(table);
    }
  });
}

if (typeof customElements !== 'undefined' && !customElements.get('sg-sortable-table')) {
  customElements.define('sg-sortable-table', SgSortableTableElement);
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => initStandaloneSortableTables(document));
  } else {
    initStandaloneSortableTables(document);
  }
  if (typeof window !== 'undefined') {
    window.sgEnhanceSortableTable = enhanceSortableTable;
  }
}
