// A scan state message on the server: the words come from status.json, the box
// and icon from messages.json scanStates. See the messages skill in
// ScanGov/skills. Matches _includes/scan-state.html and sgMessages.scanState.
// A state is page content: no live role, no focus. It keeps its status icon
// (redirect, blocked) instead of the severity icon.
//
// Copied to my.scangov.com as src/shared/scanstatealert.mjs (check-sync keeps
// it the same); message.mjs there passes the catalog in as scanState(opts).
//
//   scanStateAlert(catalog, {
//     kind          a status.json type or a scan state kind (failed, redirected...)
//     tone          optional color in place of the kind's own
//     heading       optional heading HTML, already escaped; the icon goes before it
//     headingClass  classes for the heading
//     body          the HTML inside, status.json words already in place. Links
//                   get alert-link, except buttons.
//     id, className
//   })

function escapeAttr(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function scanStateAlert(catalog, { kind = '', tone = '', heading = '', headingClass = '', body = '', id = '', className = '' } = {}) {
  let states = catalog.scanStates;
  let def = states.kinds[kind] || states.kinds.unknown;
  let toneClass = states.tones[tone] || states.tones[def.tone];
  let icon = `<i class="fa-solid ${def.icon}" aria-hidden="true"></i>`;
  // A link on an alert color needs alert-link for its contrast; buttons keep their own.
  let inner = String(body)
    .replace(/<a (?![^>]*\bclass=)/g, '<a class="alert-link" ')
    .replace(/<a ([^>]*?)class="(?![^"]*\b(?:alert-link|btn)\b)/g, '<a $1class="alert-link ');
  let attrs = [
    `class="alert ${toneClass}${className ? ' ' + escapeAttr(className) : ''}"`,
    id ? `id="${escapeAttr(id)}"` : '',
    kind ? `data-kind="${escapeAttr(kind)}"` : ''
  ].filter(Boolean).join(' ');
  let content = heading
    ? `<h2${headingClass ? ` class="${escapeAttr(headingClass)}"` : ''}>${icon} ${heading}</h2>
      ${inner}`
    : `${icon} ${inner}`;
  return `<div ${attrs}>
      ${content}
    </div>`;
}
