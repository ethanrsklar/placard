import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readIcs, repeat } from '../shared/ics.js';
import { icsFile } from '../shared/collections.js';
import { toRows, toText, change, GROUP } from '../shared/rows.js';
import { cleanDoc, makeCtx, renderPage } from '../shared/render.js';
import { buildStatic } from '../shared/static.js';

const TZ = 'America/New_York', wrap = (...l) => ['BEGIN:VCALENDAR', 'X-WR-CALNAME:Athletics', ...l, 'END:VCALENDAR'].join('\r\n'), ev = (...l) => ['BEGIN:VEVENT', ...l, 'END:VEVENT'];

test('calendar files: time zones, repeats, exceptions, moved and cancelled events', () => {
  const o = readIcs(wrap('BEGIN:VTIMEZONE', 'TZID:Eastern Standard Time', 'BEGIN:STANDARD', 'DTSTART:16010101T020000', 'RRULE:FREQ=YEARLY;BYDAY=1SU;BYMONTH=11', 'END:STANDARD', 'END:VTIMEZONE',
    ...ev('UID:a', 'DTSTART;TZID="Eastern Standard Time":20270106T173000', 'DTEND;TZID="Eastern Standard Time":20270106T190000', 'RRULE:FREQ=MONTHLY;BYDAY=1WE,3WE;UNTIL=20270401T000000Z', 'EXDATE;TZID="Eastern Standard Time":20270120T173000', 'SUMMARY:Council\\, open', 'LOCATION:MBIT\\, 2740 York Rd', 'DESCRIPTION:One\\nli', ' ne two', 'BEGIN:VALARM', 'DESCRIPTION:Reminder', 'END:VALARM'),
    ...ev('UID:a', 'RECURRENCE-ID:20270203T223000Z', 'DTSTART:20270204T230000Z', 'SUMMARY:Moved'), ...ev('UID:b', 'DTSTART;VALUE=DATE:20261224', 'DTEND;VALUE=DATE:20270102', 'SUMMARY:Holiday'), ...ev('UID:c', 'STATUS:CANCELLED', 'DTSTART:20270101T100000Z', 'SUMMARY:Off')), TZ);
  assert.equal(o.name, 'Athletics'); assert.deepEqual(o.events.map((e) => [e.title, e.start, e.end]), [['Holiday', '2026-12-24T00:00', '2027-01-01T00:00'], ['Council, open', '2027-01-06T17:30', '2027-01-06T19:00'], ['Moved', '2027-02-04T18:00', ''], ['Council, open', '2027-02-17T17:30', '2027-02-17T19:00'], ['Council, open', '2027-03-03T17:30', '2027-03-03T19:00'], ['Council, open', '2027-03-17T17:30', '2027-03-17T19:00']]);
  assert.equal(o.events[1].venue, 'MBIT'); assert.equal(o.events[1].address, '2740 York Rd'); assert.equal(o.events[1].excerpt, 'One\nline two'); assert.equal(new Set(o.events.map((e) => e.uid)).size, 6);
  assert.throws(() => readIcs('<html>', TZ), /not a calendar file/);
});
test('repeat rules', () => {
  const far = Date.parse('2030-01-01');
  assert.deepEqual(repeat('2027-03-01T18:00', 'FREQ=WEEKLY;BYDAY=MO,WE;COUNT=3', far), ['2027-03-01T18:00', '2027-03-03T18:00', '2027-03-08T18:00']);
  assert.deepEqual(repeat('2026-12-31T08:00', 'FREQ=MONTHLY;COUNT=3', far).map((x) => x.slice(0, 10)), ['2026-12-31', '2027-01-31', '2027-03-31']);
  assert.deepEqual(repeat('2027-01-29T08:00', 'FREQ=MONTHLY;BYDAY=-1FR;COUNT=2', far).map((x) => x.slice(0, 10)), ['2027-01-29', '2027-02-26']);
  assert.ok(repeat('2027-01-01T08:00', 'FREQ=DAILY', Date.parse('2099-01-01')).length <= 500);
});
const doc = cleanDoc({ title: 'S', tz: TZ, pages: [{ id: 'home', title: 'Home', sections: [{ type: 'calendar', source: 'all' }] }, { id: 'cala', title: 'School', slug: 'school', coll: 'events', color: '#a3195b', sections: [{ type: 'calendar' }] }, { id: 'calb', title: 'Sports', slug: 'sports', coll: 'events', sections: [{ type: 'calendar' }] },
  ...[['cala', 'Board meeting with a name long enough that the line has to fold somewhere', '2027-01-06T17:30', '2027-01-06T19:00'], ['calb', 'Game', '2027-01-07T00:00', '']].map(([parent, title, start, end]) => ({ kind: 'item', parent, title, status: 'live', date: '2026-01-01', data: { start, end } }))] });
