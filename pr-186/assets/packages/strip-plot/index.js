// Zero-JS 0-to-100 dot strip plot and compact pass-count meter for @scangov/strip-plot.
// Deterministic vertical jitter keeps dots separable on both server and client builds.

const TABLE_ICON = '<svg class="sg-chart-details__icon" viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M2.5 4A1.5 1.5 0 0 1 4 2.5h12A1.5 1.5 0 0 1 17.5 4v12a1.5 1.5 0 0 1-1.5 1.5H4A1.5 1.5 0 0 1 2.5 16V4ZM4 4v3h12V4H4Zm0 4.5v3h5.25v-3H4Zm6.75 0v3H16v-3h-5.25ZM4 13v3h5.25v-3H4Zm6.75 0v3H16v-3h-5.25Z"/></svg>';
const CHEVRON_ICON = '<svg class="sg-chart-details__chevron" viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M5.22 7.47a.75.75 0 0 1 1.06 0L10 11.19l3.72-3.72a.75.75 0 1 1 1.06 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L5.22 8.53a.75.75 0 0 1 0-1.06Z"/></svg>';

const JITTER_BANDS = [0.24, 0.52, 0.76, 0.36, 0.64, 0.44, 0.70, 0.30];

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function ratio(value, max = 100) {
  if (!Number.isFinite(value) || !max) return '0';
  return String(Math.round(Math.min(Math.max(value / max, 0), 1) * 10000) / 10000);
}

function clampHeading(level) {
  const n = Number.parseInt(level, 10);
  return Number.isFinite(n) ? Math.min(Math.max(n, 2), 5) : 3;
}

function toneForScore(score, explicit) {
  if (explicit) return explicit;
  if (score >= 90) return 'success';
  if (score >= 70) return 'warning';
  return 'danger';
}

/**
 * Render a compact pass-count meter (`11 / 12`) for audit topic tables (matches scangov.css .sg-checks / .sg-meter).
 */
export function renderPassMeter({
  passed = 0,
  total = 1,
  status = '',
} = {}) {
  const pct = total > 0 ? (passed / total) * 100 : 0;
  const tone = toneForScore(pct, status);
  return `<span class="sg-checks">`
    + `<span class="sg-meter" aria-hidden="true"><span class="sg-meter-fill sg-fill-${esc(tone)}" style="--r:${ratio(passed, total)}"></span></span>`
    + `<span class="sg-checks-text">${Math.round(passed)} / ${Math.round(total)}</span>`
    + `</span>`;
}

/**
 * Render a zero-JS 0-to-100 dot strip plot for small-to-medium populations (for example 10 to 150 sites)
 * where naming and linking individual sites beats smoothing them into bins.
 */
export function renderStripPlot(spec) {
  if (!spec || !spec.id || !spec.title) {
    throw new Error('strip-plot: spec.id and spec.title are required');
  }
  const max = Number.isFinite(spec.max) ? spec.max : 100;
  const h = clampHeading(spec.headingLevel);
  const titleId = `${spec.id}-title`;
  const subtitleId = spec.subtitle ? `${spec.id}-sub` : '';
  const points = (spec.points || []).filter((p) => Number.isFinite(p.value));

  const dotsHtml = points.map((p, i) => {
    const tone = toneForScore(p.value, p.status || spec.color);
    const y = JITTER_BANDS[i % JITTER_BANDS.length];
    const tip = `${p.label}: ${Math.round(p.value)}${p.grade ? ` (Grade ${p.grade})` : ''}`;
    const style = `--x:${ratio(p.value, max)};--y:${y}`;
    const hrefAttr = p.href ? ` data-href="${esc(p.href)}"` : '';
    return `<span class="sg-strip-dot sg-fill-${esc(tone)}" style="${style}" data-tip="${esc(tip)}"${hrefAttr}></span>`;
  }).join('');

  const markers = (spec.markers || []).filter((m) => Number.isFinite(m.value));
  const markersHtml = markers.map((m, idx) => (
    `<span class="sg-strip-marker sg-strip-marker--${idx}" style="--x:${ratio(m.value, max)}" aria-hidden="true">`
    + `<span class="sg-strip-marker__label${m.value / max > 0.72 ? ' sg-strip-marker__label--flip' : ''}">${esc(m.label)} ${Math.round(m.value)}</span>`
    + `</span>`
  )).join('');

  const ticks = [0, 25, 50, 75, 100].map((t) => `<span class="sg-tick" style="--x:${ratio(t, max)}">${t}</span>`).join('');

  const sortedRows = [...points].sort((a, b) => b.value - a.value).map((p) => {
    const label = p.href ? `<a href="${esc(p.href)}">${esc(p.label)}</a>` : esc(p.label);
    return `<tr><th scope="row">${label}</th><td class="sg-num">${Math.round(p.value)}</td>${spec.showGradeColumn ? `<td>${esc(p.grade || '')}</td>` : ''}</tr>`;
  }).join('');

  const srSummary = spec.srSummary
    || `Strip plot of ${points.length} sites from 0 to ${max}. Open the data table below the plot to browse and follow links for every site.`;

  return `<figure class="sg-chart sg-chart--strip" id="${esc(spec.id)}" aria-labelledby="${esc(titleId)}">`
    + `<figcaption><h${h} class="sg-chart-title" id="${esc(titleId)}">${esc(spec.title)}</h${h}>`
    + (spec.subtitle ? `<p class="sg-chart-sub" id="${esc(subtitleId)}">${esc(spec.subtitle)}</p>` : '')
    + `</figcaption>`
    + `<div class="sg-strip-track" role="img" aria-label="${esc(srSummary)}">${markersHtml}${dotsHtml}</div>`
    + `<div class="sg-axis-row" aria-hidden="true">${ticks}</div>`
    + `<p class="sg-axis-title" aria-hidden="true">${esc(spec.axisTitle || 'Score, 0 to 100')}</p>`
    + `<ul class="sg-legend">`
    + `<li><span class="sg-swatch sg-fill-success" aria-hidden="true"></span>Grade A (90 to 100)</li>`
    + `<li><span class="sg-swatch sg-fill-warning" aria-hidden="true"></span>Grade B to C (70 to 89)</li>`
    + `<li><span class="sg-swatch sg-fill-danger" aria-hidden="true"></span>Grade D to F (below 70)</li>`
    + `</ul>`
    + `<details class="sg-chart-details">`
    + `<summary>${TABLE_ICON}<span>${esc(spec.tableSummary || 'Data table')}</span>${CHEVRON_ICON}</summary>`
    + `<div class="sg-chart-table-wrap" tabindex="0" role="region" aria-label="${esc(`${spec.title} data table`)}">`
    + `<table class="sg-chart-table"><caption class="sg-visually-hidden">${esc(spec.title)}</caption>`
    + `<thead><tr><th scope="col">${esc(spec.labelHeader || 'Site')}</th><th scope="col">${esc(spec.valueHeader || 'Score')}</th>${spec.showGradeColumn ? '<th scope="col">Grade</th>' : ''}</tr></thead>`
    + `<tbody>${sortedRows}</tbody></table>`
    + `</div></details>`
    + `</figure>`;
}
