// <sg-action-buttons> & window.sgActions — Zero-dependency client behavior for
// Copy link, Copy text, Email, Print, Copy (Text / Markdown), and Download
// (HTML / JSON / Markdown / Text / Word .docx).
// Words match _data/messages.json verbatim.

const WORDS = {
  'general.action.failed': ['toast', 'danger', "We couldn't finish that. Try again."],
  'copy.link.done': ['instant', 'success', 'Link copied'],
  'copy.link.failed': ['toast', 'danger', "We couldn't copy the link. Copy it from the address bar."],
  'copy.text.done': ['instant', 'success', 'Copied'],
  'copy.text.failed': ['toast', 'danger', "We couldn't copy the text. Select it and copy it yourself."],
  'copy.format.done': ['instant', 'success', '{format} copied'],
  'copy.format.failed': ['toast', 'danger', "We couldn't copy the {format}. Select it and copy it yourself."],
  'download.file.done': ['instant', 'success', 'Downloaded {file}'],
  'download.file.failed': ['toast', 'danger', "We couldn't download the file. Try again."],
};

function resolveMessage(key, vars = {}) {
  if (typeof window !== 'undefined' && window.sgMessages?.catalog?.entries?.[key]) {
    return window.sgMessages.get(key, vars);
  }
  const entry = WORDS[key] || WORDS['general.action.failed'];
  const text = entry[2].replace(/\{(\w+)\}/g, (m, name) => (
    vars && vars[name] !== undefined && vars[name] !== null ? String(vars[name]) : m
  ));
  return { key, type: entry[0], severity: entry[1], title: '', text };
}

function cleanText(node) {
  return (node?.textContent || '').replace(/\s+/g, ' ').trim();
}

function inlineMarkdown(node) {
  let out = '';
  for (const child of node.childNodes) {
    if (child.nodeType === 3) out += child.textContent.replace(/\s+/g, ' ');
    else if (child.nodeName === 'STRONG' || child.nodeName === 'B') out += `**${inlineMarkdown(child).trim()}**`;
    else if (child.nodeName === 'EM' || child.nodeName === 'I') out += `*${inlineMarkdown(child).trim()}*`;
    else if (child.nodeName === 'A') out += `[${inlineMarkdown(child).trim()}](${child.href})`;
    else if (child.nodeName === 'CODE') out += `\`${child.textContent}\``;
    else if (child.nodeName === 'BR') out += '  \n';
    else out += inlineMarkdown(child);
  }
  return out;
}

function extractBlocks(root) {
  const list = [];
  if (!root) return list;
  (function walk(node) {
    for (const child of node.children) {
      const name = child.nodeName;
      if (/^H[1-6]$/.test(name)) list.push({ type: 'heading', level: Number(name[1]), text: cleanText(child) });
      else if (name === 'P') list.push({ type: 'paragraph', text: cleanText(child), markdown: inlineMarkdown(child).trim() });
      else if (name === 'UL' || name === 'OL') {
        list.push({
          type: 'list',
          ordered: name === 'OL',
          items: [...child.children].map((li) => ({ text: cleanText(li), markdown: inlineMarkdown(li).trim() })),
        });
      } else if (name === 'DL') {
        const items = [];
        for (const dt of child.querySelectorAll('dt')) {
          const dd = dt.nextElementSibling;
          items.push({
            text: `${cleanText(dt)}: ${cleanText(dd)}`,
            markdown: `**${cleanText(dt)}:** ${dd ? inlineMarkdown(dd).trim() : ''}`,
          });
        }
        list.push({ type: 'list', ordered: false, items });
      } else if (name === 'HR') list.push({ type: 'rule' });
      else if (name !== 'SCRIPT' && name !== 'STYLE') walk(child);
    }
  })(root);
  return list;
}

function pageHeading(root) {
  const localH = root?.querySelector('h1, h2, h3');
  const h1 = localH || document.querySelector('h1');
  return { title: h1 ? cleanText(h1) : document.title };
}

