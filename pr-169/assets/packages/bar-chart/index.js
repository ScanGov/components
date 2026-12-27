// Zero-JS build-time and server-side bar chart renderer.
// Supports `bar`, `benchmarkBar`, and `stackedBar` with an accessible
// native <details> data table built from the exact same rows.

const numberFormat = new Intl.NumberFormat('en-US');

const FILL_TOKENS = new Set([
  'series-1',
  'muted',
  'track',
  'success',
  'warning',
  'danger',
  'inaccessible',
]);

const TABLE_ICON = '<svg class="sg-chart-details__icon" viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M2.5 4A1.5 1.5 0 0 1 4 2.5h12A1.5 1.5 0 0 1 17.5 4v12a1.5 1.5 0 0 1-1.5 1.5H4A1.5 1.5 0 0 1 2.5 16V4ZM4 4v3h12V4H4Zm0 4.5v3h5.25v-3H4Zm6.75 0v3H16v-3h-5.25ZM4 13v3h5.25v-3H4Zm6.75 0v3H16v-3h-5.25Z"/></svg>';
const CHEVRON_ICON = '<svg class="sg-chart-details__chevron" viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M5.22 7.47a.75.75 0 0 1 1.06 0L10 11.19l3.72-3.72a.75.75 0 1 1 1.06 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L5.22 8.53a.75.75 0 0 1 0-1.06Z"/></svg>';

export function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatValue(value, valueFormat) {
  if (!Number.isFinite(value)) return '';
  if (valueFormat === 'percent') return `${Math.round(value)}%`;
  if (valueFormat === 'score') return String(Math.round(value));
  return numberFormat.format(Math.round(value));
}

export function niceMax(max) {
  if (!Number.isFinite(max) || max <= 0) return 1;
  const raw = max / 4;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const r = raw / mag;
  const step = mag * (r <= 1 ? 1 : r <= 2 ? 2 : r <= 5 ? 5 : 10);
  return Math.ceil(max / step) * step;
}

export function ratio(value, max) {
  if (!Number.isFinite(value) || !max) return '0';
  const clamped = Math.min(Math.max(value / max, 0), 1);
  return String(Math.round(clamped * 10000) / 10000);
}

function fillClass(color) {
  const token = FILL_TOKENS.has(color) ? color : 'series-1';
  return `sg-fill-${token}`;
}

function clampHeading(level) {
  const n = Number.parseInt(level, 10);
  if (!Number.isFinite(n)) return 3;
  return Math.min(Math.max(n, 2), 5);
}

function axisMax(spec) {
  if (Number.isFinite(spec.max)) return spec.max;
  if (spec.valueFormat === 'percent' || spec.valueFormat === 'score') return 100;
  const values = (spec.rows || []).flatMap((r) => [r.value, r.benchmark]).filter(Number.isFinite);
  return niceMax(Math.max(0, ...values));
}

function valueRoom(spec) {
  const longest = (spec.rows || []).reduce(
    (n, r) => Math.max(n, formatValue(r.value, spec.valueFormat).length),
    1
  );
  return `${longest + 2}ch`;
}

function rowColor(spec, row) {
  if (row.color) return row.color;
  if (spec.emphasis !== undefined && spec.emphasis !== null) {
    return row.key === spec.emphasis ? 'series-1' : 'muted';
  }
  return 'series-1';
}

function labelHtml(row) {
  const label = esc(row.label);
  return row.href ? `<a href="${esc(row.href)}">${label}</a>` : label;
}

function renderBarRows(spec) {
  const max = axisMax(spec);
  const items = (spec.rows || []).map((row, i) => {
    const value = formatValue(row.value, spec.valueFormat);
    const sr = row.srText ? `<span class="sg-visually-hidden"> ${esc(row.srText)}</span>` : '';
    let bench = '';
    let benchLabel = '';
    if (spec.type === 'benchmarkBar' && Number.isFinite(row.benchmark)) {
      benchLabel = `${spec.benchmarkLabel || 'Comparison'}: ${formatValue(row.benchmark, spec.valueFormat)}`;
      bench = `<span class="sg-bench" style="--b:${ratio(row.benchmark, max)}"><span class="sg-visually-hidden"> ${esc(benchLabel)}</span></span>`;
    }
    const tip = [`${row.label}: ${value}`, row.srText, benchLabel].filter(Boolean).join(' · ');
    return `<li class="sg-row" style="--i:${i};--r:${ratio(row.value, max)}">`
      + `<span class="sg-label">${labelHtml(row)}</span>`
      + `<span class="sg-plot" data-tip="${esc(tip)}" tabindex="0">`
      + `<span class="sg-fill ${fillClass(rowColor(spec, row))}" aria-hidden="true"></span>`
      + `<span class="sg-value">${value}</span>${sr}${bench}`
      + `</span></li>`;
  }).join('');
  const desc = spec.subtitleId ? ` aria-describedby="${esc(spec.subtitleId)}"` : '';
  return `<ol class="sg-bars" style="--sg-value-room:${valueRoom(spec)}"${desc}>${items}</ol>`;
}

