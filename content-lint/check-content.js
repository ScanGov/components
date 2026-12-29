#!/usr/bin/env node
/*
 * Shared content-style linter for ScanGov sites.
 * Enforces the deterministic subset of the `content-style` skill
 * (see https://github.com/ScanGov/skills, content-style plugin):
 * sentence-case headings, no quote marks in headings, acronym-first-use,
 * and gov-only terminology block. Oxford comma, table markup, <ol> usage,
 * reading level, and passive voice are heuristic and reported as warnings,
 * not failures.
 *
 * Usage: node check-content.js <file> [file...]
 * Exit code 1 if any `error`-severity violation is found.
 */

'use strict';

const fs = require('fs');
const path = require('path');

const ACRONYM_ALLOWLIST = new Set([
  'URL', 'URLS', 'HTML', 'CSS', 'PDF', 'FAQ', 'API', 'SEO', 'DNS',
  'HTTP', 'HTTPS', 'CSV', 'JSON', 'XML', 'ID', 'RSS', 'JS', 'UI', 'UX', 'AI',
  'US', 'IP', 'GET', 'COVID', 'IT', // near-universal recognition, same tier as AI
  'AA', 'AAA', // WCAG conformance levels, not acronyms in the "spell it out" sense
  'II', // Roman numeral used in ADA Title II / Section 508 references, not an acronym
  'YYYY', 'MM', 'DD', // date-format placeholders, not acronyms
  'OK', // a word ("200 OK" status), not an abbreviation
]);

const PROPER_NOUN_ALLOWLIST = new Set([
  'ScanGov', 'Google', 'Chrome', 'Firefox', 'Safari', 'Edge', 'GitHub',
  'WCAG', 'ADA', 'Lighthouse', 'Core', 'Web', 'Vitals', 'JavaScript',
]);

// Shared word lists (WCAG 3.1.3, 3.1.4), kept in components/_data and copied
// to each site. Sites' CI checks out components next to the site, so these
// paths resolve there too.
function readSharedJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(path.join(__dirname, '..', '_data', file), 'utf8'));
  } catch {
    return fallback;
  }
}
const ABBREVIATIONS = readSharedJson('abbreviations.json', {});
const GLOSSARY = readSharedJson('glossary.json', []);

const TERMINOLOGY = [
  { pattern: /\bcitizens?\b/gi, suggestion: 'users', severity: 'error' },
  { pattern: /\bgovernment services\b/gi, suggestion: 'services', severity: 'error' },
  { pattern: /\bgovernment records\b/gi, suggestion: 'data (or "confidential data")', severity: 'error' },
  // ScanGov is expanding beyond government audits (scangov notes/plans/22, Track 1).
  // Warnings for now; promote to error once scangov.org's dashboards are clean.
  { pattern: /\bgovernment websites?\b/gi, suggestion: 'website(s), or just "sites"', severity: 'warn' },
  { pattern: /\bgovernment sites?\b/gi, suggestion: 'site(s)', severity: 'warn' },
  { pattern: /\bUS\b/g, suggestion: 'U.S. (with periods)', severity: 'error' }, // case-sensitive: bare "US", not the pronoun "us" or "U.S."
];

