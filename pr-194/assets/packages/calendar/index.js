// Isomorphic calendar core for @scangov/calendar (zero DOM, zero dependencies).
// Runs identically in Node (11ty, Architect, static generators) and browsers.
// Includes date formatting, month grids, iCalendar (.ics) parsing/recurrence/export,
// RSS feed generation, and pre-rendered HTML list generation.

const pad = (n, w = 2) => String(n).padStart(w, '0');
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const dayOf = (local) => local.slice(0, 10);
export const monthOf = (local) => local.slice(0, 7);
export const timeOf = (local) => (local.length > 10 ? local.slice(11, 16) : '');

export function monthLabel(month) {
  const [y, m] = month.split('-').map(Number);
  return `${MONTHS[m - 1]} ${y}`;
}

export function dayLabel(day, { year = true } = {}) {
  const [y, m, d] = day.split('-').map(Number);
  const weekday = WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return `${weekday}, ${MONTHS[m - 1]} ${d}${year ? `, ${y}` : ''}`;
}

export function timeLabel(time) {
  if (!time) return '';
  const [h, min] = time.split(':').map(Number);
  if (min === 0 && h === 12) return 'noon';
  if (min === 0 && h === 0) return 'midnight';
  return `${h % 12 || 12}:${pad(min)} ${h < 12 ? 'am' : 'pm'}`;
}

export function whenLabel(event) {
  const start = dayOf(event.start);
  let out = dayLabel(start);
  if (event.allDay) {
    if (event.end && dayOf(event.end) !== start) out += ` to ${dayLabel(dayOf(event.end))}`;
    return out;
  }
  out += `, ${timeLabel(timeOf(event.start))}`;
  if (event.end) {
    out += dayOf(event.end) === start
      ? ` to ${timeLabel(timeOf(event.end))}`
      : ` to ${dayLabel(dayOf(event.end))}, ${timeLabel(timeOf(event.end))}`;
  }
  return out;
}