function buildMarkdown(root) {
  const head = pageHeading(root);
  const lines = [`# ${head.title}`, ''];
  for (const b of extractBlocks(root)) {
    if (b.type === 'heading') lines.push(`${'#'.repeat(b.level)} ${b.text}`, '');
    else if (b.type === 'paragraph') lines.push(b.markdown, '');
    else if (b.type === 'rule') lines.push('---', '');
    else if (b.type === 'list') {
      b.items.forEach((it, idx) => lines.push(`${b.ordered ? `${idx + 1}. ` : '- '}${it.markdown}`));
      lines.push('');
    }
  }
  return lines.join('\n').replace(/\n{3,}/g, '\n\n');
}

function buildText(root) {
  const head = pageHeading(root);
  const lines = [head.title.toUpperCase(), ''];
  for (const b of extractBlocks(root)) {
    if (b.type === 'heading') lines.push(b.text, '');
    else if (b.type === 'paragraph') lines.push(b.text, '');
    else if (b.type === 'list') {
      b.items.forEach((it, idx) => lines.push(`${b.ordered ? `${idx + 1}. ` : '- '}${it.text}`));
      lines.push('');
    }
  }
  return lines.join('\n').replace(/\n{3,}/g, '\n\n');
}

function buildJson(root) {
  const head = pageHeading(root);
  return JSON.stringify({ title: head.title, blocks: extractBlocks(root) }, null, 2);
}

function buildHtml(root) {
  const head = pageHeading(root);
  const clone = root.cloneNode(true);
  clone.querySelectorAll('script').forEach((s) => s.remove());
  const safeTitle = head.title.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${safeTitle}</title></head><body>${clone.innerHTML}</body></html>`;
}

// Zero-dependency uncompressed ZIP builder for .docx export
const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(bytes) {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function storeZip(files) {
  const enc = new TextEncoder();
  const chunks = [];
  const central = [];
  let offset = 0;
  const makeView = (len, fn) => {
    const v = new DataView(new ArrayBuffer(len));
    fn(v);
    return new Uint8Array(v.buffer);
  };
  for (const f of files) {
    const name = enc.encode(f.name);
    const data = enc.encode(f.data);
    const crc = crc32(data);
    const local = makeView(30, (v) => {
      v.setUint32(0, 0x04034b50, true);
      v.setUint16(4, 20, true);
      v.setUint16(6, 0x0800, true);
      v.setUint32(14, crc, true);
      v.setUint32(18, data.length, true);
      v.setUint32(22, data.length, true);
      v.setUint16(26, name.length, true);
    });
    chunks.push(local, name, data);
    central.push(makeView(46, (v) => {
      v.setUint32(0, 0x02014b50, true);
      v.setUint16(4, 20, true);
      v.setUint16(6, 20, true);
      v.setUint16(8, 0x0800, true);
      v.setUint32(16, crc, true);
      v.setUint32(20, data.length, true);
      v.setUint32(24, data.length, true);
      v.setUint16(28, name.length, true);
      v.setUint32(42, offset, true);
    }), name);
    offset += local.length + name.length + data.length;
  }
  const centralSize = central.reduce((s, p) => s + p.length, 0);
  const end = makeView(22, (v) => {
    v.setUint32(0, 0x06054b50, true);
    v.setUint16(8, files.length, true);
    v.setUint16(10, files.length, true);
    v.setUint32(12, centralSize, true);
    v.setUint32(16, offset, true);
  });
  return new Blob([...chunks, ...central, end], {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
}

function buildDocx(root) {
  const head = pageHeading(root);
  const xml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const p = (val) => `<w:p><w:r><w:t xml:space="preserve">${xml(val)}</w:t></w:r></w:p>`;
  let body = p(head.title);
  for (const b of extractBlocks(root)) {
    if (b.type === 'heading' || b.type === 'paragraph') body += p(b.text);
    else if (b.type === 'list') b.items.forEach((it, idx) => { body += p(`${b.ordered ? `${idx + 1}. ` : '• '}${it.text}`); });
  }
  const ns = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
  return storeZip([
    { name: '[Content_Types].xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>' },
    { name: '_rels/.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>' },
    { name: 'word/document.xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ${ns}><w:body>${body}</w:body></w:document>` },
  ]);
}

