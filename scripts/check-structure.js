#!/usr/bin/env node
/*
 * Checks the built pages of a site for page structure (WCAG 1.2.8, 1.3.1, 1.3.6,
 * 2.4.1, 2.4.8, 4.1.2):
 *  - one <main>, one top-level <header> (banner) and one <footer> (contentinfo)
 *  - every <nav> has a name (aria-label or aria-labelledby), and no two navs
 *    on a page share one
 *  - a breadcrumb on every page but the home page (warn)
 *  - every Font Awesome icon is hidden from screen readers or has a name
 *  - no link opens a new tab (target="_blank")
 *  - every video or audio embed has a transcript on the page (1.2.8)
 *
 * Usage: node scripts/check-structure.js <built-site-folder> [--skip=path,path]
 * Exit code 1 if any error is found.
 */

import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const root = args.find((a) => !a.startsWith('--'));
const skip = (args.find((a) => a.startsWith('--skip=')) || '--skip=').slice(7).split(',').filter(Boolean);
if (!root) {
  console.error('Usage: node scripts/check-structure.js <built-site-folder> [--skip=path,path]');
  process.exit(2);
}

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(p, out);
    else if (entry.name.endsWith('.html')) out.push(p);
  }
  return out;
}

function count(html, re) {
  return (html.match(re) || []).length;
}

function checkPage(file, html) {
  const problems = [];
  const rel = path.relative(root, file).split(path.sep).join('/');
  // Redirect stubs and fragments have no page structure to check.
  if (/http-equiv=["']refresh["']/i.test(html)) return problems;
  if (!/<body\b/i.test(html)) return problems;
  const body = html
    .replace(/<script\b[\s\S]*?<\/script>/gi, '')
    .replace(/<template\b[\s\S]*?<\/template>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '');

  const mains = count(body, /<main\b/gi);
  if (mains !== 1) problems.push(['error', `${mains} <main> elements; a page needs exactly one`]);

  // Pages with no site navigation (print and copy pages) keep everything in
  // <main>, so they need no header, footer or breadcrumb.
  const hasNav = /<nav\b/i.test(body);

  // A banner is a <header> that is not inside <main>, <article>, <section>,
  // <aside> or <nav>, or role="banner".
  const beforeMain = body.split(/<main\b/i)[0];
  const banners = count(beforeMain, /<header\b/gi) + count(body, /role=["']banner["']/gi);
  if (hasNav && banners !== 1) problems.push(['error', `${banners} page headers (banner); wrap the site header and nav in one <header>`]);

  const afterMain = body.split(/<\/main>/i).pop();
  const footers = count(afterMain, /<footer\b/gi);
  if (hasNav && footers !== 1) problems.push(['error', `${footers} page footers (contentinfo); a page needs exactly one`]);

  const names = new Map();
  const navRe = /<nav\b([^>]*)>/gi;
  let m;
  while ((m = navRe.exec(body))) {
    const label = (m[1].match(/\baria-label=(["'])(.*?)\1/i) || [])[2];
    const labelledby = /\baria-labelledby=/i.test(m[1]);
    if (!label && !labelledby) {
      problems.push(['error', `<nav${m[1]}> has no name; add aria-label`]);
      continue;
    }
    // A nav shown only on phones and its twin shown only on wider screens
    // are never on screen together, so they may share a name.
    if (label && !/\bd-(sm-|md-|lg-|xl-)?none\b/.test(m[1])) {
      const key = label.toLowerCase();
      names.set(key, (names.get(key) || 0) + 1);
    }
  }
  for (const [name, n] of names) {
    if (n > 1) problems.push(['error', `${n} navs named "${name}"; give each nav its own name`]);
  }

  const isHome = rel === 'index.html' || rel === '404.html';
  if (hasNav && !isHome && !/aria-label=["']breadcrumb["']/i.test(body)) {
    problems.push(['warn', 'no breadcrumb (WCAG 2.4.8)']);
  }

  const iconRe = /<(i|svg|span)\b([^>]*\bclass=(["'])[^"']*\bfa-[a-z][^"']*\3[^>]*)>/gi;
  while ((m = iconRe.exec(body))) {
    const attrs = m[2];
    if (/\baria-hidden=["']true["']/i.test(attrs)) {
      if (/\baria-label=/i.test(attrs)) {
        problems.push(['error', `icon <${m[1]}${attrs.slice(0, 80)}> has a label that aria-hidden hides; put the words in visually-hidden text or on the link`]);
      }
      continue;
    }
    if (/\b(aria-label|aria-labelledby|title)=/i.test(attrs)) continue;
    if (/\brole=["']img["']/i.test(attrs) && /\baria-label/i.test(attrs)) continue;
    if (/\bfa-(spin|pulse)\b/.test(attrs) && /\brole=["']status["']/i.test(attrs)) continue;
    problems.push(['error', `icon <${m[1]}${attrs.slice(0, 80)}> has no aria-hidden="true" and no name`]);
  }

  // Media alternative (WCAG 1.2.8): every video or audio embed has a
  // transcript on the page (_includes/transcript.html, from
  // _data/transcripts.json). YouTube embeds need the transcript for their own
  // video ID.
  const transcriptIds = new Set([...body.matchAll(/\bid=["']transcript-(.+?)-heading["']/gi)].map((t) => t[1]));
  const youtubeRe = /<lite-youtube\b[^>]*\bvideoid=["']([^"']+)["']|<iframe\b[^>]*\bsrc=["'][^"']*youtube(?:-nocookie)?\.com\/embed\/([^"'?&/]+)/gi;
  while ((m = youtubeRe.exec(body))) {
    const id = m[1] || m[2];
    if (!transcriptIds.has(id)) problems.push(['error', `video ${id} has no transcript; add it to _data/transcripts.json (WCAG 1.2.8)`]);
  }
  const otherMedia = count(body, /<(video|audio)\b/gi) + count(body, /<iframe\b[^>]*\bsrc=["'][^"']*vimeo\.com/gi);
  if (otherMedia && !transcriptIds.size) problems.push(['error', `${otherMedia} audio or video embeds with no transcript on the page (WCAG 1.2.8)`]);

  const blanks = count(body, /\btarget=["']_blank["']/gi);
  if (blanks) problems.push(['error', `${blanks} links open a new tab (target="_blank"); open in the same tab (WCAG 3.2.5)`]);

  return problems;
}

const files = walk(root).filter((f) => {
  const rel = path.relative(root, f).split(path.sep).join('/');
  return !skip.some((s) => rel.startsWith(s));
});
let errors = 0;
let warns = 0;
const summary = new Map();
for (const file of files) {
  const problems = checkPage(file, fs.readFileSync(file, 'utf8'));
  if (!problems.length) continue;
  const rel = path.relative(root, file);
  for (const [severity, message] of problems) {
    if (severity === 'error') errors++;
    else warns++;
    const key = `[${severity}] ${message}`;
    if (!summary.has(key)) summary.set(key, []);
    summary.get(key).push(rel);
  }
}
for (const [key, pages] of summary) {
  console.log(`${key}\n    ${pages.length} page(s), e.g. ${pages.slice(0, 3).join(', ')}`);
}
console.log(`\n${files.length} pages checked: ${errors} errors, ${warns} warnings`);
process.exit(errors ? 1 : 0);