export function addMonths(month, n) {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`;
}

function addDays(day, n) {
  const [y, m, d] = day.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

export function monthGrid(month, weekStart = 0) {
  const [y, m] = month.split('-').map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const lead = (first - weekStart + 7) % 7;
  const cells = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => `${month}-${pad(i + 1)}`)];
  while (cells.length % 7) cells.push(null);
  const weeks = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

export function utcToLocal(date, timeZone) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).formatToParts(date);
  const p = Object.fromEntries(parts.map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

export function localToUtc(local, timeZone) {
  const asUtc = (s) => Date.parse(`${s.length > 10 ? s : `${s}T00:00`}:00Z`);
  const want = asUtc(local);
  let guess = want;
  for (let i = 0; i < 2; i++) guess += want - asUtc(utcToLocal(new Date(guess), timeZone));
  return new Date(guess);
}

export function today(timeZone) {
  const day = utcToLocal(new Date(), timeZone).slice(0, 10);
  return { day, month: day.slice(0, 7) };
}

export const byStart = (a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0);

// ---- iCalendar (.ics) & RSS ----

const unescapeText = (s) => s.replace(/\\([nN,;\\])/g, (_, c) => (c === 'n' || c === 'N' ? '\n' : c));
const escapeText = (s) => String(s ?? '').replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\r?\n/g, '\\n');

function splitLine(line) {
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') quoted = !quoted;
    else if (c === ':' && !quoted) {
      const [name, ...params] = line.slice(0, i).split(';');
      return { name: name.toUpperCase(), params: params.join(';').toUpperCase(), value: line.slice(i + 1) };
    }
  }
  return null;
}

function parseStamp(value, params, timeZone) {
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/.exec(value.trim());
  if (!m) return null;
  const [, y, mo, d, h, mi, , z] = m;
  if (h === undefined || /VALUE=DATE(?!-)/.test(params)) return { local: `${y}-${mo}-${d}`, allDay: true };
  if (z && timeZone) return { local: utcToLocal(new Date(Date.UTC(+y, +mo - 1, +d, +h, +mi)), timeZone), allDay: false };
  return { local: `${y}-${mo}-${d}T${h}:${mi}`, allDay: false };
}

function finishEvent(cur) {
  const allDay = cur.start.allDay;
  let end = cur.end ? cur.end.local : null;
  if (end && allDay) {
    const [y, m, d] = end.split('-').map(Number);
    const last = new Date(Date.UTC(y, m - 1, d - 1));
    end = `${last.getUTCFullYear()}-${pad(last.getUTCMonth() + 1)}-${pad(last.getUTCDate())}`;
    if (end <= cur.start.local) end = null;
  } else if (end) {
    const nextDay = addDays(dayOf(cur.start.local), 1);
    if (end <= cur.start.local || end === `${nextDay}T00:00`) end = null;
  }
  return {
    uid: cur.uid || '',
    title: cur.title || 'Untitled event',
    start: cur.start.local,
    end,
    allDay,
    category: cur.categories[0] || '',
    location: cur.location || '',
    description: cur.description || '',
    url: cur.url || '',
  };
}

const DAY_CODES = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
const dayNumber = (day) => {
  const [y, m, d] = day.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 86400000);
};

export function expandRepeats(event, rule, { until, timeZone, except = [] } = {}) {
  const r = Object.fromEntries(
    rule.split(';').map((part) => part.split('=')).filter((kv) => kv.length === 2).map(([k, v]) => [k.toUpperCase(), v.toUpperCase()])
  );
  const known = ['FREQ', 'INTERVAL', 'UNTIL', 'COUNT', 'BYDAY', 'BYMONTH', 'BYMONTHDAY', 'BYSETPOS', 'WKST'];
  if (!['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY'].includes(r.FREQ) || Object.keys(r).some((k) => !known.includes(k))) return null;
  const byDay = r.BYDAY ? r.BYDAY.split(',') : null;
  if (byDay && byDay.some((d) => !DAY_CODES.includes(d))) return null;
  const interval = Number(r.INTERVAL) || 1;
  const count = r.COUNT ? Number(r.COUNT) : Infinity;
  const byMonth = r.BYMONTH ? r.BYMONTH.split(',').map(Number) : null;
  const byMonthDay = r.BYMONTHDAY ? r.BYMONTHDAY.split(',').map(Number) : null;
  const setPos = r.BYSETPOS ? Number(r.BYSETPOS) : null;

  const first = dayOf(event.start);
  let last = until || `${new Date().getFullYear() + 1}-12-31`;
  if (r.UNTIL) {
    const stop = parseStamp(r.UNTIL, '', timeZone);
    if (stop && dayOf(stop.local) < last) last = dayOf(stop.local);
  }
  const skip = new Set(except.map((x) => (event.allDay ? dayOf(x) : x)));
  const [fy, fm, fd] = first.split('-').map(Number);
  const firstNumber = dayNumber(first);
  const firstWeekday = new Date(Date.UTC(fy, fm - 1, fd)).getUTCDay();

  const out = [];
  let made = 0;
  for (let day = first; day <= last && made < count; day = addDays(day, 1)) {
    const [y, m, d] = day.split('-').map(Number);
    const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
    const inByDay = !byDay || byDay.includes(DAY_CODES[weekday]);
    const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const nth = setPos === null ? true : setPos > 0 ? Math.ceil(d / 7) === setPos : Math.ceil((daysInMonth - d + 1) / 7) === -setPos;
    const dayInMonth = byMonthDay ? byMonthDay.includes(d) : byDay ? inByDay && nth : d === fd;
    let hit = false;
    if (r.FREQ === 'DAILY') hit = (dayNumber(day) - firstNumber) % interval === 0 && inByDay;
    else if (r.FREQ === 'WEEKLY') hit = Math.floor((dayNumber(day) - firstNumber + firstWeekday) / 7) % interval === 0 && (byDay ? inByDay : weekday === firstWeekday);
    else if (r.FREQ === 'MONTHLY') hit = ((y - fy) * 12 + (m - fm)) % interval === 0 && dayInMonth;
    else hit = (y - fy) % interval === 0 && (byMonth ? byMonth.includes(m) : m === fm) && dayInMonth;
    if (!hit) continue;
    made++;
    if (!skip.has(event.allDay ? day : `${day}T${timeOf(event.start)}`)) out.push(day);
  }
  return out;
}

export function parseIcs(text, { timeZone, repeatUntil } = {}) {
  const lines = String(text ?? '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').replace(/\n[ \t]/g, '').split('\n');
  const events = [];
  const skipped = { noStart: 0, repeats: 0 };
  const horizon = repeatUntil || `${new Date().getFullYear() + 1}-12-31`;
  let repeated = 0;
  let cur = null;
  let depth = 0;
  for (const raw of lines) {
    const line = splitLine(raw);
    if (!line) continue;
    const { name, params, value } = line;
    if (name === 'BEGIN') {
      if (value.trim().toUpperCase() === 'VEVENT') cur = { categories: [] };
      else if (cur) depth++;
      continue;
    }
    if (name === 'END') {
      if (value.trim().toUpperCase() === 'VEVENT' && cur) {
        if (!cur.start) skipped.noStart++;
        else {
          const event = finishEvent(cur);
          const dates = cur.rule ? expandRepeats(event, cur.rule, { until: horizon, timeZone, except: cur.except }) : null;
          if (cur.rule && !dates) {
            skipped.repeats++;
            events.push({ ...event, repeats: true });
          } else if (dates) {
            repeated += dates.length;
            for (const day of dates) {
              events.push({
                ...event,
                uid: `${event.uid}-${day}`,
                start: event.allDay ? day : `${day}T${timeOf(event.start)}`,
                end: event.end && !event.allDay && dayOf(event.end) === dayOf(event.start) ? `${day}T${timeOf(event.end)}` : null,
              });
            }
          } else {
            events.push(event);
          }
        }
        cur = null;
      } else if (depth) depth--;
      continue;
    }
    if (!cur || depth) continue;
    if (name === 'DTSTART' || name === 'DTEND') {
      const st = parseStamp(value, params, timeZone);
      if (st) cur[name === 'DTSTART' ? 'start' : 'end'] = st;
    } else if (name === 'SUMMARY') cur.title = unescapeText(value).trim();
    else if (name === 'DESCRIPTION') cur.description = unescapeText(value).trim();
    else if (name === 'LOCATION') cur.location = unescapeText(value).trim();
    else if (name === 'UID') cur.uid = value.trim();
    else if (name === 'URL') cur.url = value.trim();
    else if (name === 'CATEGORIES') cur.categories.push(...value.split(',').map((c) => unescapeText(c).trim()).filter(Boolean));
    else if (name === 'RRULE') cur.rule = value.trim();
    else if (name === 'EXDATE') {
      cur.except ??= [];
      for (const v of value.split(',')) {
        const st = parseStamp(v, params, timeZone);
        if (st) cur.except.push(st.local);
      }
    }
  }
  return { events: events.sort(byStart), skipped, repeated };
}

const fold = (line) => {
  const out = [];
  let rest = line;
  while (rest.length > 74) {
    out.push(rest.slice(0, 74));
    rest = ` ${rest.slice(74)}`;
  }
  out.push(rest);
  return out.join('\r\n');
};
const stampUtc = (d) => `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;
const compactDay = (day) => day.replaceAll('-', '');

export function writeIcs(events, { name = 'Calendar', timeZone = 'UTC', domain = 'calendar.invalid', now = new Date(), url } = {}) {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ScanGov//sg-calendar//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', `X-WR-CALNAME:${escapeText(name)}`];
  for (const e of events || []) {
    lines.push('BEGIN:VEVENT', `UID:${e.id ?? e.uid}@${domain}`, `DTSTAMP:${stampUtc(now)}`);
    if (e.allDay) {
      lines.push(`DTSTART;VALUE=DATE:${compactDay(dayOf(e.start))}`, `DTEND;VALUE=DATE:${compactDay(addDays(dayOf(e.end || e.start), 1))}`);
    } else {
      lines.push(`DTSTART:${stampUtc(localToUtc(e.start, timeZone))}`);
      if (e.end) lines.push(`DTEND:${stampUtc(localToUtc(e.end, timeZone))}`);
    }
    lines.push(`SUMMARY:${escapeText(e.title)}`);
    const body = [e.description, ...(e.links || []).map((l) => `${l.text}: ${l.href}`)].filter(Boolean).join('\n');
    if (body) lines.push(`DESCRIPTION:${escapeText(body)}`);
    if (e.location) lines.push(`LOCATION:${escapeText(e.location)}`);
    if (e.category) lines.push(`CATEGORIES:${escapeText(e.category)}`);
    const link = url ? url(e) : e.url;
    if (link) lines.push(`URL:${link}`);
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return `${lines.map(fold).join('\r\n')}\r\n`;
}

export function writeRss(events, { title = 'Calendar', link = '', self = '', timeZone = 'UTC', url, limit = 50 } = {}) {
  const items = [...(events || [])].sort(byStart).reverse().slice(0, limit).map((e) => {
    const href = url ? url(e) : e.url || link;
    const body = [whenLabel(e), e.location, e.description].filter(Boolean).join('. ');
    return `    <item>
      <title>${esc(e.title)}</title>
      <description>${esc(body)}</description>
      <pubDate>${localToUtc(e.start, timeZone).toUTCString()}</pubDate>
      <link>${esc(href)}</link>
      <guid isPermaLink="false">${esc(`event-${e.id ?? e.uid}`)}</guid>
    </item>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss xmlns:atom="http://www.w3.org/2005/Atom" version="2.0">
  <channel>
    <title>${esc(title)}</title>
    <link>${esc(link)}</link>
    <description>${esc(title)}</description>
    <language>en</language>${self ? `\n    <atom:link href="${esc(self)}" rel="self" type="application/rss+xml" />` : ''}
${items.join('\n')}
  </channel>
</rss>
`;
}

// ---- Pre-rendered HTML ----

/**
 * Render the pre-rendered month-grouped event list HTML consumed by <sg-calendar>.
 */
export function renderList(events, { headingLevel = 2, order = 'newest', categories = {}, idPrefix = 'event' } = {}) {
  const h = Math.min(Math.max(headingLevel, 1), 5);
  const sorted = [...(events || [])].sort(byStart);
  if (order === 'newest') sorted.reverse();
  const months = new Map();
  for (const e of sorted) {
    const m = monthOf(e.start);
    if (!months.has(m)) months.set(m, []);
    months.get(m).push(e);
  }
  let out = '';
  for (const [month, list] of months) {
    out += `<section class="sg-cal-month" data-month="${month}">\n<h${h}>${monthLabel(month)}</h${h}>\n<ul class="sg-cal-events">\n`;
    for (const e of list) {
      const cat = e.category ? ` data-category="${esc(e.category)}"` : '';
      const lastDay = e.end && dayOf(e.end) !== dayOf(e.start) ? ` data-end="${esc(dayOf(e.end))}"` : '';
      out += `<li class="sg-cal-event" id="${esc(idPrefix)}-${esc(e.id ?? e.uid)}"${cat}${lastDay}>\n`;
      out += `<h${h + 1} class="sg-cal-title">${esc(e.title)}</h${h + 1}>\n`;
      out += `<p class="sg-cal-when"><time datetime="${esc(e.start)}">${esc(whenLabel(e))}</time></p>\n`;
      if (e.location) out += `<p class="sg-cal-where">${esc(e.location)}</p>\n`;
      if (e.category) out += `<p class="sg-cal-category">${esc(categories[e.category] || e.category)}</p>\n`;
      if (e.description) out += `<p class="sg-cal-description">${esc(e.description).replace(/\n/g, '<br>')}</p>\n`;
      if (e.links?.length) {
        out += `<ul class="sg-cal-links">${e.links.map((l) => `<li><a href="${esc(l.href)}">${esc(l.text)}</a></li>`).join('')}</ul>\n`;
      }
      out += `</li>\n`;
    }
    out += `</ul>\n</section>\n`;
  }
  return out;
}

/**
 * Convenience server/build helper returning the full <sg-calendar> wrapper
 * around the pre-rendered list so the page works with or without JavaScript.
 */
export function renderCalendar(events, options = {}) {
  const attrs = [];
  if (options.view) attrs.push(`view="${esc(options.view)}"`);
  if (options.timeZone) attrs.push(`time-zone="${esc(options.timeZone)}"`);
  if (options.remember === false) attrs.push('remember="off"');
  const open = attrs.length ? `<sg-calendar ${attrs.join(' ')}>` : '<sg-calendar>';
  return `${open}\n${renderList(events, options)}</sg-calendar>`;
}
