// Zero-JS part-to-whole SVG pie chart renderer for @scangov/pie-chart.
// Uses status tokens or stepped oklab mixes of --sg-chart-series-1 so slices never
// require an inaccessible rainbow palette, paired with an HTML legend and data table twin.

const numberFormat = new Intl.NumberFormat('en-US');

const TABLE_ICON = '<svg class="sg-chart-details__icon" viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M2.5 4A1.5 1.5 0 0 1 4 2.5h12A1.5 1.5 0 0 1 17.5 4v12a1.5 1.5 0 0 1-1.5 1.5H4A1.5 1.5 0 0 1 2.5 16V4ZM4 4v3h12V4H4Zm0 4.5v3h5.25v-3H4Zm6.75 0v3H16v-3h-5.25ZM4 13v3h5.25v-3H4Zm6.75 0v3H16v-3h-5.25Z"/></svg>';
const CHEVRON_ICON = '<svg class="sg-chart-details__chevron" viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M5.22 7.47a.75.75 0 0 1 1.06 0L10 11.19l3.72-3.72a.75.75 0 1 1 1.06 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L5.22 8.53a.75.75 0 0 1 0-1.06Z"/></svg>';

const TOKEN_FILL = {
  'series-1': 'var(--sg-chart-series-1)',
  muted: 'var(--sg-chart-muted)',
  success: 'var(--sg-status-success-bg)',
  warning: 'var(--sg-status-warning-bg)',
  danger: 'var(--sg-status-danger-bg)',
  inaccessible: 'var(--sg-status-inaccessible-bg)',
};

const SHADES = [100, 78, 58, 42, 28, 18];

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatCount(n) {
  return Number.isFinite(n) ? numberFormat.format(Math.round(n)) : '0';
}

function clampHeading(level) {
  const n = Number.parseInt(level, 10);
  return Number.isFinite(n) ? Math.min(Math.max(n, 2), 5) : 3;
}

export function sliceFill(row, index) {
  if (row?.color && TOKEN_FILL[row.color]) return TOKEN_FILL[row.color];
  const pct = SHADES[index % SHADES.length];
  return `color-mix(in oklab, var(--sg-chart-series-1) ${pct}%, var(--sg-bg))`;
}

function pointOnUnitCircle(angle) {
  return `${Math.sin(angle).toFixed(5)} ${(-Math.cos(angle)).toFixed(5)}`;
}

function pctShare(value, total) {
  return total ? Math.round((value / total) * 100) : 0;
}

/**
 * Render a zero-JS inline SVG pie chart + legend + <details> data table twin.
 */
export function renderPieChart(spec) {
  if (!spec || !spec.id || !spec.title) {
    throw new Error('pie-chart: spec.id and spec.title are required');
  }
  const rows = spec.rows || [];
  const total = rows.reduce((sum, r) => sum + (Number.isFinite(r.value) ? r.value : 0), 0);
  const h = clampHeading(spec.headingLevel);
  const titleId = `${spec.id}-title`;
  const subtitleId = spec.subtitle ? `${spec.id}-sub` : '';
  const summaryId = `${spec.id}-pie-summary`;
  const indicatorClass = spec.indicator ? ` sg-series-${esc(spec.indicator)}` : '';

  let start = 0;
  const slices = rows.map((row, i) => {
    const value = Number.isFinite(row.value) ? row.value : 0;
    if (!value || !total) return '';
    const end = start + (value / total) * Math.PI * 2;
    const tip = `${esc(row.label)}: ${formatCount(value)} (${pctShare(value, total)}%)`;
    const style = `fill:${sliceFill(row, i)}`;
    let shape;
    if (value === total) {
      shape = `<circle r="1" style="${style}"><title>${tip}</title></circle>`;
    } else {
      const large = end - start > Math.PI ? 1 : 0;
      shape = `<path d="M0 0 L${pointOnUnitCircle(start)} A1 1 0 ${large} 1 ${pointOnUnitCircle(end)} Z" style="${style}"><title>${tip}</title></path>`;
    }
    start = end;
    return shape;
  }).join('');

  const legendItems = rows.map((row, i) => {
    const value = Number.isFinite(row.value) ? row.value : 0;
    const label = row.href ? `<a href="${esc(row.href)}">${esc(row.label)}</a>` : esc(row.label);
    return `<li><span class="sg-swatch" style="background:${sliceFill(row, i)}" aria-hidden="true"></span>${label}: ${formatCount(value)} (${pctShare(value, total)}%)</li>`;
  }).join('');

  const summaryText = rows.map((r) => `${r.label} ${pctShare(r.value || 0, total)}%`).join(', ');

  const tableRows = rows.map((row) => {
    const value = Number.isFinite(row.value) ? row.value : 0;
    const label = row.href ? `<a href="${esc(row.href)}">${esc(row.label)}</a>` : esc(row.label);
    return `<tr><th scope="row">${label}</th><td class="sg-num">${formatCount(value)}</td><td class="sg-num">${pctShare(value, total)}%</td></tr>`;
  }).join('');

  return `<figure class="sg-chart sg-chart--pie${indicatorClass}" id="${esc(spec.id)}" aria-labelledby="${esc(titleId)}">`
    + `<figcaption><h${h} class="sg-chart-title" id="${esc(titleId)}">${esc(spec.title)}</h${h}>`
    + (spec.subtitle ? `<p class="sg-chart-sub" id="${esc(subtitleId)}">${esc(spec.subtitle)}</p>` : '')
    + `</figcaption>`
    + `<div class="sg-pie-layout">`
    + `<svg class="sg-pie" viewBox="-1.02 -1.02 2.04 2.04" role="img" aria-labelledby="${esc(titleId)}" aria-describedby="${esc(summaryId)}" focusable="false">${slices}</svg>`
    + `<span class="sg-visually-hidden" id="${esc(summaryId)}">${esc(summaryText)}</span>`
    + `<ul class="sg-legend sg-legend--column">${legendItems}</ul>`
    + `</div>`
    + (spec.caveat ? `<p class="sg-chart-caveat">${esc(spec.caveat)}</p>` : '')
    + `<details class="sg-chart-details">`
    + `<summary>${TABLE_ICON}<span>${esc(spec.tableSummary || 'Data table')}</span>${CHEVRON_ICON}</summary>`
    + `<div class="sg-chart-table-wrap" tabindex="0" role="region" aria-label="${esc(`${spec.title} data table`)}">`
    + `<table class="sg-chart-table"><caption class="sg-visually-hidden">${esc(spec.title)}</caption>`
    + `<thead><tr><th scope="col">${esc(spec.labelHeader || 'Group')}</th><th scope="col">${esc(spec.valueHeader || 'Count')}</th><th scope="col">Share</th></tr></thead>`
    + `<tbody>${tableRows}</tbody></table>`
    + `</div></details>`
    + `</figure>`;
}
