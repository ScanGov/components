// Eleventy layout composition helpers and Schema.org JSON-LD generator
// for @scangov/eleventy-layouts (replaces _includes/layouts/docs.html,
// _includes/layouts/404.html, and _includes/schema-docs.html).

function safeJson(obj) {
  return JSON.stringify(obj).replace(/</g, '\\u003c');
}

/**
 * Render Schema.org BreadcrumbList + Article JSON-LD <script> tags (replaces schema-docs.html).
 */
export function renderSchemaJsonLd({
  siteTitle = 'ScanGov Docs',
  siteUrl = 'https://docs.scangov.org',
  pageUrl = '/',
  title = '',
  description = '',
  orgName = 'ScanGov',
  orgUrl = 'https://scangov.com',
} = {}) {
  const cleanSiteUrl = siteUrl.replace(/\/$/, '');
  const fullUrl = `${cleanSiteUrl}${pageUrl.startsWith('/') ? pageUrl : `/${pageUrl}`}`;

  const breadcrumb = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: siteTitle, item: cleanSiteUrl },
      { '@type': 'ListItem', position: 2, name: title || siteTitle, item: fullUrl },
    ],
  };

  const article = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    name: title || siteTitle,
    description,
    url: fullUrl,
    author: { '@type': 'Organization', name: orgName, url: orgUrl },
    isPartOf: { '@type': 'WebSite', name: siteTitle, url: cleanSiteUrl },
  };

  return `<script type="application/ld+json">${safeJson(breadcrumb)}</script>\n`
    + `<script type="application/ld+json">${safeJson(article)}</script>`;
}
