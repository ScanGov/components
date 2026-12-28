// Zero-JS scanner & tool form renderer for @scangov/tool-form.
// Replaces _includes/tool-form.html for tools such as Readability Scan and Good Bot Scan.

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const RESET_SVG = `<svg class="sg-tool-form__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><polyline points="3 3 3 8 8 8"/></svg>`;

/**
 * Render an accessible single-field tool form with primary submit and secondary reset buttons.
 */
export function renderToolForm({
  id = 'sg-tool-form',
  action = '',
  method = 'get',
  fieldName = 'site',
  fieldId = '',
  inputType = 'text',
  label = 'Domain',
  placeholder = 'example.gov',
  helpText = '',
  required = true,
  value = '',
  submitLabel = 'Run scan',
  submitId = 'submitbutton',
  resetLabel = 'Reset',
  resetId = 'resetbutton',
  extraHtml = '',
} = {}) {
  const resolvedFieldId = fieldId || fieldName || 'site';
  const helpId = helpText ? `${resolvedFieldId}-help` : '';
  return `<form class="sg-tool-form" id="${esc(id)}"${action ? ` action="${esc(action)}" method="${esc(method)}"` : ''}>`
    + `<div class="sg-tool-form__field">`
    + `<label class="sg-tool-form__label" for="${esc(resolvedFieldId)}">${esc(label)}`
    + (required ? ` <span class="sg-tool-form__req" aria-hidden="true">*</span>` : '')
    + `</label>`
    + `<input class="sg-tool-form__input" type="${esc(inputType)}" name="${esc(fieldName)}" id="${esc(resolvedFieldId)}" placeholder="${esc(placeholder)}" value="${esc(value)}"${helpId ? ` aria-describedby="${esc(helpId)}"` : ''}${required ? ' required' : ''}>`
    + (helpText ? `<p class="sg-tool-form__help" id="${esc(helpId)}">${esc(helpText)}</p>` : '')
    + `</div>`
    + (extraHtml ? `<div class="sg-tool-form__extra">${extraHtml}</div>` : '')
    + `<div class="sg-tool-form__actions">`
    + `<button type="submit" class="sg-tool-btn sg-tool-btn--primary" id="${esc(submitId)}">${esc(submitLabel)}</button>`
    + `<button type="reset" class="sg-tool-btn" id="${esc(resetId)}">${RESET_SVG}<span>${esc(resetLabel)}</span></button>`
    + `</div>`
    + `</form>`;
}
