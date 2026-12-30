// Optional <sg-line-chart> custom element for client-side dynamic dashboards
// (Vue, Svelte, Preact, or plain JavaScript), plus [data-href] point clicks.
// Server-rendered pages only need `@scangov/line-chart/enhance` (<1 KB).

import './enhance.js';
import { renderLineChart } from './index.js';

export class SgLineChart extends HTMLElement {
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
    const inlineSpec = this.getAttribute('spec');
    if (inlineSpec && !this.querySelector('figure.sg-chart')) {
      try {
        this.#spec = JSON.parse(inlineSpec);
        this.#draw();
      } catch {
        // Leave empty if attribute JSON cannot be parsed.
      }
    }
  }

  #draw() {
    if (!this.#spec) return;
    this.innerHTML = renderLineChart(this.#spec);
  }
}

if (typeof customElements !== 'undefined' && !customElements.get('sg-line-chart')) {
  customElements.define('sg-line-chart', SgLineChart);
}
