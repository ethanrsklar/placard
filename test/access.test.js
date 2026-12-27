// The publish gate: what it catches, what it lets through, and that nobody can walk around it.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { gate, auditDoc, FIX } from '../shared/audit.js';
import { cleanDoc, makeCtx, renderPage } from '../shared/render.js';
import { newSection } from '../shared/sections.js';
import { TEMPLATES, fromTemplate } from '../shared/templates.js';
import { PALETTES, scheme } from '../shared/theme.js';
import { zip, source } from '../web/zip.js';
import { openBundle, readZip } from '../shared/bundle.js';
import { ready } from './ready.js';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pl-access-'));
Object.assign(process.env, { DATA_DIR: dir, BASE_URL: 'http://app.test', SITES_DOMAIN: 'sites.test' });
const { server } = await import('../server/index.js');
let l, base; before(() => new Promise((r) => { l = server.listen(0, '127.0.0.1', () => { base = l.address().port; r(); }); })); after(() => { l.close(); fs.rmSync(dir, { recursive: true, force: true }); });

const site = (sections, more = {}) => cleanDoc({ title: 'Oak Hill', a11y: { email: 'access@oak.test' }, pages: [{ id: 'home1', title: 'Home', sections }], ...more });
const free = (...blocks) => ({ type: 'free', blocks: blocks.map((b, i) => ({ x: 0, y: i * 4, w: 24, h: 3, ...b })) });
const rules = (d, media = {}) => auditDoc(d, media).errors.map((x) => x.rule), keys = (d, media = {}) => auditDoc(d, media).review.map((x) => x.key.split(':')[0].split('-')[0]);
const lum = (h) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

