// Isomorphic message catalog, inline alert, scan-state, and confirm dialog
// renderers for @scangov/messages (zero DOM, zero Bootstrap or Font Awesome required).

import { MESSAGES_CATALOG } from './catalog-data.js';

export { MESSAGES_CATALOG };

const FALLBACK_KEY = 'general.action.failed';
const CODE_VARS = new Set(['domain', 'email']);

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const ICONS = {
  'circle-check': `<svg class="sg-msg-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="9"/><path d="m8.5 12.5 2.3 2.3 4.7-5.1"/></svg>`,
  'circle-info': `<svg class="sg-msg-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="9"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`,
  'triangle-exclamation': `<svg class="sg-msg-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`,
  'circle-xmark': `<svg class="sg-msg-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="9"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>`,
  'diamond-turn-right': `<svg class="sg-msg-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 2 22 12 12 22 2 12 12 2z"/><path d="M9 14v-3h6"/><path d="m13 9 2 2-2 2"/></svg>`,
  'compact-disc': `<svg class="sg-msg-svg sg-msg-svg--spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.5"/><path d="M7.5 10.5a5 5 0 0 1 4-3"/></svg>`,
  clock: `<svg class="sg-msg-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15.5 14"/></svg>`,
  'circle-question': `<svg class="sg-msg-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 0 1 4.8.8c0 1.7-2.3 2.2-2.3 3.4"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`,
};

const SEVERITY_ICON = {
  success: 'circle-check',
  info: 'circle-info',
  warning: 'triangle-exclamation',
  danger: 'circle-xmark',
  secondary: 'circle-question',
};

export function hasMessage(key, catalog = MESSAGES_CATALOG) {
  return Boolean(catalog?.entries && Object.hasOwn(catalog.entries, key));
}

export function cleanMessageVars(vars, catalog = MESSAGES_CATALOG) {
  const clean = {};
  if (!vars || typeof vars !== 'object') return clean;
  const allowed = catalog?.placeholders;
  if (Array.isArray(allowed)) {
    for (const name of allowed) {
      const value = vars[name];
      if (typeof value === 'string' || typeof value === 'number') clean[name] = value;
    }
    return clean;
  }
  for (const [name, value] of Object.entries(vars)) {
    if (typeof value === 'string' || typeof value === 'number') clean[name] = value;
  }
  return clean;
}

function fillText(words, vars = {}) {
  return String(words ?? '').replace(/\{(\w+)\}/g, (match, name) => (
    vars && vars[name] !== undefined && vars[name] !== null ? String(vars[name]) : match
  ));
}

export function formatMessageHtml(words, vars = {}) {
  return String(words ?? '')
    .split(/(\{\w+\})/)
    .map((part) => {
      const m = /^\{(\w+)\}$/.exec(part);
      if (m && vars && vars[m[1]] !== undefined && vars[m[1]] !== null) {
        const val = esc(vars[m[1]]);
        return CODE_VARS.has(m[1]) ? `<code>${val}</code>` : val;
      }
      return esc(part);
    })
    .join('');
}

export function getMessage(key, vars = {}, catalog = MESSAGES_CATALOG) {
  let entry = catalog.entries?.[key];
  let resolvedKey = key;
  if (!entry) {
    entry = catalog.entries?.[FALLBACK_KEY];
    resolvedKey = FALLBACK_KEY;
  }
  const merged = {
    ...entry,
    ...(Number(vars?.count) === 1 && entry?.one ? entry.one : {}),
  };
  const action = merged.action
    ? {
        ...merged.action,
        ...(merged.action.href ? { href: fillText(merged.action.href, vars) } : {}),
      }
    : null;
  return {
    key: resolvedKey,
    type: merged.type,
    severity: merged.severity || 'info',
    title: merged.title ? fillText(merged.title, vars) : '',
    text: fillText(merged.text, vars),
    action,
    raw: merged,
  };
}

export function formatMessageText(key, vars = {}, catalog = MESSAGES_CATALOG) {
  return getMessage(key, vars, catalog).text;
}

function roleForMessage(msg, { live = false } = {}) {
  if (msg.type === 'state') return '';
  if (msg.type === 'empty') return live ? 'status' : '';
  if (msg.type === 'summary') return 'alert';
  if (msg.type === 'page') return msg.severity === 'danger' ? 'alert' : 'status';
  return 'status';
}

export function messageIconSvg(iconName = 'circle-info') {
  const clean = String(iconName).replace(/^fa-/, '').split(' ')[0];
  return ICONS[clean] || ICONS['circle-info'];
}

/**
 * Render a catalog message box on the server or at build time.
 * Domains and emails automatically wrap in <code> and never execute raw HTML.
 */