const FORMATS = {
  text: { label: 'Text', ext: 'txt', mime: 'text/plain', build: buildText },
  txt: { label: 'Text', ext: 'txt', mime: 'text/plain', build: buildText },
  md: { label: 'Markdown', ext: 'md', mime: 'text/markdown', build: buildMarkdown },
  html: { label: 'HTML', ext: 'html', mime: 'text/html', build: buildHtml },
  json: { label: 'JSON', ext: 'json', mime: 'application/json', build: buildJson },
  docx: { label: 'Word', ext: 'docx', mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', build: buildDocx },
};

const timers = new WeakMap();

export function announceAction(text, localStatus = null) {
  let status = localStatus || document.getElementById('action-status') || document.querySelector('[data-action-status]');
  if (!status) {
    status = document.createElement('span');
    status.id = 'action-status';
    status.className = 'sg-visually-hidden';
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    document.body.appendChild(status);
  }
  status.textContent = '';
  window.setTimeout(() => { status.textContent = text; }, 40);
}

export function setButtonState(control, state = 'default') {
  if (!control) return;
  const icons = [...control.querySelectorAll('svg, i')];
  const showIdx = { default: 0, done: 1, busy: 2 }[state] || 0;
  if (icons.length >= 2) {
    icons.forEach((icon, idx) => {
      const hidden = idx !== showIdx;
      icon.hidden = hidden;
      icon.classList.toggle('d-none', hidden);
    });
  }
  if ('disabled' in control) {
    control.disabled = state === 'busy';
  }
}

export function showActionToast(severity = 'success', text = '', title = '') {
  if (typeof window !== 'undefined' && window.sgMessages?.toast) {
    return window.sgMessages.toast({ severity, text, title });
  }
  const cleanSeverity = ['danger', 'warning', 'info', 'success'].includes(severity) ? severity : 'success';
  const problem = cleanSeverity === 'danger' || cleanSeverity === 'warning';
  let holder = document.getElementById('sg-toast-region');
  if (!holder) {
    holder = document.createElement('div');
    holder.id = 'sg-toast-region';
    holder.className = 'sg-toast-region';
    document.body.appendChild(holder);
  }
  for (const old of holder.querySelectorAll('.sg-toast')) {
    if (old.dataset.text === text) old.remove();
  }
  const item = document.createElement('div');
  item.className = `sg-toast sg-toast--${cleanSeverity}`;
  item.dataset.text = text;
  item.setAttribute('role', problem ? 'alert' : 'status');
  const body = document.createElement('div');
  body.className = 'sg-toast__body';
  if (title) {
    const h = document.createElement('strong');
    h.className = 'sg-toast__title';
    h.textContent = title;
    body.appendChild(h);
  }
  const line = document.createElement('div');
  line.textContent = text;
  body.appendChild(line);
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'sg-toast__close';
  close.setAttribute('aria-label', 'Close notification');
  close.textContent = '×';
  close.addEventListener('click', () => item.remove());
  item.append(body, close);
  holder.appendChild(item);
  return item;
}

export function succeedAction(control, text, localStatus = null) {
  announceAction(text, localStatus);
  if (!control) return;
  setButtonState(control, 'done');
  window.clearTimeout(timers.get(control));
  timers.set(control, window.setTimeout(() => setButtonState(control, 'default'), 2000));
}

export function sayAction(key, vars = {}, control = null, localStatus = null) {
  const msg = resolveMessage(key, vars || {});
  if (msg.type === 'instant') {
    succeedAction(control, msg.text, localStatus);
  } else if (msg.type === 'toast') {
    showActionToast(msg.severity, msg.text, msg.title);
  } else {
    announceAction(msg.text, localStatus);
  }
}

function ownerControl(btn) {
  const details = btn.closest('details');
  if (details) return details.querySelector('summary') || btn;
  const dropdown = btn.closest('.dropdown');
  if (dropdown) return dropdown.querySelector('[data-bs-toggle="dropdown"]') || btn;
  return btn;
}

async function handleActionClick(btn, localStatus = null) {
  const owner = ownerControl(btn);
  const bar = btn.closest('[data-actions]');
  const targetSel = bar?.dataset?.content;
  const targetNode = targetSel ? document.querySelector(targetSel) : null;
  const filename = bar?.dataset?.filename || 'document';
  const menu = btn.closest('details');

  if (btn.dataset.action === 'copy-link') {
    try {
      const rawVal = btn.dataset.copyValue;
      const url = rawVal ? (rawVal.startsWith('/') ? `${location.origin}${rawVal}` : rawVal) : location.href;
      await navigator.clipboard.writeText(url);
      sayAction('copy.link.done', {}, owner, localStatus);
    } catch {
      sayAction('copy.link.failed', {}, owner, localStatus);
    }
  } else if (btn.dataset.action === 'copy-text') {
    const src = document.querySelector(btn.dataset.copyTarget || '');
    try {
      if (!src) throw new Error('missing copy target');
      await navigator.clipboard.writeText(src.textContent);
      sayAction('copy.text.done', {}, btn, localStatus);
    } catch {
      sayAction('copy.text.failed', {}, btn, localStatus);
    }
  } else if (btn.dataset.action === 'email') {
    location.href = `mailto:?subject=${encodeURIComponent(document.title)}&body=${encodeURIComponent(location.href)}`;
  } else if (btn.dataset.action === 'print') {
    window.print();
  } else if (btn.dataset.copy) {
    const fmt = FORMATS[btn.dataset.copy];
    if (menu) menu.open = false;
    try {
      if (!fmt || !targetNode) throw new Error('missing source');
      await navigator.clipboard.writeText((fmt.build || fmt)(targetNode));
      sayAction('copy.format.done', { format: fmt.label }, owner, localStatus);
    } catch {
      sayAction('copy.format.failed', { format: (fmt?.label || 'text').toLowerCase() }, owner, localStatus);
    }
  } else if (btn.dataset.download) {
    const fmt = FORMATS[btn.dataset.download];
    if (menu) menu.open = false;
    try {
      if (!fmt || !targetNode) throw new Error('missing source');
      const built = (fmt.build || fmt)(targetNode);
      const blob = built instanceof Blob ? built : new Blob([built], { type: `${fmt.mime || fmt.type};charset=utf-8` });
      const ext = fmt.ext || fmt.extension || 'txt';
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `${filename}-${new Date().toISOString().slice(0, 10)}.${ext}`;
      a.click();
      URL.revokeObjectURL(a.href);
      sayAction('download.file.done', { file: a.download }, owner, localStatus);
    } catch {
      sayAction('download.file.failed', {}, owner, localStatus);
    }
  }
}

export class SgActionButtonsElement extends HTMLElement {
  connectedCallback() {
    this.status = this.querySelector('[data-action-status]');
    this.addEventListener('keydown', this);
    document.addEventListener('click', this);
  }

  disconnectedCallback() {
    document.removeEventListener('click', this);
  }

  closeMenus() {
    this.querySelectorAll('details[open]').forEach((d) => { d.open = false; });
  }

  handleEvent(event) {
    if (event.type === 'keydown' && event.key === 'Escape') {
      const open = event.target.closest('details[open]');
      if (open && this.contains(open)) {
        open.open = false;
        open.querySelector('summary')?.focus();
      }
      return;
    }
    if (event.type === 'click' && !this.contains(event.target)) {
      this.closeMenus();
    }
  }
}

if (typeof customElements !== 'undefined' && !customElements.get('sg-action-buttons')) {
  customElements.define('sg-action-buttons', SgActionButtonsElement);
}

if (typeof document !== 'undefined' && !document.__sgActionsDelegated) {
  document.__sgActionsDelegated = true;
  document.addEventListener('click', (event) => {
    const btn = event.target.closest?.('[data-action], [data-copy], [data-download]');
    if (!btn) return;
    const host = btn.closest('sg-action-buttons');
    handleActionClick(btn, host?.status || null);
  });

  if (typeof window !== 'undefined') {
    window.sgActions ??= {
      register(name, definition) {
        FORMATS[name] = definition;
      },
      say: (key, vars, button) => sayAction(key, vars, button),
      succeed: (button, text) => succeedAction(button, text),
      fail: (text) => showActionToast('danger', text),
      toast: showActionToast,
      setState: setButtonState,
      announce: (text) => announceAction(text),
    };
  }
}