test('any colors at all come out readable', () => {
  const hex = () => '#' + Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, '0'), check = (s, at) => { const v = Object.fromEntries([...String(s).matchAll(/(--[\w-]+):(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2]])); for (const [k, on, min] of [['--fg', '--bg', 4.5], ['--link', '--bg', 4.5], ['--muted', '--bg', 4.5], ['--on-accent', '--accent', 4.5], ['--ctl', '--bg', 3]]) assert.ok(ratio(v[k], v[on]) >= min, `${at}: ${k} on ${on} is ${ratio(v[k], v[on]).toFixed(2)}`); };
  for (const p of PALETTES) check(scheme(p.bg, p.fg, p.accent, p.tint, p.accent2), p.name);
  for (let i = 0; i < 3000; i++) { const c = [hex(), hex(), hex(), hex(), hex()]; check(scheme(...c), c.join(' ')); }
});
test('every template needs only a contact and a keyboard check', () => {
  for (const t of TEMPLATES) { const g = gate(t.doc, {}); assert.deepEqual(g.errors.map((x) => x.rule).filter((r) => r !== 'contact'), [], t.id); assert.ok(g.review.length <= 2, `${t.id}: ${g.review.map((x) => x.key)}`); assert.equal(gate(ready(t.doc), {}).ok, true, t.id); }
});
test('a new site carries its own name, not the one from the template', () => {
  for (const t of TEMPLATES.filter((x) => x.id !== 'blank')) { const d = cleanDoc(fromTemplate(t, 'Pat "P" O\u2019Neil $& \\ School')); assert.equal(d.title, 'Pat "P" O\u2019Neil $& \\ School'); assert.ok(!JSON.stringify(d).includes(t.doc.title), t.id); }
});
test('the statement page cannot be removed, renamed away or left unlinked', () => {
  const d = cleanDoc({ title: 'X', pages: [{ title: 'Home' }] }), p = d.pages.find((x) => x.sys === 'a11y'); assert.equal(p.slug, 'accessibility');
  const e = cleanDoc({ ...d, home: 'a11y', pages: d.pages.filter((x) => x.sys !== 'a11y') }); assert.ok(e.pages.some((x) => x.sys === 'a11y')); assert.notEqual(e.home, 'a11y');
  for (const x of d.pages) assert.match(renderPage(makeCtx({ doc: d, page: x })), /<footer[\s\S]*href="[^"]*accessibility"[^>]*>Accessibility</);
  const h = renderPage(makeCtx({ doc: cleanDoc({ ...d, a11y: { contact: 'Pat <Lee>', email: 'pat@x.org', phone: '555-0100', us: true } }), page: p })); assert.match(h, /Pat &lt;Lee&gt;/); assert.match(h, /mailto:pat@x\.org/); assert.doesNotMatch(h, /fully compliant|guarantee/i);
});
test('pictures need a real description or a decision', () => {
  const m = (alt) => ({ aaaaaaaaaaaaaaaa: { id: 'aaaaaaaaaaaaaaaa', kind: 'image', name: 'x.jpg', alt, w: 800, h: 600, widths: [480], ext: 'jpg' } }), d = site([free({ kind: 'image', media: 'aaaaaaaaaaaaaaaa' })]);
  assert.ok(rules(d, m('')).includes('alt')); assert.ok(rules(d, m('IMG_2044.jpg')).some((r) => /^alt/.test(r))); assert.ok(!rules(d, m('A crossing guard waves')).some((r) => /^alt/.test(r))); assert.ok(keys(d, m('A crossing guard waves')).includes('alts'), 'someone reads the words');
  const deco = cleanDoc({ ...d, a11y: { ...d.a11y, deco: ['aaaaaaaaaaaaaaaa'] } }); assert.ok(!rules(deco, m('')).some((r) => /^alt/.test(r))); assert.match(renderPage(makeCtx({ doc: deco, page: deco.pages[0], media: m('old words') })), /alt=""/);
});
test('links have to say where they go', () => {
  for (const w of ['Click here', 'Read more', 'here', 'https://x.org/a/b']) assert.ok(auditDoc(site([free({ kind: 'button', btn: w, href: 'https://x.org' })]), {}).errors.length > 0, w);
  assert.equal(auditDoc(site([free({ kind: 'button', btn: 'See the lunch menu', href: 'https://x.org' })]), {}).errors.length, 0);
  assert.ok(auditDoc(site([free({ kind: 'text', body: '<p>For the form, <a href="https://x.org">click here</a>.</p>' })]), {}).errors.length > 0);
});
test('a sign-off covers only the thing that was signed', () => {
  const d = site([free({ kind: 'text', body: '<p><a href="https://x.org/handbook.pdf">Student handbook (PDF)</a></p>' })]); const s = ready(d); assert.equal(gate(s, {}).ok, true);
  const t = structuredClone(s); t.pages[0].sections[0].blocks[0].body = '<p><a href="https://x.org/other.pdf">Student handbook (PDF)</a></p>'; const g = gate(cleanDoc(t), {}); assert.equal(g.ok, false); assert.ok(g.review.length >= 1, 'a new file needs a new signature');
  const c = gate(cleanDoc({ ...s, css: 'p{color:#eee}' }), {}); assert.equal(c.ok, false, 'custom CSS has to be looked at');
});
test('every one-press fix clears what it fixes', () => {
  const words = { kind: 'text', body: '<p>Two</p>', x: 2, y: 1, w: 12, h: 4 };
  for (const [rule, under] of [['crowd', { kind: 'heading', words: 'One', x: 0, y: 0, w: 12, h: 4 }], ['overlap', { kind: 'image', media: 'demo:campus', x: 0, y: 0, w: 14, h: 8 }]]) {
    const d = site([{ type: 'free', blocks: [under, words] }]), x = auditDoc(d, {}).errors.find((e) => e.rule === rule); assert.ok(x, rule); FIX[rule].run(d, x); assert.deepEqual(auditDoc(cleanDoc(d), {}).errors.map((e) => e.rule), [], rule);
  }
});
test('headings always run in order, with one main heading', () => {
  const kinds = ['cta', 'text', 'faq', 'stats', 'directory', 'documents', 'table', 'quicklinks', 'steps'];
  for (const first of kinds) { const d = site([newSection(first), newSection('faq'), newSection('directory')]), h = renderPage(makeCtx({ doc: d, page: d.pages[0] })), l = [...h.matchAll(/<h([1-6])\b/g)].map((m) => +m[1]); assert.equal(l.filter((n) => n === 1).length, 1, first); l.reduce((a, b) => { assert.ok(b <= a + 1, `${first}: h${a} then h${b}`); return b; }, 0); }
});
test('pasted directories, documents and tables become real tables and lists', () => {
  const d = site([newSection('directory', { rows: 'Name | Role | Department | Email\nAda Park | Teacher | Science | ada@x.org\n<b>Lee</b> | Aide | Art | lee@x.org' }), newSection('table', { rows: 'Period\tStart\n1\t8:00', caption: 'Bells' })]), h = renderPage(makeCtx({ doc: d, page: d.pages[0] }));
  assert.match(h, /Ada Park/); assert.doesNotMatch(h, /<h1[^>]*>Ada/, 'a person is not the title of the page'); assert.match(h, /mailto:ada@x\.org/); assert.doesNotMatch(h, /<b>Lee/); assert.match(h, /<caption[^>]*>Bells/); assert.match(h, /<th scope="col"[^>]*>Period/);
});

