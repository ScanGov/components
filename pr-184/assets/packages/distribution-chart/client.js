// Optional <sg-distribution-chart> custom element for client frameworks.

import { renderDistributionChart } from './index.js';

export class SgDistributionChartElement extends HTMLElement {
  #spec = null;

  get spec() {
    return this.#spec;
  }

  set spec(value) {
    this.#spec = value;
    if (this.isConnected) this.#draw();
  }

  connectedCallback() {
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
    this.innerHTML = renderDistributionChart(this.#spec);
  }
}

if (typeof customElements !== 'undefined' && !customElements.get('sg-distribution-chart')) {
  customElements.define('sg-distribution-chart', SgDistributionChartElement);
}
