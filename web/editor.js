// The site workspace: a sliding sidebar, the live page, and a floating editor for the selected section.
import { html, useState, useEffect, useRef, useMemo } from '../vendor/preact.js';
import { Icon, IconBtn, Modal, Sortable, Menu, A, move, ask, fail, go, toast, put, copy } from './ui.js';
import { Fields, Items } from './fields.js';
import { PagePassword } from './passwords.js';
import { lockOf } from '../shared/locks.js';
import { parts, show, resetFrame, FRAME, Thumb } from './preview.js';
import { Live } from './live.js';
import { AccessPanel, countOf } from './accesspanel.js';
import { Mark, Pic } from './sign.js';
import { Tour, takeTour } from './tour.js';
import { saveZip } from './open.js';
import { placePage, pageRows } from '../shared/pages-order.js';
import { toRows, toText, change } from '../shared/rows.js';
import { ItemsPanel, ItemSettings, addCollection, calendarPage, newCollection, newItem, START } from './items.js';
import { CalendarPanel, NewsPanel } from './calendar.js';
import { COLLECTIONS, GROUPS } from '../shared/collections.js';
import { LOCAL } from './env.js';
import { SECTIONS, STYLE_FIELDS, newSection } from '../shared/sections.js';
import { BLOCK, SIMPLE, NESTS, newBlock, wrap, unwrap, split, canSplit, toGrid, READY, addBlocks, copyBlocks, copySection, run, runOn, tabletOn } from '../shared/grid.js';
import { HEADER_FIELDS, FOOTER_FIELDS, SOCIAL, copyright } from '../shared/render.js';
import { THEME_FIELDS, PALETTES, FONT_PAIRS, scheme, readableOn } from '../shared/theme.js';
import { fontStack, fontById } from '../shared/fonts.js';
import { cleanRich } from '../shared/sanitize.js';
import { allSections, setPath, slugify, uid } from '../shared/util.js';
import { stackOrder } from '../shared/blocks.js';

let clip = []; // Copied blocks. They can be pasted into any page or site until the tab closes.

