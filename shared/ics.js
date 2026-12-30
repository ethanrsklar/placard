// Reads calendar files (.ics) from Google, Apple, Outlook and school calendar services. Repeating events are written out one
// by one, and every time is converted to the site's own time zone.
import { zoned, localStamp } from './util.js';

const DAY = 864e5, WD = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
// Outlook names time zones its own way.
const ZONES = { 'eastern standard time': 'America/New_York', 'us eastern standard time': 'America/Indiana/Indianapolis', 'central standard time': 'America/Chicago', 'mountain standard time': 'America/Denver', 'us mountain standard time': 'America/Phoenix', 'pacific standard time': 'America/Los_Angeles', 'alaskan standard time': 'America/Anchorage', 'hawaiian standard time': 'Pacific/Honolulu', 'atlantic standard time': 'America/Halifax', 'gmt standard time': 'Europe/London', 'w. europe standard time': 'Europe/Berlin', 'romance standard time': 'Europe/Paris', 'aus eastern standard time': 'Australia/Sydney', 'india standard time': 'Asia/Kolkata', 'tokyo standard time': 'Asia/Tokyo', utc: 'UTC' };
const zone = (z, tz) => { const k = String(z || '').replace(/^"|"$/g, ''); const n = ZONES[k.toLowerCase()] || k.replace(/^\/[^/]+\/[^/]+\//, ''); try { new Intl.DateTimeFormat('en', { timeZone: n }); return n || tz; } catch { return tz; } };
const text = (v) => v.replace(/\\n/gi, '\n').replace(/\\([\\;,])/g, '$1').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').trim();
const utcOf = (s) => Date.parse(s.slice(0, 10) + 'T' + (s.slice(11, 16) || '00:00') + ':00Z'), back = (t) => new Date(t).toISOString().slice(0, 16);

function stamp(v, p, tz) { // { s: 'YYYY-MM-DDTHH:MM' as written, z: its zone, day: no time }
  const m = /^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)?(Z)?)?$/.exec(v.trim()); if (!m) return null;
  return { s: `${m[1]}-${m[2]}-${m[3]}T${m[4] || '00'}:${m[5] || '00'}`, z: m[7] ? 'UTC' : p.TZID ? zone(p.TZID, tz) : tz, day: !m[4] };
}
const local = (s, z, tz) => (z === tz ? s : localStamp(zoned(s, z), tz));
const length = (v) => { const m = /^([+-])?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:\d+S)?)?$/.exec(v.trim()); return m ? ((+m[2] || 0) * 7 + (+m[3] || 0)) * DAY + (+m[4] || 0) * 36e5 + (+m[5] || 0) * 6e4 : 0; };

