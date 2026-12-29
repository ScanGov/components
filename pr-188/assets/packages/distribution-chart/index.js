// Zero-JS score distribution charts for @scangov/distribution-chart:
// - type: "histogram" — 10-point bin CSS grid columns with keyboard tooltips
// - type: "area" — Silverman KDE Gaussian smoothed SVG path with HTML axis ticks & markers
// Both emit a native <details> 10-point bin data table twin.

const numberFormat = new Intl.NumberFormat('en-US');

const TABLE_ICON = '<svg class="sg-chart-details__icon" viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M2.5 4A1.5 1.5 0 0 1 4 2.5h12A1.5 1.5 0 0 1 17.5 4v12a1.5 1.5 0 0 1-1.5 1.5H4A1.5 1.5 0 0 1 2.5 16V4ZM4 4v3h12V4H4Zm0 4.5v3h5.25v-3H4Zm6.75 0v3H16v-3h-5.25ZM4 13v3h5.25v-3H4Zm6.75 0v3H16v-3h-5.25Z"/></svg>';
const CHEVRON_ICON = '<svg class="sg-chart-details__chevron" viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M5.22 7.47a.75.75 0 0 1 1.06 0L10 11.19l3.72-3.72a.75.75 0 1 1 1.06 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L5.22 8.53a.75.75 0 0 1 0-1.06Z"/></svg>';

const W = 1000;
const H = 300;
const PAD = 8;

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

function niceMax(max) {
  if (!Number.isFinite(max) || max <= 0) return 1;
  const raw = max / 4;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const r = raw / mag;
  const step = mag * (r <= 1 ? 1 : r <= 2 ? 2 : r <= 5 ? 5 : 10);
  return Math.ceil(max / step) * step;
}

function ratio(value, max) {
  if (!Number.isFinite(value) || !max) return '0';
  return String(Math.round(Math.min(Math.max(value / max, 0), 1) * 10000) / 10000);
}

function clampHeading(level) {
  const n = Number.parseInt(level, 10);
  return Number.isFinite(n) ? Math.min(Math.max(n, 2), 5) : 3;
}

export function binsFromPoints(points = [], binCount = 10, maxScore = 100) {
  const step = maxScore / binCount;
  const bins = Array.from({ length: binCount }, (_, idx) => ({
    from: Math.round(idx * step),
    to: idx === binCount - 1 ? maxScore : Math.round((idx + 1) * step - 1),
    count: 0,
  }));
  for (const raw of points) {
    const v = typeof raw === 'number' ? raw : raw?.value;
    if (!Number.isFinite(v)) continue;
    const idx = Math.min(Math.max(Math.floor((v / maxScore) * binCount), 0), binCount - 1);
    bins[idx].count++;
  }
  return bins;
}

function gaussian(x) {
  return Math.exp(-0.5 * x * x);
}

function silvermanBandwidth(values) {
  const n = values.length;
  if (n < 2) return 6;
  const mean = values.reduce((a, b) => a + b, 0) / n;
  const sd = Math.sqrt(values.reduce((a, v) => a + (v - mean) ** 2, 0) / (n - 1));
  const bw = 1.06 * sd * Math.pow(n, -0.2);
  return Math.min(Math.max(bw, 3), 10);
}

export function densityCurve(values = [], max = 100, steps = 100) {
  if (!values.length) return [];
  const bw = silvermanBandwidth(values);
  const ys = [];
  for (let i = 0; i <= steps; i++) {
    const x = (i / steps) * max;
    let sum = 0;
    for (const v of values) sum += gaussian((x - v) / bw);
    ys.push(sum);
  }
  const peak = Math.max(...ys, 1e-9);
  return ys.map((y) => y / peak);
}

function renderHistogramMarks(spec, bins) {
  const max = Number.isFinite(spec.max)
    ? spec.max
    : niceMax(Math.max(1, ...bins.map((b) => b.count)));
  const unit = spec.unit ? ` ${spec.unit}` : '';
  const cols = bins.map((bin, i) => {
    const count = formatCount(bin.count);
    const tip = `${bin.from} to ${bin.to}: ${count}${unit}`;
    return `<li class="sg-col" style="--i:${i};--r:${ratio(bin.count, max)}" data-tip="${esc(tip)}" tabindex="0">`
      + `<span class="sg-col-count" aria-hidden="true">${bin.count ? count : ''}</span>`
      + `<span class="sg-col-fill sg-fill-series-1" aria-hidden="true"></span>`
      + `<span class="sg-col-label" aria-hidden="true">${bin.from}–${bin.to}</span>`
      + `<span class="sg-visually-hidden">${esc(tip)}</span>`
      + `</li>`;
  }).join('');
  const desc = spec.subtitleId ? ` aria-describedby="${esc(spec.subtitleId)}"` : '';
  return `<ol class="sg-hist" style="--sg-cols:${bins.length}"${desc}>${cols}</ol>`
    + `<p class="sg-axis-title" aria-hidden="true">${esc(spec.axisTitle || 'Score, 0 to 100')}</p>`;
}