/* ---------- preview ---------- */
let nextCell = null; // The table cell to go on typing in after a row or column changed.
function Canvas({ S, device, edit, add, onEvent, covered, blocks, ids, menu }) {
  const box = useRef(), frame = useRef(); const [dim, setDim] = useState({ w: 0, h: 0 }); const ready = useRef(false); const live = useRef(); live.current = { S, edit, add, onEvent };
  const send = () => { const cell = nextCell && S.doc !== nextCell.old ? nextCell : null; if (ready.current && frame.current) show(frame.current, { ps: 1, type: 'render', selected: edit ? S.sel : null, blocks: edit ? blocks : [], browse: !edit, covered, ids, menu, cell: cell && { id: cell.id, key: cell.key, r: cell.r, c: cell.c }, scroll: S.scroll.current, ...parts(S.doc, S.pageId, S.media, S.siteId, true) }); S.scroll.current = null; if (cell) nextCell = null; };
  useEffect(send, [S.doc, S.pageId, S.media, S.sel, edit, covered, blocks, ids, menu]);
  useEffect(() => { const ro = new ResizeObserver(([e]) => setDim({ w: e.contentRect.width, h: e.contentRect.height })); ro.observe(box.current); return () => ro.disconnect(); }, []);
  useEffect(() => { const p = (e) => frame.current?.contentWindow?.postMessage({ ps: 1, type: 'play', id: e.detail }, '*'); addEventListener('ps-play', p); return () => removeEventListener('ps-play', p); }, []);
  useEffect(() => {
    const on = async (e) => {
      if (e.source !== frame.current?.contentWindow || !e.data?.ps) return;
      const { S, add, onEvent } = live.current, m = e.data;
      if (m.type === 'ready') { ready.current = true; resetFrame(frame.current); return S.resend.current(); }
      if (['select', 'header', 'footer', 'enter', 'bar', 'copy'].includes(m.type)) onEvent(m);
      // What moves in the tablet view goes into the section's tablet layout, which it gets the first time.
      if (m.type === 'blocks') S.update((d) => { const s = S.findSection(d, m.id); if (!s) return; if (m.phone) s.phone = 'custom'; if (m.tablet) tabletOn(s); else if (m.top) s.vpos = 'start'; for (const b of s.blocks) { const p = m.pos[b.id]; if (p) Object.assign(b, m.phone ? { mx: p.x, my: p.y, mw: p.w, mh: p.h } : m.tablet ? { tx: p.x, ty: p.y, tw: p.w, th: p.h } : p); } }, '', m.quiet);
      if (m.type === 'blockset' && ['size', 'align', 'va'].includes(m.key)) S.update((d) => { const b = S.findSection(d, m.id)?.blocks?.find((x) => x.id === m.block); const ok = { align: ['left', 'center', 'right'], size: ['s', 'm', 'l', 'xl', 'xxl'], va: ['top', 'mid', 'end'] }[m.key]; if (b && (m.key === 'va' ? !['shape', 'line', 'image'].includes(b.kind) : ['heading', 'quote'].includes(b.kind)) && ok.includes(m.value)) b[m.key] = m.value; });
      if (m.type === 'rows') S.update((d) => { const s = S.findSection(d, m.id); if (!s) return; const n = Math.max(1, Math.min(120, m.rows)); if (m.tablet) tabletOn(s).trows = n; else s.rows = n; });
      if (m.type === 'mrows') S.update((d) => { const s = S.findSection(d, m.id); if (s) s.mrows = Math.max(0, Math.min(120, Math.round(+m.rows) || 0)); });
      if (m.type === 'blockcmd') onEvent(m);
      if (m.type === 'page') S.openPage(m.id);
      if (m.type === 'key') m.key === 's' ? S.save(true) : m.key === 'y' || m.shift ? S.redo() : S.undo();
      if (m.type === 'done') S.resend.current();
      if (m.type === 'askLink') { const u = await ask({ title: 'Add a link', label: 'Address', hint: 'A web address, email address or page name on this site. Leave it empty to remove the link.', ok: 'Save link' }); if (u != null) { const p = live.current.S.doc.pages.find((p) => p.kind === 'page' && (slugify(p.title) === slugify(u) || p.slug === u.replace(/^\//, ''))); const v = p ? 'page:' + p.id : /^[^\s/:]+@[^\s/]+\.\w+$/.test(u) ? 'mailto:' + u : u && !/^([a-z]+:|#|\/)/i.test(u) ? 'https://' + u : u; frame.current.focus(); frame.current.contentWindow.postMessage({ ps: 1, type: 'link', url: v }, '*'); } }
      if (m.type === 'text' && /@/.test(m.key)) { const [key, at] = m.key.split('@'), [r, c] = at.split('.').map(Number); return S.update((d) => { const s = S.findSection(d, m.id), kind = s && gridKind(s, key); if (kind) s[key] = toText(kind, change(kind, toRows(kind, s[key]), 'set', r, c, m.value)[0]); }, 'text' + m.id + m.key); }
      if (m.type === 'grid') { const was = S.findSection(S.now(), m.id), kind = was && gridKind(was, m.key); if (!kind) return; const [rows, r, c] = change(kind, toRows(kind, was[m.key]), m.op, m.r, m.c, m.text); nextCell = { id: m.id, key: m.key, r, c, old: S.now() }; return S.update((d) => { S.findSection(d, m.id)[m.key] = toText(kind, rows).slice(0, 200000); }); }
      if (m.type === 'text') S.update((d) => { const s = S.findSection(d, m.id); if (s) setPath(s, m.key, m.rich ? cleanRich(unlink(m.value)) : String(m.value).slice(0, 5000)); }, 'text' + m.id + m.key);
      if (m.type === 'action') {
        const page = S.doc.pages.find((p) => p.id === S.pageId), i = page.sections.findIndex((s) => s.id === m.id);
        if (m.action === 'addBlock') return onEvent({ type: 'addblock', id: m.id, rows: m.rows });
        if (m.action === 'add') add(m.id === 'itop' ? 0 : i < 0 ? page.sections.length : i + 1);
        else if (m.action === 'addTop') add(0);
        else if (m.action === 'edit') onEvent({ type: 'select', id: m.id });
        else if (i >= 0) S.sectionAction(m.action, m.id);
      }
    };
    addEventListener('message', on); return () => removeEventListener('message', on);
  }, []);
  S.resend.current = send; S.where.current = () => frame.current?.contentWindow.postMessage({ ps: 1, type: 'where' }, '*');
  const want = { desktop: Math.max(dim.w, 1280), tablet: 820, phone: 390 }[device];
  const k = Math.min(1, dim.w / want || 1), h = device === 'desktop' ? dim.h / k : Math.min(dim.h / k, device === 'phone' ? 844 : 1180);
  return html`<div class=${'canvas d-' + device} ref=${box}><iframe ref=${frame} src=${FRAME} sandbox="allow-scripts" title="Page preview" style=${`width:${want}px;height:${h}px;transform:translateX(${device === 'desktop' ? 0 : Math.max(0, (dim.w - want * k) / 2)}px) scale(${k})`}></iframe></div>`;
}
const gridKind = (s, key) => SECTIONS[s.type]?.fields.find((f) => f.key === key)?.grid;
// The preview shows resolved addresses. Turn links to our own pages back into page references.
const unlink = (h) => h.replace(/<a\b[^>]*data-page="(\w+)"[^>]*>/g, '<a href="page:$1">');


/* ---------- add a section ---------- */
const D = (n) => 'demo:' + n;
// Lists in the section browser show your own items, or a few made-up ones when there are none yet.
function demoColl(doc, s, want = s.type === 'calendar' ? 'events' : '') {
  if (!('source' in s)) return []; const real = doc.pages.find((p) => p.coll && (!want || p.coll === want) && doc.pages.some((x) => x.parent === p.id)); if (real) { s.source = real.id; return doc.pages.filter((p) => p.id === real.id || p.parent === real.id); }
  s.source = 'dc'; const day = new Date().toISOString().slice(0, 8); return [{ id: 'dc', kind: 'page', title: '', slug: 'dc', coll: want || 'blog', sections: [] }, ...['lab', 'campus', 'stage', 'field', 'garden', 'students'].map((m, i) => ({ id: 'd' + i, kind: 'item', parent: 'dc', title: ['Science fair', 'Open house', 'Spring concert', 'Homecoming', 'Garden day', 'Career fair'][i], slug: 'd' + i, status: 'live', date: `2026-0${6 - i}-12T10:00`, sections: [], data: { image: D(m), images: [], excerpt: 'A line about this one.', cats: ['News', 'Families'][i % 2], tags: 'Students', start: `${day}${10 + i * 3}T19:00`, end: '', venue: 'Main building', price: 0, client: 'All grades' } }))];
}
const pics = (l) => l.split(' ').map((m) => ({ media: D(m), caption: '' }));
const SAMPLE = {
  hero: { heading: 'Welcome to\nour school', text: '<p>One line about who you are.</p>', media: D('campus'), height: 90, images: pics('campus lab field stage'), buttons: [{ btn: 'Plan a visit' }] },
  gallery: { images: pics('campus library lab stage garden field workshop kitchen') }, projects: { items: [['Automotive', 'auto'], ['Culinary arts', 'kitchen'], ['Health careers', 'health'], ['Web design', 'computers']].map(([title, m]) => ({ title, meta: 'Grades 10 to 12', media: D(m) })) },
  tiles: { items: [{ title: 'Come and see us', body: 'Tours run every Tuesday.', size: 'l', tone: 'deep' }, { title: 'In the lab', media: D('lab'), size: 't' }, { title: 'A fact', tone: 'accent' }, { title: 'On stage', media: D('stage') }] },
  video: { heading: 'Watch', columns: 2, items: [{ poster: D('campus'), title: 'A day here' }, { poster: D('stage'), title: 'Spring concert' }, { poster: D('field'), title: 'Homecoming' }] }, compare: { heading: 'Before and after', a: D('classroom'), b: D('library') }, imageText: { media: D('students') }, logos: { heading: 'Our partners', images: pics('workshop garden health lab') },
  text: { heading: 'A few words', body: '<p>Say who this page is for and what they can do here. Two or three sentences is plenty.</p>' }, quotes: { items: [{ quote: 'I found what I want to do for a living in tenth grade.', name: 'Name', role: 'Class of 2026' }, { quote: 'The teachers know every student by name.', name: 'Name', role: 'Parent' }] },
  audio: { heading: 'Listen', items: [{ title: 'Morning announcements', sub: 'Monday' }, { title: 'Principal\u2019s podcast', sub: 'Episode 4' }] }, embed: { heading: 'Embed', url: 'https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC' }, divider: { size: 200 }, credits: { heading: 'Key dates', items: [{ when: 'Sept 2', title: 'First day of school', detail: 'All grades' }, { when: 'Nov 26', title: 'Thanksgiving break begins', detail: 'No classes' }, { when: 'Dec 23', title: 'Winter break begins', detail: 'Early dismissal' }] },
  documents: { items: [{ title: 'Student handbook', folder: 'Handbooks' }, { title: 'Code of conduct', folder: 'Handbooks' }, { title: 'Field trip form', folder: 'Forms' }] }
};
function AddSection({ S, onPick, onClose }) {
  const all = Object.entries(SECTIONS).filter(([, d]) => !d.system && !(LOCAL && d.server)); const [t, setT] = useState('hero'); const d = SECTIONS[t];
  const cards = useMemo(() => (d.variants || [['', d.label]]).map(([v, label]) => {
    const s = newSection(t, { ...(SAMPLE[t] || {}), ...(v ? { variant: v } : {}) });
    const items = demoColl(S.doc, s); // First, since it points the section at them.
    return { v, label, doc: { ...S.doc, css: '', home: 'x', theme: { ...S.doc.theme, motion: 'none' }, bar: { ...S.doc.bar, on: false }, pages: [{ id: 'x', kind: 'page', title: '', slug: 'x', inNav: false, hideChrome: true, sections: [toGrid(s)] }, ...items] } };
  }), [t]);
  return html`<${Modal} title="Add a section" cls="addsec" onClose=${onClose}><div class="as"><nav aria-label="Section types">${[...new Set(all.map(([, x]) => x.group))].map((g) => html`<h3>${g}</h3>${all.filter(([, x]) => x.group === g).map(([k, x]) => html`<button type="button" aria-pressed=${k === t} onClick=${() => setT(k)}>${x.label}</button>`)}`)}</nav>
    <div class="asg" key=${t}><p class="lede">${d.hint}</p><div>${cards.map((x) => html`<button type="button" class="ascard" onClick=${() => onPick(t, x.v)}><${Thumb} doc=${x.doc} ratio=${0.6} /><span>${x.label}</span></button>`)}</div></div></div><//>`;
}

/* ---------- add a page ---------- */
const LAYOUTS = [
  ['Blank', () => []],
  ['About', () => [newSection('imageText', { media: D('campus'), heading: 'About us' }), newSection('stats')]],
  ['Staff directory', () => [newSection('directory', { heading: 'Staff directory' })]],
  ['Documents', () => [newSection('documents', SAMPLE.documents)]],
  ['Bell schedule', () => [newSection('table', { heading: 'Bell schedule' })]],
  ['Lunch menu', () => [newSection('menu', { heading: 'Lunch this week' })]],
  ['Enrollment', () => [newSection('steps'), newSection('faq'), newSection('cta')]],
  ['Quick links', () => [newSection('quicklinks', { heading: 'Quick links' })]],
  ['Contact', () => [newSection('contact', { variant: 'split' })]]
];
// Pages that hold a collection: the calendar comes first, since every school needs one.
const HOLDERS = [['Calendar', 'events'], ['News', 'blog'], ['Programs', 'portfolio']];
function AddPage({ S, onPick, onClose }) {
  const cards = useMemo(() => { const l = LAYOUTS.map(([label, f]) => { const sections = f().map(toGrid); return { label, sections, doc: { ...S.doc, css: '', home: 'x', theme: { ...S.doc.theme, motion: 'none' }, pages: [{ id: 'x', kind: 'page', title: label, slug: 'x', inNav: false, hideChrome: true, sections }] } }; });
    l.splice(1, 0, ...HOLDERS.map(([label, coll]) => { const s = newSection(START[coll][0], { heading: label, count: 6, ...START[coll][1] }), items = demoColl(S.doc, s, coll); return { label, coll, sections: [1], doc: { ...S.doc, css: '', home: 'x', theme: { ...S.doc.theme, motion: 'none' }, pages: [{ id: 'x', kind: 'page', title: label, slug: 'x', inNav: false, hideChrome: true, sections: [toGrid(s)] }, ...items] } }; })); return l; }, []);
  return html`<${Modal} title="Add a page" wide onClose=${onClose}><div class="pgs">${cards.map((x) => html`<button type="button" class="ascard" onClick=${() => onPick(x.label, x.sections, x.coll)}>${x.sections.length ? html`<${Thumb} doc=${x.doc} ratio=${0.8} />` : html`<div class="thumb blank" style="aspect-ratio:1.25"><${Icon} n="plus" s="26" /></div>`}<span>${x.label}</span></button>`)}</div><//>`;
}
export const freeSlug = (d, t, not) => { const b = slugify(t) || 'page'; let s = b; for (let n = 2; d.pages.some((p) => p.slug === s && p.id !== not); n++) s = `${b}-${n}`; return s; };

/* ---------- sidebar ---------- */
const Head = ({ title, back, children }) => html`<header class=${'qh' + (back ? '' : ' plain')}>${back && html`<button type="button" class="qback" onClick=${back} aria-label="Back"><${Icon} n="back" s="20" /></button>`}<h2>${title}</h2>${children}</header>`;
const Row = ({ label, on, href, cur, end, sub }) => { const x = html`<span>${label}${sub && html`<small>${sub}</small>`}</span>${end || ''}${!cur && html`<${Icon} n="next" s="16" />`}`; return href ? html`<${A} href=${href} cls="qrow" aria-current=${cur ? 'page' : undefined}>${x}<//>` : html`<button type="button" class="qrow" onClick=${on}>${x}</button>`; };

function PagesPanel({ start, S, back, openPage, settings, openColl, openCss }) {
  const { doc, update } = S; const [adding, setAdding] = useState(start || null);
  const addColl = async (k, inNav) => { const id = await addCollection(S, k, inNav); if (id) { openPage(id); openColl(id); } };
  const addPage = async (label, sections, coll) => { const inNav = adding === 'nav'; setAdding(null); if (coll) return addColl(coll, inNav); const t = await ask({ title: 'Name this page', label: 'Page name', value: label === 'Blank' ? '' : label, ok: 'Add page' }); if (!t) return; const id = uid(); update((d) => { d.pages.push({ id, kind: 'page', title: t, slug: freeSlug(d, t), inNav, seoTitle: '', seoDesc: '', seoImage: '', hideIndex: false, hideChrome: false, sections: structuredClone(sections) }); }); openPage(id); };
  // A link list goes in place of a link-in-bio service: its own page at /links, out of the menu, without the header and footer.
  const addLinks = () => { const id = uid(); update((d) => { const g = toGrid(newSection('links')); g.style = { ...g.style, padTop: 'l', padBottom: 'l' }; d.pages.push({ id, kind: 'page', title: 'Links', slug: freeSlug(d, 'links'), inNav: false, seoTitle: '', seoDesc: '', seoImage: '', hideIndex: false, hideChrome: true, sections: [g] }); }); openPage(id); };
  const addOther = async (kind) => { const t = await ask({ title: kind === 'folder' ? 'Add a dropdown' : 'Add a link', label: 'Name', ok: 'Add', hint: kind === 'folder' ? 'A menu item that opens a list of pages. Add pages to it from their settings.' : 'A menu item that goes to any web address.' }); if (!t) return; const id = uid(); update((d) => { d.pages.push(kind === 'folder' ? { id, kind, title: t, inNav: true } : { id, kind, title: t, url: '', inNav: true }); }); if (kind === 'link') settings(id); };
  // Pages move by dragging their row: up and down, between the menu and Not linked, and into or out of dropdowns.
  const [drag, setDrag] = useState(null), box = useRef(), quiet = useRef(false);
  const target = (y, id) => {
    let best = null; box.current.querySelectorAll('.qpage[data-id]').forEach((n) => { if (n.dataset.id === id) return; const r = n.getBoundingClientRect(); if (y < r.top || y > r.bottom) return; const k = (y - r.top) / r.height, f = n.dataset.kind === 'folder';
      best = { ref: n.dataset.id, where: f ? (k < 0.3 ? 'before' : k > 0.7 ? (n.dataset.kids ? 'start' : 'after') : 'into') : k < 0.5 ? 'before' : 'after' }; });
    if (best) return best;
    for (const g of box.current.querySelectorAll('.qgroup[data-g]')) { const r = g.getBoundingClientRect(); if (y >= r.top && y <= r.bottom) return { ref: g.dataset.g, where: 'end' }; }
    return null;
  };
  const down = (e, p) => {
    if (e.button || e.target.closest('.gear')) return; const sx = e.clientX, sy = e.clientY; let on = false, at = null;
    const mv = (m) => { if (!on && Math.abs(m.clientY - sy) + Math.abs(m.clientX - sx) < 6) return; if (!on) { on = true; document.body.classList.add('dragging'); } m.preventDefault(); at = target(m.clientY, p.id); setDrag({ id: p.id, dy: m.clientY - sy, ...at }); };
    const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); document.body.classList.remove('dragging'); setDrag(null); if (!on) return; quiet.current = true; setTimeout(() => { quiet.current = false; }, 50); if (at) update((d) => { placePage(d, p.id, at.ref, at.where); }); };
    addEventListener('pointermove', mv, { passive: false }); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  };
  const key = (e, p) => {
    const k = { ArrowUp: -1, ArrowDown: 1 }[e.key]; if (!k) return; e.preventDefault(); const rows = pageRows(doc), i = rows.findIndex((x) => x.id === p.id), n = rows[i + k]; if (!n) return;
    const how = k > 0 ? (n.kind === 'folder' && p.kind !== 'folder' ? 'start' : 'after') : p.folder && n.id === p.folder ? 'before' : n.folder && !p.folder && p.kind !== 'folder' ? 'after' : 'before';
    update((d) => { placePage(d, p.id, n.id, how); }); setTimeout(() => box.current?.querySelector(`.qpage[data-id="${p.id}"] .grip`)?.focus(), 30);
  };
  const mark = (p) => (drag && drag.ref === p.id ? ' dz-' + drag.where : '') + (drag && drag.id === p.id ? ' moving' : '');
  const Page = (p, kid) => html`<div class=${'qpage' + (p.id === S.pageId ? ' cur' : '') + (kid ? ' kid' : '') + mark(p)} data-id=${p.id} data-kind=${p.kind} data-kids=${p.kind === 'folder' && doc.pages.some((x) => x.folder === p.id) ? '1' : undefined} onPointerDown=${(e) => down(e, p)} style=${drag && drag.id === p.id ? `translate:0 ${drag.dy}px` : ''}><span class="grip" tabindex="0" role="button" title="Drag to move" aria-label=${`Move ${p.title}. Use the up and down arrow keys.`} onKeyDown=${(e) => key(e, p)}><${Icon} n=${p.kind === 'link' ? 'link' : p.kind === 'folder' ? 'folder' : p.id === doc.home ? 'home' : 'page'} s="17" /></span><button type="button" onClick=${() => { if (quiet.current) return; if (p.kind !== 'page') return settings(p.id); openPage(p.id); if (p.coll) openColl(p.id); }}>${p.title}${p.coll && html` <small>${COLLECTIONS[p.coll].label}</small>`}</button>${(S.locks.includes(p.id) || lockOf(doc, p)) && html`<span class="qlock" title=${lockOf(doc, p) ? 'Behind ' + lockOf(doc, p).name : 'Has a password'}><${Icon} n="lock" s="15" /></span>`}<button type="button" class="gear" aria-label=${'Settings for ' + p.title} title="Settings" onClick=${() => settings(p.id)}><${Icon} n="cog" s="18" /></button></div>`;
  const group = (items) => html`<div class="qpages">${items.map((p) => html`${Page(p)}${p.kind === 'folder' && doc.pages.filter((x) => x.folder === p.id).map((x) => Page(x, true))}`)}</div>`;
  const nav = doc.pages.filter((p) => p.inNav && !p.folder), rest = doc.pages.filter((p) => !p.inNav && !p.folder && p.kind !== 'item');
  const Group = (title, key, hint, items) => html`<section class=${'qgroup' + (drag && drag.ref === key ? ' dz-end' : '')} data-g=${key}><div><h3>${title}</h3><${Menu} icon="plus" label=${'Add to ' + title} items=${[{ label: 'Page', run: () => setAdding(key) }, ...['events', 'blog', 'portfolio', 'store', 'course'].map((k) => ({ label: COLLECTIONS[k].label, run: () => addColl(k, key === 'nav') })), { label: 'Link list', run: addLinks }, key === 'nav' && { label: 'Dropdown', run: () => addOther('folder') }, key === 'nav' && { label: 'Link', run: () => addOther('link') }]} /></div>${items.length ? group(items) : html`<p>${hint}</p>`}</section>`;
  return html`<${Head} title="Pages" back=${back} /><div class="qbody" ref=${box}>${Group('Main navigation', 'nav', 'Pages here appear in your menu.', nav)}${Group('Not linked', 'rest', 'These pages are live but not in your menu.', rest)}
    <div class="qmore"><button type="button" class="qacc" onClick=${openCss}><span>Custom CSS</span><${Icon} n="next" s="16" /></button></div></div>${adding && html`<${AddPage} S=${S} onPick=${addPage} onClose=${() => setAdding(null)} />`}`;
}

export const Access = ({ S, p, set, inherit }) => html`<label class="f"><span>Who can see it</span><select value=${p.access || 'public'} onChange=${(e) => set('access', e.target.value === 'public' ? undefined : e.target.value)}><option value="public" selected=${!p.access}>${inherit ? 'Same as the page it is in' : 'Everyone'}</option><option value="members" selected=${p.access === 'members'}>Members</option>${S.doc.members.plans.map((x) => html`<option value=${x.id} selected=${p.access === x.id}>Members on ${x.name || 'a plan'}</option>`)}</select>${p.access && html`<small>Other visitors see the title, the short description and a way to join.</small>`}</label>`;

function PageSettings({ S, id, c, onClose, openPage }) {
  const p = S.doc.pages.find((x) => x.id === id); const home = p?.id === S.doc.home; const [busy, setBusy] = useState(false); const [tab, setTab] = useState('General');
  if (!p) return null;
  const set = (k, v, live) => S.update((d) => { const x = d.pages.find((y) => y.id === p.id); if (v === undefined) delete x[k]; else x[k] = v; }, live && 'page' + p.id + k);
  const freeLock = async (x) => { if (!(await ask({ title: 'Publish without a password?', text: 'Anyone will be able to read it after you publish.', ok: 'Remove password' }))) return; try { const r = await put(`/sites/${S.siteId}/locks/${x}`, { password: '' }); S.setLocks(r.locks); } catch (e) { fail(e); } };
  const lock = async (password) => { setBusy(true); try { await S.save(true); const r = await put(`/sites/${S.siteId}/locks/${p.id}`, { password }); S.setLocks(r.locks); toast(password ? 'Password set' : 'Password removed'); } catch (e) { fail(e); } setBusy(false); };
  const what = { page: 'page', link: 'link', folder: 'dropdown' }[p.kind]; const folders = S.doc.pages.filter((x) => x.kind === 'folder'); const last = p.kind === 'page' && S.doc.pages.filter((x) => x.kind === 'page' && !x.sys).length < 2;
  const remove = async () => { if (!(await ask({ title: `Delete ${p.title}?`, text: p.kind === 'page' ? p.coll ? `The page and the ${S.doc.pages.filter((x) => x.parent === p.id).length} items in it are removed from your draft. Undo brings them back.` : 'The page and its sections are removed from your draft. Undo brings it back.' : p.kind === 'folder' ? 'Pages inside it move to your main menu.' : 'The link is removed from your menu.', ok: 'Delete', danger: true }))) return; onClose(); if (S.pageId === p.id) S.openPage(S.doc.home); S.update((d) => { d.pages = d.pages.filter((x) => x.id !== p.id && x.parent !== p.id); d.pages.forEach((x) => { if (x.folder === p.id) delete x.folder; }); }); };
  const copy = () => { const n = uid(); S.update((d) => { const i = d.pages.findIndex((x) => x.id === p.id), x = structuredClone(d.pages[i]); delete x.sys; x.id = n; x.title += ' copy'; x.slug = freeSlug(d, x.title); x.sections = x.sections.map(copySection); d.pages.splice(i + 1, 0, x); }); onClose(); openPage(n); };
  const T = {
    General: () => html`<${Fields} c=${c} value=${p} onChange=${set} fields=${[{ key: 'title', type: 'text', label: 'Name' }, ...(p.kind === 'link' ? [{ key: 'url', type: 'text', label: 'Address', ph: 'https://' }] : []), ...(p.kind !== 'folder' ? [{ key: 'inNav', type: 'toggle', label: 'Show in the menu' }] : [])]} />
      ${p.kind !== 'folder' && folders.length > 0 && html`<label class="f"><span>Dropdown</span><select value=${p.folder || ''} onChange=${(e) => set('folder', e.target.value || undefined)}><option value="" selected=${!p.folder}>None</option>${folders.map((x) => html`<option value=${x.id} selected=${x.id === p.folder}>${x.title}</option>`)}</select></label>`}
      ${p.kind === 'page' && !home && !p.sys && html`<label class="f"><span>Page address</span><div class="pre2"><i>/</i><input value=${p.slug} onChange=${(e) => set('slug', freeSlug(S.doc, e.target.value, p.id))} /></div></label>`}
      ${p.kind === 'page' && !LOCAL && S.doc.members.on && html`<${Access} S=${S} p=${p} set=${set} />`}
      ${p.kind === 'page' && LOCAL && (S.locks.includes('*') || S.locks.includes(p.id)) && html`<div class="f"><span>Password</span><p class="lede">${S.locks.includes('*') ? 'This site' : 'This page'} had a password on the server it came from. Passwords need a server, so it stays off your published site.</p><button type="button" class="b ghost" disabled=${busy} onClick=${() => freeLock(S.locks.includes('*') ? 'site' : p.id)}>${S.locks.includes('*') ? 'Publish the site without a password' : 'Publish it without a password'}</button></div>`}
      ${(p.kind === 'page' || p.kind === 'folder') && html`<${PagePassword} S=${S} p=${p} set=${set} base=${'/site/' + S.siteId} />`}
      ${p.kind === 'page' && !LOCAL && S.locks.includes(p.id) && html`<div class="f"><span>Older page password</span><p class="lede">This page also has a password set before shared passwords. It keeps working until you remove it.</p><button type="button" class="b ghost" disabled=${busy} onClick=${() => lock('')}>Remove the older password</button></div>`}`,
    Sections: () => p.sections.length ? html`<p class="lede">Drag to reorder.</p><${Sortable} items=${p.sections} cls="rows" onMove=${(a, b) => S.update((d) => { move(d.pages.find((x) => x.id === p.id).sections, a, b); })}>${(s, i, h) => html`<div class=${'rowh' + (s.hidden ? ' off' : '')}><span class="grip" ...${h}><${Icon} n="grip" /></span><span class="rt2">${SECTIONS[s.type].label}${s.heading && html`<em>${s.heading}</em>`}</span><${IconBtn} n="trash" label="Delete section" onClick=${() => S.sectionAction('del', s.id)} /></div>`}<//>` : html`<p class="lede">This page has no sections yet.</p>`,
    SEO: () => html`<div class="serp"><cite>${S.site.url.replace(/^https?:\/\//, '') || 'your-site'}${home ? '' : '/' + p.slug}</cite><b>${p.seoTitle || (home ? S.doc.title : `${p.title} | ${S.doc.title}`)}</b><span>${p.seoDesc || S.doc.desc || 'Add a description so search engines do not choose one for you.'}</span></div><${Fields} c=${c} value=${p} onChange=${set} fields=${[{ key: 'seoTitle', type: 'text', label: 'Title' }, { key: 'seoDesc', type: 'textarea', label: 'Description' }, { key: 'hideIndex', type: 'toggle', label: 'Hide from search engines' }]} />`,
    'Social image': () => html`<${Fields} c=${c} value=${p} onChange=${set} fields=${[{ key: 'seoImage', type: 'media', accept: 'image', label: 'Image when shared' }]} />`,
    Advanced: () => html`<${Fields} c=${c} value=${p} onChange=${set} fields=${[{ key: 'hideChrome', type: 'toggle', label: 'Hide the header and footer', hint: 'For landing pages' }]} /><label class="f tog"><input type="checkbox" checked=${S.doc.notFound === p.id} onChange=${(e) => S.update((d) => { d.notFound = e.target.checked ? p.id : ''; })} /><span>Use as the "page not found" page</span></label><div class="stackb">${!home && !p.sys && html`<button type="button" class="b ghost" onClick=${() => S.update((d) => { d.home = p.id; delete d.pages.find((x) => x.id === p.id).folder; })}>Set as home page</button>`}<button type="button" class="b ghost" onClick=${copy}>Duplicate page</button></div>`
  };
  const tabs = p.kind === 'page' ? Object.keys(T) : ['General'];
  return html`<${Modal} title=${p.kind === 'page' ? 'Page settings' : p.kind === 'folder' ? 'Dropdown settings' : 'Link settings'} cls="pset" onClose=${onClose}><div class="psg"><nav aria-label="Page settings">${tabs.map((t) => html`<button type="button" aria-pressed=${t === tab} onClick=${() => setTab(t)}>${t}</button>`)}${!home && !last && !p.sys && html`<button type="button" class="red" onClick=${remove}>Delete ${what}</button>`}</nav><div key=${tab}>${T[tab]()}</div></div><//>`;
}

/* ---------- site styles ---------- */
const G = Object.fromEntries(THEME_FIELDS.map((g) => [g.group, g.fields]));
function StylesPanel({ S, c, back, view, setView }) {
  const t = S.doc.theme;
  const set = (k, v, live) => S.update((d) => { d.theme[k] = v; }, live && 'th' + k);
  const many = ({ name, ...o }) => S.update((d) => { Object.assign(d.theme, o); });
  const is = ({ name, ...o }) => Object.entries(o).every(([k, v]) => t[k] === v);
  const F = (g) => html`<${Fields} fields=${G[g]} value=${t} onChange=${set} c=${c} />`;
  if (!view) return html`<${Head} title="Design" back=${back} /><div class="qbody"><div class="qrows">
    <${Row} label="Colors" on=${() => setView('Colors')} end=${html`<i class="dots">${['bg', 'fg', 'accent', 'accent2'].map((k) => html`<b style=${`background:${t[k]}`}></b>`)}</i>`} /><${Row} label="Fonts" on=${() => setView('Fonts')} end=${html`<i class="aa" style=${`font-family:${fontStack(t.heading)}`}>${fontById(t.heading).name}</i>`} />
    <${Row} label="Buttons" on=${() => setView('Buttons')} /><${Row} label="Images and hover effects" on=${() => setView('Images')} /><${Row} label="Spacing and cards" on=${() => setView('Layout')} /><${Row} label="Animations" on=${() => setView('Motion')} /></div>
    <div class="qrows"><${Row} label="Site header" sub="Name, logo, menu" on=${() => setView('header')} /><${Row} label="Site footer" sub="Text, social links" on=${() => setView('footer')} /></div></div>`;
  const B = {
    Colors: () => html`<p class="lede">Pick any colors. Wherever a pair would be hard to read, Placard shifts the shade of the text for you.</p><h3>School colors</h3><div class="pals">${PALETTES.map((p) => html`<button type="button" aria-pressed=${is(p)} title=${p.name} onClick=${() => many(p)}><i style=${`background:${p.bg}`}></i><i style=${`background:${p.tint}`}></i><i style=${`background:${p.accent}`}></i><i style=${`background:${p.accent2}`}></i><i style=${`background:${p.fg}`}></i><span>${p.name}</span></button>`)}</div><h3>Edit palette</h3>${F('Colors')}`,
    Fonts: () => html`<h3>Font packs</h3><div class="pairs">${FONT_PAIRS.map((p) => html`<button type="button" aria-pressed=${is(p)} onClick=${() => many(p)}><strong style=${`font-family:${fontStack(p.heading)};font-weight:${p.headingWeight};letter-spacing:${p.tracking / 100}em`}>${p.name}</strong><span style=${`font-family:${fontStack(p.body)}`}>${fontById(p.heading).name}${p.body !== p.heading ? ', ' + fontById(p.body).name : ''}</span></button>`)}</div><h3>Customize</h3>${F('Type')}`,
    Buttons: () => F('Buttons'), Images: () => F('Images'), Layout: () => F('Layout'), Motion: () => F('Motion'),
    header: () => html`<${HeaderForm} S=${S} c=${c} />`, footer: () => html`<${FooterForm} S=${S} c=${c} />`
  };
  return html`<${Head} title=${{ Images: 'Images and hover effects', Layout: 'Spacing and cards', Motion: 'Animations', header: 'Site header', footer: 'Site footer' }[view] || view} back=${() => setView('')} /><div class="qbody" key=${view}>${B[view]()}</div>`;
}
const Tabs = ({ list, tab, set, label }) => html`<div class="ptabs" role="group" aria-label=${label}>${list.map((k) => html`<button type="button" aria-pressed=${k === tab} onClick=${() => set(k)}>${k}</button>`)}</div>`;
const inTab = (F, t) => F.filter((f) => f.tab === t);
// Custom CSS, next to the pages it styles. Changes show on the canvas as you type and go live when you publish.
function CssPanel({ S, back, ids, setIds }) {
  const [big, setBig] = useState(false);
  const set = (v) => S.update((d) => { d.css = v; }, 'doccss');
  return html`<${Head} title="Custom CSS" back=${back} /><div class="qbody qcss"><p class="qnote">CSS you write here applies after the theme, on every page. Theme colors are variables: <code>--bg</code>, <code>--fg</code>, <code>--accent</code>, <code>--tint</code>. Placard checks the result for contrast, and asks you to look at it yourself before you publish.</p>
    <button type="button" class="b ghost wide" onClick=${() => setBig(true)}>Open in a larger editor</button>
    <label class="qids"><input type="checkbox" checked=${ids} onChange=${(e) => setIds(e.target.checked)} /><span><strong>Show section and block IDs</strong><small>Labels on the page show each ID. Click one to copy its CSS selector.</small></span></label>
    ${!big && html`<${Code} value=${S.doc.css || ''} onInput=${set} label="Custom CSS" />`}
    ${big && html`<${Modal} title="Custom CSS" wide cls="cssbig" onClose=${() => setBig(false)} foot=${html`<button type="button" class="b" onClick=${() => setBig(false)}>Done</button>`}><${Code} value=${S.doc.css || ''} onInput=${set} label="Custom CSS" /><//>`}</div>`;
}

// A plain code box with line numbers. Tab indents by two spaces; Esc then Tab leaves the box, as usual for keyboard users.
export function Code({ value, onInput, label }) {
  const nums = useRef(); const esc = useRef(false);
  const lines = Math.max(1, value.split('\n').length);
  const key = (e) => {
    if (e.key === 'Escape') { esc.current = true; return; }
    if (e.key !== 'Tab' || esc.current || e.shiftKey) { esc.current = false; return; }
    e.preventDefault(); const t = e.target, a = t.selectionStart, b = t.selectionEnd, v = t.value.slice(0, a) + '  ' + t.value.slice(b);
    t.value = v; t.selectionStart = t.selectionEnd = a + 2; onInput(v);
  };
  return html`<div class="codebox"><div class="codenum" ref=${nums} aria-hidden="true">${Array.from({ length: lines }, (_, i) => html`<span>${i + 1}</span>`)}</div><textarea aria-label=${label} spellcheck="false" autocapitalize="off" autocomplete="off" wrap="off" value=${value} onInput=${(e) => onInput(e.target.value)} onKeyDown=${key} onScroll=${(e) => { if (nums.current) nums.current.scrollTop = e.target.scrollTop; }}></textarea></div>`;
}

// Settings fill the screen: groups down the left, and each group's settings as cards with a line on what they do.
// A card opens its page in the same place, with a link back to its group. Search looks through every setting.
const GROUP = { website: 'Website', domains: 'Domains', people: 'People and permissions', developer: 'Developer tools' };
function SettingsView({ S, base, sub, settings, tabs, close, tour, children }) {
  const [q, setQ] = useState(''); const [finding, setFinding] = useState(false);
  const groups = Object.keys(GROUP).filter((g) => settings.some((x) => x[0] === g));
  const one = settings.find((x) => x[1] === sub), group = one ? one[0] : groups.includes(sub) ? sub : 'website';
  const only = (g) => { const l = settings.filter((x) => x[0] === g); return l.length === 1 ? l[0][1] : g; };
  useEffect(() => { const k = (e) => { if (e.key === 'Escape' && !document.querySelector('dialog[open]') && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) close(); }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, []);
  const words = q.trim().toLowerCase();
  const card = ([, k, t, d, icon]) => html`<${A} href=${`${base}/settings/${k}`} cls="scard" key=${k}><span class="scard-i"><${Icon} n=${icon} s="20" /></span><span><strong>${t}</strong><small>${d}</small></span><//>`;
  const list = words ? settings.filter((x) => (x[2] + ' ' + x[3]).toLowerCase().includes(words)) : settings.filter((x) => x[0] === group);
  return html`<main class="setx"><div class="setx-h"><h1>Settings</h1><div class="setx-tools">${finding ? html`<label class="setx-q"><${Icon} n="search" s="18" /><input type="search" placeholder="Search settings" aria-label="Search settings" value=${q} onInput=${(e) => setQ(e.target.value)} ref=${(n) => { if (n && !q) setTimeout(() => n.focus()); }} /></label>` : html`<${IconBtn} n="search" label="Search settings" onClick=${() => setFinding(true)} />`}<${IconBtn} n="x" label="Close settings" onClick=${close} /></div></div>
    <div class="setx-b"><nav class="setx-nav" aria-label="Setting groups">${groups.map((g) => html`<${A} href=${`${base}/settings/${only(g)}`} cls=${!words && g === group ? 'on' : ''} aria-current=${!words && g === group ? 'page' : undefined}>${GROUP[g]}<//>`)}
      ${tabs.length > 0 && html`<span class="setx-sep"></span>${tabs.map(([k, l]) => html`<${A} href=${`${base}/${k}`}>${l}<//>`)}`}</nav>
      <div class="setx-m">${words ? html`<h2>${list.length ? 'Matching settings' : `Nothing matches “${q.trim()}”`}</h2><div class="scards">${list.map(card)}</div>`
        : one ? html`${settings.filter((x) => x[0] === group).length > 1 && html`<${A} href=${`${base}/settings/${group}`} cls="setx-back"><${Icon} n="back" s="16" />${GROUP[group]}<//>`}<div class="setx-page">${children}</div>`
        : html`<h2>${GROUP[group]}</h2><div class="scards">${list.map(card)}${group === 'website' && tour && html`<button type="button" class="scard" onClick=${tour}><span class="scard-i"><${Icon} n="help" s="20" /></span><span><strong>Editor tour</strong><small>A short walk through the editor, step by step</small></span></button>`}</div>`}</div></div></main>`;
}

function HeaderForm({ S, c, onTab }) {
  const [tab, pick] = useState('Content'), setTab = (t) => { pick(t); onTab(t); }; useEffect(() => () => onTab(''), []);
  const set = (k, v, live) => S.update((d) => { d[k] = v; }, live && 'doc' + k);
  return html`<${Tabs} list=${['Content', 'Layout', 'Style', 'Hover', 'Phones']} tab=${tab} set=${setTab} label="Header settings" /><div class="pbody" key=${tab}>${tab === 'Content' && html`<${Fields} c=${c} value=${S.doc} onChange=${set} fields=${[{ key: 'title', type: 'text', label: 'Site title' }, { key: 'logo', type: 'media', accept: 'image', label: 'Logo', hint: 'Shown in place of the title. SVG and transparent PNG work best.' }]} />`}<${Fields} c=${c} fields=${inTab(HEADER_FIELDS, tab)} value=${S.doc.header} onChange=${(k, v, live) => S.update((d) => { d.header[k] = v; }, live && 'hd' + k)} /></div>`;
}
function FooterForm({ S, c }) {
  const [tab, setTab] = useState('Content'); const f = S.doc.footer;
  return html`<${Tabs} list=${['Content', 'Copyright', 'Credit', 'Layout', 'Style']} tab=${tab} set=${setTab} label="Footer settings" /><div class="pbody" key=${tab}>${tab === 'Content' && html`<label class="f"><span>Footer text</span><textarea rows="3" placeholder=${f.rights ? '' : S.doc.title} value=${f.text.replace(/<br>|<\/p><p>/g, '\n').replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')} onInput=${(e) => { const x = e.target.value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').split('\n').join('<br>'); S.update((d) => { d.footer.text = x ? `<p>${x}</p>` : ''; }, 'fttext'); }}></textarea></label>`}
    ${tab === 'Copyright' && f.rights && html`<p class="cpv">${copyright({ doc: S.doc }).replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"')}</p>`}
    <${Fields} c=${c} fields=${inTab(FOOTER_FIELDS, tab)} value=${f} onChange=${(k, v, live) => S.update((d) => { d.footer[k] = v; }, live && 'ft' + k)} />
    ${tab === 'Content' && html`<${Items} c=${c} f=${{ key: 'social', label: 'Social links', max: 20, title: 'type', fields: [{ key: 'type', type: 'select', label: 'Where', options: SOCIAL.map((x) => [x, x]), def: 'Instagram' }, { key: 'url', type: 'text', label: 'Address' }, { key: 'label', type: 'text', label: 'Shown as', hint: 'Optional' }] }} v=${S.doc.social} set=${(v, live) => S.update((d) => { d.social = v; }, live && 'social')} />`}</div>`;
}

/* ---------- blocks ---------- */
const BI = { heading: 'M6 5v14M18 5v14M6 12h12', text: 'M4 6h16M4 11h16M4 16h10', image: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4', video: 'M4 5h16v14H4zM10 9l5 3-5 3z', button: 'M4 8h16v8H4zM9 12h6', quote: 'M5 7h5v5l-3 5H5zM14 7h5v5l-3 5h-2z', shape: 'M12 4l8 15H4z', line: 'M4 12h16', social: 'M7 9a3 3 0 100 6 3 3 0 000-6zM17 4a2.500 2.500 0 100 5 2.500 2.500 0 000-5zM17 15a2.500 2.500 0 100 5 2.500 2.500 0 000-5zM9.500 11l5-3M9.500 13l5 3', embed: 'M9 8l-4 4 4 4M15 8l4 4-4 4', code: 'M8 7l-4 5 4 5M16 7l4 5-4 5M13 5l-2 14',
  'n-quicklinks': 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z', 'n-directory': 'M4 5h16v14H4zM9 9a2 2 0 100 4 2 2 0 000-4zM6 17c0-2 1.300-3 3-3s3 1 3 3M14 10h4M14 14h4', 'n-documents': 'M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6', 'n-table': 'M4 5h16v14H4zM4 10h16M4 14.500h16M10 5v14',
  'n-hero': 'M4 5h16v14H4zM7 12h7M7 15h4', 'n-gallery': 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', 'n-projects': 'M4 5h7v6H4zM13 5h7v6h-7zM4 14h7M13 14h7M4 18h4M13 18h4', 'n-tiles': 'M4 4h10v10H4zM16 4h4v4h-4zM16 10h4v10h-4zM4 16h10v4H4z', 'n-marquee': 'M3 9h18M3 15h18M17 6l4 3-4 3', 'n-steps': 'M4 18h5v-5h5V8h6', 'n-text': 'M4 5h10M4 10h16M4 14h16M4 18h9', 'n-imageText': 'M4 5h8v14H4zM15 8h5M15 12h5M15 16h3', 'n-video': 'M3 6h13v12H3zM16 10l5-3v10l-5-3', 'n-compare': 'M4 5h16v14H4zM12 3v18M8 12H6M18 12h-2', 'n-quotes': 'M4 5h16v11h-9l-4 4v-4H4z', 'n-services': 'M4 5h5v14H4zM10 5h4v14h-4zM15 5h5v14h-5z', 'n-credits': 'M4 6h5M12 6h8M4 12h5M12 12h8M4 18h5M12 18h8', 'n-stats': 'M5 19V11M12 19V5M19 19v-6', 'n-logos': 'M6 8a3 3 0 100 6 3 3 0 000-6zM13 8h6v6h-6z', 'n-contact': 'M3 6h18v12H3zM3 7l9 6 9-6', 'n-cta': 'M4 7h16M7 11h10M8 15h8v4H8z', 'n-audio': 'M9 18V6l10-2v12M9 18a2.500 2.500 0 11-5 0 2.500 2.500 0 015 0zM19 16a2.500 2.500 0 11-5 0 2.500 2.500 0 015 0z', 'n-faq': 'M9 9a3 3 0 114 3c-1 .5-1 1-1 2M12 17v.5M12 3a9 9 0 100 18 9 9 0 000-18z', 'n-embed': 'M9 8l-4 4 4 4M15 8l4 4-4 4', 'n-listing': 'M4 5h4v4H4zM11 7h9M4 12h4v4H4zM11 14h9M4 19h16', 'n-newsletter': 'M4 4h16v16H4zM8 9h8M8 13h8M8 17h4', 'n-booking': 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M9 15l2 2 4-4', 'n-plans': 'M12 4l2.500 5 5.500.8-4 3.900 1 5.500-5-2.600-5 2.600 1-5.500-4-3.900 5.500-.8z', 'n-donate': 'M12 20S4 15 4 9a4 4 0 018-1 4 4 0 018 1c0 6-8 11-8 11z', 'n-search': 'M10.500 4a6.500 6.500 0 100 13 6.500 6.500 0 000-13zM15.500 15.500L20 20', 'n-archive': 'M4 5h16v4H4zM5 9v10h14V9M10 13h4', 'n-calendar': 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4', 'n-chart': 'M4 4v16h16M8 16l4-5 3 3 5-7', 'n-countdown': 'M12 5a8 8 0 100 16 8 8 0 000-16zM12 9v4l3 2M10 2h4', 'n-tabs': 'M4 8h16v12H4zM4 8V4h6v4M14 4v4', 'n-menu': 'M4 6h9M17 6h3M4 12h9M17 12h3M4 18h9M17 18h3', 'n-map': 'M12 21s7-6 7-11a7 7 0 10-14 0c0 5 7 11 7 11zM12 7.500a2.500 2.500 0 100 5 2.500 2.500 0 000-5z', 'n-links': 'M5 4h14v4H5zM5 10h14v4H5zM5 16h14v4H5z' };
const BIcon = ({ b }) => html`<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d=${BI[b.kind] || BI['n-' + b.sec?.type] || BI['n-text']} /></svg>`;
const called = (b) => b.name || (b.kind === 'section' ? SECTIONS[b.sec.type].label : SIMPLE.find(([k]) => k === b.kind)[1]);
function BlockPicker({ onPick, addSection }) {
  const [q, setQ] = useState(''); const hit = (t) => t.toLowerCase().includes(q.trim().toLowerCase());
  const nest = NESTS.filter((t) => !(LOCAL && SECTIONS[t].server) && hit(SECTIONS[t].label + ' ' + SECTIONS[t].hint)), ready = READY.filter((r) => hit(r.label)), basic = SIMPLE.filter(([, l]) => hit(l));
  const Tile = (kind, type, label) => html`<button type="button" onClick=${() => onPick(kind, type)}><${BIcon} b=${{ kind, sec: { type } }} /><span>${label}</span></button>`;
  return html`<div class="pbody bpick"><button type="button" class="b wide" onClick=${addSection}><${Icon} n="plus" s="16" /> Add a whole section</button><p class="lede small">Or add one block to the section you are working in.</p><input type="search" aria-label="Find a block" placeholder="Find a block" value=${q} onInput=${(e) => setQ(e.target.value)} />
    ${ready.length > 0 && html`<h3>Ready-made</h3><div class="rdy">${ready.map((r) => html`<button type="button" onClick=${() => onPick('ready', r.id)}><svg viewBox="0 0 48 30" aria-hidden="true">${r.draw.map(([x, y, w, h, f]) => html`<rect x=${x} y=${y} width=${w} height=${h} rx="1" fill=${f ? '#c9c9c9' : '#222'} />`)}</svg><span>${r.label}</span></button>`)}</div>`}
    ${basic.length > 0 && html`<h3>Basic</h3><div>${basic.map(([k, l]) => Tile(k, '', l))}</div>`}${[...new Set(nest.map((t) => SECTIONS[t].group))].map((g) => html`<h3>${g === 'Intro' ? 'Other' : g}</h3><div>${nest.filter((t) => SECTIONS[t].group === g).map((t) => Tile('section', t, SECTIONS[t].label))}</div>`)}${!basic.length && !nest.length && !ready.length && html`<p class="lede">No block has that name.</p>`}</div>`;
}
const CMDS = { left: ['Left', 'M4 4v16M8 8h12v3H8zM8 14h7v3H8z'], center: ['Center', 'M12 4v16M5 8h14v3H5zM8 14h8v3H8z'], right: ['Right', 'M20 4v16M4 8h12v3H4zM9 14h7v3H9z'], top: ['Top', 'M4 4h16M8 8v12h3V8zM14 8v7h3V8z'], middle: ['Middle', 'M4 12h16M8 5v14h3V5zM14 8v8h3V8z'], bottom: ['Bottom', 'M4 20h16M8 4v12h3V4zM14 9v7h3V9z'] };
const LineUp = ({ cmd }) => html`<div class="f" role="group" aria-label="Line up"><span>Line up</span><div class="lineup">${Object.entries(CMDS).map(([k, [l, p]]) => html`<button type="button" title=${l} aria-label=${l} onClick=${() => cmd(k)}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d=${p} /></svg></button>`)}</div></div>`;
function ManyBlocks({ n, cmd, grouped }) {
  return html`<div class="pbody"><p class="lede">Drag any of them to move them all. Shift-click a block to add it or take it out.</p><br /><${LineUp} cmd=${cmd} /><div class="stackb"><button type="button" class="b ghost" onClick=${() => cmd('across')}>Space evenly across</button><button type="button" class="b ghost" onClick=${() => cmd(grouped ? 'ungroup' : 'group')}>${grouped ? 'Ungroup' : 'Group, so they move together'}</button><button type="button" class="b ghost" onClick=${() => cmd('front')}>Bring to front</button><button type="button" class="b ghost" onClick=${() => cmd('back')}>Send to back</button><button type="button" class="b ghost" onClick=${() => cmd('dup')}>Duplicate ${n} blocks</button><button type="button" class="b ghost red" onClick=${() => cmd('del')}>Delete ${n} blocks</button></div></div>`;
}
// Asks the canvas to play a block's animation, after the change that set it has reached the canvas.
const play = (id, wait = 0) => setTimeout(() => dispatchEvent(new CustomEvent('ps-play', { detail: id })), wait);
function BlockTabs({ S, s, b, c, cmd, phone, tablet }) {
  const [tab, setTab] = useState('Content'); const q = b.sec, d = q && SECTIONS[q.type];
  const edit = (f, key) => S.update((x) => { const t = S.findSection(x, s.id)?.blocks.find((y) => y.id === b.id); if (t) f(t); }, key && b.id + key);
  const F = (t) => html`<${Fields} c=${c} fields=${BLOCK.filter((f) => (f.tab || 'Content') === t)} value=${b} onChange=${(k, v, live) => edit((y) => { y[k] = v; }, live && k)} />`;
  const N = (fs) => d && html`<${Fields} c=${c} fields=${fs} value=${q} onChange=${(k, v, live) => edit((y) => { y.sec[k] = v; }, live && 'n' + k)} />`; const of = (t) => (d ? d.fields.filter((f) => (t === 'Layout' ? inLayout(f) : t === 'Design' ? LOOK.has(f.key) : !inLayout(f) && !LOOK.has(f.key))) : []);
  const P = phone && s.phone === 'custom' ? [['mx', 'Column', -1, 8], ['my', 'Row', 0, 400], ['mw', 'Width', 1, 10], ['mh', 'Height', 1, 400]] : tablet ? [['tx', 'Column', -1, 24], ['ty', 'Row', 0, 400], ['tw', 'Width', 1, 26], ['th', 'Height', 1, 400]] : [['x', 'Column', -1, 24], ['y', 'Row', 0, 400], ['w', 'Width', 1, 26], ['h', 'Height', 1, 400]]; const off = (k) => (/[xy]$/.test(k) ? 1 : 0);
  // On a tablet, a block without a tablet place yet shows its desktop one. Typing a number gives the section its tablet layout.
  const at = (k) => (tablet && !(s.tablet === 'custom' && b.tw > 0) ? b[k.slice(1)] : b[k]);
  const place = (k, v) => (tablet ? S.update((x) => { const t = tabletOn(S.findSection(x, s.id)); const y = t?.blocks.find((q) => q.id === b.id); if (y) y[k] = v; }) : edit((y) => { y[k] = v; }));
  const T = {
    Content: () => html`${N(of('Content'))}${F('Content')}`,
    Design: () => html`${N(of('Design'))}${F('Design')}`,
    Layout: () => html`${d?.variants?.length > 1 && html`<div class="f" role="group" aria-label="Layout"><span>Layout</span><div class="radios">${d.variants.map(([k, l]) => html`<button type="button" aria-pressed=${q.variant === k} onClick=${() => edit((y) => { y.sec.variant = k; })}>${l}</button>`)}</div></div>`}${N(of('Layout'))}${d && html`<${Fields} c=${c} fields=${pick('align')} value=${q.style} onChange=${(k, v) => edit((y) => { y.sec.style[k] = v; })} />`}
      <div class="f" role="group" aria-label="Place on the grid"><span>${phone && s.phone === 'custom' ? 'Place on the phone grid' : tablet ? 'Place on the tablet grid' : 'Place on the grid'}</span><div class="place">${P.map(([k, l, lo, hi]) => html`<label>${l}<input type="number" value=${at(k) + off(k)} min=${lo + off(k)} max=${hi} onChange=${(e) => { const v = Math.round(+e.target.value) - off(k); if (Number.isFinite(v)) place(k, Math.max(lo, Math.min(hi, v))); }} /></label>`)}</div></div>
      <${LineUp} cmd=${cmd} /><div class="stackb two"><button type="button" class="b ghost" onClick=${() => cmd('wide')}>Full width</button><button type="button" class="b ghost" onClick=${() => cmd('bleed')}>To the page edges</button><button type="button" class="b ghost" onClick=${() => cmd('front')}>Bring to front</button><button type="button" class="b ghost" onClick=${() => cmd('back')}>Send to back</button>${s.phone !== 'custom' && html`<button type="button" class="b ghost" onClick=${() => cmd('up')}>Earlier on phones</button><button type="button" class="b ghost" onClick=${() => cmd('down')}>Later on phones</button>`}</div>${F('Layout')}`,
    // How the block arrives on the published site. Changing a setting plays it once on the canvas.
    Animation: () => html`<${Fields} c=${c} fields=${BLOCK.filter((f) => f.tab === 'Animation')} value=${b} onChange=${(k, v, live) => { edit((y) => { y[k] = v; }, live && k); if (!live || k !== 'animd') play(b.id, 160); }} />
      ${b.anim && b.anim !== 'none' && html`<button type="button" class="b ghost wide" onClick=${() => play(b.id)}><${Icon} n="play" s="16" />Play animation</button>`}`
  };
  return html`<${Tabs} list=${Object.keys(T)} tab=${tab} set=${setTab} label="Block settings" /><div class="pbody" key=${tab}>${T[tab]()}</div>`;
}
function BlockList({ S, s, choose, add }) {
  const l = [...s.blocks].reverse(), n = l.length; // The front block comes first.
  return html`<div class="f" role="group" aria-label="Blocks"><span>Blocks <em>${n || ''}</em></span><${Sortable} items=${l} cls="rows" onMove=${(a, b) => S.update((d) => { move(S.findSection(d, s.id).blocks, n - 1 - a, n - 1 - b); })}>${(b, i, h) => html`<div class="rowh"><span class="grip" ...${h}><${Icon} n="grip" /></span><span class="bk"><${BIcon} b=${b} /></span><button type="button" class="rt2" onClick=${() => choose(b.id)}>${called(b)}</button><${IconBtn} n="trash" label=${'Delete ' + called(b)} onClick=${() => S.update((d) => { run(S.findSection(d, s.id), 'del', [b.id]); })} /></div>`}<//>${n > 1 && html`<small>The first one is in front. Drag to change the layers.</small>`}<button type="button" class="b full" onClick=${add}><${Icon} n="plus" s="16" /> Add block</button></div>`;
}

/* ---------- floating section editor ---------- */
const inLayout = (f) => LAYOUT.has(f.key) && !f.grid; // The rows of a table are its content, not its layout.
const LAYOUT = new Set(['height', 'pos', 'size', 'columns', 'cols', 'gap', 'ratio', 'captions', 'split', 'shape', 'valign', 'rows', 'mrows', 'fill', 'vpos', 'guide', 'tablet', 'phone', 'stack', 'showImage', 'showText', 'showDate', 'showPrice', 'monday', 'flip', 'lightbox', 'autoplay', 'speed', 'angle', 'reverse', 'mark', 'outline', 'mono', 'start']);
const LOOK = new Set(['overlay', 'treat', 'pshape', 'bshape', 'look']);
const SF = Object.fromEntries(STYLE_FIELDS.map((f) => [f.key, f])); const pick = (...k) => k.map((x) => SF[x]);
const FX = { none: '#fff', grid: 'linear-gradient(#9fb2b8 1px,transparent 1px) 0 0/10px 10px,linear-gradient(90deg,#9fb2b8 1px,transparent 1px) 0 0/10px 10px,#fff', ruled: 'repeating-linear-gradient(#fff 0 9px,#9fb2b8 9px 10px)', stripes: 'repeating-linear-gradient(-58deg,#cfdadd 0 8px,#fff 8px 16px)' };
const EDGE = { none: 'M0 0H60V30H0z', slant: 'M0 0H60V20L0 32z', slant2: 'M0 0H60V32L0 20z', curve: 'M0 0H60V20Q30 42 0 20z', dip: 'M0 0H60V32Q30 10 0 32z', wave: 'M0 0H60V26Q45 14 30 26T0 26z', zig: 'M0 0H60V30l-6-8-6 8-6-8-6 8-6-8-6 8-6-8-6 8-6-8-6 8z', torn: 'M0 0H60V28l-5-3-4 4-6-5-5 4-7-3-6 5-5-5-6 3-5-4-6 5-5-3z' };
const Tiles = ({ f, v, set, draw }) => html`<div class="f" role="group" aria-label=${f.label}><span>${f.label}</span><div class="vis">${f.options.map(([k, l]) => html`<button type="button" aria-pressed=${v === k} onClick=${() => set(k)}>${draw(k)}<span>${l}</span></button>`)}</div></div>`;
function SectionTabs({ S, s, c, choose, add, swap }) {
  const [tab, setTab] = useState('Content'); const d = SECTIONS[s.type]; const t = S.doc.theme;
  const set = (k, v, live) => S.update((x) => { const t = S.findSection(x, s.id); t[k] = v; if (k === 'tablet' && v === 'custom') tabletOn(t); }, live && s.id + k);
  const setStyle = (k, v, live) => S.update((x) => { S.findSection(x, s.id).style[k] = v; }, live && s.id + 'st' + k);
  const F = (fields) => html`<${Fields} c=${c} fields=${fields} value=${s} onChange=${set} />`; const ST = (fields) => html`<${Fields} c=${c} fields=${fields} value=${s.style} onChange=${setStyle} />`;
  const T = {
    Content: () => html`<${BlockList} S=${S} s=${s} choose=${choose} add=${add} />${canSplit(unwrap(s)) && html`<div class="f note"><small>This content is one block. Split it to move its heading, text and buttons on their own.</small><div class="stackb"><button type="button" class="b ghost" onClick=${() => swap(split(unwrap(s)))}>Split into separate blocks</button></div></div>`}`,
    Layout: () => html`${d.variants?.length > 1 && html`<div class="f" role="group" aria-label="Layout"><span>Layout</span><div class="radios">${d.variants.map(([k, l]) => html`<button type="button" aria-pressed=${s.variant === k} onClick=${() => set('variant', k)}>${l}</button>`)}</div></div>`}${F(d.fields.filter((f) => inLayout(f)))}${ST(pick(...(s.type === 'free' ? [] : ['width']), 'align', 'room', 'padTop', 'padBottom', 'line', 'show', 'anchor', 'lang'))}`,
    Background: () => html`${F(d.fields.filter((f) => LOOK.has(f.key)))}<${Tiles} f=${SF.fx} v=${s.style.fx} set=${(v) => setStyle('fx', v)} draw=${(k) => html`<i style=${`background:${FX[k]}`}></i>`} /><${Tiles} f=${SF.edge} v=${s.style.edge} set=${(v) => setStyle('edge', v)} draw=${(k) => html`<svg viewBox="0 0 60 36"><path d=${EDGE[k]} /></svg>`} />${ST(pick('image', 'dim', 'ink', 'look', 'still', 'bg', ...(/"(?:yt|ys|vm):/.test(JSON.stringify(s)) ? ['vcol'] : [])))}`,
    Colors: () => html`<p class="lede">Color themes come from your palette in Styles.</p><div class="themes">${SF.scheme.options.map(([k, l]) => { const v = { base: scheme(t.bg, t.fg, t.accent, t.tint), tint: `--bg:${t.tint};`, inverse: `--bg:${t.fg};`, accent: `--bg:${t.accent};` }[k]; const ink = readableOn({ base: t.bg, tint: t.tint, inverse: t.fg, accent: t.accent }[k], ...({ inverse: [t.bg], accent: [t.bg] }[k] || [t.fg])); return html`<button type="button" aria-pressed=${s.style.scheme === k && !s.style.bg} style=${`${v}background:var(--bg);color:${ink}`} onClick=${() => S.update((x) => { const st = S.findSection(x, s.id).style; st.scheme = k; st.bg = ''; })}><strong style=${`font-family:${fontStack(t.heading)};font-weight:${t.headingWeight}`}>${l}</strong><em style=${`background:${k === 'accent' ? ink : t.accent}`}></em></button>`; })}</div>`
  };
  return html`<div class="ptabs" role="group" aria-label="Section settings">${Object.keys(T).map((k) => html`<button type="button" aria-pressed=${k === tab} onClick=${() => setTab(k)}>${k}</button>`)}</div><div class="pbody" key=${tab}>${T[tab]()}</div>`;
}
// What is chosen on the page, in the same panel as everything else. Back leads to the list of what is on the page.
const Inspect = ({ title, onClose, children, menu, back }) => html`<header class="qh"><button type="button" class="qback" onClick=${back || onClose} aria-label=${back ? 'Back to the section' : 'Back to this page'}><${Icon} n="back" s="20" /></button><h2>${title}</h2>${menu}</header><div class="insp">${children}</div>`;

// Everything on the page as a list. It is the way in for anyone who would rather not point at the canvas.
function PagePanel({ S, page, pick, choose, settings, add, header, footer }) {
  const name = (s) => (s.type === 'free' ? s.blocks.map((b) => b.words || b.sec?.heading || (b.sec && SECTIONS[b.sec.type].label)).find(Boolean) : s.heading) || SECTIONS[s.type].label, clean = (t) => String(t).replace(/\s+/g, ' ').slice(0, 60);
  const [open, setOpen] = useState(S.sel || '');
  return html`<header class="qh plain"><h2>${page?.title || 'This page'}</h2><${IconBtn} n="cog" label="Page settings" onClick=${settings} /></header><div class="qbody"><p class="lede">Choose a part here, or click it on the page.</p>
    <button type="button" class="orow fixed" onClick=${header}><${Icon} n="up" s="16" /><span>Header and menu</span></button>
    ${page?.sections?.length ? html`<${Sortable} items=${page.sections} cls="rows orows" onMove=${(a, b) => S.update((d) => { move(d.pages.find((x) => x.id === page.id).sections, a, b); })}>${(s, i, h) => html`<div class=${'rowh' + (s.id === S.sel ? ' cur' : '') + (s.hidden ? ' off' : '')}><span class="grip" ...${h}><${Icon} n="grip" /></span><button type="button" class="rt2" onClick=${() => pick(s.id)}>${clean(name(s))}${s.hidden && html`<em>Hidden</em>`}</button>${s.type === 'free' && s.blocks.length > 1 && html`<button type="button" class="ib" aria-expanded=${open === s.id} aria-label=${`Blocks in ${clean(name(s))}`} onClick=${() => setOpen(open === s.id ? '' : s.id)}><${Icon} n=${open === s.id ? 'up' : 'down'} s="16" /></button>`}</div>
      ${open === s.id && html`<ul class="oblk">${stackOrder(s.blocks).map((id) => s.blocks.find((b) => b.id === id)).map((b) => html`<li><button type="button" onClick=${() => choose(s.id, b.id)}><${BIcon} b=${b} /><span>${clean(b.words || b.sec?.heading || called(b))}</span></button></li>`)}</ul>`}`}<//>` : html`<p class="lede">This page is empty.</p>`}
    <button type="button" class="orow fixed" onClick=${footer}><${Icon} n="down" s="16" /><span>Footer</span></button>
    <button type="button" class="b wide" onClick=${add}><${Icon} n="plus" s="16" /> Add a section</button></div>`;
}
function AlertPanel({ S, c }) {
  const b = S.doc.bar;
  return html`<header class="qh plain"><h2>Alert</h2></header><div class="qbody"><p class="lede">A message across the top of every page, for closings, delays and emergencies. It goes live when you publish.</p><${Fields} c=${c} fields=${GROUPS.bar} value=${b} onChange=${(k, v, live) => S.update((d) => { d.bar[k] = v; }, live && 'bar' + k)} />
    ${!b.on && html`<div class="stackb">${[['delay', 'Two-hour delay', 'All schools open two hours late today.'], ['early', 'Early dismissal', 'All schools close at noon today.'], ['closed', 'Closed today', 'All schools are closed today because of the weather.']].map(([level, l, text]) => html`<button type="button" class="b ghost wide" onClick=${() => S.update((d) => { Object.assign(d.bar, { on: true, level, text, close: false }); })}>${l}</button>`)}</div>`}</div>`;
}

/* ---------- the workspace ---------- */
export function Workspace({ S, c, tab, sub, tabs, settings, publish, dirty, note, status, children }) {
  const [ids, setIds] = useState(false);
  const small = innerWidth < 821; const [panel, setPanel] = useState(small ? '' : 'page'); const [view, setView] = useState(''); const edit = !S.seller; const [float, setFloat] = useState(''); const [device, setDevice] = useState(innerWidth < 821 ? 'phone' : 'desktop'); const [adding, setAdding] = useState(null); const [pset, setPset] = useState(null); const [coll, setColl] = useState(''); const [iset, setIset] = useState(null); const [blocks, setBlocks] = useState([]); const [into, setInto] = useState(null); const [live, setLive] = useState(false); const [tour, setTour] = useState(() => takeTour(S.siteId)); const [cal, setCal] = useState(''), [news, setNews] = useState(''), [begin, setBegin] = useState(''), [menuOn, setMenu] = useState(false), autoPhone = useRef(false);
  // Saves anything still pending, then downloads the whole site as a zip that opens in Placard anywhere.
  const [exporting, setExporting] = useState(false);
  const takeOut = async () => { setExporting(true); try { await S.save(true); await saveZip(S.siteId); toast('Site exported. Keep the zip somewhere safe.'); } catch (e) { fail(e); } finally { setExporting(false); } };
  const { site, doc } = S; c = { ...c, page: doc.pages.find((p) => p.id === S.pageId) }; const base = `/site/${S.siteId}`; const page = doc.pages.find((p) => p.id === S.pageId);
  useEffect(() => {
    const k = (e) => { if (e.key === 'Escape' && float && !document.querySelector('dialog[open]')) { setFloat(''); return; } if (!(e.metaKey || e.ctrlKey)) return; const t = /^(INPUT|TEXTAREA)$/.test(e.target.tagName) && !['range', 'checkbox'].includes(e.target.type); const key = e.key.toLowerCase(); if (key === 's') { e.preventDefault(); S.save(true); } if (t || document.querySelector('dialog[open]')) return; if (key === 'z') { e.preventDefault(); e.shiftKey ? S.redo() : S.undo(); } if (key === 'y') { e.preventDefault(); S.redo(); } };
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  });
  useEffect(() => { setFloat(''); }, [tab]);
  useEffect(() => { if (S.openAccess) { S.openAccess = false; setFloat(''); setPanel('access'); } });
  const enter = (id) => { if (id) { S.setSel(id); S.scroll.current = id; } };
  // Opens one of the panels on the rail. Choosing the one that is open closes it, which leaves more room for the page.
  const open = (k) => { if (tab) go(base); setFloat(''); S.setSel(null); setBlocks([]); setView(''); setBegin(''); const next = !tab && !float && panel === k ? '' : k; setPanel(next); if (next === 'add') S.where.current(); };
  const onEvent = (m) => { if (m.type === 'copy') return copy(m.text); if (m.type === 'enter') return enter(m.id); if (m.type === 'select' && m.id === 'iend') return; if (m.type === 'select' && m.id === 'itop') { setFloat(''); return setIset(S.pageId); } if (m.type === 'addblock') { if (!page.sections.some((x) => x.id === m.id)) { const g = newSection('free', { blocks: [], rows: 8, gap: 12 }); S.update((d) => { d.pages.find((x) => x.id === S.pageId).sections.push(g); }); m = { ...m, id: g.id }; } setInto({ id: m.id, rows: m.rows }); S.setSel(m.id); setBlocks([]); setFloat(''); return setPanel('add'); } if (m.type === 'blockcmd') return command(m.cmd, m.id, m.ids, m.rows); if (m.type === 'select') { S.setSel(m.id); setBlocks(m.blocks || []); if (!m.text && !m.quiet) setFloat('section'); } else { S.setSel(null); setBlocks([]); setFloat(m.type); } };
  // Puts blocks into a section, turning the section into a grid first when it is not one yet.
  const place = (id, list, rows, at) => {
    const s = page.sections.find((x) => x.id === id); if (!s) return; const g = wrap(s, rows);
    S.update((d) => { const p = d.pages.find((x) => x.id === S.pageId), i = p.sections.findIndex((x) => x.id === id); if (i < 0) return; if (g !== s) p.sections[i] = structuredClone(g); addBlocks(p.sections[i], structuredClone(list), at); });
    S.setSel(g.id); setBlocks(list.map((b) => b.id)); S.scroll.current = list[0].id; setFloat('section');
  };
  // A calendar put on any page shows the events of the calendar page, and a news list the posts of the news page. The site
  // gets that page, in its menu, if it has none.
  const connect = () => S.update((d) => { let made = false; for (const s of d.pages.find((x) => x.id === S.pageId)?.sections || []) for (const q of s.type === 'calendar' ? [s] : (s.blocks || []).map((b) => b.sec)) if (q?.type === 'calendar' && !q.source && d.pages.find((x) => x.id === S.pageId).coll !== 'events') { made ||= !d.pages.some((p) => p.coll === 'events'); q.source = calendarPage(d); } if (made) toast('A Calendar page was added to your menu. Add events under Calendar at the side.');
    const here = d.pages.find((x) => x.id === S.pageId); let fresh = false; if (here && !here.coll) for (const q of allSections(here)) if (q.type === 'listing' && !q.source) { let n = d.pages.find((p) => p.coll === 'blog') || d.pages.find((p) => p.coll && p.coll !== 'events'); if (!n) { n = newCollection(d, uid(), 'blog', 'News', true); d.pages.push(n); fresh = true; } q.source = n.id; } if (fresh) toast('A News page was added to your menu. Write posts under News at the side.'); });
  // Puts a calendar or a list of news on the page being edited, already connected.
  const showOn = (type, source, heading) => { if (!page || page.kind === 'item' || page.id === source) return toast('Open the page you want it on first, then try again.', { bad: true }); const g = toGrid(newSection(type, { heading, source, ...(type === 'listing' ? { variant: 'grid', columns: 3, count: 3, more: false } : {}) })); S.update((d) => { d.pages.find((x) => x.id === S.pageId).sections.push(g); }); S.setSel(g.id); setBlocks(g.blocks.filter((b) => b.sec).slice(0, 1).map((b) => b.id)); S.scroll.current = g.id; setFloat('section'); toast(`Added to ${page.title}`); };
  const makeNews = () => { const id = uid(); S.update((d) => { d.pages.push(newCollection(d, id, 'blog', 'News', true)); }); setNews(id); toast('A News page was added to your menu.'); return id; };
  // The New button: each choice opens where that thing is made, with everything it needs in place.
  const fresh = { event: () => { S.update((d) => { calendarPage(d); }); setFloat(''); setPanel('calendar'); setBegin('event'); }, post: async () => { const id = doc.pages.find((p) => p.coll === 'blog')?.id || makeNews(); setFloat(''); setPanel('news'); const n = await newItem({ ...S, doc: S.now() }, id); if (n) setIset(n); }, page: () => { setFloat(''); setBegin('page'); setPanel('pages'); }, section: () => setAdding(page?.sections?.length || 0), alert: () => { setFloat(''); setPanel('alert'); } };
  const addBlock = (kind, type) => { putBlock(kind, type); if (type === 'calendar' || type === 'listing') connect(); };
  const putBlock = (kind, type) => { if (!into || !page?.sections?.some((x) => x.id === into.id)) { const g = newSection('free', { blocks: [], rows: 8, gap: 12 }), l = kind === 'ready' ? READY.find((r) => r.id === type).make() : [newBlock(kind, type ? { sec: newSection(type) } : {})]; addBlocks(g, structuredClone(l)); S.update((d) => { d.pages.find((x) => x.id === S.pageId).sections.push(structuredClone(g)); }); S.setSel(g.id); setBlocks(l.map((b) => b.id)); S.scroll.current = g.id; return setFloat('section'); } place(into.id, kind === 'ready' ? READY.find((r) => r.id === type).make() : [newBlock(kind, type ? { sec: newSection(type) } : {})], into.rows); };
  const command = (cmd, id, ids, rows) => {
    const s = page?.sections?.find((x) => x.id === id), l = s?.blocks?.filter((b) => ids?.includes(b.id)) || [];
    if (cmd === 'copy' || cmd === 'cut') { clip = structuredClone(l); if (cmd === 'copy') return toast(l.length === 1 ? 'Block copied' : `${l.length} blocks copied`); cmd = 'del'; }
    if (cmd === 'paste') return clip.length && place(id, copyBlocks(clip), rows);
    let next = ids; S.update((d) => { const t = S.findSection(d, id); if (t?.blocks) next = runOn(t, cmd, ids, device === 'tablet'); }); setBlocks(next);
    if (cmd === 'del') { if (float === 'section') setFloat(''); toast(l.length === 1 ? 'Block deleted. Undo brings it back.' : `${l.length} blocks deleted. Undo brings them back.`); }
  };
  const swap = (n) => { const old = S.sel; S.update((d) => { const p = d.pages.find((x) => x.id === S.pageId), i = p.sections.findIndex((x) => x.id === old); if (i >= 0) p.sections[i] = structuredClone(n); }); setBlocks([]); S.setSel(n.id); };
  const insert = (t, v) => { const s = toGrid(newSection(t, v ? { variant: v } : {})); S.update((d) => { d.pages.find((p) => p.id === S.pageId).sections.splice(adding, 0, s); }); S.scroll.current = s.id; S.setSel(s.id); setBlocks([]); setFloat('section'); setAdding(null); if (t === 'calendar' || t === 'listing') connect(); };
  const s = page?.sections?.find((x) => x.id === S.sel); const act = (a) => () => S.sectionAction(a, s.id); const chosen = (s?.blocks || []).filter((b) => blocks.includes(b.id)), b1 = chosen.length === 1 && chosen[0]; const cmd = (k) => command(k, s.id, blocks); const addTo = () => { setInto({ id: s.id, rows: 10 }); setFloat(''); setPanel('add'); };
  const home = () => { setPanel('page'); setView(''); if (tab) go(base); };
  // Takes someone to the thing an accessibility item is about, and opens it.
  const show = (x) => { if (x.phone) setDevice('phone'); if (x.tablet) setDevice('tablet'); if (x.page && x.page !== S.pageId) S.openPage(x.page); if (x.part === 'header' || x.part === 'footer') { setBlocks([]); return setFloat(x.part); } if (x.part === 'bar') { setFloat(''); return setPanel('alert'); } if (x.part === 'popup') return go(`${base}/marketing`); if (x.menu) return setPset(x.menu); const p = doc.pages.find((q) => q.id === x.page); if (x.section && p?.sections?.some((q) => q.id === x.section)) setTimeout(() => { S.setSel(x.section); S.scroll.current = x.block || x.section; setBlocks(x.block ? [x.block] : []); setFloat('section'); }, 60); else if (p?.kind === 'item') setIset(p.id); };
  const n = countOf(S), full = !!tab;
  const Panel = float === 'section' && s ? html`<${Inspect} key="sec" title=${chosen.length > 1 ? `${chosen.length} blocks` : b1 ? called(b1) : SECTIONS[s.type].label} back=${chosen.length ? () => setBlocks([]) : null} onClose=${() => { setFloat(''); setPanel('page'); }} menu=${chosen.length ? '' : html`<${Menu} label="Section options" items=${[{ label: 'Move up', run: act('up') }, { label: 'Move down', run: act('down') }, { label: 'Duplicate', run: act('dup') }, { label: s.hidden ? 'Show' : 'Hide', run: act('eye') }, { label: 'Delete', danger: true, run: act('del') }]} />`}>${chosen.length > 1 ? html`<${ManyBlocks} n=${chosen.length} cmd=${cmd} grouped=${!!chosen[0].grp && chosen.every((b) => b.grp === chosen[0].grp)} />` : b1 ? html`<${BlockTabs} key=${b1.id} S=${S} s=${s} b=${b1} c=${c} cmd=${cmd} phone=${device === 'phone'} tablet=${device === 'tablet'} />` : html`<${SectionTabs} key=${s.id} S=${S} s=${s} c=${c} choose=${(id) => { setBlocks([id]); S.scroll.current = id; }} add=${addTo} swap=${swap} />`}<//>`
    : float === 'header' || float === 'footer' ? html`<${Inspect} key=${float} title=${float === 'header' ? 'Header' : 'Footer'} onClose=${() => { setFloat(''); setPanel('page'); }}>${float === 'header' ? html`<${HeaderForm} S=${S} c=${c} onTab=${(t) => { setMenu(t === 'Phones'); if (t === 'Phones') { if (device === 'desktop') autoPhone.current = true; setDevice('phone'); } else if (autoPhone.current) { autoPhone.current = false; setDevice('desktop'); } }} />` : html`<${FooterForm} S=${S} c=${c} />`}<//>`
    : panel === 'alert' || float === 'bar' ? html`<${AlertPanel} S=${S} c=${c} />`
    : panel === 'calendar' ? html`<${CalendarPanel} S=${S} c=${c} cur=${cal} setCur=${setCal} pageSettings=${setPset} begin=${begin === 'event'} begun=${() => setTimeout(() => setBegin(''))} show=${(id) => showOn('calendar', id, doc.pages.find((p) => p.id === id).title)} />`
    : panel === 'news' ? html`<${NewsPanel} S=${S} c=${c} cur=${news} setCur=${setNews} settings=${setIset} pageSettings=${setPset} make=${makeNews} show=${(id) => showOn('listing', id, 'Latest news')} />`
    : panel === 'pages' ? html`<${PagesPanel} start=${begin === 'page' ? 'nav' : null} key=${begin === 'page' ? 'new' : 'pages'} S=${S} openPage=${(id) => S.openPage(id)} settings=${setPset} openColl=${(id) => { const k = doc.pages.find((p) => p.id === id)?.coll || S.now().pages.find((p) => p.id === id)?.coll; if (k === 'events') { setCal(id); return setPanel('calendar'); } if (k === 'blog') { setNews(id); return setPanel('news'); } setColl(id); setPanel('items'); }} openCss=${() => setPanel('css')} />`
    : panel === 'css' ? html`<${CssPanel} S=${S} back=${() => setPanel('pages')} ids=${ids} setIds=${setIds} />`
    : panel === 'items' && doc.pages.some((p) => p.id === coll) ? html`<${ItemsPanel} S=${S} c=${c} id=${coll} back=${() => setPanel('pages')} settings=${setIset} pageSettings=${() => setPset(coll)} />`
    : panel === 'design' ? html`<${StylesPanel} S=${S} c=${c} view=${view} setView=${setView} />`
    : panel === 'add' ? html`<header class="qh plain"><h2>Add</h2></header><${BlockPicker} onPick=${addBlock} addSection=${() => { const i = page.sections.findIndex((x) => x.id === into?.id); setAdding(i < 0 ? page.sections.length : i + 1); }} />`
    : panel === 'access' ? html`<${AccessPanel} S=${S} c=${c} Head=${Head} show=${show} />`
    : panel === 'page' && !S.seller ? html`<${PagePanel} S=${S} page=${page} pick=${(id) => { setBlocks([]); S.setSel(id); S.scroll.current = id; setFloat('section'); }} choose=${(sid, id) => { S.setSel(sid); setBlocks([id]); S.scroll.current = id; setFloat('section'); }} settings=${() => (page.kind === 'item' ? setIset(page.id) : setPset(page.id))} add=${() => setAdding(page.sections.length)} header=${() => setFloat('header')} footer=${() => setFloat('footer')} />` : null;
  const on = (k) => !full && (float ? k === (float === 'bar' ? 'alert' : 'page') : panel === k || (k === 'pages' && ['css', 'items'].includes(panel)));
  const Plate = ({ k, pic, label, badge }) => html`<button type="button" class="plate" data-r=${k} aria-pressed=${on(k)} onClick=${() => open(k)}><${Pic} n=${pic} s="24" /><span>${label}</span>${badge > 0 && html`<i class="cnt">${badge}<span class="sr"> to finish</span></i>`}</button>`;
  const Go = ({ k, pic, label, badge }) => html`<${A} href=${`${base}/${k}`} cls="plate" data-r=${k} aria-current=${tab === k ? 'page' : undefined}><${Pic} n=${pic} s="24" /><span>${label}</span>${badge > 0 && html`<i class="cnt">${badge}<span class="sr"> new</span></i>`}<//>`;
  const rest = tabs.filter(([k]) => !['files', 'inbox'].includes(k)), has = (k) => tabs.find(([x]) => x === k);
  const Rail = html`<nav class="rail" aria-label="Site tools"><${A} href="/" cls="railmark" aria-label="Placard, all sites"><${Mark} /><//>${!S.seller && html`<${Plate} k="page" pic="uipage" label="This page" /><${Plate} k="pages" pic="file" label="Pages" /><${Plate} k="add" pic="uiadd" label="Add" /><${Plate} k="design" pic="palette" label="Design" /><${Plate} k="calendar" pic="calendar" label="Calendar" /><${Plate} k="news" pic="news" label="News" /><${Plate} k="alert" pic="megaphone" label="Alert" /><${Plate} k="access" pic="access" label="Access" badge=${n.n} />`}
    ${has('files') && html`<${Go} k="files" pic="camera" label="Files" />`}${has('inbox') && html`<${Go} k="inbox" pic="mail" label="Inbox" badge=${has('inbox')[2]} />`}${rest.length > 0 && html`<${Menu} label="More tools" cls=${'plate' + (rest.some(([k]) => k === tab) ? ' here' : '')} text=${html`<${Pic} n="store" s="24" /><span>More</span>`} align="side" items=${rest.map(([k, l]) => ({ label: l, on: tab === k, run: () => go(`${base}/${k}`) }))} />`}${!S.seller && html`<${Go} k="settings" pic="tools" label="Settings" />`}</nav>`;
  // When a panel replaces the button that opened it, the keyboard lands in the new panel instead of at the top of the page.
  const pkey = (float || panel) + (panel === 'items' ? coll : '') + (float ? S.sel + blocks : view), wasKey = useRef(pkey);
  useEffect(() => { if (wasKey.current === pkey) return; wasKey.current = pkey; if (document.activeElement === document.body) document.getElementById('work')?.focus({ preventScroll: true }); }, [pkey]);
  const pageList = doc.pages.filter((p) => p.kind === 'page');
  return html`<div class=${'wk' + (full ? ' full' : '') + (!full && Panel ? ' open' : '')}>${(full || Panel) && html`<a class="skipto" href="#work" onClick=${(e) => { e.preventDefault(); document.getElementById('work')?.focus(); }}>Skip to ${full ? 'the page' : 'the panel'}</a>`}${Rail}
    <header class="bar"><div class="bar-l">${full ? html`<strong class="bar-n">${site.name}</strong>` : html`<h1 class="bar-n">${site.name}</h1>`}${!full && html`<label class="pgsel"><span class="sr">Page</span><select value=${page?.kind === 'item' ? '' : S.pageId} onChange=${(e) => e.target.value && S.openPage(e.target.value)}>${page?.kind === 'item' && html`<option value="" selected>${page.title}</option>`}${pageList.map((p) => html`<option value=${p.id} selected=${p.id === S.pageId}>${p.title}</option>`)}</select></label>`}<span class=${'stat ' + status} role="status">${note || { saved: 'Saved', saving: 'Saving', error: 'Not saved' }[status]}</span></div>
      ${!full && !S.seller && html`<div class="newm"><${Menu} label="New" cls="newb" text=${html`<${Icon} n="plus" s="18" /><span>New</span>`} items=${[{ label: 'Event', run: fresh.event }, { label: 'News post', run: fresh.post }, { label: 'Page', run: fresh.page }, { label: 'Section on this page', run: fresh.section }, { label: 'Alert across the site', run: fresh.alert }]} /></div>`}${!full && html`<div class="bar-c">${edit && html`<${IconBtn} n="undo" label="Undo" disabled=${!S.canUndo} onClick=${S.undo} /><${IconBtn} n="redo" label="Redo" disabled=${!S.canRedo} onClick=${S.redo} />`}<span class="devs" role="group" aria-label="Page size">${['desktop', 'tablet', 'phone'].map((x) => html`<${IconBtn} n=${x} label=${{ desktop: 'Computer', tablet: 'Tablet', phone: 'Phone' }[x] + ' size'} active=${device === x} onClick=${() => setDevice(x)} />`)}</span></div>`}
      <div class="bar-r">${!full && html`<button type="button" class="tadd" onClick=${() => setLive(true)}><${Icon} n="play" s="18" /><span>Preview</span></button>`}${(LOCAL || !site.role || ['owner', 'admin'].includes(site.role)) && !full && html`<button type="button" class="tadd" title="Download the whole site as a zip" disabled=${exporting} onClick=${takeOut}><${Icon} n="download" s="18" /><span>${exporting ? 'Exporting' : 'Export'}</span></button>`}${site.published && html`<a class="tadd" href=${site.url} target="_blank" rel="noopener"><${Icon} n="open" /><span>View site<span class="sr"> in a new tab</span></span></a>`}
        ${!S.seller && html`<button type="button" class=${'gatebtn ' + (S.checking ? 'run' : n.n ? 'no' : 'yes')} onClick=${() => { if (tab) go(base); setFloat(''); setPanel('access'); }}><${Pic} n=${n.n ? 'alert' : 'shield'} s="18" /><span>${S.checking ? 'Checking' : n.n ? `${n.n} to finish` : 'Clear'}</span></button><button type="button" class=${'b ' + (n.n ? 'ghost' : 'go')} disabled=${(!dirty && !n.n) || site.suspended || !!note || !!S.checking} onClick=${publish}>${dirty ? 'Publish' : 'Published'}</button>`}</div></header>
    ${full ? html`<div class="qread" id="work" tabindex="-1">${tab === 'settings' ? html`<${SettingsView} S=${S} base=${base} sub=${sub} settings=${settings} tabs=${[]} close=${home} tour=${!S.seller && (() => { go(base); setPanel('page'); setTour(true); })}>${children}<//>` : children}</div>`
      : html`${Panel && html`<aside class="panel" id="work" tabindex="-1" aria-label="Panel"><div class="qslide" key=${(float || panel) + (panel === 'items' ? coll : '') + (float ? S.sel : view)}>${Panel}</div><button type="button" class="pclose" onClick=${() => { setFloat(''); S.setSel(null); setBlocks([]); setPanel(''); }}><${Icon} n="x" s="16" />Close panel</button></aside>`}<main class="stage" aria-label="Your page"><${Canvas} S=${S} device=${device} edit=${edit} add=${setAdding} onEvent=${onEvent} covered=${false} blocks=${blocks} ids=${ids && panel === 'css'} menu=${menuOn && device !== 'desktop'} /></main>`}
    ${live && html`<${Live} S=${S} onClose=${() => setLive(false)} />`}
    ${tour && !tab && html`<${Tour} openPanel=${(k) => { setFloat(''); setPanel(k); }} onClose=${() => setTour(false)} />`}
    ${adding != null && html`<${AddSection} S=${S} onClose=${() => setAdding(null)} onPick=${insert} />`}
    ${iset && doc.pages.some((p) => p.id === iset) && html`<${ItemSettings} S=${S} id=${iset} c=${c} onClose=${() => setIset(null)} />`}
    ${pset && html`<${PageSettings} S=${S} id=${pset} c=${c} onClose=${() => setPset(null)} openPage=${(id) => S.openPage(id)} />`}</div>`;
}
