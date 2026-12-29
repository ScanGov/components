// Zero-dependency interactive controls for the ScanGov component library:
// theme toggle, live preview variant/surface/width switchers, accessible
// keyboard tablist, scroll-spy table of contents, filter, and clipboard copy.

(function () {
  const statusEl = document.getElementById('sg-doc-live-status');
  function announce(text) {
    if (!statusEl) return;
    statusEl.textContent = '';
    window.setTimeout(() => { statusEl.textContent = text; }, 40);
  }

  // Page-wide theme toggle
  const themeBtn = document.querySelector('[data-doc-theme-toggle]');
  function updateThemeButton() {
    if (!themeBtn) return;
    const current = document.documentElement.getAttribute('data-sg-theme') || 'dark';
    const next = current === 'dark' ? 'light' : 'dark';
    themeBtn.textContent = current === 'dark' ? 'Light theme' : 'Dark theme';
    themeBtn.setAttribute('aria-label', 'Switch page to ' + next + ' theme');
  }
  if (themeBtn) {
    try {
      const saved = localStorage.getItem('sg-doc-theme');
      if (saved === 'light' || saved === 'dark') {
        document.documentElement.setAttribute('data-sg-theme', saved);
        document.documentElement.setAttribute('data-bs-theme', saved);
      }
    } catch {}
    updateThemeButton();
    themeBtn.addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-sg-theme') || 'dark';
      const next = current === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-sg-theme', next);
      document.documentElement.setAttribute('data-bs-theme', next);
      try { localStorage.setItem('sg-doc-theme', next); } catch {}
      updateThemeButton();
      announce('Switched page to ' + next + ' theme.');
    });
  }

  // Copy buttons
  document.addEventListener('click', async (event) => {
    const copyBtn = event.target.closest('[data-copy-target]');
    if (!copyBtn) return;
    const target = document.getElementById(copyBtn.getAttribute('data-copy-target'));
    if (!target) return;
    try {
      await navigator.clipboard.writeText(target.textContent || '');
      const original = copyBtn.textContent;
      copyBtn.textContent = 'Copied';
      announce('Code copied to clipboard.');
      window.setTimeout(() => { copyBtn.textContent = original; }, 1800);
    } catch {
      announce('Select the code block to copy it manually.');
    }
  });

  // Preview fixture, surface theme, and viewport width controls
  document.addEventListener('click', (event) => {
    const fixtureBtn = event.target.closest('[data-fixture-btn]');
    if (fixtureBtn) {
      const targetId = fixtureBtn.getAttribute('data-fixture-btn');
      for (const b of document.querySelectorAll('[data-fixture-btn]')) {
        b.setAttribute('aria-pressed', String(b === fixtureBtn));
      }
      for (const panel of document.querySelectorAll('[data-fixture-panel]')) {
        panel.hidden = panel.getAttribute('data-fixture-panel') !== targetId;
      }
      announce('Showing ' + fixtureBtn.textContent.trim() + ' example.');
      return;
    }

    const surfaceBtn = event.target.closest('[data-preview-theme]');
    if (surfaceBtn) {
      const mode = surfaceBtn.getAttribute('data-preview-theme');
      const outer = document.querySelector('.sg-doc-canvas-outer');
      if (!outer) return;
      if (mode === 'inherit') {
        outer.removeAttribute('data-sg-theme');
        outer.removeAttribute('data-bs-theme');
      } else {
        outer.setAttribute('data-sg-theme', mode);
        outer.setAttribute('data-bs-theme', mode);
      }
      for (const b of document.querySelectorAll('[data-preview-theme]')) {
        b.setAttribute('aria-pressed', String(b === surfaceBtn));
      }
      announce('Preview surface set to ' + surfaceBtn.textContent.trim() + '.');
      return;
    }

    const widthBtn = event.target.closest('[data-preview-width]');
    if (widthBtn) {
      const w = widthBtn.getAttribute('data-preview-width');
      const inner = document.querySelector('.sg-doc-canvas-inner');
      if (!inner) return;
      if (w === 'full') inner.removeAttribute('data-width');
      else inner.setAttribute('data-width', w);
      for (const b of document.querySelectorAll('[data-preview-width]')) {
        b.setAttribute('aria-pressed', String(b === widthBtn));
      }
      announce('Preview width set to ' + widthBtn.textContent.trim() + '.');
    }
  });

  // WAI-ARIA tablists
  for (const tablist of document.querySelectorAll('[role="tablist"]')) {
    const tabs = [...tablist.querySelectorAll('[role="tab"]')];
    function activate(nextTab, focus) {
      for (const tab of tabs) {
        const selected = tab === nextTab;
        tab.setAttribute('aria-selected', String(selected));
        tab.tabIndex = selected ? 0 : -1;
        const panel = document.getElementById(tab.getAttribute('aria-controls'));
        if (panel) panel.hidden = !selected;
      }
      if (focus) nextTab.focus();
    }
    tablist.addEventListener('click', (event) => {
      const tab = event.target.closest('[role="tab"]');
      if (tab && tablist.contains(tab)) activate(tab, false);
    });
    tablist.addEventListener('keydown', (event) => {
      const idx = tabs.indexOf(document.activeElement);
      if (idx === -1) return;
      let nextIdx = -1;
      if (event.key === 'ArrowRight') nextIdx = (idx + 1) % tabs.length;
      else if (event.key === 'ArrowLeft') nextIdx = (idx - 1 + tabs.length) % tabs.length;
      else if (event.key === 'Home') nextIdx = 0;
      else if (event.key === 'End') nextIdx = tabs.length - 1;
      if (nextIdx !== -1) {
        event.preventDefault();
        activate(tabs[nextIdx], true);
      }
    });
  }

  // Right-rail "On this page" scroll spy (matches components/_includes/toc.html)
  const tocLinks = [...document.querySelectorAll('.sg-doc-toc a[href^="#"]')];
  if (tocLinks.length > 0 && 'IntersectionObserver' in window) {
    const targets = tocLinks
      .map((link) => document.getElementById(link.getAttribute('href').slice(1)))
      .filter(Boolean);
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        for (const link of tocLinks) {
          link.classList.toggle('is-active', link.getAttribute('href') === '#' + entry.target.id);
        }
      }
    }, { rootMargin: '0px 0px -70% 0px', threshold: 0 });
    for (const el of targets) observer.observe(el);
  }

  // Index filter
  const filterInput = document.getElementById('sg-catalog-filter');
  if (filterInput) {
    const cards = [...document.querySelectorAll('[data-component-card]')];
    const sections = [...document.querySelectorAll('[data-category-section]')];
    const filterStatus = document.getElementById('sg-catalog-filter-status');
    filterInput.addEventListener('input', () => {
      const words = filterInput.value.toLowerCase().split(/\s+/).filter(Boolean);
      let matched = 0;
      for (const card of cards) {
        const hay = card.textContent.toLowerCase();
        const hit = words.every((w) => hay.includes(w));
        card.hidden = !hit;
        if (hit) matched++;
      }
      for (const sec of sections) {
        const anyVisible = [...sec.querySelectorAll('[data-component-card]')].some((c) => !c.hidden);
        sec.hidden = words.length > 0 && !anyVisible;
      }
      if (filterStatus) {
        filterStatus.textContent = words.length
          ? matched + ' of ' + cards.length + ' components match.'
          : '';
      }
    });
  }
})();
