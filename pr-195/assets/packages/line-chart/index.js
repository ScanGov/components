// Zero-JS build-time and server-side single- and multi-series line chart renderer
// for @scangov/line-chart. Pairs non-distorting SVG monotone cubic paths with
// circular HTML point markers, zero-JS hover/focus tooltips, linked latest points,
// an optional swatch legend, and a native <details> data table twin.

const numberFormat = new Intl.NumberFormat('en-US');

const TABLE_ICON = '<svg class="sg-chart-details__icon" viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M2.5 4A1.5 1.5 0 0 1 4 2.5h12A1.5 1.5 0 0 1 17.5 4v12a1.5 1.5 0 0 1-1.5 1.5H4A1.5 1.5 0 0 1 2.5 16V4ZM4 4v3h12V4H4Zm0 4.5v3h5.25v-3H4Zm6.75 0v3H16v-3h-5.25ZM4 13v3h5.25v-3H4Zm6.75 0v3H16v-3h-5.25Z"/></svg>';
const CHEVRON_ICON = '<svg class="sg-chart-details__chevron" viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M5.22 7.47a.75.75 0 0 1 1.06 0L10 11.19l3.72-3.72a.75.75 0 1 1 1.06 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L5.22 8.53a.75.75 0 0 1 0-1.06Z"/></svg>';

const SVG_SIZE = 1000;
const X_PAD = 0.035;
const Y_TOP_PAD = 0.04;
const Y_BOTTOM_PAD = 0;

const TONE_TOKENS = new Set([
  'overall',
  'accessibility',
  'botability',
  'security',
  'usability',
  'readability',
  'series-1',
  'muted',
  'success',
  'warning',
  'danger',
]);

export function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatValue(value, valueFormat = 'percent') {
  if (!Number.isFinite(value)) return '';
  if (valueFormat === 'percent') return `${Math.round(value)}%`;
  if (valueFormat === 'score') return String(Math.round(value));
  return numberFormat.format(Math.round(value));
}

function niceStep(span, targetSteps = 5) {
  if (!Number.isFinite(span) || span <= 0) return 1;
  const raw = span / targetSteps;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const r = raw / mag;
  return mag * (r <= 1 ? 1 : r <= 2 ? 2 : r <= 2.5 ? 2.5 : r <= 5 ? 5 : 10);
}

function buildYTicks(min, max) {
  const span = max - min;
  if (span <= 0) return [min];
  let step;
  if (span <= 10) step = 2;
  else if (span <= 25) step = 5;
  else if (span <= 100) step = 10;
  else step = niceStep(span, 5);

  const ticks = [];
  const start = Math.ceil(min / step) * step;
  if (start > min) ticks.push(min);
  for (let v = start; v <= max + 1e-9; v += step) {
    ticks.push(Math.round(v * 1000) / 1000);
  }
  if (ticks[ticks.length - 1] < max) ticks.push(max);
  return ticks;
}

/**
 * Compute y-axis bounds, ticks, and normalized top-offset converter (0 = top, 1 = bottom)
 * with built-in top/bottom headroom so strokes and dots at 100% or yMin never clip.
 */
export function computeYScale(values = [], opts = {}) {
  const valueFormat = opts.valueFormat || 'percent';
  const finite = values.filter(Number.isFinite);
  let max;
  if (Number.isFinite(opts.yMax)) {
    max = opts.yMax;
  } else if (valueFormat === 'count') {
    const peak = finite.length ? Math.max(0, ...finite) : 1;
    const step = niceStep(peak || 1, 4);
    max = Math.max(step, Math.ceil(peak / step) * step);
  } else {
    max = 100;
  }

  let min;
  if (Number.isFinite(opts.yMin)) {
    min = opts.yMin;
  } else if (valueFormat === 'count') {
    min = 0;
  } else if (!finite.length) {
    min = 0;
  } else {
    const lowest = Math.min(...finite);
    const floored = Math.max(0, Math.floor(lowest / 10) * 10);
    min = Math.min(max - 10, floored);
  }

  if (min >= max) min = Math.max(0, max - 10);
  const ticks = Array.isArray(opts.yTicks) && opts.yTicks.length
    ? opts.yTicks
    : buildYTicks(min, max);

  const innerSpan = 1 - Y_TOP_PAD - Y_BOTTOM_PAD;
  function yRatio(val) {
    const clamped = Math.min(Math.max(val, min), max);
    const norm = (clamped - min) / (max - min);
    return Math.round((Y_TOP_PAD + (1 - norm) * innerSpan) * 10000) / 10000;
  }

  return { min, max, ticks, yRatio };
}

