// <sg-nav> — Progressive-enhancement behavior for server-rendered navigation.

export class SgNavElement extends HTMLElement {
  connectedCallback() {
    this.toggle = this.querySelector('.nav-toggle, .sg-nav-toggle');
    this.addEventListener('keydown', this);
    this.addEventListener('focusout', this);
    this.addEventListener('click', this);
    document.addEventListener('click', this);
  }

  disconnectedCallback() {
    document.removeEventListener('click', this);
  }

  get openMenus() {
    return this.querySelectorAll('details[open]');
  }

  closeAll(except) {
    for (const d of this.openMenus) {
      if (d !== except) d.open = false;
    }
  }

  get flyout() {
    const panel = this.querySelector('details > ul');
    return panel ? getComputedStyle(panel).position === 'absolute' : false;
  }

  setOpen(open) {
    this.toggleAttribute('open', open);
    if (this.toggle) this.toggle.setAttribute('aria-expanded', String(open));
  }

  handleEvent(event) {
    if (event.type === 'keydown' && event.key === 'Escape') {
      const open = event.target.closest('details[open]');
      if (open && this.contains(open)) {
        open.open = false;
        open.querySelector('summary')?.focus();
        event.stopPropagation();
      } else if (this.hasAttribute('open') && this.toggle) {
        this.setOpen(false);
        this.toggle.focus();
      }
    }
    if (event.type === 'focusout' && event.relatedTarget && !this.contains(event.relatedTarget)) {
      if (this.flyout) this.closeAll();
    }
    if (event.type === 'click') {
      if (this.toggle && (event.target === this.toggle || this.toggle.contains(event.target))) {
        this.setOpen(!this.hasAttribute('open'));
        return;
      }
      if (!this.contains(event.target) && this.flyout) this.closeAll();
    }
  }
}

if (typeof customElements !== 'undefined' && !customElements.get('sg-nav')) {
  customElements.define('sg-nav', SgNavElement);
}
