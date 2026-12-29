// Zero-JS inline SVG choropleth and dot map renderer for @scangov/choropleth-map.
// Accepts pre-projected SVG paths (counties, states, districts) and renders:
// - scale: "grade" — categorical status fills + 45-degree diagonal hatch for partial/unscanned regions
// - scale: "sequential" — oklab light-to-dark color ramp with .sg-ramp legend
// - optional dots: [{ label, cx, cy, value, status, href }] overlay
// Avoids trapping keyboard focus across hundreds of polygon paths by pairing the
// role="img" SVG with a linked native <details> data table twin.

const TABLE_ICON = '<svg class="sg-chart-details__icon" viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M2.5 4A1.5 1.5 0 0 1 4 2.5h12A1.5 1.5 0 0 1 17.5 4v12a1.5 1.5 0 0 1-1.5 1.5H4A1.5 1.5 0 0 1 2.5 16V4ZM4 4v3h12V4H4Zm0 4.5v3h5.25v-3H4Zm6.75 0v3H16v-3h-5.25ZM4 13v3h5.25v-3H4Zm6.75 0v3H16v-3h-5.25Z"/></svg>';
const CHEVRON_ICON = '<svg class="sg-chart-details__chevron" viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M5.22 7.47a.75.75 0 0 1 1.06 0L10 11.19l3.72-3.72a.75.75 0 1 1 1.06 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L5.22 8.53a.75.75 0 0 1 0-1.06Z"/></svg>';

const STATUS_FILL = {
  success: 'var(--sg-status-success-bg)',
  warning: 'var(--sg-status-warning-bg)',
  danger: 'var(--sg-status-danger-bg)',
  inaccessible: 'var(--sg-status-inaccessible-bg)',
  none: 'var(--sg-chart-track)',
};

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function clampHeading(level) {
  const n = Number.parseInt(level, 10);
  return Number.isFinite(n) ? Math.min(Math.max(n, 2), 5) : 3;
}

function statusFromRegion(region) {
  if (region.status && STATUS_FILL[region.status]) return region.status;
  const g = String(region.grade || '').toUpperCase();
  if (g === 'A') return 'success';
  if (g === 'B' || g === 'C') return 'warning';
  if (g === 'D' || g === 'F') return 'danger';
  if (Number.isFinite(region.value)) {
    if (region.value >= 90) return 'success';
    if (region.value >= 70) return 'warning';
    return 'danger';
  }
  return 'none';
}

function sequentialFill(value, min, max) {
  if (!Number.isFinite(value)) return 'var(--sg-chart-track)';
  const span = Math.max(max - min, 1);
  const t = Math.min(Math.max((value - min) / span, 0), 1);
  const pct = Math.round(25 + t * 75);
  return `color-mix(in oklab, var(--sg-chart-series-1) ${pct}%, var(--sg-bg))`;
}

/**
 * Render a zero-JS inline SVG choropleth / dot map figure + <details> data table twin.
 */
