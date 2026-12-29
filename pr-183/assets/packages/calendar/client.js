// <sg-calendar> — Progressive-enhancement Custom Element for @scangov/calendar.
// Enhances server-rendered event lists in place AND accepts a live `.events`
// property when mounted in Vue, Svelte, Preact, or client JavaScript.

import {
  monthGrid,
  monthLabel,
  dayLabel,
  timeLabel,
  addMonths,
  today,
  renderList,
  WEEKDAYS,
} from './index.js';

let uid = 0;
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export class SgCalendar extends HTMLElement {
  #clientData = null;

  get eventsData() {
    return this.#clientData;
  }

  set eventsData(data) {
    this.#clientData = data;
    if (this.isConnected) {
      this.innerHTML = '';
      this.ready = false;
      this.connectedCallback();
    }
  }

  async connectedCallback() {
    if (this.ready) return;
    this.ready = true;

    if (!this.querySelector('.sg-cal-event') && this.#clientData) {
      const list = Array.isArray(this.#clientData) ? this.#clientData : (this.#clientData.events || []);
      const categories = Array.isArray(this.#clientData) ? {} : (this.#clientData.categories || {});
      const level = Number(this.getAttribute('heading-level')) || 3;
      this.insertAdjacentHTML('beforeend', renderList(list, { headingLevel: level, categories }));
    } else if (!this.querySelector('.sg-cal-event') && this.getAttribute('src')) {
      try {
        const data = await fetch(this.getAttribute('src')).then((r) => r.json());
        const level = Number(this.getAttribute('heading-level')) || 3;
        this.insertAdjacentHTML('beforeend', renderList(data.events || data, { headingLevel: level, categories: data.categories || {} }));
      } catch {
        this.insertAdjacentHTML('beforeend', '<p>The calendar is not available right now.</p>');
        return;
      }
    }

    this.sections = [...this.querySelectorAll('.sg-cal-month')];
    this.events = [...this.querySelectorAll('.sg-cal-event')].map((el) => {
      const stamp = el.querySelector('time')?.getAttribute('datetime') || '';
      return {
        el,
        id: el.id,
        day: stamp.slice(0, 10),
        lastDay: el.dataset.end || stamp.slice(0, 10),
        time: stamp.length > 10 ? stamp.slice(11, 16) : '',
        title: el.querySelector('.sg-cal-title')?.textContent.trim() || '',
        category: el.dataset.category || '',
        categoryName: el.querySelector('.sg-cal-category')?.textContent.trim() || el.dataset.category || '',
      };
    }).filter((e) => e.day);
    if (!this.events.length) return;

    const months = this.events.flatMap((e) => [e.day.slice(0, 7), e.lastDay.slice(0, 7)]).sort();
    this.now = today(this.getAttribute('time-zone') || undefined);
    this.first = months[0];
    this.last = months.at(-1) > this.now.month ? months.at(-1) : this.now.month;
    this.off = new Set();
    this.remember = this.getAttribute('remember') !== 'off';

    const defaultMonth = this.getAttribute('month') || (
      this.now.month >= this.first && this.now.month <= months.at(-1) ? this.now.month : months.at(-1)
    );
    const params = new URLSearchParams(location.search);
    const asked = this.remember ? params.get('month') : null;
    this.month = /^\d{4}-\d{2}$/.test(asked || '') && asked >= this.first && asked <= this.last ? asked : defaultMonth;
    const askedView = this.remember ? params.get('view') : null;
    this.view = (askedView || this.getAttribute('view')) === 'month' ? 'month' : 'list';

    this.build();
    this.addEventListener('click', this);
    this.addEventListener('change', this);
    this.show(false);
  }

  build() {
    const id = `sg-cal-${++uid}`;
    const categories = new Map();
    for (const e of this.events) {
      if (e.category && !categories.has(e.category)) categories.set(e.category, e.categoryName);
    }

    const bar = document.createElement('div');
    bar.className = 'sg-cal-bar';
    bar.innerHTML = `
      <div class="sg-cal-views" role="group" aria-label="Calendar view">
        <button type="button" data-view="list">List</button>
        <button type="button" data-view="month">Month</button>
      </div>
      <div class="sg-cal-nav" role="group" aria-label="Change month">
        <button type="button" data-step="-1">Previous<span class="sg-cal-vh"> month</span></button>
        <button type="button" data-step="0">Current month</button>
        <button type="button" data-step="1">Next<span class="sg-cal-vh"> month</span></button>
      </div>
      ${categories.size > 1 ? `<fieldset class="sg-cal-filter"><legend>Show</legend>${[...categories].map(([value, name]) => `
        <label><input type="checkbox" value="${esc(value)}" checked> ${esc(name)}</label>`).join('')}
      </fieldset>` : ''}
      <p class="sg-cal-status" role="status" id="${id}-status"></p>`;
    this.grid = document.createElement('div');
    this.grid.className = 'sg-cal-grid';
    this.grid.hidden = true;
    this.prepend(bar, this.grid);
    this.status = bar.querySelector('[role=status]');
    this.nav = bar.querySelector('.sg-cal-nav');
    this.viewButtons = [...bar.querySelectorAll('[data-view]')];
  }

  handleEvent(event) {
    const t = event.target;
    if (event.type === 'change' && t.matches('.sg-cal-filter input')) {
      this.off[t.checked ? 'delete' : 'add'](t.value);
      this.dispatchEvent(new CustomEvent('sg-filter-change', { detail: { hiddenCategories: [...this.off] } }));
      return this.show(true);
    }
    if (event.type !== 'click') return;
    const button = t.closest('button');
    if (!button || !this.contains(button)) return;
    if (button.dataset.view) {
      this.view = button.dataset.view;
      this.dispatchEvent(new CustomEvent('sg-view-change', { detail: { view: this.view, month: this.month } }));
      return this.show(true);
    }
    if (button.dataset.step !== undefined) {
      if (button.getAttribute('aria-disabled') === 'true') return;
      const step = Number(button.dataset.step);
      this.month = step === 0
        ? (this.now.month >= this.first && this.now.month <= this.last ? this.now.month : this.first)
        : addMonths(this.month, step);
      this.dispatchEvent(new CustomEvent('sg-month-change', { detail: { month: this.month } }));
      return this.show(true);
    }
  }

  visible(e) {
    return !this.off.has(e.category);
  }

  show(announce) {
    const monthView = this.view === 'month';
    this.setAttribute('view', this.view);
    for (const b of this.viewButtons) b.setAttribute('aria-pressed', String(b.dataset.view === this.view));
    this.nav.hidden = !monthView;
    this.grid.hidden = !monthView;

    for (const e of this.events) e.el.hidden = !this.visible(e);
    let shown = 0;
    for (const s of this.sections) {
      const any = [...s.querySelectorAll('.sg-cal-event')].some((el) => !el.hidden);
      const mine = !monthView || this.events.some(
        (e) => e.el.parentElement.parentElement === s && !e.el.hidden && e.day.slice(0, 7) <= this.month && e.lastDay.slice(0, 7) >= this.month
      );
      s.hidden = !any || !mine;
      if (!s.hidden) shown += s.querySelectorAll('.sg-cal-event:not([hidden])').length;
    }

    if (monthView) {
      this.drawMonth();
      const targetCurrent = this.now.month >= this.first && this.now.month <= this.last ? this.now.month : this.first;
      for (const b of this.nav.querySelectorAll('[data-step]')) {
        const step = Number(b.dataset.step);
        const dead = (step < 0 && this.month <= this.first)
          || (step > 0 && this.month >= this.last)
          || (step === 0 && this.month === targetCurrent);
        b.setAttribute('aria-disabled', String(dead));
      }
    }

    const count = `${shown} ${shown === 1 ? 'event' : 'events'}`;
    const message = monthView
      ? `${monthLabel(this.month)}: ${shown ? count : 'no events'}.`
      : (this.off.size ? `Showing ${count}.` : '');
    if (announce || monthView) this.status.textContent = message;
    else this.status.textContent = '';

    if (announce && this.remember) {
      const params = new URLSearchParams(location.search);
      if (monthView) {
        params.set('view', 'month');
        params.set('month', this.month);
      } else {
        params.delete('view');
        params.delete('month');
      }
      const query = params.toString();
      history.replaceState(null, '', `${location.pathname}${query ? `?${query}` : ''}${location.hash}`);
    }
  }

  drawMonth() {
    const weekStart = this.getAttribute('week-start') === '1' ? 1 : 0;
    const byDay = new Map();
    for (const e of this.events) {
      if (!this.visible(e) || e.day.slice(0, 7) > this.month || e.lastDay.slice(0, 7) < this.month) continue;
      for (const day of monthGrid(this.month).flat()) {
        if (!day || day < e.day || day > e.lastDay) continue;
        if (!byDay.has(day)) byDay.set(day, []);
        byDay.get(day).push(day === e.day ? e : { ...e, time: '' });
      }
    }
    for (const list of byDay.values()) list.sort((a, b) => (a.time < b.time ? -1 : a.time > b.time ? 1 : 0));

    const names = Array.from({ length: 7 }, (_, i) => WEEKDAYS[(i + weekStart) % 7]);
    const head = names.map((n) => `<th scope="col"><abbr title="${n}">${n.slice(0, 3)}</abbr></th>`).join('');
    const rows = monthGrid(this.month, weekStart).map((week) => `<tr>${week.map((day) => {
      if (!day) return '<td class="sg-cal-out"></td>';
      const list = byDay.get(day) || [];
      const current = day === this.now.day ? ' aria-current="date"' : '';
      const number = `<span class="sg-cal-day" aria-hidden="true">${Number(day.slice(8))}</span><span class="sg-cal-vh">${dayLabel(day, { year: false })}${day === this.now.day ? ', today' : ''}</span>`;
      if (!list.length) return `<td${current}>${number}</td>`;
      const links = list.map((e) => `<li><a href="#${esc(e.id)}">${e.time ? `<span class="sg-cal-time">${timeLabel(e.time)}</span> ` : ''}${esc(e.title)}</a></li>`).join('');
      return `<td${current} class="sg-cal-has">${number}<ul>${links}</ul><span class="sg-cal-count"><span aria-hidden="true">${list.length}</span><span class="sg-cal-vh">${list.length} ${list.length === 1 ? 'event' : 'events'}, listed below</span></span></td>`;
    }).join('')}</tr>`).join('');

    this.grid.innerHTML = `<table class="sg-cal-table">
      <caption>${monthLabel(this.month)}</caption>
      <thead><tr>${head}</tr></thead>
      <tbody>${rows}</tbody>
    </table>${byDay.size ? '' : `<p class="sg-cal-empty">No events in ${monthLabel(this.month)}.</p>`}`;
  }
}

if (typeof customElements !== 'undefined' && !customElements.get('sg-calendar')) {
  customElements.define('sg-calendar', SgCalendar);
}
