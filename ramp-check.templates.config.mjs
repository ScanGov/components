// ramp-check configuration. Docs: https://github.com/Mayor-s-Office-of-Innovation/ramp-check#readme
//
// Accessibility checks for the component pattern pages in public/templates/:
// everything axe checks, plus motion, keyboard, reflow, text spacing and
// reading level. Serve the repo root with `npm run serve:a11y`, then run
// `npm run a11y` in another shell.
//
// The pattern pages follow the OS theme (public/templates/theme.js), so both
// themes are checked, as on the sites.
//
// email.html is left out: it is an email template, built with tables and px
// sizes for email clients, not a web page.
const templates = [
  "index", "accordion", "action-buttons", "alerts", "badges", "breadcrumbs",
  "buttons", "cards", "confirm", "fields", "forms", "nav-tabs",
  "scans", "sidebar", "tables", "timeline", "toasts",
];

export default {
  baseURL: "http://127.0.0.1:8080",
  pages: templates.map((t) => `/public/templates/${t}.html`),
  matrix: {
    colorScheme: ["light", "dark"],
    reducedMotion: ["reduce"],
    viewport: ["mobile", "desktop"],
  },

  // WCAG 2.2 A and AA block; AAA findings warn. Switch to "wcag-aaa" once the
  // AAA findings are fixed (docs/plans/wcag-aaa.md).
  policy: "wcag22-aa",

  allowlist: "./a11y-allowlist.json",
  // Analytics would count every test visit as a real page view, so block it.
  setup: async (page) => {
    await page.route(/google-analytics\.com|googletagmanager\.com/, (route) => route.abort());
  },

  out: "ramp-check-report",
};
