// Browser runtime for @scangov/messages:
// - renderMessageElement(key, vars, opts)
// - renderScanStateElement(opts)
// - confirmDialog({ key, vars }): native <dialog> promise with Cancel focused first
// - showToast({ severity, text, title }): accessible toast (stays open until dismissed)
// - showFieldErrors(form, errors) & clearFieldErrors(form): accessible form validation + summary
// - [data-confirm-open="dialog-id"] / [data-confirm-close] declarative <dialog> wiring

import {
  cleanMessageVars,
  formatMessageHtml,
  formatMessageText,
  getMessage,
  messageIconSvg,
  MESSAGES_CATALOG,
} from './index.js';

const ERROR_MARK = 'data-sg-field-error';

export function renderMessageElement(key, vars = {}, opts = {}) {
  const safeVars = cleanMessageVars(vars);
  const msg = getMessage(key, safeVars);
  const wrap = document.createElement('div');
  const severity = msg.severity || 'info';
  wrap.className = `sg-message sg-message--${severity}${opts?.className ? ` ${opts.className}` : ''}`;
  if (opts?.id) wrap.id = opts.id;
  wrap.dataset.message = msg.key;

  let role = '';
  if (msg.type === 'empty') role = opts?.live ? 'status' : '';
  else if (msg.type === 'summary') role = 'alert';
  else if (msg.type === 'page') role = severity === 'danger' ? 'alert' : 'status';
  else if (msg.type !== 'state') role = 'status';
  if (role) wrap.setAttribute('role', role);

  if (msg.type === 'summary' || (msg.type === 'page' && severity === 'danger')) {
    wrap.tabIndex = -1;
    wrap.setAttribute('data-message-focus', '');
  }
  if (msg.type === 'progress') wrap.setAttribute('aria-busy', 'true');

  const iconKey = msg.type === 'progress'
    ? 'compact-disc'
    : ({ success: 'circle-check', info: 'circle-info', warning: 'triangle-exclamation', danger: 'circle-xmark', secondary: 'circle-question' }[severity] || 'circle-info');

  const badge = document.createElement('span');
  badge.className = 'sg-message__badge';
  badge.setAttribute('aria-hidden', 'true');
  badge.innerHTML = messageIconSvg(iconKey);

  const body = document.createElement('div');
  body.className = 'sg-message__body';
  body.innerHTML = formatMessageHtml(msg.raw.text, safeVars);

  if (msg.action?.href) {
    body.append(document.createTextNode(' '));
    const a = document.createElement('a');
    a.className = 'sg-message__link';
    a.href = msg.action.href;
    a.textContent = msg.action.label;
    body.append(a, document.createTextNode('.'));
  }

  wrap.append(badge, body);
  return wrap;
}

export function renderScanStateElement(opts = {}) {
  const kinds = MESSAGES_CATALOG.scanStates?.kinds || {};
  const def = kinds[opts.kind] || kinds.unknown || { tone: 'secondary', icon: 'circle-question' };
  const tone = opts.tone || def.tone || 'secondary';
  const wrap = document.createElement('div');
  wrap.className = `sg-message sg-message--${tone}${opts.className ? ` ${opts.className}` : ''}`;
  if (opts.id) wrap.id = opts.id;
  if (opts.kind) wrap.dataset.kind = opts.kind;

  const badge = document.createElement('span');
  badge.className = 'sg-message__badge';
  badge.setAttribute('aria-hidden', 'true');
  badge.innerHTML = messageIconSvg(def.icon);

  const bodyWrap = document.createElement('div');
  bodyWrap.className = 'sg-message__body';

  const appendPart = (into, part) => {
    if (part === undefined || part === null || part === '') return;
    into.appendChild(typeof part === 'string' ? document.createTextNode(part) : part);
  };

  if (opts.heading) {
    const h2 = document.createElement('h2');
    h2.className = `sg-message__heading${opts.headingClass ? ` ${opts.headingClass}` : ''}`;
    appendPart(h2, opts.heading);
    bodyWrap.appendChild(h2);
  }
  if (opts.body) {
    const content = document.createElement('div');
    content.className = 'sg-message__content';
    appendPart(content, opts.body);
    bodyWrap.appendChild(content);
  }

  bodyWrap.querySelectorAll('a:not(.sg-message__link):not(.btn)').forEach((a) => {
    a.classList.add('sg-message__link');
  });

  wrap.append(badge, bodyWrap);
  return wrap;
}