// The dates a rule lands on, as written in the event's own zone. Stops at `stop`, or after 500.
export function repeat(start, rule, stop) {
  const R = Object.fromEntries(rule.split(';').map((x) => x.split('=').map((y) => y.trim().toUpperCase()))), every = Math.max(1, +R.INTERVAL || 1), count = +R.COUNT || 1e9, out = [], t0 = utcOf(start), clock = start.slice(10);
  if (R.UNTIL) { const u = R.UNTIL; const e = Date.parse(`${u.slice(0, 4)}-${u.slice(4, 6)}-${u.slice(6, 8)}T${u.length > 8 ? `${u.slice(9, 11)}:${u.slice(11, 13)}` : '23:59'}:00Z`) + (u.length > 8 ? DAY / 2 : 0); if (e < stop) stop = e; }
  const by = (R.BYDAY || '').split(',').filter(Boolean).map((x) => { const m = /^([+-]?\d+)?(\w\w)$/.exec(x); return m && { n: +m[1] || 0, d: WD.indexOf(m[2]) }; }).filter((x) => x && x.d >= 0), md = (R.BYMONTHDAY || '').split(',').filter(Boolean).map(Number), mo = (R.BYMONTH || '').split(',').filter(Boolean).map(Number), pos = (R.BYSETPOS || '').split(',').filter(Boolean).map(Number);
  const add = (t) => { if (t >= t0 && t <= stop && out.length < Math.min(count, 500)) out.push(back(t).slice(0, 10) + clock); return t <= stop && out.length < Math.min(count, 500); }, at = (y, m, d) => Date.parse(new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10) + 'T' + clock.slice(1) + ':00Z'), s = new Date(t0);
  const inMonth = (y, m) => { const n = new Date(Date.UTC(y, m + 1, 0)).getUTCDate(); let l = [];
    if (md.length) l = md.map((d) => (d < 0 ? n + 1 + d : d)).filter((d) => d > 0 && d <= n && (!by.length || by.some((b) => b.d === new Date(Date.UTC(y, m, d)).getUTCDay())));
    else if (by.length) for (const b of by) { const days = []; for (let d = 1; d <= n; d++) if (new Date(Date.UTC(y, m, d)).getUTCDay() === b.d) days.push(d); l.push(...(b.n ? [days.at(b.n > 0 ? b.n - 1 : b.n)] : days).filter(Boolean)); }
    else if (s.getUTCDate() <= n) l = [s.getUTCDate()];
    l = [...new Set(l)].sort((a, b) => a - b); return pos.length ? pos.map((p) => l.at(p > 0 ? p - 1 : p)).filter(Boolean).sort((a, b) => a - b) : l; };
  if (R.FREQ === 'DAILY') for (let t = t0, i = 0; t <= stop && i < 5000 && out.length < Math.min(count, 500); t += every * DAY, i++) { const x = new Date(t); if ((!by.length || by.some((b) => b.d === x.getUTCDay())) && (!mo.length || mo.includes(x.getUTCMonth() + 1))) add(t); }
  else if (R.FREQ === 'WEEKLY') { const ws = Math.max(0, WD.indexOf(R.WKST || 'MO')), days = (by.length ? by.map((b) => b.d) : [s.getUTCDay()]).map((d) => (d - ws + 7) % 7).sort((a, b) => a - b), w0 = t0 - ((s.getUTCDay() - ws + 7) % 7) * DAY; for (let i = 0, go = true; go && i < 1200; i++) { const w = w0 + i * every * 7 * DAY; if (w > stop) break; for (const d of days) { const t = w + d * DAY; if (mo.length && !mo.includes(new Date(t).getUTCMonth() + 1)) continue; if (t >= t0 && !add(t)) { go = false; break; } } } }
  else if (R.FREQ === 'MONTHLY') for (let i = 0; i < 600; i++) { const m = s.getUTCMonth() + i * every, y = s.getUTCFullYear() + Math.floor(m / 12), k = m % 12; if (Date.UTC(y, k, 1) > stop || out.length >= Math.min(count, 500)) break; if (mo.length && !mo.includes(k + 1)) continue; for (const d of inMonth(y, k)) add(at(y, k, d)); }
  else if (R.FREQ === 'YEARLY') for (let i = 0; i < 60; i++) { const y = s.getUTCFullYear() + i * every; if (Date.UTC(y, 0, 1) > stop || out.length >= Math.min(count, 500)) break; for (const k of mo.length ? mo.map((x) => x - 1).sort((a, b) => a - b) : [s.getUTCMonth()]) for (const d of inMonth(y, k)) add(at(y, k, d)); }
  return out.length ? out : [start];
}