function renderStackedRows(spec) {
  const byKey = new Map((spec.series || []).map((s) => [s.key, s]));
  const items = (spec.rows || []).map((row, i) => {
    const segments = (row.segments || []).filter((seg) => seg.share > 0).map((seg) => {
      const series = byKey.get(seg.key) || { label: seg.key, short: seg.key, color: 'series-1' };
      const pct = Math.round(seg.share * 100);
      const detail = `${series.label}: ${pct}% (${formatValue(seg.value, 'count')}${spec.unit ? ` ${spec.unit}` : ''})`;
      const short = series.short ? `<span class="sg-seg-label" aria-hidden="true">${esc(series.short)}</span>` : '';
      return `<span class="sg-seg ${fillClass(series.color)}" style="--r:${ratio(seg.share, 1)}" data-tip="${esc(`${row.label} · ${detail}`)}" tabindex="0">${short}<span class="sg-visually-hidden">${esc(detail)}</span></span>`;
    }).join('');
    return `<li class="sg-row" style="--i:${i}"><span class="sg-label">${labelHtml(row)}</span><span class="sg-plot sg-stack">${segments}</span></li>`;
  }).join('');
  const desc = spec.subtitleId ? ` aria-describedby="${esc(spec.subtitleId)}"` : '';
  return `<ol class="sg-bars sg-bars--stacked"${desc}>${items}</ol>`;
}

function renderLegend(spec) {
  let items = spec.legend;
  if (!items && spec.type === 'stackedBar') {
    items = (spec.series || []).map((s) => ({ label: s.label, color: s.color }));
  } else if (!items && spec.type === 'benchmarkBar') {
    items = [
      { label: spec.seriesLabel || 'Value', color: 'series-1' },
      { label: spec.benchmarkLabel || 'Comparison', color: 'muted', shape: 'line' },
    ];
  }
  if (!items || !items.length) return '';
  const lis = items.map((item) => {
    const shape = item.shape === 'line' ? ' sg-swatch--line' : '';
    return `<li><span class="sg-swatch ${fillClass(item.color)}${shape}" aria-hidden="true"></span>${esc(item.label)}</li>`;
  }).join('');
  return `<ul class="sg-legend">${lis}</ul>`;
}

function renderDataTable(spec) {
  let columns;
  let body;
  if (spec.type === 'stackedBar') {
    columns = spec.tableColumns || [spec.labelHeader || 'Group', ...(spec.series || []).map((s) => s.label)];
    body = (spec.rows || []).map((row) => {
      const byKey = new Map((row.segments || []).map((s) => [s.key, s]));
      const cells = (spec.series || []).map((s) => {
        const seg = byKey.get(s.key);
        if (!seg) return '<td class="sg-num">0</td>';
        return `<td class="sg-num">${Math.round(seg.share * 100)}% (${formatValue(seg.value, 'count')})</td>`;
      }).join('');
      return `<tr><th scope="row">${labelHtml(row)}</th>${cells}</tr>`;
    }).join('');
  } else {
    columns = spec.tableColumns || (
      spec.type === 'benchmarkBar'
        ? [spec.labelHeader || 'Category', spec.seriesLabel || 'Value', spec.benchmarkLabel || 'Comparison']
        : [spec.labelHeader || 'Category', spec.valueHeader || 'Value']
    );
    body = (spec.rows || []).map((row) => {
      let cells = `<td class="sg-num">${formatValue(row.value, spec.valueFormat)}</td>`;
      if (spec.type === 'benchmarkBar') {
        cells += `<td class="sg-num">${formatValue(row.benchmark, spec.valueFormat)}</td>`;
      }
      return `<tr><th scope="row">${labelHtml(row)}</th>${cells}</tr>`;
    }).join('');
  }

  const thead = `<tr>${columns.map((c) => `<th scope="col">${esc(c)}</th>`).join('')}</tr>`;
  const summaryLabel = spec.tableSummary || 'Data table';
  return `<details class="sg-chart-details">`
    + `<summary>${TABLE_ICON}<span>${esc(summaryLabel)}</span>${CHEVRON_ICON}</summary>`
    + `<div class="sg-chart-table-wrap" tabindex="0" role="region" aria-label="${esc(`${spec.title} data table`)}">`
    + `<table class="sg-chart-table"><caption class="sg-visually-hidden">${esc(spec.title)}</caption>`
    + `<thead>${thead}</thead><tbody>${body}</tbody></table>`
    + `</div></details>`;
}

/**
 * Render a zero-JS accessible bar chart figure + data table twin.
 */
export function renderBarChart(spec) {
  if (!spec || typeof spec !== 'object') throw new Error('bar-chart: spec object required');
  if (!spec.id) throw new Error('bar-chart: spec.id required');
  if (!spec.title) throw new Error(`bar-chart ${spec.id}: spec.title required`);

  const type = spec.type || 'bar';
  if (!['bar', 'benchmarkBar', 'stackedBar'].includes(type)) {
    throw new Error(`bar-chart ${spec.id}: unsupported type "${type}"`);
  }

  const h = clampHeading(spec.headingLevel);
  const titleId = `${spec.id}-title`;
  const subtitleId = spec.subtitle ? `${spec.id}-sub` : '';
  const normalized = { ...spec, type, subtitleId };
  const indicatorClass = spec.indicator ? ` sg-series-${esc(spec.indicator)}` : '';

  const titleInner = spec.titleHref
    ? `<a href="${esc(spec.titleHref)}">${esc(spec.title)}</a>`
    : esc(spec.title);
  const caption = `<figcaption><h${h} class="sg-chart-title" id="${esc(titleId)}">${titleInner}</h${h}>`
    + (spec.subtitle ? `<p class="sg-chart-sub" id="${esc(subtitleId)}">${esc(spec.subtitle)}</p>` : '')
    + `</figcaption>`;
  const marks = type === 'stackedBar' ? renderStackedRows(normalized) : renderBarRows(normalized);
  const legend = renderLegend(normalized);
  const caveat = spec.caveat ? `<p class="sg-chart-caveat">${esc(spec.caveat)}</p>` : '';
  const table = renderDataTable(normalized);

  return `<figure class="sg-chart sg-chart--${type}${indicatorClass}" id="${esc(spec.id)}" aria-labelledby="${esc(titleId)}">`
    + caption + marks + legend + caveat + table
    + `</figure>`;
}
