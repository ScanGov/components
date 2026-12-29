// Media and privacy-preserving embed renderers for @scangov/embed:
// - renderEmbed(): click-to-load <sg-embed> video/map frame (zero third-party tracking on load)
// - renderAudioOverview(): native <audio controls> card with optional <details> transcript
// - renderFigureImage(): responsive bordered <figure> with optional linked caption

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const VOLUME_SVG = `<svg class="sg-media-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>`;
const TRANSCRIPT_SVG = `<svg class="sg-media-icon sg-transcript__icon" viewBox="0 0 384 512" fill="currentColor" aria-hidden="true" focusable="false"><path d="M64 0C28.7 0 0 28.7 0 64L0 448c0 35.3 28.7 64 64 64l256 0c35.3 0 64-28.7 64-64l0-288-128 0c-17.7 0-32-14.3-32-32L224 0 64 0zM256 0l0 128 128 0L256 0zM112 256l160 0c8.8 0 16 7.2 16 16s-7.2 16-16 16l-160 0c-8.8 0-16-7.2-16-16s7.2-16 16-16zm0 64l160 0c8.8 0 16 7.2 16 16s-7.2 16-16 16l-160 0c-8.8 0-16-7.2-16-16s7.2-16 16-16zm0 64l160 0c8.8 0 16 7.2 16 16s-7.2 16-16 16l-160 0c-8.8 0-16-7.2-16-16s7.2-16 16-16z"/></svg>`;
const CHEVRON_SVG = `<svg class="sg-media-icon sg-transcript__chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><polyline points="6 9 12 15 18 9"/></svg>`;

export const ALLOWED_EMBED_RE = /^https:\/\/(www\.youtube-nocookie\.com\/embed\/|player\.vimeo\.com\/video\/|www\.google\.com\/maps\/)/;

/**
 * Render a privacy-preserving click-to-load video or map embed.
 * Without JavaScript, readers still get a plain descriptive link to the source.
 */
export function renderEmbed({
  src,
  href = '',
  title = 'Video',
  kind = 'video',
  linkLabel = '',
} = {}) {
  const safeKind = kind === 'map' ? 'map' : 'video';
  const fallbackHref = href || src || '#';
  const fallbackText = linkLabel || (safeKind === 'map' ? `Open map: ${title}` : `Watch video: ${title}`);
  return `<sg-embed class="sg-embed" src="${esc(src)}" kind="${safeKind}" title="${esc(title)}">`
    + `<p class="sg-embed-fallback"><a href="${esc(fallbackHref)}">${esc(fallbackText)}</a></p>`
    + `</sg-embed>`;
}

/**
 * Render a standalone collapsible transcript disclosure using native <details> (zero JS required).
 */
export function renderTranscript({
  id = '',
  paragraphs = [],
  label = 'Transcript',
  className = '',
} = {}) {
  const clean = Array.isArray(paragraphs) ? paragraphs.filter(Boolean) : [];
  if (!clean.length) return '';
  const idAttr = id ? ` id="${esc(id)}"` : '';
  const cls = `sg-transcript${className ? ` ${esc(className)}` : ''}`;
  return `<details class="${cls}"${idAttr}>`
    + `<summary class="sg-transcript__summary">${TRANSCRIPT_SVG}<span>${esc(label)}</span>${CHEVRON_SVG}</summary>`
    + `<div class="sg-transcript__body">${clean.map((p) => `<p>${esc(p)}</p>`).join('')}</div>`
    + `</details>`;
}

/**
 * Render an audio overview card with native HTML <audio controls> and an
 * optional native <details> transcript (replaces Plyr + Bootstrap Collapse JS).
 */
export function renderAudioOverview({
  heading = 'Listen',
  headingLevel = 2,
  description = '',
  src = '',
  mimeType = 'audio/mpeg',
  transcript = [],
  transcriptLabel = 'Transcript',
} = {}) {
  const h = Math.min(Math.max(Number(headingLevel) || 2, 2), 6);
  const paragraphs = Array.isArray(transcript) ? transcript.filter(Boolean) : [];
  const transcriptHtml = paragraphs.length
    ? `<details class="sg-transcript">`
      + `<summary class="sg-transcript__summary">${TRANSCRIPT_SVG}<span>${esc(transcriptLabel)}</span>${CHEVRON_SVG}</summary>`
      + `<div class="sg-transcript__body">${paragraphs.map((p) => `<p>${esc(p)}</p>`).join('')}</div>`
      + `</details>`
    : '';

  return `<div class="sg-audio-card">`
    + `<h${h} class="sg-audio-card__title">${esc(heading)} ${VOLUME_SVG}</h${h}>`
    + (description ? `<p class="sg-audio-card__desc">${esc(description)}</p>` : '')
    + `<sg-audio class="sg-audio" title="${esc(heading)}">`
    + `<audio class="sg-audio-player" controls preload="metadata">`
    + `<source src="${esc(src)}" type="${esc(mimeType)}">`
    + `Your browser does not support embedded audio. <a href="${esc(src)}">Download the audio file</a>.`
    + `</audio>`
    + `</sg-audio>`
    + transcriptHtml
    + `</div>`;
}

/**
 * Render a responsive bordered figure image with optional linked caption (replaces image.html).
 */
export function renderFigureImage({
  src,
  alt = '',
  width = '',
  height = '',
  caption = '',
  captionHref = '',
} = {}) {
  const dims = [
    width ? `width="${esc(width)}"` : '',
    height ? `height="${esc(height)}"` : '',
  ].filter(Boolean).join(' ');
  const capInner = caption
    ? (captionHref ? `<a href="${esc(captionHref)}">${esc(caption)}</a>` : esc(caption))
    : '';
  return `<figure class="sg-figure">`
    + `<img class="sg-figure__img" src="${esc(src)}" alt="${esc(alt)}" loading="lazy" decoding="async"${dims ? ` ${dims}` : ''}>`
    + (capInner ? `<figcaption class="sg-figure__caption"><p>${capInner}</p></figcaption>` : '')
    + `</figure>`;
}
