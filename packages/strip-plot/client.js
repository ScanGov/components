// Optional <sg-strip-plot> custom element for client frameworks.

import { renderStripPlot } from './index.js';

export class SgStripPlotElement extends HTMLElement {
  #spec = null;

  get spec() {
    return this.#spec;
  }

  set spec(value) {
    this.#spec = value;
    if (this.isConnected) this.#draw();
  }

  connectedCallback() {
    if (!this.dataset.sgStripBound) {
      this.dataset.sgStripBound = 'true';
      this.addEventListener('click', (event) => {
        const dot = event.target.closest?.('[data-href]');
        if (!dot) return;
        const href = dot.getAttribute('data-href');
        const cancelled = !this.dispatchEvent(new CustomEvent('sg-point-select', {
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
    this.innerHTML = renderStripPlot(this.#spec);
  }
}

if (typeof customElements !== 'undefined' && !customElements.get('sg-strip-plot')) {
  customElements.define('sg-strip-plot', SgStripPlotElement);
}