function renderAreaMarks(spec) {
  const max = Number.isFinite(spec.maxScore) ? spec.maxScore : 100;
  const values = (spec.points || [])
    .map((p) => (typeof p === 'number' ? p : p?.value))
    .filter(Number.isFinite);
  const ys = values.length ? densityCurve(values, max) : [];
  const innerW = W - PAD * 2;
  const innerH = H - PAD * 2;
  const coords = ys.map((y, i) => [PAD + (i / (ys.length - 1)) * innerW, PAD + (1 - y) * innerH]);
  const line = coords.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
  const area = coords.length ? `${line}L${(PAD + innerW).toFixed(1)} ${H - PAD}L${PAD} ${H - PAD}Z` : '';

  const validMarkers = (spec.markers || []).filter((m) => Number.isFinite(m.value));
  const markersSvg = validMarkers.map((m, i) => {
    const x = PAD + (m.value / max) * innerW;
    return `<line class="sg-area-marker sg-area-marker--${i}" x1="${x.toFixed(1)}" y1="${PAD}" x2="${x.toFixed(1)}" y2="${H - PAD}" vector-effect="non-scaling-stroke"/>`;
  }).join('');
  const markerLabels = validMarkers.map((m, i) => (
    `<span class="sg-marker-label sg-marker-label--${i}${m.value / max > 0.72 ? ' sg-marker-label--flip' : ''}" style="--x:${ratio(m.value, max)}">${esc(m.label)} ${Math.round(m.value)}</span>`
  )).join('');
  const ticks = [0, 25, 50, 75, 100].map((t) => `<span class="sg-tick" style="--x:${ratio(t, max)}">${t}</span>`).join('');
  const srText = spec.srSummary || `Distribution of ${formatCount(values.length)} scores. Open the data table for counts by score range.`;

  return `<div class="sg-area" aria-hidden="true">`
    + `<svg class="sg-area-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" focusable="false">`
    + (area ? `<path class="sg-area-fill" d="${area}"/><path class="sg-area-line" d="${line}" vector-effect="non-scaling-stroke"/>` : '')
    + markersSvg
    + `</svg>`
    + `<div class="sg-area-labels">${markerLabels}</div>`
    + `<div class="sg-axis-row">${ticks}</div>`
    + `<p class="sg-axis-title">${esc(spec.axisTitle || 'Score, 0 to 100')}</p>`
    + `</div>`
    + `<p class="sg-visually-hidden">${esc(srText)}</p>`;
}

function renderBinTable(spec, bins) {
  const total = bins.reduce((sum, b) => sum + b.count, 0);
  const rows = bins.map((bin) => {
    const share = total ? `${Math.round((bin.count / total) * 100)}%` : '0%';
    return `<tr><th scope="row">${bin.from} to ${bin.to}</th><td class="sg-num">${formatCount(bin.count)}</td><td class="sg-num">${share}</td></tr>`;
  }).join('');

  return `<details class="sg-chart-details">`
    + `<summary>${TABLE_ICON}<span>${esc(spec.tableSummary || 'Data table')}</span>${CHEVRON_ICON}</summary>`
    + `<div class="sg-chart-table-wrap" tabindex="0" role="region" aria-label="${esc(`${spec.title} data table`)}">`
    + `<table class="sg-chart-table"><caption class="sg-visually-hidden">${esc(spec.title)}</caption>`
    + `<thead><tr><th scope="col">${esc(spec.rangeHeader || 'Score range')}</th><th scope="col">${esc(spec.countHeader || 'Sites')}</th><th scope="col">Share</th></tr></thead>`
    + `<tbody>${rows}</tbody></table>`
    + `</div></details>`;
}

/**
 * Render a zero-JS histogram or smoothed area distribution chart figure.
 */
export function renderDistributionChart(spec) {
  if (!spec || !spec.id || !spec.title) {
    throw new Error('distribution-chart: spec.id and spec.title are required');
  }
  const type = spec.type === 'area' ? 'area' : 'histogram';
  const h = clampHeading(spec.headingLevel);
  const titleId = `${spec.id}-title`;
  const subtitleId = spec.subtitle ? `${spec.id}-sub` : '';
  const indicatorClass = spec.indicator ? ` sg-series-${esc(spec.indicator)}` : '';
  const bins = Array.isArray(spec.bins) && spec.bins.length
    ? spec.bins
    : binsFromPoints(spec.points || [], 10, spec.maxScore || 100);
  const normalized = { ...spec, type, subtitleId };

  const caption = `<figcaption><h${h} class="sg-chart-title" id="${esc(titleId)}">${esc(spec.title)}</h${h}>`
    + (spec.subtitle ? `<p class="sg-chart-sub" id="${esc(subtitleId)}">${esc(spec.subtitle)}</p>` : '')
    + `</figcaption>`;
  const marks = type === 'area' ? renderAreaMarks(normalized) : renderHistogramMarks(normalized, bins);
  const caveat = spec.caveat ? `<p class="sg-chart-caveat">${esc(spec.caveat)}</p>` : '';

  return `<figure class="sg-chart sg-chart--${type}${indicatorClass}" id="${esc(spec.id)}" aria-labelledby="${esc(titleId)}">`
    + caption
    + marks
    + caveat
    + renderBinTable(normalized, bins)
    + `</figure>`;
}

export const renderHistogramChart = (spec) => renderDistributionChart({ ...spec, type: 'histogram' });
export const renderAreaChart = (spec) => renderDistributionChart({ ...spec, type: 'area' });