export function showToast({ severity = 'success', text = '', title = '' } = {}) {
  const cleanSeverity = ['danger', 'warning', 'info', 'success'].includes(severity) ? severity : 'success';
  const problem = cleanSeverity === 'danger' || cleanSeverity === 'warning';
  let holder = document.getElementById('sg-toast-region');
  if (!holder) {
    holder = document.createElement('div');
    holder.id = 'sg-toast-region';
    holder.className = 'sg-toast-region';
    document.body.appendChild(holder);
  }
  for (const existing of holder.querySelectorAll('.sg-toast')) {
    if (existing.dataset.text === text) existing.remove();
  }

  const item = document.createElement('div');
  item.className = `sg-toast sg-toast--${cleanSeverity}`;
  item.dataset.text = text;
  item.setAttribute('role', problem ? 'alert' : 'status');

  const body = document.createElement('div');
  body.className = 'sg-toast__body';
  if (title) {
    const heading = document.createElement('strong');
    heading.className = 'sg-toast__title';
    heading.textContent = title;
    body.appendChild(heading);
  }
  const line = document.createElement('div');
  line.textContent = text;
  body.appendChild(line);
  item.appendChild(body);

  // Every toast stays until it is closed (WCAG AAA 2.2.3 no timing).
  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'sg-toast__close';
  closeBtn.setAttribute('aria-label', 'Close notification');
  closeBtn.textContent = '×';
  closeBtn.addEventListener('click', () => item.remove());
  item.appendChild(closeBtn);

  holder.appendChild(item);
  return item;
}

export function confirmDialog({ key = 'site.remove.confirm', vars = {} } = {}) {
  const safeVars = cleanMessageVars(vars);
  const msg = getMessage(key, safeVars);
  const opener = document.activeElement;
  const id = `sg-confirm-${Date.now()}`;
  const dialog = document.createElement('dialog');
  dialog.className = 'sg-dialog';
  dialog.setAttribute('aria-labelledby', `${id}-title`);
  dialog.setAttribute('aria-describedby', `${id}-desc`);

  const surface = document.createElement('div');
  surface.className = 'sg-dialog__surface';

  const h2 = document.createElement('h2');
  h2.className = 'sg-dialog__title';
  h2.id = `${id}-title`;
  h2.innerHTML = formatMessageHtml(msg.raw.title, safeVars);

  const desc = document.createElement('p');
  desc.className = 'sg-dialog__desc';
  desc.id = `${id}-desc`;
  desc.innerHTML = formatMessageHtml(msg.raw.text, safeVars);

  const actions = document.createElement('div');
  actions.className = 'sg-dialog__actions';

  const ok = document.createElement('button');
  ok.type = 'button';
  ok.className = msg.severity === 'danger' ? 'sg-dialog-btn sg-dialog-btn--danger' : 'sg-dialog-btn sg-dialog-btn--primary';
  ok.textContent = msg.action?.label || 'Continue';

  const cancel = document.createElement('button');
  cancel.type = 'button';
  cancel.className = 'sg-dialog-btn';
  cancel.textContent = 'Cancel';
  cancel.autofocus = true;

  actions.append(ok, cancel);
  surface.append(h2, desc, actions);
  dialog.appendChild(surface);
  document.body.appendChild(dialog);

  return new Promise((resolve) => {
    let accepted = false;
    ok.addEventListener('click', () => {
      accepted = true;
      dialog.close();
    });
    cancel.addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) dialog.close();
    });
    dialog.addEventListener('close', () => {
      dialog.remove();
      if (opener && typeof opener.focus === 'function') opener.focus();
      resolve(accepted);
    });
    dialog.showModal();
    cancel.focus();
  });
}

function clearSingleField(input) {
  input.removeAttribute('aria-invalid');
  input.classList.remove('sg-is-invalid', 'is-invalid');
  const id = input.dataset.sgErrorId;
  if (!id) return;
  document.getElementById(id)?.remove();
  const rest = (input.getAttribute('aria-describedby') || '')
    .split(/\s+/)
    .filter((ref) => ref && ref !== id);
  if (rest.length) input.setAttribute('aria-describedby', rest.join(' '));
  else input.removeAttribute('aria-describedby');
  delete input.dataset.sgErrorId;
}

export function clearFieldErrors(form) {
  if (!form) return;
  form.querySelectorAll('[data-sg-error-id]').forEach(clearSingleField);
  form.querySelectorAll(`[${ERROR_MARK}]`).forEach((el) => el.remove());
}

