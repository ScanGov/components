// Lightweight (<1 KB) progressive click handler for server-rendered
// @scangov/line-chart figures with linked latest points ([data-href]),
// avoiding shipping the server HTML renderer to the browser when pre-rendered.

if (typeof document !== 'undefined' && !document.documentElement.dataset.sgLineChartBound) {
  document.documentElement.dataset.sgLineChartBound = 'true';
  document.addEventListener('click', (event) => {
    const dot = event.target.closest?.('.sg-line-dot[data-href]');
    if (!dot) return;
    const href = dot.getAttribute('data-href');
    if (!href) return;
    const host = dot.closest('sg-line-chart') || dot.closest('.sg-chart--line') || dot;
    const allowed = host.dispatchEvent(new CustomEvent('sg-point-select', {
      bubbles: true,
      cancelable: true,
      detail: {
        href,
        series: dot.getAttribute('data-series') || '',
      },
    }));
    if (allowed) window.location.href = href;
  });
}