const send = (method, url, { body, cookie = '', type = 'application/json' } = {}) => new Promise((ok, no) => { const b = body == null ? null : Buffer.isBuffer(body) ? body : Buffer.from(JSON.stringify(body)); const r = http.request({ port: base, method, path: url, headers: { host: 'app.test', cookie, 'x-placard': '1', ...(b ? { 'content-type': type, 'content-length': b.length } : {}) } }, (x) => { const c = []; x.on('data', (y) => c.push(y)); x.on('end', () => { const buf = Buffer.concat(c); let json; try { json = JSON.parse(buf); } catch {} ok({ status: x.statusCode, buf, json, cookie: x.headers['set-cookie']?.[0]?.split(';')[0] }); }); }); r.on('error', no); r.end(b); });
test('the server refuses to publish what the gate would refuse, whoever asks', async () => {
  const { cookie } = await send('POST', '/api/signup', { body: { email: 'a@x.co', password: 'longenough1' } }), S = (m, u, body) => send(m, '/api' + u, { cookie, body });
  const { site: s } = (await S('POST', '/sites', { name: 'Oak Hill', template: 'ironwork' })).json, no = await S('POST', `/sites/${s.id}/publish`); assert.equal(no.status, 422); assert.ok(no.json.access.errors.length && no.json.access.review.length); assert.equal((await S('GET', '/sites')).json.sites[0].published, false);
  const held = await readZip(source(new Blob([(await S('GET', `/sites/${s.id}/export`)).buf]))); assert.ok(![...held.keys()].some((k) => k.endsWith('index.html')), 'the zip has no finished pages yet'); assert.ok([...held.keys()].some((k) => k.includes('placard-site.json')), 'but the draft is there');
  await S('PUT', `/sites/${s.id}/draft`, { rev: s.rev, doc: ready(s.doc) }); assert.equal((await S('POST', `/sites/${s.id}/publish`)).status, 200);
  const full = await readZip(source(new Blob([(await S('GET', `/sites/${s.id}/export`)).buf]))); assert.ok([...full.keys()].some((k) => k.endsWith('accessibility/index.html')));
});
test('a Proofsheet zip opens as a Placard site', async () => {
  const b = await openBundle(source(await zip({ 'proofsheet-site.json': JSON.stringify({ proofsheet: 1, name: 'Old portfolio', from: 'x', siteId: 'x', domain: '', doc: { title: 'Old portfolio', head: '<script>x</script>', pages: [{ title: 'Home', sections: [{ type: 'hero', heading: 'Hi' }] }] }, media: [], locked: [] }) })));
  assert.equal(b.name, 'Old portfolio'); const d = cleanDoc(b.doc); assert.ok(d.pages.some((p) => p.sys === 'a11y')); assert.ok(!JSON.stringify(d).includes('<script>'));
});