export function showFieldErrors(form, errors = {}) {
  if (!form) return;
  clearFieldErrors(form);
  const shown = [];

  for (const [name, spec] of Object.entries(errors || {})) {
    const escName = typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(name) : name;
    const input = form.querySelector(`[name="${escName}"]`) || form.querySelector(`#${escName}`);
    if (!input) continue;

    const rawKey = typeof spec === 'string' ? spec : spec.key;
    const vars = cleanMessageVars(typeof spec === 'string' ? {} : (spec.vars || {}));
    const knownKey = MESSAGES_CATALOG.entries[rawKey] ? rawKey : 'form.field.invalid';
    const msg = getMessage(knownKey, vars);

    if (!input.id) input.id = `sg-field-${name}`;
    const errId = `${input.id}-error`;
    const note = document.createElement('div');
    note.id = errId;
    note.setAttribute(ERROR_MARK, '');
    const isWarning = msg.severity === 'warning';
    note.className = isWarning ? 'sg-field-note sg-field-note--warning' : 'sg-field-note sg-field-note--danger';
    note.innerHTML = formatMessageHtml(msg.raw.text, vars);

    const anchor = input.closest('.sg-search-group, .input-group') || input;
    anchor.insertAdjacentElement('afterend', note);

    if (!isWarning) {
      input.setAttribute('aria-invalid', 'true');
      input.classList.add('sg-is-invalid', 'is-invalid');
    }
    input.dataset.sgErrorId = errId;
    input.setAttribute('aria-describedby', `${input.getAttribute('aria-describedby') || ''} ${errId}`.trim());

    const labelEl = form.querySelector(`label[for="${input.id}"]`) || input.closest('label');
    const label = labelEl
      ? labelEl.textContent.replace(/\s+/g, ' ').trim()
      : (input.getAttribute('aria-label') || input.name);
    shown.push({ input, text: msg.text, label });
  }

  if (!shown.length) return;
  if (shown.length === 1) {
    shown[0].input.focus();
    return;
  }

  const summary = renderMessageElement('form.fields.invalid', { count: shown.length });
  summary.setAttribute(ERROR_MARK, '');
  const list = document.createElement('ul');
  list.className = 'sg-message__list';
  for (const item of shown) {
    const li = document.createElement('li');
    const a = document.createElement('a');
    a.className = 'sg-message__link';
    a.href = `#${item.input.id}`;
    a.textContent = item.label;
    a.addEventListener('click', (event) => {
      event.preventDefault();
      item.input.focus();
    });
    li.append(a, document.createTextNode(`: ${item.text}`));
    list.appendChild(li);
  }
  summary.querySelector('.sg-message__body').appendChild(list);
  form.insertBefore(summary, form.firstChild);
  summary.focus();
}

export function bindDeclarativeConfirmDialogs(root = document) {
  if (!root || root.__sgMessagesBound) return;
  root.__sgMessagesBound = true;

  root.addEventListener('click', (event) => {
    const opener = event.target.closest?.('[data-confirm-open]');
    if (opener) {
      const dialog = document.getElementById(opener.dataset.confirmOpen);
      if (!dialog || typeof dialog.showModal !== 'function') return;
      dialog.sgOpener = opener;
      dialog.showModal();
      dialog.querySelector('[data-confirm-close]')?.focus();
      return;
    }
    const closer = event.target.closest?.('[data-confirm-close], [data-confirm-accept]');
    if (closer) {
      closer.closest('dialog')?.close();
      return;
    }
    if (event.target.matches?.('dialog[data-confirm]')) {
      event.target.close();
    }
  });

  root.addEventListener('close', (event) => {
    const dialog = event.target;
    if (dialog.matches?.('dialog[data-confirm]') && dialog.sgOpener) {
      dialog.sgOpener.focus();
    }
  }, true);

  root.addEventListener('input', (event) => {
    const input = event.target;
    if (!input?.dataset?.sgErrorId) return;
    const form = input.form;
    clearSingleField(input);
    if (form && !form.querySelector('[data-sg-error-id]')) {
      form.querySelectorAll(`.sg-message[${ERROR_MARK}]`).forEach((el) => el.remove());
    }
  });
}

if (typeof document !== 'undefined') {
  bindDeclarativeConfirmDialogs(document);
  if (typeof window !== 'undefined') {
    window.sgMessages ??= {
      catalog: MESSAGES_CATALOG,
      get: getMessage,
      text: formatMessageText,
      render: renderMessageElement,
      scanState: renderScanStateElement,
      confirm: confirmDialog,
      toast: showToast,
    };
    window.sgFieldErrors ??= {
      show: showFieldErrors,
      clear: clearFieldErrors,
    };
  }
}