export function renderChoroplethMap(spec) {
  if (!spec || !spec.id || !spec.title) {
    throw new Error('choropleth-map: spec.id and spec.title are required');
  }
  const scale = spec.scale === 'sequential' ? 'sequential' : 'grade';
  const h = clampHeading(spec.headingLevel);
  const titleId = `${spec.id}-title`;
  const summaryId = `${spec.id}-map-summary`;
  const hatchId = `${spec.id}-hatch`;
  const viewBox = spec.viewBox || '0 0 360 220';
  const regions = spec.regions || [];
  const dots = spec.dots || [];

  const values = regions.map((r) => r.value).filter(Number.isFinite);
  const minVal = Number.isFinite(spec.min) ? spec.min : (values.length ? Math.min(...values) : 0);
  const maxVal = Number.isFinite(spec.max) ? spec.max : (values.length ? Math.max(...values) : 100);

  const regionPaths = regions.map((region) => {
    let fill;
    let extraClass = '';
    if (region.partial) {
      fill = `url(#${esc(hatchId)})`;
      extraClass = ' sg-map-county--partial';
    } else if (scale === 'sequential') {
      fill = sequentialFill(region.value, minVal, maxVal);
    } else {
      const tone = statusFromRegion(region);
      fill = STATUS_FILL[tone] || STATUS_FILL.none;
    }
    const detail = Number.isFinite(region.value)
      ? `${region.name}: ${Math.round(region.value)}${region.grade ? ` (Grade ${region.grade})` : ''}`
      : `${region.name}: ${region.partial ? 'Not fully scanned' : 'Not listed'}`;
    const hrefAttr = region.href ? ` data-href="${esc(region.href)}"` : '';
    return `<path class="sg-map-county${extraClass}" d="${esc(region.d)}" style="fill:${fill}"${hrefAttr}><title>${esc(detail)}</title></path>`;
  }).join('');

  const dotShapes = dots.map((dot) => {
    const tone = statusFromRegion(dot);
    const fill = STATUS_FILL[tone] || 'var(--sg-chart-series-1)';
    const detail = `${dot.label}: ${Number.isFinite(dot.value) ? Math.round(dot.value) : ''}`;
    const hrefAttr = dot.href ? ` data-href="${esc(dot.href)}"` : '';
    return `<circle class="sg-map-dot" cx="${Number(dot.cx)}" cy="${Number(dot.cy)}" r="${Number(dot.r || 5.5)}" style="fill:${fill}"${hrefAttr}><title>${esc(detail)}</title></circle>`;
  }).join('');

  const outlinePath = spec.outline
    ? `<path class="sg-map-outline" d="${esc(spec.outline)}"/>`
    : '';

  const legendHtml = scale === 'sequential'
    ? `<div class="sg-legend">`
      + `<span class="sg-ramp-label">${Math.round(minVal)}</span>`
      + `<span class="sg-ramp" aria-hidden="true"></span>`
      + `<span class="sg-ramp-label">${Math.round(maxVal)}</span>`
      + `</div>`
    : `<ul class="sg-legend">`
      + `<li><span class="sg-swatch sg-fill-success" aria-hidden="true"></span>Grade A</li>`
      + `<li><span class="sg-swatch sg-fill-warning" aria-hidden="true"></span>Grade B to C</li>`
      + `<li><span class="sg-swatch sg-fill-danger" aria-hidden="true"></span>Grade D to F</li>`
      + (regions.some((r) => r.partial)
        ? `<li><span class="sg-swatch sg-swatch--hatch" aria-hidden="true"></span>Not fully scanned</li>`
        : '')
      + `</ul>`;

  const tableRows = regions.map((r) => {
    const name = r.href ? `<a href="${esc(r.href)}">${esc(r.name)}</a>` : esc(r.name);
    const val = Number.isFinite(r.value) ? String(Math.round(r.value)) : '—';
    const statusLabel = r.partial
      ? 'Not fully scanned'
      : (r.grade ? `Grade ${esc(r.grade)}` : (Number.isFinite(r.value) ? 'Scanned' : 'No data'));
    return `<tr><th scope="row">${name}</th><td class="sg-num">${val}</td><td>${statusLabel}</td></tr>`;
  }).join('');

  const srSummary = spec.srSummary
    || `Map of ${regions.length} regions. Open the data table below the map to browse and follow links for every region.`;

  return `<figure class="sg-chart sg-chart--map" id="${esc(spec.id)}" aria-labelledby="${esc(titleId)}">`
    + `<figcaption><h${h} class="sg-chart-title" id="${esc(titleId)}">${esc(spec.title)}</h${h}>`
    + (spec.subtitle ? `<p class="sg-chart-sub">${esc(spec.subtitle)}</p>` : '')
    + `</figcaption>`
    + `<svg class="sg-map${spec.national ? ' sg-map--national' : ''}" viewBox="${esc(viewBox)}" role="img" aria-labelledby="${esc(titleId)}" aria-describedby="${esc(summaryId)}" focusable="false">`
    + `<defs><pattern id="${esc(hatchId)}" class="sg-map-hatch" width="6" height="6" patternTransform="rotate(45)" patternUnits="userSpaceOnUse"><line x1="0" y1="0" x2="0" y2="6"/></pattern></defs>`
    + regionPaths
    + outlinePath
    + dotShapes
    + `</svg>`
    + `<span class="sg-visually-hidden" id="${esc(summaryId)}">${esc(srSummary)}</span>`
    + legendHtml
    + `<details class="sg-chart-details">`
    + `<summary>${TABLE_ICON}<span>${esc(spec.tableSummary || 'Data table')}</span>${CHEVRON_ICON}</summary>`
    + `<div class="sg-chart-table-wrap" tabindex="0" role="region" aria-label="${esc(`${spec.title} data table`)}">`
    + `<table class="sg-chart-table"><caption class="sg-visually-hidden">${esc(spec.title)}</caption>`
    + `<thead><tr><th scope="col">${esc(spec.regionHeader || 'Region')}</th><th scope="col">${esc(spec.valueHeader || 'Score')}</th><th scope="col">Status</th></tr></thead>`
    + `<tbody>${tableRows}</tbody></table>`
    + `</div></details>`
    + `</figure>`;
}