export function renderMessage(key, vars = {}, options = {}) {
  const catalog = options.catalog || MESSAGES_CATALOG;
  const safeVars = cleanMessageVars(vars, catalog);
  const msg = getMessage(key, safeVars, catalog);
  const role = options.staticPreview ? '' : roleForMessage(msg, options);
  const shouldFocus = (msg.type === 'summary' || (msg.type === 'page' && msg.severity === 'danger')) && !options.staticPreview;
  const iconKey = msg.type === 'progress'
    ? 'compact-disc'
    : (SEVERITY_ICON[msg.severity] || 'circle-info');
  const attrs = [
    `class="sg-message sg-message--${esc(msg.severity)}${options.className ? ` ${esc(options.className)}` : ''}"`,
    options.id ? `id="${esc(options.id)}"` : '',
    role ? `role="${role}"` : '',
    msg.type === 'progress' && !options.staticPreview ? 'aria-busy="true"' : '',
    shouldFocus ? 'tabindex="-1" data-message-focus' : '',
    `data-message="${esc(msg.key)}"`,
  ].filter(Boolean).join(' ');

  const link = options.action
    ? {
        ...options.action,
        ...(options.action.href ? { href: fillText(options.action.href, safeVars) } : {}),
      }
    : msg.action;
  const actionHtml = link?.href
    ? ` <a class="sg-message__link" href="${esc(link.href)}">${esc(link.label)}</a>.`
    : '';

  return `<div ${attrs}>`
    + `<span class="sg-message__badge" aria-hidden="true">${messageIconSvg(iconKey)}</span>`
    + `<div class="sg-message__body">${formatMessageHtml(msg.raw.text, safeVars)}${actionHtml}</div>`
    + `</div>`;
}

/**
 * Render a scan-state callout box (page content, no live region role).
 */
export function renderScanState({
  kind = 'unknown',
  tone = '',
  heading = '',
  headingHtml = '',
  headingClass = '',
  headingLevel = 2,
  body = '',
  bodyHtml = '',
  bodyText = '',
  id = '',
  className = '',
  catalog = MESSAGES_CATALOG,
} = {}) {
  const kinds = catalog.scanStates?.kinds || {};
  const def = kinds[kind] || kinds.unknown || { tone: 'secondary', icon: 'circle-question' };
  const resolvedTone = tone || def.tone || 'secondary';
  const h = Math.min(Math.max(Number(headingLevel) || 2, 2), 6);
  const attrs = [
    `class="sg-message sg-message--${esc(resolvedTone)}${className ? ` ${esc(className)}` : ''}"`,
    id ? `id="${esc(id)}"` : '',
    kind ? `data-kind="${esc(kind)}"` : '',
  ].filter(Boolean).join(' ');

  const resolvedHeading = headingHtml || (heading ? esc(heading) : '');
  const rawBody = bodyHtml || body || (bodyText ? esc(bodyText) : '');
  const styledBody = String(rawBody)
    .replace(/<a (?![^>]*\bclass=)/g, '<a class="sg-message__link" ')
    .replace(/<a ([^>]*?)class="(?![^"]*\b(?:sg-message__link|btn)\b)/g, '<a $1class="sg-message__link ');
  const hClass = `sg-message__heading${headingClass ? ` ${esc(headingClass)}` : ''}`;

  return `<div ${attrs}>`
    + `<span class="sg-message__badge" aria-hidden="true">${messageIconSvg(def.icon)}</span>`
    + `<div class="sg-message__body">`
    + (resolvedHeading ? `<h${h} class="${hClass}">${resolvedHeading}</h${h}>` : '')
    + (styledBody ? `<div class="sg-message__content">${styledBody}</div>` : '')
    + `</div>`
    + `</div>`;
}

/**
 * Render a server-side native <dialog data-confirm> wired to [data-confirm-open].
 */
export function renderConfirmDialog({
  id = 'sg-confirm-dialog',
  key = 'site.remove.confirm',
  vars = {},
  form = '',
  formAction = '',
  headingLevel = 2,
  catalog = MESSAGES_CATALOG,
} = {}) {
  const entry = catalog.entries?.[key];
  if (!entry || entry.type !== 'confirm') return '';
  const safeVars = cleanMessageVars(vars, catalog);
  const msg = getMessage(key, safeVars, catalog);
  const h = Math.min(Math.max(Number(headingLevel) || 2, 2), 6);
  const actionClass = msg.severity === 'danger' ? 'sg-dialog-btn sg-dialog-btn--danger' : 'sg-dialog-btn sg-dialog-btn--primary';
  const confirmLabel = msg.action?.label || 'Continue';
  let actionControl;
  if (form) {
    actionControl = `<button type="submit" form="${esc(form)}" class="${actionClass}">${esc(confirmLabel)}</button>`;
  } else if (formAction) {
    actionControl = `<form method="post" action="${esc(formAction)}" class="sg-dialog__form"><button type="submit" class="${actionClass}">${esc(confirmLabel)}</button></form>`;
  } else {
    actionControl = `<button type="button" class="${actionClass}" data-confirm-accept>${esc(confirmLabel)}</button>`;
  }

  return `<dialog class="sg-dialog" id="${esc(id)}" data-confirm aria-labelledby="${esc(id)}-title" aria-describedby="${esc(id)}-desc">`
    + `<div class="sg-dialog__surface">`
    + `<h${h} class="sg-dialog__title" id="${esc(id)}-title">${formatMessageHtml(msg.raw.title, safeVars)}</h${h}>`
    + `<p class="sg-dialog__desc" id="${esc(id)}-desc">${formatMessageHtml(msg.raw.text, safeVars)}</p>`
    + `<div class="sg-dialog__actions">`
    + actionControl
    + `<button type="button" class="sg-dialog-btn" data-confirm-close>Cancel</button>`
    + `</div>`
    + `</div>`
    + `</dialog>`;
}
