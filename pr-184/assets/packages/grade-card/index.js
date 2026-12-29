// Pure HTML renderer for @scangov/grade-card.
// Runs in 11ty shortcodes, Node/Architect server handlers, or static builds
// with zero client JavaScript.

const INFO_SVG = '<svg viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M10 1.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17Zm0 3.75a1.1 1.1 0 1 1 0 2.2 1.1 1.1 0 0 1 0-2.2Zm1.25 9.25h-2.5v-1.5h.5v-3h-.5V8.5h2v4.5h.5v1.5Z"/></svg>';

const VALID_STATUS = new Set(['success', 'warning', 'danger', 'inaccessible']);

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Render a pre-rendered ScanGov grade or stat card.
 *
 * @param {object} props
 * @param {string} props.label - Header text, such as "Overall" or "Scanned"
 * @param {string|number} props.value - Letter grade ("A") or stat ("4,105")
 * @param {'success'|'warning'|'danger'|'inaccessible'|''} [props.status] - Status palette
 * @param {'default'|'sm'} [props.size='default'] - Card size
 * @param {string} [props.footer] - Short 2 to 4 word explanation, no period
 * @param {string} [props.href] - Destination link for the card
 * @param {string} [props.infoHref] - Optional standards info link in the header
 * @param {string} [props.infoLabel] - Accessible name for the info link
 */
export function renderGradeCard(props = {}) {
  const {
    label = '',
    value = '',
    status = '',
    size = 'default',
    footer = '',
    href = '',
    infoHref = '',
    infoLabel = label ? `More about ${label}` : 'More information',
  } = props;

  const classes = ['sg-grade-card'];
  if (size === 'sm') classes.push('sg-grade-card--sm');
  if (VALID_STATUS.has(status)) classes.push(`sg-grade-card--${status}`);
  if (href) classes.push('sg-grade-card--interactive');

  const footerHtml = footer ? `<div class="sg-grade-card__footer">${esc(footer)}</div>` : '';

  // Simple whole-card link when there is no secondary info link inside the header.
  if (href && !infoHref) {
    return `<a href="${esc(href)}" class="${classes.join(' ')}">`
      + `<div class="sg-grade-card__header"><span>${esc(label)}</span></div>`
      + `<div class="sg-grade-card__body"><div class="sg-grade-card__value">${esc(value)}</div></div>`
      + footerHtml
      + `</a>`;
  }

  const infoHtml = infoHref
    ? `<a href="${esc(infoHref)}" class="sg-grade-card__info" aria-label="${esc(infoLabel)}">${INFO_SVG}</a>`
    : '';
  const headerHtml = `<div class="sg-grade-card__header"><span>${esc(label)}</span>${infoHtml}</div>`;
  const bodyHtml = href
    ? `<a href="${esc(href)}" class="sg-grade-card__body sg-grade-card__body--stretched"><div class="sg-grade-card__value">${esc(value)}</div><span class="sg-visually-hidden"> ${esc(label)}</span></a>`
    : `<div class="sg-grade-card__body"><div class="sg-grade-card__value">${esc(value)}</div></div>`;

  return `<div class="${classes.join(' ')}">${headerHtml}${bodyHtml}${footerHtml}</div>`;
}

export function renderGradeCardRow(cards = []) {
  return `<div class="sg-grade-grid">${cards.map((c) => renderGradeCard(c)).join('')}</div>`;
}