test('what is exported can be imported again', () => {
  const l = doc.pages.filter((p) => p.kind === 'item'), f = icsFile({ doc }, l, 'All'); assert.ok(f.split('\r\n').every((x) => Buffer.byteLength(x) <= 75), 'lines are at most 75 bytes');
  assert.deepEqual(readIcs(f, TZ).events.map((e) => [e.title, e.start, e.end]), l.map((p) => [p.title, p.data.start, p.data.end]));
});
test('calendars can be shown together, and each can be subscribed to', () => {
  const h = renderPage(makeCtx({ doc, page: doc.pages[0], isStatic: true }), {}); assert.match(h, /--cc:#a3195b/); assert.match(h, /School/); assert.match(h, /Sports/); assert.equal((h.match(/class="cr"/g) || []).length, 2);
  const s = buildStatic({ doc, media: {}, siteId: 'x' }); assert.match(s.text['school/calendar.ics'], /Board meeting/); assert.doesNotMatch(s.text['school/calendar.ics'], /Game/); assert.match(s.text['school/index.html'], /data-sub/);
});
test('tables, people, menus and charts survive being edited as rows', () => {
  let r = toRows('table', 'A | B\n1 | 2'); [r] = change('table', r, 'end'); assert.deepEqual(toRows('table', toText('table', r)), [['A', 'B'], ['1', '2'], ['', '']]);
  [r] = change('table', r, 'fill', 1, 1, 'x\ty\tz\nq'); assert.deepEqual(r[1], ['1', 'x', 'y', 'z']); assert.equal(r[0].length, 4); assert.equal(change('table', r, 'del', 0)[0].length, 3, 'the header row stays');
  let p = toRows('people', 'Jordan | Principal | Office | 555 | j@example.org'); [p] = change('people', p, 'end'); assert.equal(toRows('people', toText('people', p)).length, 2); [p] = change('people', [p[0]], 'del', 0); assert.deepEqual(toRows('people', toText('people', p)), [Array(6).fill('')]);
  let m = toRows('menu', '# Mon\nTacos | $3 | Milk'); [m] = change('menu', m, 'group'); assert.equal(m[2][0], GROUP); assert.equal(toRows('menu', toText('menu', m)).length, 4); assert.equal(toText('chart', toRows('chart', 'Fall, winter, 1200')), 'Fall, winter, 1200');
});
test('a staff list with nobody in it yet shows nobody, and blank rows are never published', () => {
  const d = cleanDoc({ title: 'S', pages: [{ title: 'Home', sections: [{ type: 'directory', rows: toText('people', [Array(6).fill('')]) }, { type: 'table', rows: 'A\tB\n1\t2\n\t' }] }] }), h = renderPage(makeCtx({ doc: d, page: d.pages[0] }), {});
  assert.doesNotMatch(h, /Job title/); assert.equal((h.match(/<tr>/g) || []).length, 2); assert.doesNotMatch(h, /ps-adds|data-grid|data-e=/);
  const e = renderPage(makeCtx({ doc: d, page: d.pages[0], edit: true }), {}); assert.match(e, /data-e="rows@2\.0"/); assert.match(e, /Add a row/);
});
test('the page and the editor fit the header the same way', () => {
  const part = (f) => /\/\* fit:[\s\S]*?\/\* \/fit \*\//.exec(readFileSync(new URL(`../runtime/${f}`, import.meta.url), 'utf8'))[0]; assert.equal(part('site.js'), part('preview.js'));
});
test('menu styles reach the page', () => {
  const d = cleanDoc({ title: 'S', header: { menuLook: 'drawer', menuTone: 'inverse', menuAlign: 'right', burgerBox: 'line', menuFx: 'circle' }, pages: [{ title: 'Home', sections: [] }] }), h = renderPage(makeCtx({ doc: d, page: d.pages[0] }), {});
  assert.match(h, /class="hd [^"]*\bmr ml-drawer mi mtone/); assert.match(h, /--m-bg:#/); assert.match(h, /mbx mbx-line/); assert.doesNotMatch(h, /mf-circle/);
});