// Returns { name, events: [{ uid, title, start, end, venue, address, excerpt, cats, href }], cut }. Dates are the site's.
// Events that repeat with no end run for two years. `past` keeps what is over; otherwise only the last 60 days come along.
export function readIcs(file, tz = 'UTC', { now = Date.now(), past = true } = {}) {
  const lines = String(file).replace(/^\ufeff/, '').replace(/\r\n?/g, '\n').replace(/\n[ \t]/g, '').split('\n'); if (!lines.some((x) => /^BEGIN:VCALENDAR/i.test(x))) throw new Error('That is not a calendar file. Choose a file that ends in .ics.');
  const raw = []; let ev = null, name = '', skip = 0;
  for (const line of lines) {
    const m = /^([\w-]+)((?:;[\w-]+=(?:"[^"]*"|[^:;"]*))*):(.*)$/s.exec(line); if (!m) continue; const k = m[1].toUpperCase(), v = m[3], p = Object.fromEntries([...m[2].matchAll(/;([\w-]+)=("[^"]*"|[^;]*)/g)].map((x) => [x[1].toUpperCase(), x[2]]));
    if (k === 'BEGIN') { if (v.toUpperCase() === 'VEVENT') ev = { ex: [], rd: [] }; else if (ev) skip++; continue; }
    if (k === 'END') { if (v.toUpperCase() === 'VEVENT') { if (ev?.a) raw.push(ev); ev = null; skip = 0; } else if (ev && skip) skip--; continue; }
    if (!ev) { if (k === 'X-WR-CALNAME') name = text(v); continue; } if (skip) continue;
    if (k === 'DTSTART') ev.a = stamp(v, p, tz); else if (k === 'DTEND') ev.b = stamp(v, p, tz); else if (k === 'DURATION') ev.len = length(v); else if (k === 'SUMMARY') ev.title = text(v); else if (k === 'LOCATION') ev.where = text(v); else if (k === 'DESCRIPTION') ev.desc = text(v);
    else if (k === 'UID') ev.uid = v.trim(); else if (k === 'RRULE') ev.rule = v; else if (k === 'EXDATE') ev.ex.push(...v.split(',').map((x) => stamp(x, p, tz)).filter(Boolean)); else if (k === 'RDATE') ev.rd.push(...v.split(',').map((x) => stamp(x.split('/')[0], p, tz)).filter(Boolean));
    else if (k === 'RECURRENCE-ID') ev.rid = stamp(v, p, tz); else if (k === 'CATEGORIES') ev.cats = text(v); else if (k === 'STATUS') ev.off = /CANCELLED/i.test(v); else if (k === 'URL') ev.url = v.trim();
  }
  const key = (x) => local(x.s, x.z, tz), moved = new Map(raw.filter((e) => e.rid).map((e) => [e.uid + '#' + key(e.rid), e])), events = []; let cut = false;
  for (const e of raw) {
    if (e.rid) { if (!e.off) events.push(make(e, e.a.s, e.uid + '#' + key(e.rid))); continue; } if (e.off) continue;
    if (!e.rule && !e.rd.length) { events.push(make(e, e.a.s, e.uid)); continue; }
    const gone = new Set(e.ex.map((x) => (x.day ? key(x).slice(0, 10) : key(x)))), days = [...new Set([...(e.rule ? repeat(e.a.s, e.rule, Math.max(now, utcOf(e.a.s)) + 730 * DAY) : [e.a.s]), ...e.rd.map((x) => x.s)])];
    for (const s of days) { const k = local(s, e.a.z, tz); if (gone.has(k) || gone.has(k.slice(0, 10)) || moved.has(e.uid + '#' + k)) continue; events.push(make(e, s, e.uid + '#' + k)); }
  }
  function make(e, s, uid) {
    let len = e.b ? utcOf(e.b.z === e.a.z ? e.b.s : local(e.b.s, e.b.z, e.a.z)) - utcOf(e.a.s) : e.len || 0; if (e.a.day) len = Math.max(0, len - DAY); // The end of an all-day event is the day after its last day.
    const [venue, ...rest] = (e.where || '').split(/\n|, /), whole = /\d/.test(rest.join('')) ? rest.join(', ') : ''; const start = e.a.day ? s : local(s, e.a.z, tz), end = len > 0 ? (e.a.day ? back(utcOf(s) + len) : local(back(utcOf(s) + len), e.a.z, tz)) : '';
    return { uid: uid || '', title: (e.title || 'Untitled event').replace(/\s+/g, ' ').slice(0, 120), start, end, venue: whole ? venue : (e.where || '').replace(/\n/g, ', '), address: whole, excerpt: (e.desc || '').slice(0, 5000), cats: e.cats || '', href: /^https?:\/\//.test(e.url || '') ? e.url : '' };
  }
  let l = events.sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0)); if (!past) { const from = localStamp(now - 60 * DAY, tz); l = l.filter((x) => (x.end || x.start) >= from); }
  if (l.length > 1500) { l = l.slice(-1500); cut = true; } return { name, events: l, cut };
}
