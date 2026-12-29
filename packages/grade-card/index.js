// Pure HTML renderer for @scangov/grade-card.
// Runs in 11ty shortcodes, Node/Architect server handlers, or static builds
// with zero client JavaScript.

const INFO_SVG = '<svg viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M10 1.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17Zm0 3.75a1.1 1.1 0 1 1 0 2.2 1.1 1.1 0 0 1 0-2.2Zm1.25 9.25h-2.5v-1.5h.5v-3h-.5V8.5h2v4.5h.5v1.5Z"/></svg>';

const STATUS_MAP = {
  success: 'success',
  warning: 'warning',
  danger: 'danger',
  inaccessible: 'inaccessible',
  secondary: 'inaccessible',
  info: 'info',
  'danger-subtle': 'danger-subtle',
  'warning-subtle': 'warning-subtle',
};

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
 * @param {string} [props.label] - Header text, such as "Overall" or "Scanned"
 * @param {string|number} [props.value] - Letter grade ("A") or stat ("4,105")
 * @param {string} [props.valueHtml] - Trusted pre-escaped HTML for the card value
 * @param {string} [props.valueId] - Optional id on the .sg-grade-card__value element
 * @param {string} [props.valueClass] - Additional class on .sg-grade-card__value
 * @param {'success'|'warning'|'danger'|'inaccessible'|'secondary'|'info'|'danger-subtle'|'warning-subtle'|''} [props.status]
 * @param {'default'|'sm'} [props.size='default'] - Card size
 * @param {string} [props.footer] - Short 2 to 4 word explanation, no period
 * @param {string} [props.footerHtml] - Trusted pre-escaped HTML for the card footer
 * @param {boolean} [props.footerAriaHidden] - Hide decorative spacer footer from AT
 * @param {string} [props.href] - Destination link for the card
 * @param {string} [props.infoHref] - Optional standards info link in the header
 * @param {string} [props.infoLabel] - Accessible name for the info link
 * @param {string} [props.infoHtml] - Optional custom info control HTML (e.g. tooltip link)
 * @param {string} [props.id] - Optional id on the outer .sg-grade-card
 * @param {string} [props.className] - Extra classes on the outer .sg-grade-card
 * @param {string|number} [props.score] - Optional numeric score attribute
 * @param {string} [props.bodyAriaLabel] - Optional explicit aria-label on body link
 */
export function renderGradeCard(props = {}) {
  const {
    label = '',
    value = '',
    valueHtml = '',
    valueId = '',
    valueClass = '',
    status = '',
    size = 'default',
    footer = '',
    footerHtml = '',
    footerAriaHidden = false,
    href = '',
    infoHref = '',
    infoLabel = label ? `More about ${label}` : 'More information',
    infoHtml = '',
    id = '',
    className = '',
    score,
    bodyAriaLabel = '',
  } = props;

  const classes = ['sg-grade-card'];
  if (size === 'sm') classes.push('sg-grade-card--sm');
  const mappedStatus = STATUS_MAP[status];
  if (mappedStatus) classes.push(`sg-grade-card--${mappedStatus}`);
  if (href) classes.push('sg-grade-card--interactive');
  if (className) classes.push(className);

  const outerAttrs = [
    `class="${esc(classes.join(' '))}"`,
    id ? `id="${esc(id)}"` : '',
    score !== undefined && score !== null ? `score="${esc(score)}"` : '',
  ].filter(Boolean).join(' ');

  const valClasses = ['sg-grade-card__value', valueClass].filter(Boolean).join(' ');
  const valIdAttr = valueId ? ` id="${esc(valueId)}"` : '';
  const innerValue = valueHtml || esc(value);
  const valueNode = `<div class="${esc(valClasses)}"${valIdAttr}>${innerValue}</div>`;

  const resolvedFooterInner = footerHtml || (footer ? esc(footer) : '');
  const footerNode = resolvedFooterInner
    ? `<div class="sg-grade-card__footer"${footerAriaHidden ? ' aria-hidden="true"' : ''}>${resolvedFooterInner}</div>`
    : '';

  const resolvedInfoHtml = infoHtml || (infoHref
    ? `<a href="${esc(infoHref)}" class="sg-grade-card__info" aria-label="${esc(infoLabel)}">${INFO_SVG}</a>`
    : '');

  const footerHasLink = /<a\b/i.test(resolvedFooterInner);

  // Simple whole-card link when default-sized, no secondary header info link, and no footer link.
  if (href && size !== 'sm' && !resolvedInfoHtml && !footerHasLink && label) {
    return `<a href="${esc(href)}" ${outerAttrs}>`
      + `<div class="sg-grade-card__header"><span>${esc(label)}</span></div>`
      + `<div class="sg-grade-card__body">${valueNode}</div>`
      + footerNode
      + `</a>`;
  }

  // Whole-card link for compact headerless stat tiles (e.g. Broken Links summary cards)
  if (href && !label && !resolvedInfoHtml && !footerHasLink) {
    return `<a href="${esc(href)}" ${outerAttrs}>`
      + `<div class="sg-grade-card__body">${valueNode}</div>`
      + footerNode
      + `</a>`;
  }

  const headerLabelNode = (size === 'sm' && href && label)
    ? `<a href="${esc(href)}" class="sg-grade-card__header-link">${esc(label)}</a>`
    : (label ? `<span>${esc(label)}</span>` : '');
  const headerNode = (headerLabelNode || resolvedInfoHtml)
    ? `<div class="sg-grade-card__header">${headerLabelNode}${resolvedInfoHtml}</div>`
    : '';

  const bodyLinkAttrs = [
    `href="${esc(href)}"`,
    `class="sg-grade-card__body${!footerHasLink ? ' sg-grade-card__body--stretched' : ''}"`,
    bodyAriaLabel ? `aria-label="${esc(bodyAriaLabel)}"` : '',
  ].filter(Boolean).join(' ');

  const hiddenLabel = (!bodyAriaLabel && label && size !== 'sm')
    ? `<span class="sg-visually-hidden"> ${esc(label)}</span>`
    : '';

  const bodyNode = href
    ? `<a ${bodyLinkAttrs}>${valueNode}${hiddenLabel}</a>`
    : `<div class="sg-grade-card__body">${valueNode}</div>`;

  return `<div ${outerAttrs}>${headerNode}${bodyNode}${footerNode}</div>`;
}

export function renderGradeCardRow(cards = []) {
  return `<div class="sg-grade-grid">${cards.map((c) => renderGradeCard(c)).join('')}</div>`;
}
