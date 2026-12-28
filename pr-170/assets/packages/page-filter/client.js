// <sg-filter> — Progressive-enhancement "Filter this page" control for long lists
// and <details> sections. Without JavaScript, all server-rendered items remain visible.

let uid = 0;

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export class SgFilterElement extends HTMLElement {
  #query = '';

  connectedCallback() {
    if (this.querySelector('.sg-filter-bar')) return;
    this.items = [...this.querySelectorAll('li')].filter((li) => !li.querySelector('li'));
    const min = Number(this.getAttribute('min') || 12);
    if (this.items.length < min) return;

    const id = `sg-filter-${++uid}`;
    const label = this.getAttribute('label') || 'Filter this page';
    const placeholder = this.getAttribute('placeholder') || '';
    const bar = document.createElement('div');
    bar.className = 'sg-filter-bar';
    bar.innerHTML = `<label class="sg-filter-label" for="${id}">${esc(label)}</label>`
      + `<input class="sg-filter-input" id="${id}" type="search" autocomplete="off"${placeholder ? ` placeholder="${esc(placeholder)}"` : ''} aria-describedby="${id}-status">`
      + `<button type="button" class="sg-filter-toggle" data-all aria-expanded="false">Open all</button>`
      + `<p id="${id}-status" role="status" aria-live="polite" class="sg-filter-status"></p>`;

    this.prepend(bar);
    this.input = bar.querySelector('input');
    this.status = bar.querySelector('[role="status"]');
    this.allButton = bar.querySelector('[data-all]');
    this.sections = [...this.querySelectorAll('details')];
    if (!this.sections.length) {
      this.allButton.hidden = true;
    } else if (this.sections.every((s) => s.open)) {
      this.allButton.setAttribute('aria-expanded', 'true');
      this.allButton.textContent = 'Close all';
    }

    if (this.#query) {
      this.input.value = this.#query;
      this.apply();
    }

    this.input.addEventListener('input', () => {
      this.#query = this.input.value;
      this.apply();
    });
    this.allButton.addEventListener('click', () => this.toggleAll());
  }

  get query() {
    return this.input ? this.input.value : this.#query;
  }

  set query(val) {
    this.#query = String(val ?? '');
    if (this.input) {
      this.input.value = this.#query;
      this.apply();
    }
  }

  toggleAll() {
    const open = this.allButton.getAttribute('aria-expanded') !== 'true';
    for (const s of this.sections) s.open = open;
    this.allButton.setAttribute('aria-expanded', String(open));
    this.allButton.textContent = open ? 'Close all' : 'Open all';
  }

  apply() {
    if (!this.input || !this.items) return;
    const words = this.input.value.toLowerCase().split(/\s+/).filter(Boolean);
    let shown = 0;
    for (const li of this.items) {
      const hay = li.textContent.toLowerCase();
      const match = words.every((w) => hay.includes(w));
      li.hidden = !match;
      if (match) shown++;
    }
    for (const s of this.sections) {
      const any = [...s.querySelectorAll('li')].some((li) => !li.hidden);
      s.hidden = words.length > 0 && !any;
      if (words.length) s.open = any;
    }
    for (const ul of this.querySelectorAll('ul, ol')) {
      if (ul.closest('.sg-filter-bar')) continue;
      const empty = ![...ul.children].some((li) => !li.hidden);
      ul.hidden = empty;
      const before = ul.previousElementSibling;
      if (before && /^H[3-6]$/.test(before.tagName)) {
        before.hidden = empty && words.length > 0;
      }
    }
    this.status.textContent = words.length
      ? `${shown} of ${this.items.length} items match.`
      : '';
    this.dispatchEvent(new CustomEvent('sg-filter-change', {
      bubbles: true,
      detail: { query: this.input.value, shown, total: this.items.length },
    }));
  }
}

if (typeof customElements !== 'undefined' && !customElements.get('sg-filter')) {
  customElements.define('sg-filter', SgFilterElement);
}
