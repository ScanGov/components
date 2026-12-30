// Optional <sg-bar-chart> custom element for client-side dynamic dashboards
// (Vue, Svelte, Preact, or plain JavaScript). Not needed when pre-rendering
// static HTML on the server or in 11ty via renderBarChart(spec).

import { renderBarChart } from './index.js';

export class SgBarChart extends HTMLElement {
  #spec = null;

  get spec() {
    return this.#spec;
  }

  set spec(value) {
    this.#spec = value;
    if (this.isConnected) this.#draw();
  }

  connectedCallback() {
    // Keep server-rendered markup untouched unless a client spec is supplied.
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
    this.innerHTML = renderBarChart(this.#spec);
  }
}

if (typeof customElements !== 'undefined' && !customElements.get('sg-bar-chart')) {
  customElements.define('sg-bar-chart', SgBarChart);
}
