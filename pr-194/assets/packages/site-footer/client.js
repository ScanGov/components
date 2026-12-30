// Optional progressive enhancement for @scangov/site-footer:
// Hides fixed [data-sg-cta-band] bars while the page hero or footer is visible.

export function initCtaBandObserver(root = document) {
  if (typeof IntersectionObserver === 'undefined') return;
  for (const band of root.querySelectorAll('[data-sg-cta-band]:not(.sg-cta-band--inline)')) {
    if (band.dataset.sgCtaReady === 'true') continue;
    band.dataset.sgCtaReady = 'true';
    const h1 = root.querySelector('h1');
    const hero = h1 ? (h1.closest('.sg-page-hero, .sg-doc-hero') || h1) : null;
    const footer = root.querySelector('footer');
    const targets = [hero, footer].filter(Boolean);
    if (!targets.length) continue;

    const inView = new Map();
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        inView.set(entry.target, entry.isIntersecting);
      }
      band.classList.toggle('is-hidden', [...inView.values()].some(Boolean));
    });
    for (const target of targets) observer.observe(target);
  }
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => initCtaBandObserver());
  } else {
    initCtaBandObserver();
  }
}
