// <sg-embed> & <sg-audio> — Privacy-preserving click-to-load video/map frame
// and accessible light-DOM audio player controls (preventing shadow-DOM tab loops).

const ALLOWED_ORIGINS = /^https:\/\/(www\.youtube-nocookie\.com\/embed\/|player\.vimeo\.com\/video\/|www\.google\.com\/maps\/)/;

function formatSeconds(sec) {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const total = Math.floor(sec);
  const m = Math.floor(total / 60);
  const s = String(total % 60).padStart(2, '0');
  return `${m}:${s}`;
}

export class SgEmbedElement extends HTMLElement {
  connectedCallback() {
    if (this.querySelector('button, iframe')) return;
    const src = this.getAttribute('src') || '';
    if (!ALLOWED_ORIGINS.test(src)) return;

    const kind = this.getAttribute('kind') === 'map' ? 'map' : 'video';
    const title = this.getAttribute('title') || (kind === 'map' ? 'Map' : 'Video');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'sg-embed-start';
    button.textContent = kind === 'map'
      ? `Show the map here: ${title}`
      : `Play the video here: ${title}`;

    button.addEventListener('click', () => {
      const frame = document.createElement('iframe');
      frame.className = 'sg-embed-frame';
      frame.src = kind === 'video' ? `${src}${src.includes('?') ? '&' : '?'}autoplay=1` : src;
      frame.title = title;
      frame.loading = 'lazy';
      frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      frame.allowFullscreen = true;
      frame.referrerPolicy = 'strict-origin-when-cross-origin';
      button.replaceWith(frame);
      frame.focus();
    }, { once: true });

    this.prepend(button);
  }
}

export class SgAudioElement extends HTMLElement {
  connectedCallback() {
    const audio = this.querySelector('audio');
    if (!audio || this.querySelector('.sg-audio-controls')) return;

    // Replace multi-stop native shadow controls with explicit light-DOM ScanGov controls.
    audio.removeAttribute('controls');
    audio.hidden = true;

    const bar = document.createElement('div');
    bar.className = 'sg-audio-controls';
    bar.innerHTML = `<button type="button" class="sg-audio-btn" data-audio-play>Play</button>`
      + `<input type="range" class="sg-audio-seek" min="0" max="100" value="0" step="1" aria-label="Seek audio playback position">`
      + `<span class="sg-audio-time">0:00 / 0:00</span>`
      + `<button type="button" class="sg-audio-btn" data-audio-mute aria-pressed="false">Mute</button>`;

    const playBtn = bar.querySelector('[data-audio-play]');
    const seek = bar.querySelector('.sg-audio-seek');
    const timeEl = bar.querySelector('.sg-audio-time');
    const muteBtn = bar.querySelector('[data-audio-mute]');

    const syncTime = () => {
      const dur = Number.isFinite(audio.duration) ? audio.duration : 0;
      const cur = Number.isFinite(audio.currentTime) ? audio.currentTime : 0;
      timeEl.textContent = `${formatSeconds(cur)} / ${formatSeconds(dur)}`;
      if (dur > 0) seek.value = String(Math.round((cur / dur) * 100));
    };

    playBtn.addEventListener('click', () => {
      if (audio.paused) {
        audio.play().catch(() => {});
      } else {
        audio.pause();
      }
    });
    audio.addEventListener('play', () => { playBtn.textContent = 'Pause'; });
    audio.addEventListener('pause', () => { playBtn.textContent = 'Play'; });
    audio.addEventListener('loadedmetadata', syncTime);
    audio.addEventListener('timeupdate', syncTime);

    seek.addEventListener('input', () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        audio.currentTime = (Number(seek.value) / 100) * audio.duration;
      }
    });

    muteBtn.addEventListener('click', () => {
      audio.muted = !audio.muted;
      muteBtn.setAttribute('aria-pressed', String(audio.muted));
      muteBtn.textContent = audio.muted ? 'Unmute' : 'Mute';
    });

    this.appendChild(bar);
  }
}

if (typeof customElements !== 'undefined') {
  if (!customElements.get('sg-embed')) customElements.define('sg-embed', SgEmbedElement);
  if (!customElements.get('sg-audio')) customElements.define('sg-audio', SgAudioElement);
}
