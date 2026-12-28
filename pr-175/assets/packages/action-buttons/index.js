// Zero-JS toolbar renderer for @scangov/action-buttons.
// Uses inline SVGs and native <details class="sg-action-menu"> menus instead of
// Font Awesome or Bootstrap dropdown.js, while preserving [data-action],
// [data-copy], and [data-download] attributes across ScanGov sites.

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const SVG = {
  pen: `<svg class="sg-action-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>`,
  link: `<svg class="sg-action-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>`,
  copy: `<svg class="sg-action-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`,
  download: `<svg class="sg-action-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`,
  print: `<svg class="sg-action-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>`,
  reset: `<svg class="sg-action-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><polyline points="3 3 3 8 8 8"/></svg>`,
  check: `<svg class="sg-action-svg sg-action-svg--done" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" hidden><polyline points="20 6 9 17 4 12"/></svg>`,
};

const COPY_LABELS = {
  text: 'Text',
  md: 'Markdown',
};

const DOWNLOAD_LABELS = {
  html: 'HTML (.html)',
  json: 'JSON (.json)',
  md: 'Markdown (.md)',
  txt: 'Text (.txt)',
  docx: 'Word (.docx)',
};

/**
 * Render the ScanGov action button bar (Edit, Copy link, Copy menu, Download menu, Print, Reset).
 */
export function renderActionButtons({
  contentSelector = '',
  filename = 'document',
  editHref = '',
  printHref = '',
  resetHref = '',
  copyFormats = ['text', 'md'],
  downloadFormats = ['html', 'json', 'md', 'txt', 'docx'],
  showLabels = false,
  menuGroupName = 'sg-actions-menu',
} = {}) {
  const labelSpan = (text) => (showLabels ? `<span>${esc(text)}</span>` : '');

  const editHtml = editHref
    ? `<a href="${esc(editHref)}" data-keep-query class="sg-action-btn" aria-label="Edit" title="Edit">${SVG.pen}${labelSpan('Edit')}</a>`
    : '';

  const copyLinkHtml = `<button type="button" class="sg-action-btn" data-action="copy-link" aria-label="Copy link" title="Copy link">${SVG.link}${SVG.check}${labelSpan('Copy link')}</button>`;

  const validCopy = (copyFormats || []).filter((f) => COPY_LABELS[f]);
  const copyMenuHtml = contentSelector && validCopy.length
    ? `<details class="sg-action-menu" data-menu="copy" name="${esc(menuGroupName)}">`
      + `<summary class="sg-action-btn" aria-label="Copy document" title="Copy document">${SVG.copy}${SVG.check}${labelSpan('Copy')}</summary>`
      + `<ul class="sg-action-menu__list">`
      + validCopy.map((f) => `<li><button type="button" class="sg-action-menu__item" data-copy="${esc(f)}">${esc(COPY_LABELS[f])}</button></li>`).join('')
      + `</ul></details>`
    : '';

  const validDownload = (downloadFormats || []).filter((f) => DOWNLOAD_LABELS[f]);
  const downloadMenuHtml = contentSelector && validDownload.length
    ? `<details class="sg-action-menu" data-menu="download" name="${esc(menuGroupName)}">`
      + `<summary class="sg-action-btn" aria-label="Download document" title="Download document">${SVG.download}${SVG.check}${labelSpan('Download')}</summary>`
      + `<ul class="sg-action-menu__list">`
      + validDownload.map((f) => `<li><button type="button" class="sg-action-menu__item" data-download="${esc(f)}">${esc(DOWNLOAD_LABELS[f])}</button></li>`).join('')
      + `</ul></details>`
    : '';

  const printHtml = printHref
    ? `<a href="${esc(printHref)}" data-keep-query class="sg-action-btn" aria-label="Print" title="Print">${SVG.print}${labelSpan('Print')}</a>`
    : `<button type="button" class="sg-action-btn" data-action="print" aria-label="Print" title="Print">${SVG.print}${labelSpan('Print')}</button>`;

  const resetHtml = resetHref
    ? `<a href="${esc(resetHref)}" class="sg-action-btn">${SVG.reset}<span>Reset</span></a>`
    : '';

  return `<sg-action-buttons class="sg-actions-wrap">`
    + `<div class="sg-actions-bar" data-actions data-content="${esc(contentSelector)}" data-filename="${esc(filename)}">`
    + editHtml
    + copyLinkHtml
    + copyMenuHtml
    + downloadMenuHtml
    + printHtml
    + resetHtml
    + `</div>`
    + `<span class="sg-visually-hidden" data-action-status role="status" aria-live="polite"></span>`
    + `</sg-action-buttons>`;
}
