// Programmatic helpers for ScanGov status and data visualization tokens.
export { TOKEN_GROUPS } from './tokens-data.js';

export const STATUS_TOKENS = Object.freeze({
  success: { label: 'Grade A', cssModifier: 'success' },
  warning: { label: 'Grade B or C', cssModifier: 'warning' },
  danger: { label: 'Grade D or F', cssModifier: 'danger' },
  inaccessible: { label: 'Not graded', cssModifier: 'inaccessible' },
});

export const INDICATOR_TOKENS = Object.freeze([
  'accessibility',
  'botability',
  'security',
  'usability',
  'readability',
]);

/**
 * Map a numeric score (0..100) or letter grade (A..F) to a ScanGov status token.
 */
export function statusFromGrade(gradeOrScore) {
  if (typeof gradeOrScore === 'number' && Number.isFinite(gradeOrScore)) {
    if (gradeOrScore >= 90) return 'success';
    if (gradeOrScore >= 70) return 'warning';
    if (gradeOrScore >= 0) return 'danger';
    return 'inaccessible';
  }
  const letter = String(gradeOrScore ?? '').trim().toUpperCase();
  if (letter === 'A') return 'success';
  if (letter === 'B' || letter === 'C') return 'warning';
  if (letter === 'D' || letter === 'F') return 'danger';
  return 'inaccessible';
}

export function renderTokenSwatches() {
  const statusSwatches = [
    { name: 'Success (A)', token: '--sg-status-success-bg', fg: '--sg-status-success-fg', sample: 'A · 96%' },
    { name: 'Warning (B to C)', token: '--sg-status-warning-bg', fg: '--sg-status-warning-fg', sample: 'B · 82%' },
    { name: 'Danger (D to F)', token: '--sg-status-danger-bg', fg: '--sg-status-danger-fg', sample: 'F · 42%' },
    { name: 'Inaccessible', token: '--sg-status-inaccessible-bg', fg: '--sg-status-inaccessible-fg', sample: 'No response' },
  ];
  const chartMarks = [
    { name: 'Chart series 1', token: '--sg-chart-series-1', sample: 'Graphical bar mark (>= 3:1)' },
    { name: 'Chart comparison', token: '--sg-chart-muted', sample: 'Benchmark mark (>= 3:1)' },
  ];

  const statusHtml = statusSwatches.map((s) => (
    `<div style="padding:0.75rem 1rem;border-radius:var(--sg-radius);background:var(${s.token});color:var(${s.fg});border:1px solid var(--sg-border);">`
    + `<div style="font-weight:700;">${s.name}</div>`
    + `<div style="font-family:var(--sg-font-mono);font-size:0.875rem;margin-top:0.25rem;">${s.sample}</div>`
    + `</div>`
  )).join('');

  const chartHtml = chartMarks.map((m) => (
    `<div style="padding:0.75rem 1rem;border-radius:var(--sg-radius);background:var(--sg-bg-subtle);color:var(--sg-text);border:1px solid var(--sg-border);">`
    + `<div style="font-weight:700;">${m.name}</div>`
    + `<div style="height:1rem;margin:0.45rem 0;border-radius:0.25rem;background:var(${m.token});" aria-hidden="true"></div>`
    + `<div style="font-family:var(--sg-font-mono);font-size:0.8125rem;color:var(--sg-text-muted);">${m.sample}</div>`
    + `</div>`
  )).join('');

  return `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(11rem,1fr));gap:0.75rem;">${statusHtml}${chartHtml}</div>`;
}
