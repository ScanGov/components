// Source for public/js/messages.js. Do not load this file on a page.
// scripts/build-messages.js puts the catalog entries marked "client": true in
// place of __CATALOG__ and writes public/js/messages.js.
//
// window.sgMessages:
//   get(key, vars)            the entry with its words filled in
//   text(key, vars)           the filled-in text alone, for a live region or toast
//   render(key, vars, opts)   an alert element for page, state, empty, progress or summary
//   scanState(opts)           the box for a scan state whose words come from status.json
//   confirm({ key, vars })    a <dialog>; resolves true only when the action button is picked
//   icon(name)                an aria-hidden icon (an SVG sprite when the page has one)
//
// Values are always set as text, never as HTML. Domains and emails go in <code>.
(function () {
  if (window.sgMessages) return;
  const catalog = __CATALOG__;
  const FALLBACK = 'general.action.failed';
  const CODE = ['domain', 'email'];

  // The words for a key, with the "one" variant when count is 1.
  function get(key, vars) {
    vars = vars || {};
    let entry = catalog.entries[key];
    if (!entry) {
      console.warn('sgMessages: no catalog entry for "' + key + '"');
      entry = catalog.entries[FALLBACK];
      key = FALLBACK;
    }
    const merged = Object.assign({}, entry, Number(vars.count) === 1 && entry.one ? entry.one : {});
    const action = merged.action ? Object.assign({}, merged.action) : null;
    if (action && action.href) action.href = fill(action.href, vars);
    return {
      key: key,
      type: merged.type,
      severity: merged.severity,
      title: merged.title ? fill(merged.title, vars) : '',
      text: fill(merged.text, vars),
      action: action,
      raw: merged
    };
  }
  function fill(words, vars) {
    return String(words).replace(/\{(\w+)\}/g, function (match, name) {
      return vars && vars[name] !== undefined && vars[name] !== null ? String(vars[name]) : match;
    });
  }
  function text(key, vars) { return get(key, vars).text; }

  // Text nodes, with domain and email values in <code>.
  function nodes(words, vars) {
    const out = document.createDocumentFragment();
    String(words).split(/(\{\w+\})/).forEach(function (part) {
      const name = /^\{(\w+)\}$/.test(part) ? part.slice(1, -1) : null;
      if (name && vars && vars[name] !== undefined && vars[name] !== null) {
        if (CODE.indexOf(name) !== -1) {
          const code = document.createElement('code');
          code.textContent = String(vars[name]);
          out.appendChild(code);
        } else out.appendChild(document.createTextNode(String(vars[name])));
      } else if (part) out.appendChild(document.createTextNode(part));
    });
    return out;
  }

  function icon(name) {
    // scangov-com and others swap <i> icons for an SVG sprite at build time.
    // Use the sprite when the page has it, so the icon shows there too.
    if (document.getElementById('fas-' + name)) {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('class', 'fa-solid ' + name);
      svg.setAttribute('aria-hidden', 'true');
      const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
      use.setAttribute('href', '#fas-' + name);
      svg.appendChild(use);
      return svg;
    }
    const i = document.createElement('i');
    i.className = 'fa-solid ' + name;
    i.setAttribute('aria-hidden', 'true');
    return i;
  }

  // An alert element. opts.className adds classes (such as "mt-3"), opts.id
  // sets its id, opts.live gives an empty message role="status" (use it when
  // the message appears after a search or a filter, not on page load).
  // The caller puts it on the page; render() does not move focus.
  function render(key, vars, opts) {
    opts = opts || {};
    const msg = get(key, vars);
    const severity = catalog.severities[msg.severity] || catalog.severities.info;
    const el = document.createElement('div');
    el.className = 'alert ' + severity.alert + (opts.className ? ' ' + opts.className : '');
    if (opts.id) el.id = opts.id;
    const role = roleFor(msg, opts);
    if (role) el.setAttribute('role', role);
    if (msg.type === 'summary' || (msg.type === 'page' && msg.severity === 'danger')) el.tabIndex = -1;
    if (msg.type === 'progress') el.setAttribute('aria-busy', 'true');
    el.appendChild(msg.type === 'progress' ? icon('fa-compact-disc') : icon(severity.icon));
    if (msg.type === 'progress') el.lastChild.classList.add('fa-spin');
    el.appendChild(document.createTextNode(' '));
    el.appendChild(nodes(msg.raw.text, vars));
    if (msg.action && msg.action.href) {
      el.appendChild(document.createTextNode(' '));
      const link = document.createElement('a');
      link.href = msg.action.href;
      link.className = 'alert-link';
      link.textContent = msg.action.label;
      el.appendChild(link);
      el.appendChild(document.createTextNode('.'));
    }
    return el;
  }
  function roleFor(msg, opts) {
    if (msg.type === 'state') return null;
    if (msg.type === 'empty') return opts.live ? 'status' : null;
    if (msg.type === 'summary') return 'alert';
    if (msg.type === 'page') return msg.severity === 'danger' ? 'alert' : 'status';
    return 'status';
  }

  // A scan state message, whose words come from status.json: the box and icon
  // from catalog.scanStates. Matches _includes/scan-state.html. It is page
  // content: no live role, no focus. opts.kind is a status.json type or a scan
  // state kind; opts.tone picks another color; opts.heading (text or a Node)
  // goes in an h2 after the icon, with opts.headingClass; opts.body is a Node.
  // Links get alert-link, except buttons.
  function scanState(opts) {
    opts = opts || {};
    const states = catalog.scanStates;
    const def = states.kinds[opts.kind] || states.kinds.unknown;
    const el = document.createElement('div');
    el.className = 'alert ' + (states.tones[opts.tone] || states.tones[def.tone]) + (opts.className ? ' ' + opts.className : '');
    if (opts.id) el.id = opts.id;
    if (opts.kind) el.dataset.kind = opts.kind;
    const iconEl = icon(def.icon.split(' ')[0]);
    def.icon.split(' ').slice(1).forEach(function (c) { iconEl.classList.add(c); });
    const place = function (into, part) {
      if (part === undefined || part === null || part === '') return;
      into.appendChild(typeof part === 'string' ? document.createTextNode(part) : part);
    };
    if (opts.heading) {
      const h2 = document.createElement('h2');
      if (opts.headingClass) h2.className = opts.headingClass;
      h2.append(iconEl, ' ');
      place(h2, opts.heading);
      el.appendChild(h2);
    } else {
      el.append(iconEl, ' ');
    }
    place(el, opts.body);
    el.querySelectorAll('a:not(.alert-link):not(.btn)').forEach(function (a) { a.classList.add('alert-link'); });
    return el;
  }

  // A confirm step on a native <dialog>. Cancel has focus first, so Enter does
  // not remove anything by accident. Escape, Cancel and the backdrop all cancel.
  // Focus goes back to the button that opened it.
  function confirm(options) {
    const msg = get(options.key, options.vars);
    const vars = options.vars || {};
    const back = document.activeElement;
    const id = 'sg-confirm-' + Date.now();
    const dialog = document.createElement('dialog');
    dialog.className = 'popoverstyling';
    dialog.setAttribute('aria-labelledby', id + '-title');
    dialog.setAttribute('aria-describedby', id + '-text');
    const content = document.createElement('div');
    content.className = 'modal-content';
    const body = document.createElement('div');
    body.className = 'modal-body';
    const title = document.createElement('h2');
    title.className = 'modal-title h4';
    title.id = id + '-title';
    title.appendChild(nodes(msg.raw.title, vars));
    const line = document.createElement('p');
    line.id = id + '-text';
    line.className = 'mb-0';
    line.appendChild(nodes(msg.raw.text, vars));
    body.append(title, line);
    const footer = document.createElement('div');
    footer.className = 'modal-footer d-flex gap-2';
    const ok = document.createElement('button');
    ok.type = 'button';
    ok.className = 'btn ' + (msg.severity === 'danger' ? 'btn-danger' : 'btn-primary');
    ok.textContent = msg.action ? msg.action.label : 'Continue';
    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.className = 'btn btn-outline-primary';
    cancel.textContent = 'Cancel';
    cancel.autofocus = true;
    footer.append(ok, cancel);
    content.append(body, footer);
    dialog.appendChild(content);
    document.body.appendChild(dialog);
    return new Promise(function (resolve) {
      let picked = false;
      ok.addEventListener('click', function () { picked = true; dialog.close(); });
      cancel.addEventListener('click', function () { dialog.close(); });
      dialog.addEventListener('click', function (event) { if (event.target === dialog) dialog.close(); });
      dialog.addEventListener('close', function () {
        dialog.remove();
        if (back && typeof back.focus === 'function') back.focus();
        resolve(picked);
      });
      dialog.showModal();
      cancel.focus();
    });
  }

  // A dialog from _includes/confirm-dialog.html (a server-rendered confirm whose
  // action button submits a form): [data-confirm-open="dialog-id"] opens it, and
  // [data-confirm-close] inside it closes it. Focus goes back to the opener.
  document.addEventListener('click', function (event) {
    const opener = event.target.closest('[data-confirm-open]');
    if (opener) {
      const dialog = document.getElementById(opener.dataset.confirmOpen);
      if (!dialog || typeof dialog.showModal !== 'function') return;
      dialog.sgOpener = opener;
      dialog.showModal();
      const first = dialog.querySelector('[data-confirm-close]');
      if (first) first.focus();
      return;
    }
    const closer = event.target.closest('[data-confirm-close]');
    if (closer) {
      const dialog = closer.closest('dialog');
      if (dialog) dialog.close();
      return;
    }
    if (event.target.matches && event.target.matches('dialog[data-confirm]')) event.target.close();
  });
  document.addEventListener('close', function (event) {
    const dialog = event.target;
    if (dialog.matches && dialog.matches('dialog[data-confirm]') && dialog.sgOpener) dialog.sgOpener.focus();
  }, true);

  window.sgMessages = { get: get, text: text, render: render, scanState: scanState, confirm: confirm, icon: icon, catalog: catalog };
})();
