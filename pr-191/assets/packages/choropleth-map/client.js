// Optional <sg-choropleth-map> custom element for client frameworks and pointer click navigation.

import { renderChoroplethMap } from './index.js';

export class SgChoroplethMapElement extends HTMLElement {
  #spec = null;

  get spec() {
    return this.#spec;
  }

  set spec(value) {
    this.#spec = value;
    if (this.isConnected) this.#draw();
  }

  connectedCallback() {
    if (!this.dataset.sgMapBound) {
      this.dataset.sgMapBound = 'true';
      this.addEventListener('click', (event) => {
        const shape = event.target.closest?.('[data-href]');
        if (!shape) return;
        const href = shape.getAttribute('data-href');
        const cancelled = !this.dispatchEvent(new CustomEvent('sg-region-select', {
          bubbles: true,
          cancelable: true,
          detail: { href },
        }));
        if (!cancelled && href) location.href = href;
      });
    }

    if (this.#spec) {
      this.#draw();
      return;
    }
    const inline = this.getAttribute('spec');
    if (inline && !this.querySelector('figure.sg-chart')) {
      try {
        this.#spec = JSON.parse(inline);
        this.#draw();
      } catch {}
    }
  }

  #draw() {
    if (!this.#spec) return;
    this.innerHTML = renderChoroplethMap(this.#spec);
  }
}

if (typeof customElements !== 'undefined' && !customElements.get('sg-choropleth-map')) {
  customElements.define('sg-choropleth-map', SgChoroplethMapElement);
}
