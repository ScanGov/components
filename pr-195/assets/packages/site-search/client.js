// <sg-search> — Client-side ranked page search with zero server requirement.
// Reads pages from a JSON index URL (`src="/search.json"`), an inline
// `<script type="application/json" data-sg-search-pages>`, or `.pages = [...]`.

export class SgSearchElement extends HTMLElement {
  #pages = null;
  #indexPromise = null;

  connectedCallback() {
    this.form = this.querySelector('form');
    this.input = this.querySelector('input[type="search"], input[type="text"]');
    this.status = this.querySelector('[data-status]');
    this.list = this.querySelector('[data-results]');
    if (!this.form || !this.input || !this.status || !this.list) return;

    if (!this.dataset.sgSearchBound) {
      this.dataset.sgSearchBound = 'true';
      this.form.addEventListener('submit', (event) => {
        event.preventDefault();
        if (this.getAttribute('sync-url') !== 'off' && typeof history !== 'undefined') {
          const param = this.input.name || 'q';
          history.replaceState(null, '', `?${encodeURIComponent(param)}=${encodeURIComponent(this.input.value)}`);
        }
        this.run();
      });
    }

    if (this.getAttribute('sync-url') !== 'off' && typeof location !== 'undefined') {
      const param = this.input.name || 'q';
      const fromUrl = new URLSearchParams(location.search).get(param);
      if (fromUrl && !this.input.value) this.input.value = fromUrl;
    }

    if (this.input.value) this.run();
  }

  get pages() {
    return this.#pages;
  }

  set pages(list) {
    this.#pages = Array.isArray(list) ? list : null;
    this.#indexPromise = null;
    if (this.isConnected && this.input?.value) this.run();
  }

  async load() {
    if (Array.isArray(this.#pages)) return this.#pages;
    const inline = this.querySelector('script[data-sg-search-pages]');
    if (inline) {
      this.#pages = JSON.parse(inline.textContent || '[]');
      return this.#pages;
    }
    const src = this.getAttribute('src');
    if (!src) return [];
    this.#indexPromise ??= fetch(src).then((r) => r.json());
    return this.#indexPromise;
  }

  async run() {
    if (!this.input || !this.list || !this.status) return;
    const rawQuery = this.input.value.trim();
    const words = rawQuery.toLowerCase().split(/\s+/).filter((w) => w.length > 1);
    this.list.replaceChildren();
    if (!words.length) {
      this.status.textContent = '';
      return;
    }

    let pages;
    try {
      pages = await this.load();
    } catch {
      this.status.textContent = 'Search is not available right now.';
      return;
    }

    const results = (pages || [])
      .map((p) => {
        const title = String(p.title || '').toLowerCase();
        const body = String(p.text || '').toLowerCase();
        let score = 0;
        for (const w of words) {
          if (!title.includes(w) && !body.includes(w)) return null;
          score += (title.includes(w) ? 10 : 0) + Math.min(body.split(w).length - 1, 5);
        }
        return { ...p, score, at: Math.max(0, body.indexOf(words[0])) };
      })
      .filter(Boolean)
      .sort((a, b) => b.score - a.score);

    this.status.textContent = results.length === 0
      ? `No pages match "${rawQuery}". Try other words.`
      : `${results.length} ${results.length === 1 ? 'page matches' : 'pages match'} "${rawQuery}".`;

    for (const r of results) {
      const li = document.createElement('li');
      li.className = 'sg-search-result';
      const a = document.createElement('a');
      a.className = 'sg-search-result__link';
      a.href = r.url || '#';
      a.textContent = r.title || r.url;
      const p = document.createElement('p');
      p.className = 'sg-search-result__snippet';
      const text = String(r.text || '');
      const start = Math.max(0, r.at - 60);
      p.textContent = (start > 0 ? '…' : '')
        + text.slice(start, start + 180).trim()
        + (text.length > start + 180 ? '…' : '');
      li.append(a, p);
      this.list.append(li);
    }

    this.dispatchEvent(new CustomEvent('sg-search-results', {
      bubbles: true,
      detail: { query: rawQuery, count: results.length, results },
    }));
  }
}

if (typeof customElements !== 'undefined' && !customElements.get('sg-search')) {
  customElements.define('sg-search', SgSearchElement);
}