function stripTags(line) {
  return line
    .replace(/\{%[\s\S]*?%\}/g, ' ')
    .replace(/\{\{[\s\S]*?\}\}/g, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#39;|&rsquo;|&apos;/g, "'")
    .replace(/&quot;|&ldquo;|&rdquo;/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripMarkdown(line) {
  return line
    .replace(/^#{1,6}\s+/, '')
    .replace(/`{1,3}[^`]*`{1,3}/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*_]{1,3}([^*_]+)[*_]{1,3}/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractHeadings(content, ext) {
  const headings = [];
  const lines = content.split('\n');
  const frontmatterOpen = lines[0] && lines[0].trim() === '---';
  let frontmatterClosed = false;
  lines.forEach((line, i) => {
    if (frontmatterOpen && !frontmatterClosed) {
      if (i > 0 && line.trim() === '---') frontmatterClosed = true;
      // A leading "#" inside frontmatter is a YAML comment (e.g.
      // `# modified: YYYY-MM-DD`), not a markdown heading — skip the
      // whole block regardless.
      return;
    }
    if (ext === '.md') {
      const m = line.match(/^#{1,6}\s+(.+)$/);
      if (m) headings.push({ line: i + 1, text: stripTags(m[1]) });
    } else {
      const re = /<h[1-6][^>]*>([\s\S]*?)<\/h[1-6]>/gi;
      let m;
      while ((m = re.exec(line))) {
        headings.push({ line: i + 1, text: stripTags(m[1]) });
      }
    }
  });
  return headings;
}

function checkSentenceCase(headings, violations) {
  headings.forEach(({ line, text }) => {
    const words = text.split(/\s+/).filter(Boolean);
    const flagged = [];
    words.forEach((word, i) => {
      if (i === 0) return;
      if (/:$/.test(words[i - 1])) return; // "Step 1: Create ..." starts a new sentence
      const clean = word.replace(/[^A-Za-z]/g, '');
      if (!/^[A-Z][a-z]+$/.test(clean)) return;
      if (PROPER_NOUN_ALLOWLIST.has(clean)) return;
      const prevClean = i > 0 ? words[i - 1].replace(/[^A-Za-z]/g, '') : '';
      const nextClean = i < words.length - 1 ? words[i + 1].replace(/[^A-Za-z]/g, '') : '';
      const adjacentCapitalized =
        /^[A-Z][a-z]+$/.test(prevClean) || /^[A-Z][a-z]+$/.test(nextClean);
      if (adjacentCapitalized) return; // likely a multi-word proper noun/name
      flagged.push(word);
    });
    // A single isolated capitalized word is usually a name or proper noun
    // (e.g. "Connect with Aaron", "GovX Awards") rather than a real title-case
    // heading, which typically capitalizes most of its words. Require 2+.
    if (flagged.length < 2) return;
    violations.push({
      line,
      severity: 'error',
      rule: 'sentence-case-headings',
      message: `Heading uses title case (${flagged.map((w) => `"${w}"`).join(', ')}): "${text}"`,
    });
  });
}

function checkHeadingQuotes(headings, violations) {
  headings.forEach(({ line, text }) => {
    if (!/["“”]/.test(text)) return;
    violations.push({
      line,
      severity: 'error',
      rule: 'heading-quotes',
      message: `Heading uses quote marks for emphasis, not an actual quotation: "${text}"`,
    });
  });
}

function checkOxfordComma(line, lineNo, violations) {
  // Heuristic only: can't tell a real 3-item series ("trends, practices and
  // ideas") from a 2-word compound sharing a list slot ("CMS and
  // integrations") or an appositive ("these two libraries, Bootstrap and
  // Font Awesome"). Warn, don't block.
  const re = /,\s+\w+\s+(and|or)\s+\w+/gi;
  let m;
  while ((m = re.exec(line))) {
    violations.push({
      line: lineNo,
      severity: 'warn',
      rule: 'oxford-comma',
      message: `Possible missing Oxford comma near "...${m[0].trim()}"`,
    });
  }
}

function checkTerminology(line, lineNo, violations) {
  TERMINOLOGY.forEach(({ pattern, suggestion, severity }) => {
    let m;
    pattern.lastIndex = 0;
    while ((m = pattern.exec(line))) {
      violations.push({
        line: lineNo,
        severity,
        rule: 'terminology',
        message: `"${m[0]}" — consider "${suggestion}"`,
      });
    }
  });
}

// An abbreviation counts as spelled out when the page gives its full form
// in parentheses, wraps it in <abbr title>, or uses the {% abbr %} shortcode.
function findMarkedAbbreviations(content) {
  const marked = new Set();
  for (const m of content.matchAll(/<abbr\b[^>]*\btitle=[^>]*>\s*([A-Z]{2,6})\s*<\/abbr>/g)) marked.add(m[1]);
  for (const m of content.matchAll(/\{%-?\s*abbr\s+["']([A-Z]{2,6})["']/g)) marked.add(m[1]);
  return marked;
}

function findDefinedAcronyms(proseLines) {
  const defined = new Set();
  const re = /\(([A-Z]{2,6})[,)]/g;
  proseLines.forEach((line) => {
    let m;
    while ((m = re.exec(line))) defined.add(m[1]);
  });
  return defined;
}

// Checks whether an acronym is defined anywhere on the page (e.g. via a
// `(ACRONYM)` aside), not strictly before its first use. Templates that
// render frontmatter data (like an `faq:` array via an include) elsewhere
// in the page make strict, in-file-order "first use" unreliable to detect.
function checkAcronyms(line, lineNo, definedAcronyms, seen, violations) {
  const re = /\b([A-Z]{2,6})\b/g;
  let m;
  while ((m = re.exec(line))) {
    const acronym = m[1];
    if (ACRONYM_ALLOWLIST.has(acronym)) continue;
    if (seen.has(acronym)) continue;
    // Part of a domain name (e.g. "CA.gov"), not a prose acronym.
    if (/^\.(gov|com|org|net|io)\b/.test(line.slice(m.index + acronym.length))) continue;
    if (definedAcronyms.has(acronym)) continue;
    const known = ABBREVIATIONS[acronym];
    violations.push({
      line: lineNo,
      severity: 'error',
      rule: 'acronym-first-use',
      message: known
        ? `"${acronym}" is never spelled out on this page: write "${known} (${acronym})" or {% abbr "${acronym}" %} on first use`
        : `"${acronym}" is never spelled out on this page, e.g. "Full Term (${acronym})"; add it to components/_data/abbreviations.json`,
    });
    seen.add(acronym); // only flag the first occurrence
  }
}

// Automated Readability Index of the page body, measured the way ramp-check
// measures a rendered page (its src/checks/reading-level.js): headings and
// code are left out, every line is its own sentence unless it ends in . ! ?,
// and capitalized words that don't start a sentence are dropped as names.
// Source lines are joined first so a paragraph wrapped over several lines
// reads as one block, while list items, table rows and HTML blocks stay
// separate, as they are on the page.
const READING_LEVEL_MAX_GRADE = 9; // end of lower secondary (WCAG 3.1.5)
const READING_LEVEL_MIN_WORDS = 100;

function bodyText(lines, ext, startLine) {
  const blocks = [];
  let current = [];
  const flush = () => {
    if (current.length) blocks.push(current.join(' '));
    current = [];
  };
  let inFence = false;
  let inCode = false;
  for (let i = startLine - 1; i < lines.length; i++) {
    const raw = lines[i];
    if (/^\s*(```|~~~)/.test(raw)) { inFence = !inFence; flush(); continue; }
    if (inFence) continue;
    if (/<(script|style|pre)\b/i.test(raw)) inCode = true;
    if (inCode) {
      if (/<\/(script|style|pre)>/i.test(raw)) inCode = false;
      flush();
      continue;
    }
    if (/<h[1-6]\b/i.test(raw) || (ext === '.md' && /^#{1,6}\s/.test(raw))) { flush(); continue; }
    const plain = ext === '.md' ? stripMarkdown(stripTags(raw)) : stripTags(raw);
    if (!plain) { flush(); continue; }
    const ownLine = /^\s*([-*+]|\d+\.|\|)\s/.test(raw)
      || /<\/?(p|li|td|th|tr|div|dt|dd|br|section|figcaption|blockquote)\b/i.test(raw);
    if (ownLine) {
      flush();
      blocks.push(plain);
    } else {
      current.push(plain);
    }
  }
  flush();
  return blocks.join('\n');
}

function automatedReadabilityIndex(text) {
  let words = 0;
  let characters = 0;
  let sentences = 0;
  for (const raw of text.split(/(?<=[.!?])\s+|\n+/)) {
    const tokens = raw
      .split(/\s+/)
      .map((w) => w.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, ''))
      .filter(Boolean);
    if (tokens.length === 0) continue;
    sentences++;
    tokens.forEach((w, i) => {
      if (i > 0 && /^[A-Z]/.test(w)) return;
      words++;
      characters += w.replace(/[^A-Za-z0-9]/g, '').length;
    });
  }
  if (!words || !sentences) return { words, sentences, ari: null };
  const ari = Math.round((4.71 * (characters / words) + 0.5 * (words / sentences) - 21.43) * 10) / 10;
  return { words, sentences, ari };
}

function checkReadingLevel(lines, ext, startLine, violations) {
  const { words, sentences, ari } = automatedReadabilityIndex(bodyText(lines, ext, startLine));
  if (ari === null || words < READING_LEVEL_MIN_WORDS) return;
  if (Math.round(ari) <= READING_LEVEL_MAX_GRADE) return;
  violations.push({
    line: null,
    severity: 'warn',
    rule: 'reading-level',
    message: `Reads at grade ${Math.round(ari)} (Automated Readability Index ${ari}: ${words} words in ${sentences} sentences); aim for grade ${READING_LEVEL_MAX_GRADE} or below with shorter sentences and words (WCAG 3.1.5)`,
  });
}

// Unusual words (WCAG 3.1.3): the first use of a glossary word on a page
// links to its glossary entry, with {% term "slug" %} or a link to
// /glossary/#slug.
function checkGlossaryTerms(content, proseLines, violations) {
  GLOSSARY.forEach((entry) => {
    if (new RegExp(`\\{%-?\\s*term\\s+["']${entry.slug}["']`).test(content)) return;
    if (content.includes(`glossary/#${entry.slug}`)) return;
    const re = new RegExp(`(^|[^\\w.-])(${entry.match.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})(?![\\w-])`, 'i');
    // Not in headings, captions, labels or table headers, and not in card
    // text: a card is one big link, which would cover a link inside it.
    const hit = proseLines.find(({ plain, raw }) => re.test(plain)
      && !/^\s*#{1,6}\s|<h[1-6]\b|<caption\b|<label\b|<th\b|class="card-text/i.test(raw));
    if (!hit) return;
    // The first use is already link text: a link to the page that explains
    // the word is a definition too (WCAG technique G55).
    const linkSpans = [...hit.raw.matchAll(/\[[^\]]*\]\([^)]*\)|<a\b[\s\S]*?<\/a>/gi)]
      .map((m) => [m.index, m.index + m[0].length]);
    const first = hit.raw.match(new RegExp(re.source, 'i'));
    if (first && linkSpans.some(([a, b]) => first.index >= a && first.index < b)) return;
    violations.push({
      line: hit.lineNo,
      severity: 'warn',
      rule: 'glossary-term',
      message: `"${hit.plain.match(re)[2]}" is in the glossary; link its first use with {% term "${entry.slug}" %} (WCAG 3.1.3)`,
    });
  });
}

// Warn-level: markdown-syntax tables (| a | b |) don't render as <table> in
// source, so this only catches raw HTML tables — a known gap, not a bug.
function checkTables(content, violations) {
  const re = /<table\b[^>]*>/gi;
  let m;
  while ((m = re.exec(content))) {
    const tag = m[0];
    const start = m.index;
    const before = content.slice(Math.max(0, start - 300), start);
    const after = content.slice(start, start + 400);
    const lineNo = content.slice(0, start).split('\n').length;
    const problems = [];
    if (!/class="[^"]*\btable\b[^"]*"/i.test(tag)) problems.push('missing class="table"');
    if (!/table-responsive/i.test(before)) problems.push('not wrapped in .table-responsive');
    if (!/<caption\b/i.test(after)) problems.push('missing <caption>');
    if (!problems.length) continue;
    violations.push({
      line: lineNo,
      severity: 'warn',
      rule: 'table-convention',
      message: `Table doesn't follow the components pattern (${problems.join(', ')}) — see components/public/templates/tables.html`,
    });
  }
}

// Warn-level only: whether a list is truly sequential is a judgment call
// the tool can't make — this just prompts a second look.
function checkOrderedLists(content, violations) {
  const htmlRe = /<ol\b[^>]*>/gi;
  let m;
  while ((m = htmlRe.exec(content))) {
    const lineNo = content.slice(0, m.index).split('\n').length;
    violations.push({
      line: lineNo,
      severity: 'warn',
      rule: 'ordered-list',
      message: '<ol> found — confirm this is a sequential/step list; use <ul> for any collection without a required order',
    });
  }

  let inBlock = false;
  content.split('\n').forEach((line, i) => {
    const isItem = /^\s*\d+\.\s+/.test(line);
    if (isItem && !inBlock) {
      violations.push({
        line: i + 1,
        severity: 'warn',
        rule: 'ordered-list',
        message: 'Numbered list found — confirm this is a sequential/step list; use "-" for any collection without a required order',
      });
    }
    inBlock = isItem;
  });
}

// Warn-level: a report (isReport: true in frontmatter, see the
// report-format skill) is expected to have these headings. Warn, not
// block — a report might legitimately be structured differently.
const REQUIRED_REPORT_HEADINGS = [
  'What we scanned',
  'What we learned',
  "Why this matters",
  "Who's responsible",
  'About the data',
  'What to do next',
  'About ScanGov',
];

function checkReportStructure(content, headings, violations) {
  if (!/^isReport:\s*true\s*$/m.test(content)) return;
  const headingTexts = headings.map((h) => h.text.toLowerCase());
  REQUIRED_REPORT_HEADINGS.forEach((required) => {
    if (headingTexts.includes(required.toLowerCase())) return;
    violations.push({
      line: null,
      severity: 'warn',
      rule: 'report-structure',
      message: `isReport: true but no "## ${required}" heading found — see the report-format skill`,
    });
  });
}

function checkPassiveVoice(line, lineNo, violations) {
  const re = /\b(is|are|was|were|been|being|be)\s+\w+ed\b/gi;
  let m;
  while ((m = re.exec(line))) {
    violations.push({
      line: lineNo,
      severity: 'warn',
      rule: 'passive-voice',
      message: `Possible passive voice: "${m[0]}"`,
    });
  }
}

// Link text must say where the link goes on its own (WCAG 2.4.9).
const VAGUE_LINK_TEXT = new Set([
  'here', 'click here', 'click', 'click this', 'tap here', 'more', 'learn more',
  'read more', 'see more', 'more info', 'more information', 'details', 'link',
  'this', 'this link', 'this page', 'go', 'continue reading',
]);

function hasTemplate(s) {
  return /\{\{|\{%/.test(s);
}

// Every link in the file: { line, text, href }. HTML <a> tags (across
// lines) and markdown [text](url). Links with no visible text (icon
// links named by aria-label) use the aria-label as their text.
function extractLinks(content, ext) {
  const links = [];
  const lineOf = (i) => content.slice(0, i).split('\n').length;
  const aRe = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = aRe.exec(content))) {
    const attrs = m[1];
    const href = (attrs.match(/\bhref=(["'])(.*?)\1/i) || [])[2];
    if (!href) continue;
    let text = stripTags(m[2]);
    const label = (attrs.match(/\baria-label=(["'])(.*?)\1/i) || [])[2];
    if (label) text = label;
    links.push({ line: lineOf(m.index), text, href, rawText: m[2] });
  }
  if (ext === '.md') {
    const mdRe = /(^|[^!])\[([^\]\n]+)\]\(([^)\s]+)[^)]*\)/g;
    while ((m = mdRe.exec(content))) {
      links.push({ line: lineOf(m.index), text: stripMarkdown(m[2]), href: m[3], rawText: m[2] });
    }
  }
  return links;
}

function checkLinkText(links, violations) {
  links.forEach(({ line, text, href, rawText }) => {
    if (hasTemplate(rawText)) return;
    const clean = text.toLowerCase().replace(/[.:!…→»>\s]+$/g, '').trim();
    if (VAGUE_LINK_TEXT.has(clean)) {
      violations.push({
        line,
        severity: 'error',
        rule: 'link-text',
        message: `Link text "${text}" doesn't say where it goes; name the page instead (WCAG 2.4.9)`,
      });
    } else if (/^(https?:\/\/|www\.)\S+$/i.test(text.trim())) {
      violations.push({
        line,
        severity: 'warn',
        rule: 'link-text',
        message: `Link text is a bare URL ("${text}"); name the page instead, unless showing the address is the point`,
      });
    }
  });
}

// Two links on one page with the same text should go to the same place.
function checkDuplicateLinkText(links, violations) {
  const byText = new Map();
  links.forEach((l) => {
    if (hasTemplate(l.rawText) || hasTemplate(l.href)) return;
    if (l.href.startsWith('#')) return;
    const key = l.text.toLowerCase().trim();
    if (!key) return;
    const href = l.href.replace(/\/$/, '').replace(/#.*$/, '');
    if (!byText.has(key)) { byText.set(key, { href, line: l.line }); return; }
    const first = byText.get(key);
    if (first.href === href || first.reported) return;
    first.reported = true;
    violations.push({
      line: l.line,
      severity: 'warn',
      rule: 'link-text',
      message: `Two links named "${l.text}" go to different places (line ${first.line}: ${first.href}, here: ${href}); give each its own name (WCAG 2.4.9)`,
    });
  });
}

// Redirects must be instant (WCAG 2.2.1, 3.2.5): no meta refresh delay above 0.
function checkMetaRefresh(content, violations) {
  const re = /<meta\b[^>]*http-equiv=(["'])refresh\1[^>]*>/gi;
  let m;
  while ((m = re.exec(content))) {
    const value = (m[0].match(/\bcontent=(["'])(.*?)\1/i) || [])[2] || '';
    const delay = parseFloat(value);
    if (!(delay > 0)) continue;
    violations.push({
      line: content.slice(0, m.index).split('\n').length,
      severity: 'error',
      rule: 'meta-refresh',
      message: `meta refresh waits ${delay} seconds; use 0 so the redirect is instant (WCAG 3.2.5)`,
    });
  }
}

// A long run of text with no heading is hard to scan (WCAG 2.4.10). Warn
// once per run of more than SECTION_WORD_LIMIT words between headings.
const SECTION_WORD_LIMIT = 300;

function checkSectionLength(lines, ext, startLine, violations) {
  let words = 0;
  let sectionStart = startLine;
  let reported = false;
  let inFence = false;
  let inCode = false; // inside <script>, <style> or <pre>
  for (let i = startLine - 1; i < lines.length; i++) {
    const raw = lines[i];
    if (/^\s*(```|~~~)/.test(raw)) { inFence = !inFence; continue; }
    if (inFence) continue;
    if (/<(script|style|pre)\b/i.test(raw)) inCode = true;
    if (inCode) {
      if (/<\/(script|style|pre)>/i.test(raw)) inCode = false;
      continue;
    }
    const isHeading = /<h[1-6]\b/i.test(raw) || (ext === '.md' && /^#{1,6}\s/.test(raw));
    if (isHeading) {
      words = 0;
      sectionStart = i + 1;
      reported = false;
      continue;
    }
    const plain = ext === '.md' ? stripMarkdown(stripTags(raw)) : stripTags(raw);
    if (!plain) continue;
    words += plain.split(/\s+/).filter((w) => /[A-Za-z]/.test(w)).length;
    if (words > SECTION_WORD_LIMIT && !reported) {
      reported = true;
      violations.push({
        line: sectionStart,
        severity: 'warn',
        rule: 'section-headings',
        message: `More than ${SECTION_WORD_LIMIT} words with no heading from here; break the text up with headings (WCAG 2.4.10)`,
      });
    }
  }
}

function lintFile(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  if (!['.html', '.njk', '.md'].includes(ext)) return [];

  // Template comments and scripts aren't page text. Blank them out but keep
  // their line breaks so line numbers still match the file.
  const keepLines = (m) => m.replace(/[^\n]/g, ' ');
  const raw = fs.readFileSync(filePath, 'utf8');
  // A word-for-word copy of someone else's document (a county file turned
  // into an accessible page) keeps their wording, so the style rules don't
  // apply. Set `contentLint: false` in front matter only for those.
  const front = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (front && /^contentLint:\s*false\s*$/m.test(front[1])) return [];
  const content = raw
    .replace(/\{#[\s\S]*?#\}/g, keepLines)
    .replace(/\{%-?\s*comment\s*-?%\}[\s\S]*?\{%-?\s*endcomment\s*-?%\}/g, keepLines)
    .replace(/<!--[\s\S]*?-->/g, keepLines)
    .replace(/<script\b[\s\S]*?<\/script>/gi, keepLines);
  // Files that build robots.txt, sitemap.xml or other non-page output, and
  // redirect stubs, have no reader-facing prose.
  const notAPage = /^permalink:\s*["']?[^"'\n]*\.(txt|xml|json|webmanifest)["']?\s*$/m.test(content)
    || /http-equiv=["']refresh["']/i.test(content);
  const violations = [];
  const headings = extractHeadings(content, ext);
  checkSentenceCase(headings, violations);
  checkHeadingQuotes(headings, violations);
  checkTables(content, violations);
  checkOrderedLists(content, violations);
  checkReportStructure(content, headings, violations);
  checkMetaRefresh(content, violations);
  const links = extractLinks(content, ext);
  checkLinkText(links, violations);
  checkDuplicateLinkText(links, violations);

  const proseLines = []; // { lineNo, plain, raw }
  // Template tags can span lines ({% set %} blocks of data); their insides
  // aren't page text either. The text of a link to another site's document
  // (PDF, Word, Excel, PowerPoint) is that document's own title, quoted, so
  // its abbreviations and wording aren't ours to change. Neither is text in
  // <cite> (another's title) or <q> (another's words).
  const docHref = String.raw`https?:\/\/[^"'\s)]*\.(?:pdf|docx?|xlsx?|pptx?|rtf|odt|ods)(?:[?#][^"'\s)]*)?`;
  const lines = content
    .replace(/\{%[\s\S]*?%\}/g, keepLines)
    .replace(/(<(cite|q)\b[^>]*>)([\s\S]*?)(<\/\2>)/gi, (m, open, tag, text, close) => open + keepLines(text) + close)
    .replace(new RegExp(`(<a\\b[^>]*\\bhref=["']${docHref}["'][^>]*>)([\\s\\S]*?)(</a>)`, 'gi'),
      (m, open, text, close) => open + keepLines(text) + close)
    .replace(new RegExp(`\\[([^\\]\\n]*)\\](\\(${docHref}\\))`, 'gi'),
      (m, text, href) => `[${keepLines(text)}]${href}`)
    .split('\n');
  const frontmatterOpen = lines[0] && lines[0].trim() === '---';
  let frontmatterClosed = false;
  lines.forEach((rawLine, i) => {
    const lineNo = i + 1;
    if (frontmatterOpen && !frontmatterClosed) {
      if (lineNo > 1 && rawLine.trim() === '---') {
        frontmatterClosed = true;
        return;
      }
      // SEO/meta fields have their own constraints (length, no body markup) and
      // aren't reader-facing body prose — skip them. Everything else in
      // frontmatter (e.g. a `faq:` data array that renders into the page) is
      // real content and still gets checked.
      if (/^(title|description|ogImageAlt|ogTitle):\s/.test(rawLine)) return;
      // IDs, slugs and addresses (a YouTube id like "-THbBQxi-FY") aren't prose.
      if (/^\s*(-\s+)?(id|slug|url|href|src|permalink):\s/.test(rawLine)) return;
      // Bare single-token list items are taxonomy (topics:, indicators:, tags:),
      // not prose — a real prose list item is more than one word.
      if (/^\s*-\s+\S+\s*$/.test(rawLine)) return;
    }
    const plain = ext === '.md' ? stripMarkdown(stripTags(rawLine)) : stripTags(rawLine);
    if (!plain) return;
    proseLines.push({ lineNo, plain, raw: rawLine });
    checkOxfordComma(plain, lineNo, violations);
    checkTerminology(plain, lineNo, violations);
    checkPassiveVoice(plain, lineNo, violations);
  });

  // Body text only: frontmatter data arrays (faq:, items:) render in places
  // the file order doesn't show.
  let bodyLine = 1;
  if (frontmatterOpen) {
    const close = lines.findIndex((l, i) => i > 0 && l.trim() === '---');
    bodyLine = close >= 0 ? close + 2 : lines.length + 1;
  }
  // Partials in _includes are template logic, not a page's prose.
  if (!/(^|[\\/])_includes[\\/]/.test(filePath)) checkSectionLength(lines, ext, bodyLine, violations);

  const definedAcronyms = findDefinedAcronyms(proseLines.map((p) => p.plain));
  findMarkedAbbreviations(content).forEach((a) => definedAcronyms.add(a));
  const seenAcronyms = new Set();
  proseLines.forEach(({ lineNo, plain }) => {
    checkAcronyms(plain, lineNo, definedAcronyms, seenAcronyms, violations);
  });

  const isPartial = /(^|[\\/])_includes[\\/]/.test(filePath);
  if (!isPartial && !notAPage) {
    checkReadingLevel(lines, ext, bodyLine, violations);
    checkGlossaryTerms(content, proseLines.filter((p) => p.lineNo >= bodyLine), violations);
  }

  return violations;
}

function main(files) {
  if (!files.length) {
    console.log('No content files to check.');
    return 0;
  }

  let hasError = false;
  files.forEach((file) => {
    let violations;
    try {
      violations = lintFile(file);
    } catch (err) {
      console.error(`Could not read ${file}: ${err.message}`);
      return;
    }
    if (!violations.length) return;

    console.log(`\n${file}`);
    violations
      .sort((a, b) => (a.line || 0) - (b.line || 0))
      .forEach((v) => {
        const loc = v.line ? `line ${v.line}` : 'document';
        console.log(`  [${v.severity}] ${loc} (${v.rule}): ${v.message}`);
        if (v.severity === 'error') hasError = true;
      });
  });

  return hasError ? 1 : 0;
}

if (require.main === module) {
  process.exit(main(process.argv.slice(2)));
}

module.exports = { lintFile, main };
