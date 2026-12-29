// Programmatic renderers and 11ty template paths for @scangov/eleventy-site-files.

export function renderRobotsTxt({ url = 'https://scangov.com' } = {}) {
  const base = url.replace(/\/$/, '');
  return `User-agent: *\nAllow: /\n\nSitemap: ${base}/sitemap.xml\n`;
}

export function renderSecurityTxt({
  url = 'https://scangov.com',
  orgUrl = 'https://scangov.com',
  securityExpires = '2028-01-01T00:00:00.000Z',
} = {}) {
  const siteBase = url.replace(/\/$/, '');
  const orgBase = orgUrl.replace(/\/$/, '');
  return [
    `Contact: ${orgBase}/contact`,
    `Expires: ${securityExpires}`,
    'Preferred-Languages: en',
    `Canonical: ${siteBase}/.well-known/security.txt`,
    `Policy: ${orgBase}/security-policy`,
    '',
  ].join('\n');
}

export function renderSitemapPreview({ url = 'https://scangov.com', entries = [] } = {}) {
  const base = url.replace(/\/$/, '');
  const urls = entries.map((e) => (
    `  <url>\n    <loc>${base}${e.url}</loc>${e.lastmod ? `\n    <lastmod>${e.lastmod}</lastmod>` : ''}\n  </url>`
  )).join('\n');
  return `<?xml version="1.0" encoding="utf-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>`;
}