function computeXRatios(points, xScale = 'point') {
  const n = points.length;
  if (n === 0) return [];
  if (n === 1) return [0.5];
  const span = 1 - X_PAD * 2;

  if (xScale === 'time') {
    const times = points.map((p) => Number(p.timestamp ?? Date.parse(p.date || p.label)));
    if (times.every(Number.isFinite)) {
      const tMin = Math.min(...times);
      const tMax = Math.max(...times);
      if (tMax > tMin) {
        return times.map((t) => Math.round((X_PAD + ((t - tMin) / (tMax - tMin)) * span) * 10000) / 10000);
      }
    }
  }

  return points.map((_, i) => Math.round((X_PAD + (i / (n - 1)) * span) * 10000) / 10000);
}

/**
 * Monotone cubic Bézier SVG path builder (Fritsch-Carlson tangent clamping).
 * Prevents overshoot above 100% or below 0% on plateaus and sharp changes.
 */
export function smoothLinePath(coords, tension = 0.2) {
  if (!Array.isArray(coords) || coords.length < 2) return '';
  const fmt = (n) => Number(n).toFixed(1);
  if (coords.length === 2 || tension <= 0) {
    return coords.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${fmt(x)} ${fmt(y)}`).join('');
  }

  const n = coords.length;
  const dx = [];
  const dy = [];
  const slopes = [];
  for (let i = 0; i < n - 1; i++) {
    const dxi = coords[i + 1][0] - coords[i][0];
    const dyi = coords[i + 1][1] - coords[i][1];
    dx.push(dxi);
    dy.push(dyi);
    slopes.push(dxi > 0 ? dyi / dxi : 0);
  }

  const tangents = new Array(n);
  tangents[0] = slopes[0];
  tangents[n - 1] = slopes[n - 2];
  for (let i = 1; i < n - 1; i++) {
    const m0 = slopes[i - 1];
    const m1 = slopes[i];
    if (m0 * m1 <= 0) {
      tangents[i] = 0;
    } else {
      const avg = (m0 + m1) / 2;
      const limit = 3 * Math.min(Math.abs(m0), Math.abs(m1));
      tangents[i] = Math.sign(avg) * Math.min(Math.abs(avg), limit);
    }
  }

  const factor = Math.min(Math.max(tension, 0), 0.5) * 0.9;
  let d = `M${fmt(coords[0][0])} ${fmt(coords[0][1])}`;
  for (let i = 0; i < n - 1; i++) {
    const [x0, y0] = coords[i];
    const [x1, y1] = coords[i + 1];
    const segDx = dx[i];
    const cp1x = x0 + segDx * factor;
    const cp1y = y0 + tangents[i] * segDx * factor;
    const cp2x = x1 - segDx * factor;
    const cp2y = y1 - tangents[i + 1] * segDx * factor;
    d += ` C${fmt(cp1x)} ${fmt(cp1y)}, ${fmt(cp2x)} ${fmt(cp2y)}, ${fmt(x1)} ${fmt(y1)}`;
  }
  return d;
}

function resolveTone(seriesItem) {
  if (seriesItem.color && TONE_TOKENS.has(seriesItem.color)) return seriesItem.color;
  if (seriesItem.key && TONE_TOKENS.has(seriesItem.key)) return seriesItem.key;
  return 'series-1';
}

function clampHeading(level) {
  const n = Number.parseInt(level, 10);
  return Number.isFinite(n) ? Math.min(Math.max(n, 2), 5) : 3;
}

function pointValue(point, key) {
  if (!point || typeof point !== 'object') return null;
  const raw = point.values && typeof point.values === 'object' && key in point.values
    ? point.values[key]
    : point[key];
  if (raw == null || raw === '') return null;
  const num = typeof raw === 'number' ? raw : Number(raw);
  return Number.isFinite(num) ? num : null;
}

function pointShortLabel(point) {
  if (point.shortLabel) return String(point.shortLabel);
  if (point.label) return String(point.label);
  if (point.timestamp != null) {
    const dt = new Date(Number.isNaN(Number(point.timestamp)) ? point.timestamp : Number(point.timestamp));
    if (!Number.isNaN(dt.getTime())) {
      return `${dt.getUTCMonth() + 1}/${dt.getUTCDate()}/${String(dt.getUTCFullYear()).slice(-2)}`;
    }
  }
  return '';
}

function pointTableLabel(point) {
  if (point.tableLabel) return String(point.tableLabel);
  if (point.timestamp != null && !point.label) {
    const dt = new Date(Number.isNaN(Number(point.timestamp)) ? point.timestamp : Number(point.timestamp));
    if (!Number.isNaN(dt.getTime())) return dt.toISOString().slice(0, 10);
  }
  return point.label ? String(point.label) : pointShortLabel(point);
}

function pickXTickIndices(count, maxTicks = 12) {
  if (count <= 0) return [];
  if (count <= maxTicks) return Array.from({ length: count }, (_, i) => i);
  const stride = Math.max(1, Math.ceil((count - 1) / (maxTicks - 1)));
  const indices = [];
  for (let i = 0; i < count; i += stride) {
    indices.push(i);
  }
  if (indices[indices.length - 1] !== count - 1) {
    if (count - 1 - indices[indices.length - 1] < Math.ceil(stride / 2) && indices.length > 1) {
      indices[indices.length - 1] = count - 1;
    } else {
      indices.push(count - 1);
    }
  }
  return indices;
}

function splitSegments(coordsWithNulls) {
  const segments = [];
  let current = [];
  for (const item of coordsWithNulls) {
    if (item == null) {
      if (current.length) {
        segments.push(current);
        current = [];
      }
    } else {
      current.push(item);
    }
  }
  if (current.length) segments.push(current);
  return segments;
}

/**
 * Render a zero-JS multi-series or single-series line chart figure + data table twin.
 */
export function renderLineChart(spec) {
  if (!spec || typeof spec !== 'object') throw new Error('line-chart: spec object required');
  if (!spec.id) throw new Error('line-chart: spec.id required');
  if (!spec.title) throw new Error(`line-chart ${spec.id}: spec.title required`);

  const points = Array.isArray(spec.points) ? spec.points : [];
  const series = (Array.isArray(spec.series) ? spec.series : []).map((s) => ({
    ...s,
    tone: resolveTone(s),
    emphasis: s.emphasis != null ? Boolean(s.emphasis) : s.key === 'overall' || s.color === 'overall',
  }));

  const valueFormat = spec.valueFormat || 'percent';
  const tension = Number.isFinite(spec.tension) ? spec.tension : 0.2;
  const maxXTicks = Number.isFinite(spec.maxXTicks) ? Math.max(2, spec.maxXTicks) : 12;

  // Gather values across all plotted series (plus optional yScaleValues for cross-chart consistency)
  const plottedValues = [];
  for (const s of series) {
    for (const p of points) {
      const v = pointValue(p, s.key);
      if (v != null) plottedValues.push(v);
    }
  }
  const scalePool = Array.isArray(spec.yScaleValues) && spec.yScaleValues.length
    ? [...plottedValues, ...spec.yScaleValues.filter(Number.isFinite)]
    : plottedValues;

  const yScale = computeYScale(scalePool, {
    yMin: spec.yMin,
    yMax: spec.yMax,
    yTicks: spec.yTicks,
    valueFormat,
  });
  const xRatios = computeXRatios(points, spec.xScale || 'point');
  const xTickIndices = pickXTickIndices(points.length, maxXTicks);

  // Horizontal & vertical SVG gridlines bounded cleanly between yMax and yMin
  const gridTopY = (yScale.yRatio(yScale.max) * SVG_SIZE).toFixed(1);
  const gridBottomY = (yScale.yRatio(yScale.min) * SVG_SIZE).toFixed(1);

  const hGridSvg = yScale.ticks.map((tick) => {
    const y = (yScale.yRatio(tick) * SVG_SIZE).toFixed(1);
    return `<line class="sg-line-grid" x1="0" y1="${y}" x2="${SVG_SIZE}" y2="${y}" vector-effect="non-scaling-stroke"/>`;
  }).join('');

  const vGridIndices = points.length <= 24 ? points.map((_, idx) => idx) : xTickIndices;
  const vGridSvg = vGridIndices.map((idx) => {
    const x = (xRatios[idx] * SVG_SIZE).toFixed(1);
    return `<line class="sg-line-grid sg-line-grid--x" x1="${x}" y1="${gridTopY}" x2="${x}" y2="${gridBottomY}" vector-effect="non-scaling-stroke"/>`;
  }).join('');

  // Paint non-emphasized lines first and emphasized lines (e.g. Overall) last so primary trends sit cleanly on top
  const paintOrder = [
    ...series.filter((s) => !s.emphasis),
    ...series.filter((s) => s.emphasis),
  ];

  const pathsSvg = paintOrder.map((s) => {
    const rawCoords = points.map((p, idx) => {
      const val = pointValue(p, s.key);
      if (val == null) return null;
      return [xRatios[idx] * SVG_SIZE, yScale.yRatio(val) * SVG_SIZE];
    });
    return splitSegments(rawCoords)
      .filter((seg) => seg.length >= 2)
      .map((seg) => {
        const d = smoothLinePath(seg, tension);
        const emphClass = s.emphasis ? ' sg-line-path--emphasis' : '';
        return `<path class="sg-line-path sg-line-tone--${esc(s.tone)}${emphClass}" d="${d}" vector-effect="non-scaling-stroke"/>`;
      })
      .join('');
  }).join('');

  // HTML dots: non-linked dots provide hover tooltips; latest points with a
  // destination URL carry data-href for pointer navigation while keyboard and
  // touch users get full-size spaced links in the legend and data table twin
  // (preventing overlapping <24px touch targets when multiple series converge).
  const lastPointIdx = points.length - 1;
  const dotsHtml = paintOrder.map((s) => {
    return points.map((p, idx) => {
      const val = pointValue(p, s.key);
      if (val == null) return '';
      const xr = xRatios[idx];
      const yr = yScale.yRatio(val);
      const formatted = formatValue(val, valueFormat);
      const dateText = pointShortLabel(p);
      const tip = dateText ? `${s.label}: ${formatted} · ${dateText}` : `${s.label}: ${formatted}`;
      const edgeClass = xr <= 0.22 ? ' sg-line-dot--start' : xr >= 0.78 ? ' sg-line-dot--end' : '';
      const emphClass = s.emphasis ? ' sg-line-dot--emphasis' : '';
      const style = `--x:${xr};--y:${yr}`;
      const linkHref = p.href || (idx === lastPointIdx && s.href ? s.href : '');
      const linkAttr = linkHref ? ` data-href="${esc(linkHref)}"` : '';
      const linkClass = linkHref ? ' sg-line-dot--link' : '';
      return `<span class="sg-line-dot${linkClass} sg-line-tone--${esc(s.tone)}${emphClass}${edgeClass}" data-series="${esc(s.key)}"${linkAttr} style="${style}" data-tip="${esc(tip)}"></span>`;
    }).join('');
  }).join('');

  // Y-axis HTML tick labels
  const yTicksHtml = [...yScale.ticks]
    .sort((a, b) => b - a)
    .map((tick) => {
      const yr = yScale.yRatio(tick);
      const label = valueFormat === 'count' ? formatValue(tick, 'count') : String(tick);
      return `<span class="sg-line-ytick" style="--y:${yr}">${esc(label)}</span>`;
    }).join('');

  // X-axis HTML tick labels (supports data-localdate progressive timezone formatting)
  const mobileKeep = xTickIndices.length <= 4
    ? new Set(xTickIndices)
    : new Set([
        xTickIndices[0],
        xTickIndices[Math.floor(xTickIndices.length / 2)],
        xTickIndices[xTickIndices.length - 1],
      ]);
  const xTicksHtml = xTickIndices.map((idx) => {
    const p = points[idx];
    const xr = xRatios[idx];
    const label = pointShortLabel(p);
    const edgeClass = idx === 0 && points.length > 1
      ? ' sg-line-xtick--first'
      : idx === points.length - 1 && points.length > 1
        ? ' sg-line-xtick--last'
        : '';
    const stepHideClass = !mobileKeep.has(idx) ? ' sg-line-xtick--minor' : '';
    const inner = p.timestamp != null
      ? `<span data-localdate="${esc(p.timestamp)}">${esc(label)}</span>`
      : esc(label);
    return `<span class="sg-line-xtick${edgeClass}${stepHideClass}" style="--x:${xr}">${inner}</span>`;
  }).join('');

  // Legend (shown by default when plotting more than 1 series)
  const showLegend = spec.showLegend != null ? Boolean(spec.showLegend) : series.length > 1;
  const linkLegend = spec.linkLegend !== false;
  let legendHtml = '';
  if (showLegend && series.length > 0) {
    const items = series.map((s) => {
      const emphSwatch = s.emphasis ? ' sg-swatch--line-emphasis' : '';
      const label = linkLegend && s.href
        ? `<a href="${esc(s.href)}">${esc(s.label)}</a>`
        : esc(s.label);
      return `<li><span class="sg-swatch sg-swatch--line sg-line-tone--${esc(s.tone)}${emphSwatch}" aria-hidden="true"></span>${label}</li>`;
    }).join('');
    legendHtml = `<ul class="sg-legend">${items}</ul>`;
  }

  // Native <details> data table twin (defaults to newest-first for time-series history)
  const reverseTable = spec.tableOrder !== 'chronological';
  const orderedPoints = reverseTable ? [...points].reverse() : points;
  const missingLabel = spec.missingLabel != null
    ? String(spec.missingLabel)
    : (valueFormat === 'percent' || valueFormat === 'score' ? 'No score' : '–');
  const xHeader = spec.xHeader || 'Date';

  const headCols = series.map((s) => {
    const label = s.href ? `<a href="${esc(s.href)}">${esc(s.label)}</a>` : esc(s.label);
    return `<th scope="col" class="sg-num">${label}</th>`;
  }).join('');

  const bodyRows = orderedPoints.map((p) => {
    const rowLabel = pointTableLabel(p);
    const thInner = p.timestamp != null
      ? `<span data-localdate="${esc(p.timestamp)}">${esc(rowLabel)}</span>`
      : esc(rowLabel);
    const cells = series.map((s) => {
      const val = pointValue(p, s.key);
      return `<td class="sg-num">${val == null ? esc(missingLabel) : esc(formatValue(val, valueFormat))}</td>`;
    }).join('');
    return `<tr><th scope="row">${thInner}</th>${cells}</tr>`;
  }).join('');

  const tableCaption = reverseTable ? `${spec.title}, newest first` : spec.title;
  const summaryLabel = spec.tableSummary || 'Data table';
  const tableHtml = `<details class="sg-chart-details">`
    + `<summary>${TABLE_ICON}<span>${esc(summaryLabel)}</span>${CHEVRON_ICON}</summary>`
    + `<div class="sg-chart-table-wrap" tabindex="0" role="region" aria-label="${esc(`${spec.title} data table`)}">`
    + `<table class="sg-chart-table"><caption class="sg-visually-hidden">${esc(tableCaption)}</caption>`
    + `<thead><tr><th scope="col">${esc(xHeader)}</th>${headCols}</tr></thead>`
    + `<tbody>${bodyRows}</tbody></table>`
    + `</div></details>`;

  const h = clampHeading(spec.headingLevel);
  const titleId = `${spec.id}-title`;
  const subtitleId = spec.subtitle ? `${spec.id}-sub` : '';
  const indicatorClass = spec.indicator ? ` sg-series-${esc(spec.indicator)}` : '';
  const heightStyle = spec.height ? ` style="--sg-line-height:${esc(spec.height)}"` : '';

  let captionHtml;
  if (spec.hideTitle) {
    captionHtml = `<figcaption class="sg-visually-hidden" id="${esc(titleId)}">${esc(spec.title)}</figcaption>`;
  } else {
    const titleInner = spec.titleHref
      ? `<a href="${esc(spec.titleHref)}">${esc(spec.title)}</a>`
      : esc(spec.title);
    captionHtml = `<figcaption><h${h} class="sg-chart-title" id="${esc(titleId)}">${titleInner}</h${h}>`
      + (spec.subtitle ? `<p class="sg-chart-sub" id="${esc(subtitleId)}">${esc(spec.subtitle)}</p>` : '')
      + `</figcaption>`;
  }

  const srSummary = spec.srSummary
    || `Trend chart with ${series.length} ${series.length === 1 ? 'series' : 'series'} across ${points.length} ${points.length === 1 ? 'point' : 'points'}. Open the data table below the chart to read every value.`;
  const caveatHtml = spec.caveat ? `<p class="sg-chart-caveat">${esc(spec.caveat)}</p>` : '';

  return `<figure class="sg-chart sg-chart--line${indicatorClass}" id="${esc(spec.id)}" aria-labelledby="${esc(titleId)}"${heightStyle}>`
    + captionHtml
    + `<p class="sg-visually-hidden">${esc(srSummary)}</p>`
    + `<div class="sg-line-layout">`
    + `<div class="sg-line-yaxis" aria-hidden="true">${yTicksHtml}</div>`
    + `<div class="sg-line-canvas">`
    + `<svg class="sg-line-svg" viewBox="0 0 ${SVG_SIZE} ${SVG_SIZE}" preserveAspectRatio="none" aria-hidden="true" focusable="false">${hGridSvg}${vGridSvg}${pathsSvg}</svg>`
    + `<div class="sg-line-points" aria-hidden="true">${dotsHtml}</div>`
    + `</div>`
    + `<div class="sg-line-corner" aria-hidden="true"></div>`
    + `<div class="sg-line-xaxis" aria-hidden="true">${xTicksHtml}</div>`
    + `</div>`
    + legendHtml
    + caveatHtml
    + tableHtml
    + `</figure>`;
}
