// Immediate-render <head> metadata and synchronous theme-sync script.
// Never uses a custom element: crawlers, social preview unfurlers, and the
// first browser paint require these tags in the initial HTML stream.

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export const THEME_SYNC_SCRIPT = `(function () {
  var syncTheme = function () {
    var desired = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    var root = document.documentElement;
    if (root.getAttribute('data-sg-theme') !== desired) root.setAttribute('data-sg-theme', desired);
    if (root.getAttribute('data-bs-theme') !== desired) root.setAttribute('data-bs-theme', desired);
  };
  syncTheme();
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', syncTheme);
})();`;

/**
 * Build inner <head> tags for any ScanGov page (11ty, Node/Architect SSR, or static generator).
 */
export function renderDocumentHead(options = {}) {
  const {
    siteTitle = 'ScanGov',
    siteUrl = 'https://scangov.com',
    siteDescription = '',
    pageUrl = '/',
    title = '',
    description = '',
    author = '',
    ogType = 'website',
    ogImage = '/assets/img/avatar-og.png',
    ogImageAlt = `${siteTitle} logo`,
    publishedTime = '',
    modifiedTime = '',
    googleVerify = [],
    stylesheets = ['/css/tokens.css'],
    sameAs = [],
    schema = null,
    includeThemeSync = true,
  } = options;

  const base = siteUrl.replace(/\/$/, '');
  const canonical = `${base}${pageUrl.startsWith('/') ? pageUrl : `/${pageUrl}`}`;
  const fullTitle = title ? `${title} - ${siteTitle}` : siteTitle;
  const resolvedOgImage = ogImage.startsWith('http') ? ogImage : `${base}${ogImage.startsWith('/') ? ogImage : `/${ogImage}`}`;

  const defaultSchema = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: siteTitle,
    url: base,
    ...(siteDescription ? { description: siteDescription } : {}),
    ...(sameAs.length ? { sameAs } : {}),
  };
  const jsonLd = JSON.stringify(schema || defaultSchema).replace(/</g, '\\u003c');

  const lines = [
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    '<meta name="color-scheme" content="dark light">',
    ...(description ? [`<meta name="description" content="${esc(description)}">`] : []),
    ...(author ? [`<meta name="author" content="${esc(author)}">`] : []),
    '<meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1">',
    ...googleVerify.map((token) => `<meta name="google-site-verification" content="${esc(token)}">`),
    '<meta property="og:locale" content="en_US">',
    `<link rel="canonical" href="${esc(canonical)}">`,
    `<link rel="alternate" hreflang="en" href="${esc(canonical)}">`,
    `<link rel="alternate" hreflang="x-default" href="${esc(canonical)}">`,
    `<title>${esc(fullTitle)}</title>`,
    `<meta property="og:site_name" content="${esc(siteTitle)}">`,
    `<meta property="og:type" content="${esc(ogType)}">`,
    ...(title ? [`<meta property="og:title" content="${esc(title)}">`] : []),
    ...(description ? [`<meta property="og:description" content="${esc(description)}">`] : []),
    `<meta property="og:url" content="${esc(canonical)}">`,
    `<meta property="og:image" content="${esc(resolvedOgImage)}">`,
    '<meta property="og:image:width" content="1200">',
    '<meta property="og:image:height" content="630">',
    `<meta property="og:image:alt" content="${esc(ogImageAlt)}">`,
    ...(publishedTime ? [`<meta property="article:published_time" content="${esc(publishedTime)}">`] : []),
    ...(modifiedTime ? [`<meta property="article:modified_time" content="${esc(modifiedTime)}">`] : []),
    `<script type="application/ld+json">${jsonLd}</script>`,
    ...stylesheets.map((href) => `<link rel="stylesheet" href="${esc(href)}">`),
    ...(includeThemeSync ? [`<script>${THEME_SYNC_SCRIPT}</script>`] : []),
  ];

  return lines.join('\n');
}
