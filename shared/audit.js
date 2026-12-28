// The publish gate. auditDoc reads a site the way a careful reviewer would and lists what is wrong with it.
// The same code runs in the editor and on the server, and a site with anything in `errors` or `review` is not published.
//
//   errors  a known failure. It has to be fixed.
//   review  something software cannot judge, such as whether captions are accurate. A person has to look and sign.
//   advice  worth a look. It never blocks anything.
//
// The editor also runs axe-core on every finished page (web/check.js). That needs a browser, so the server relies on this file.
import { SECTIONS, vtt } from './sections.js';
import { COLLECTIONS, pathOf, parentOf } from './collections.js';
import { makeCtx, renderPage } from './render.js';
import { contrast } from './theme.js';
import { plain } from './sanitize.js';
import { DEMO } from './demo.js';
import { WEB_ID, webId, embedInfo, embedCode, isHex } from './util.js';

export const hash = (s) => { let a = 0x811c9dc5, b = 0x1000193; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193); b = Math.imul(b ^ c, 0x85ebca6b); } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };

// Every rule: the WCAG success criterion it belongs to, a short title, and why it matters to a person.
export const RULES = {
  contact: ['Policy', 'Say who to contact about accessibility', 'People who hit a barrier need someone to tell. The contact goes on your accessibility statement.'],
  alt: ['1.1.1', 'Describe this picture', 'People who cannot see it hear the description instead.'],
  altname: ['1.1.1', 'Replace the file name with a description', 'A screen reader would read the file name aloud.'],
  captions: ['1.2.2', 'Add captions to this video', 'People who are deaf or hard of hearing need the words on screen.'],
  transcript: ['1.2.1', 'Add a transcript of this recording', 'People who cannot hear it need the words in writing.'],
  crowd: ['1.4.3', 'Two pieces of text overlap', 'Neither can be read where they cross.'],
  overlap: ['1.4.3', 'Text sits on top of a picture or shape', 'It can be impossible to read, depending on what is behind it.'],
  linktext: ['2.4.4', 'Say where this link goes', 'Screen readers can list links on their own. "Click here" says nothing there.'],
  deadlink: ['4.1.2', 'This link does not go anywhere', 'Someone using a keyboard cannot reach a link with no address.'],
  nolabel: ['3.3.2', 'Give this form field a label', 'Without one, nobody using a screen reader knows what to type.'],
  choices: ['3.3.2', 'Add choices to this field', 'It has nothing to choose from.'],
  embedname: ['4.1.2', 'Name this embed', 'The name is read aloud before someone steps into the frame.'],
  embedcode: ['4.1.2', 'Use a different embed code', 'This one is a script, or has no player address, so nothing would show. Ask the video site for its iframe code, or link to the video instead.'],
  vidname: ['2.4.4', 'Give this video a title', 'The title is what a screen reader says for the link.'],
  title: ['2.4.2', 'Give this page its own name', 'The name is the first thing a screen reader says, and it labels the browser tab.'],
  tablecap: ['1.3.1', 'Say what this table shows', 'People hear this first and decide whether to go through the rows.'],
  lang: ['3.1.1', 'Set the language of the site', 'Screen readers use it to choose a voice.'],
  'v-video': ['1.2.2, 1.2.5', 'Check the captions on this video', 'Automatic captions get names and terms wrong.'],
  'v-audio': ['1.2.1', 'Check this transcript', 'Software cannot tell whether it matches the recording.'],
  'v-doc': ['1.1.1, 1.3.1', 'Check this document', 'A file you link to has to be as usable as the page itself.'],
  'v-embed': ['2.1.1', 'Check this embed', 'It comes from another company, and Placard cannot see inside it.'],
  'v-alts': ['1.1.1', 'Read through your picture descriptions', 'Software can tell that a description exists. Only a person can tell whether it is right.'],
  'v-keys': ['2.1.1, 1.4.10', 'Go through the site with a keyboard', 'Ten minutes with the Tab key finds problems that no checker can.'],
  'v-css': ['1.4.3, 2.4.7', 'Check your custom CSS', 'Your own CSS can undo what Placard does to keep the site usable.'],
  sample: ['Good practice', 'Finish this notice', 'It still holds the instructions that came with the template.'],
  bold: ['1.3.1', 'Use a real heading', 'A line of bold text looks like a heading, but a screen reader skips past it.'],
  longalt: ['1.1.1', 'Shorten this description', 'One or two sentences is enough. Put anything longer on the page.']
};
// The statement a person signs, word for word.
export const SIGN = {
  'v-video': 'I watched it with the captions on. They match what is said, name the speakers, and include important sounds. Anything important that is only shown is also spoken, or is in the transcript.',
  'v-audio': 'I listened to it, and the transcript matches.',
  'v-doc': 'I ran the accessibility checker in Acrobat, Word or Google Docs on it. It has real text rather than a scan, headings, descriptions for pictures, and a reading order that makes sense.',
  'v-embed': 'I used it with only the keyboard, and everything in it could be reached and left again.',
  'v-alts': 'I read every description next to its picture. Each one says what matters about the picture on that page.',
  'v-keys': 'I went through the main pages with only the Tab, Enter, Space and arrow keys. I could always see where I was, reach everything and get back out. I also zoomed to 200% and could still read and use every page.',
  'v-css': 'I checked the site again after my last CSS change. Text is still easy to read, and I can still see which link or button has the focus.'
};

const VAGUE = /^(click|tap|press)?\s*(here|this|this link|this page|link|more|read more|learn more|more info|more information|details|see more|continue|go|download|view|open|info|website|page)\s*[.!>\u00bb\u2192]*$/i;
const FILEISH = /^[\w\s()+,-]*\.(jpe?g|png|gif|webp|avif|svg|tiff?|heic|bmp)$|^(img|dsc|dscn|dscf|image|photo|picture|screenshot|scan|untitled)[\s_-]*\(?\d*\)?$/i;
const TEXTY = new Set(['heading', 'text', 'quote', 'button', 'section', 'social']), SOLID = new Set(['image', 'video', 'shape', 'section', 'embed']);

export function auditDoc(doc, media = {}) {
  const errors = [], review = [], advice = [], seen = new Set(), signed = doc.a11y.signed;
  const live = doc.pages.filter((p) => p.kind === 'page' || (p.kind === 'item' && p.status === 'live' && parentOf(doc, p))); // Scheduled posts count: they go up on their own.
  const add = (list, rule, at, text, extra = {}) => { const id = [rule, at.page || '', at.section || '', at.block || '', extra.key || text].join('|'); if (seen.has(id)) return; seen.add(id); list.push({ id: hash(id), rule, wcag: RULES[rule][0], title: RULES[rule][1], why: RULES[rule][2], text, ...at, ...extra }); };
  const sign = (rule, key, at, text, extra = {}) => { const done = signed[key]; if (!done) add(review, rule, at, text, { key, sign: SIGN[rule], ...extra }); };
  const deco = new Set(doc.a11y.deco), described = new Map();
  const row = (id) => (id.startsWith('demo:') ? DEMO[id.slice(5)] && { kind: 'image', alt: DEMO[id.slice(5)].alt, name: id.slice(5), demo: true } : media[id]);

  const picture = (id, at) => {
    if (!id || WEB_ID.test(id)) return; const m = row(id); if (!m || m.kind !== 'image' || deco.has(id)) return; const alt = (m.alt || '').trim();
    if (!alt) return add(errors, 'alt', at, m.name || 'A picture', { media: id });
    if (FILEISH.test(alt) || alt === m.name) return add(errors, 'altname', at, `\u201c${alt}\u201d`, { media: id });
    if (alt.length > 300) add(advice, 'longalt', at, `${alt.length} characters`, { media: id });
    if (!m.demo) described.set(id, alt);
  };
  const file = (id, at) => { const m = row(id); if (m && m.kind === 'file') sign('v-doc', 'doc:' + id, at, m.name, { media: id }); };
  const link = (href, words, at, what = 'Link') => {
    const h = String(href || '').trim(), t = plain(words || '').trim(), f = /^media:(\S+)$/.exec(h);
    if (f) { if (!row(f[1])) add(errors, 'deadlink', at, `${what} \u201c${t}\u201d points to a file that was deleted`); else file(f[1], at); }
    if (/^page:/.test(h) && !doc.pages.some((p) => p.id === /^page:(\w+)/.exec(h)?.[1])) add(errors, 'deadlink', at, `${what} \u201c${t}\u201d points to a page that was deleted`);
    if (/^https?:.*\.pdf($|[?#])/i.test(h)) sign('v-doc', 'url:' + hash(h), at, h, { url: h });
    if (t && VAGUE.test(t)) add(errors, 'linktext', at, `${what} \u201c${t}\u201d`); else if (/^(https?:\/\/|www\.)\S+\/\S+$/i.test(t)) add(errors, 'linktext', at, `${what} shows a web address: ${t.slice(0, 60)}`);
  };
  const button = (b, at) => { if (!b.btn) return; if (!String(b.href || '').trim()) add(errors, 'deadlink', at, `Button \u201c${b.btn}\u201d`); else link(b.href, b.btn, at, 'Button'); };
  const film = ({ url, media: id, loop, cues, script, title, embed: code, out }, at) => {
    // A pasted code for another company's player, or a cover that links out to the video.
    if (!row(id) && !webId(url || '')) {
      const e = code && embedCode(code);
      if (code && !e?.src) add(errors, 'embedcode', at, title || 'A video'); else if (e?.src && webId(e.src)) url = e.src;
      else if (e?.src) { if (!(title || '').trim()) add(errors, 'embedname', at, 'Video player'); sign('v-video', 'vid:' + hash(e.src), at, title || e.src, { url: e.src }); return sign('v-embed', 'emb:' + hash(e.src), at, title || e.src, { url: e.src }); }
      else if (out) { if (!(title || '').trim()) return add(errors, 'vidname', at, 'Video link'); return link(out, title, at, 'Video link'); }
    }
    const w = id && WEB_ID.test(id) ? id : webId(url || ''); if (loop) return;
    if (w) return sign('v-video', 'vid:' + w.replace(/[^\w:.-]/g, ''), at, title || url || 'A video', { video: w });
    const m = id && row(id); if (!m || m.kind !== 'video') return;
    if (!vtt(cues)) return add(errors, 'captions', at, title || m.name, { media: id }); sign('v-video', `vid:${id}:${hash(cues + (script || ''))}`, at, title || m.name, { media: id });
  };
  const sound = ({ media: id, script, title }, at) => { const m = id && row(id); if (!m || m.kind !== 'audio') return; if (!(script || '').trim()) add(errors, 'transcript', at, title || m.name, { media: id }); else sign('v-audio', `aud:${id}:${hash(script)}`, at, title || m.name, { media: id }); };
  const embed = (url, name, at) => { if (webId(url || '')) return film({ url, title: name }, at); const e = embedInfo(url); if (!e) return; if (!(name || '').trim()) add(errors, 'embedname', at, `${e.type[0].toUpperCase()}${e.type.slice(1)} embed`); sign('v-embed', 'emb:' + hash(url), at, name || url, { url }); };
  const rich = (h, at) => {
    for (const m of String(h || '').matchAll(/<a href="([^"]*)">([\s\S]*?)<\/a>/g)) link(m[1].replace(/&amp;/g, '&'), m[2], at);
    for (const m of String(h || '').matchAll(/<p[^>]*><strong>([^<]{2,80})<\/strong><\/p>/g)) if (!/[.:,]$/.test(plain(m[1]))) add(advice, 'bold', at, `\u201c${plain(m[1])}\u201d`);
  };
  // Goes through a section by its own field list, so new section types are covered as soon as they are added.
  const LABEL = { quicklinks: 'title', projects: 'title', tiles: 'title', credits: 'title', documents: 'title', links: 'title' };
  const fields = (list, o, at, type) => {
    for (const f of list) {
      const v = o[f.key]; if (v == null || v === '') continue;
      if (f.type === 'media') picture(v, at);
      if (f.type === 'gallery') for (const g of v) { picture(g.media, at); if (WEB_ID.test(g.media)) film({ media: g.media, title: g.caption }, at); if (g.href) link(g.href, g.caption || row(g.media)?.alt || '', at, 'Picture link'); }
      if (f.type === 'rich') rich(v, at);
      if (f.type === 'items' && f.key !== 'blocks') for (const x of v) fields(f.fields, x, at, type);
    }
    if ('btn' in o && 'href' in o && type !== 'events') button(o, at); else if ('href' in o && LABEL[type] && LABEL[type] in o) { if (o[LABEL[type]] && !o.off) { if (!o.href && ['quicklinks', 'documents', 'links', 'projects'].includes(type)) add(errors, 'deadlink', at, `\u201c${o[LABEL[type]]}\u201d`); else if (o.href) link(o.href, o[LABEL[type]], at); } }
  };
  const section = (s, at) => {
    const d = SECTIONS[s.type]; if (!d) return; fields(d.fields, s, at, s.type); picture(s.style?.image, at);
    if (s.type === 'video') s.items.forEach((i) => film(i, at)); if (s.type === 'audio') s.items.forEach((i) => sound(i, at)); if (s.type === 'embed') embed(s.url, s.heading, at);
    if (s.type === 'contact') s.fields.forEach((f, i) => { if (f.kind === 'hidden') return; if (!f.label.trim()) add(errors, 'nolabel', at, `Field ${i + 1}`); if (['select', 'radio', 'many'].includes(f.kind) && !f.options.trim()) add(errors, 'choices', at, f.label || `Field ${i + 1}`); });
    if (s.type === 'table' && !s.caption.trim() && !s.heading.trim()) add(errors, 'tablecap', at, 'Table'); if (s.type === 'donate' && s.pay) link(s.pay, s.btn, at, 'Button');
  };

  const names = new Map();
  for (const p of live) {
    const here = { page: p.id, pageTitle: p.title }, name = (p.seoTitle || p.title).trim().toLowerCase();
    if (!name || name === 'untitled') add(errors, 'title', here, 'This page has no name'); else if (names.has(name)) add(errors, 'title', here, `Another page is also called \u201c${p.seoTitle || p.title}\u201d`); else names.set(name, p.id);
    for (const s of p.sections) {
      if (s.hidden) continue; const at = { ...here, section: s.id };
      if (s.type !== 'free') { section(s, at); continue; }
      picture(s.style.image, at);
      // On a tablet layout of its own, a block that has no place there yet keeps its desktop one.
      const tab = s.tablet === 'custom', bl = tab ? s.blocks.map((b) => (b.tw > 0 ? b : { ...b, tx: b.x, ty: b.y, tw: b.w, th: b.h })) : s.blocks;
      bl.forEach((b, i) => {
        const ab = { ...at, block: b.id };
        if (b.kind === 'section' && b.sec) section(b.sec, ab);
        if (b.kind === 'image') { picture(b.media, ab); if (b.href) link(b.href, row(b.media)?.alt || '', ab, 'Picture link'); }
        if (b.kind === 'text') rich(b.body, ab); if (b.kind === 'button') button(b, ab);
        const called = b.name && !/^(Video|Embed)$/.test(b.name) ? b.name : '';
        if (b.kind === 'video') film({ url: b.url, loop: b.loop, title: called, script: b.script }, ab); if (b.kind === 'embed') embed(b.url, called, ab);
        // Words over something drawn earlier in the same section, with no background of their own.
        if (!TEXTY.has(b.kind) || isHex(b.bg) || (b.kind === 'section' && ['hero', 'tiles'].includes(b.sec?.type))) return;
        const cross = (x, y, w, h, off) => bl.slice(0, i).find((o) => ['heading', 'text', 'quote', 'button', 'social'].includes(o.kind) && b.kind !== 'section' && o.on !== off && b[x] < o[x] + o[w] && o[x] < b[x] + b[w] && b[y] < o[y] + o[h] && o[y] < b[y] + b[h]);
        if ((b.on !== 'mobile' && cross('x', 'y', 'w', 'h', 'mobile')) || (s.phone === 'custom' && b.on !== 'desktop' && cross('mx', 'my', 'mw', 'mh', 'desktop'))) add(errors, 'crowd', ab, words(b)); else if (tab && b.on !== 'mobile' && cross('tx', 'ty', 'tw', 'th', 'mobile')) add(errors, 'crowd', { ...ab, tablet: true }, words(b));
        const hit = (x, y, w, h, off) => bl.slice(0, i).find((o) => (SOLID.has(o.kind) || isHex(o.bg)) && !(o.kind === 'section' && !['hero', 'gallery', 'projects', 'video', 'imageText', 'tiles'].includes(o.sec?.type)) && !clear(o, b, doc) && o.on !== off && b[x] < o[x] + o[w] && o[x] < b[x] + b[w] && b[y] < o[y] + o[h] && o[y] < b[y] + b[h]);
        if (b.on !== 'mobile' && hit('x', 'y', 'w', 'h', 'mobile')) add(errors, 'overlap', ab, words(b)); else if (s.phone === 'custom' && b.on !== 'desktop' && hit('mx', 'my', 'mw', 'mh', 'desktop')) add(errors, 'overlap', { ...ab, phone: true }, words(b)); else if (tab && b.on !== 'mobile' && hit('tx', 'ty', 'tw', 'th', 'mobile')) add(errors, 'overlap', { ...ab, tablet: true }, words(b));
      });
    }
    if (p.kind === 'item') { const type = parentOf(doc, p).coll, d = p.data; fields(COLLECTIONS[type].fields, d, here, type); if (type === 'blog') sound({ media: d.audio, script: d.script, title: p.title }, here); if (type === 'course') film({ url: d.video, media: d.media, cues: d.cues, script: d.script, title: p.title }, here); if (type === 'events' && d.btn) button(d, here); }
  }
  // Everything that is on every page.
  const all = { where: 'Every page' }; for (const id of [doc.logo, doc.header.logoPhone]) if (id && deco.has(id)) deco.delete(id); picture(doc.logo, { ...all, part: 'header' }); if (doc.header.logoPhone) picture(doc.header.logoPhone, { ...all, part: 'header' });
  if (doc.header.cta) button({ btn: doc.header.cta, href: doc.header.ctaHref }, { ...all, part: 'header' }); if (doc.header.cta && doc.header.cta2) button({ btn: doc.header.cta2, href: doc.header.cta2Href }, { ...all, part: 'header' });
  for (const l of [...doc.footer.links, ...doc.footer.groups.flatMap((g) => g.links)]) if (l.name) { if (!l.href) add(errors, 'deadlink', { ...all, part: 'footer' }, `\u201c${l.name}\u201d`); else link(l.href, l.name, { ...all, part: 'footer' }); }
  rich(doc.footer.text, { ...all, part: 'footer' }); if (/Replace this paragraph/.test(doc.footer.notice || '')) add(advice, 'sample', { ...all, part: 'footer' }, 'The notice in the footer');
  for (const p of doc.pages) if (p.kind === 'link') { if (!p.url) add(errors, 'deadlink', { ...all, menu: p.id }, `Menu link \u201c${p.title}\u201d`); else link(p.url, p.title, { ...all, menu: p.id }, 'Menu link'); }
  if (doc.popup.on) { picture(doc.popup.media, { ...all, part: 'popup' }); if (doc.popup.btn && !doc.popup.join) button({ btn: doc.popup.btn, href: doc.popup.href }, { ...all, part: 'popup' }); }
  if (doc.bar.on && doc.bar.href) link(doc.bar.href, doc.bar.text, { ...all, part: 'bar' });
  if (!doc.a11y.email && !doc.a11y.phone) add(errors, 'contact', { ...all, part: 'access' }, 'Add an email address or a phone number');

  // What a person has to look at. The key changes with the content, so a new picture or a new header asks again.
  if (described.size) { const l = [...described].sort(([a], [b]) => (a < b ? -1 : 1)); sign('v-alts', 'alts:' + hash(JSON.stringify(l)), all, `${l.length} ${l.length === 1 ? 'picture' : 'pictures'}`, { list: l }); }
  sign('v-keys', 'keys:' + hash(JSON.stringify([doc.header, doc.theme.heading, doc.theme.body, doc.theme.bodySize])), all, 'The whole site');
  if (doc.css.trim()) sign('v-css', 'css:' + hash(doc.css), all, `${doc.css.trim().split('\n').length} lines`);
  return { errors, review, advice, pages: live.length };
}
// A plain shape or a colored card is fine under text when its color is clear enough against the text.
function clear(o, b, doc) {
  const t = doc.theme; if (o.kind !== 'shape' && !isHex(o.bg)) return false; if (o.kind === 'section' || o.kind === 'image') return false;
  const bg = o.kind === 'shape' ? { bg: t.bg, tint: t.tint, accent: t.accent, accent2: t.accent2, fg: t.fg }[o.tone] : o.bg; if (!isHex(bg) || o.fade < 100) return false;
  // The text has to stay inside the shape, or part of it would sit on something else.
  if (o.kind === 'shape' && (o.shape !== 'rect' || o.turn || b.x < o.x || b.x + b.w > o.x + o.w || b.y < o.y || b.y + b.h > o.y + o.h)) return false;
  if (o.kind === 'shape' && o.tone === 'tint') return true; // Every color scheme keeps its text readable on its own tint.
  return b.kind !== 'section' && contrast(t.fg, bg) >= 7 && contrast(t.accent, bg) >= 4.5;
}
const words = (b) => `\u201c${(({ heading: b.words, text: plain(b.body || ''), quote: b.quote, button: b.btn })[b.kind] || b.name || 'Text').replace(/\s+/g, ' ').slice(0, 60)}\u201d`;

// One-press fixes. Each changes the document and says what it did.
export const FIX = {
  crowd: { label: 'Move it below', run: (d, i) => { const s = d.pages.find((p) => p.id === i.page)?.sections.find((x) => x.id === i.section), b = blockOf(d, i); if (!b) return; const o = s.blocks.filter((x) => x !== b); b.y = Math.max(...o.filter((x) => b.x < x.x + x.w && x.x < b.x + b.w).map((x) => x.y + x.h)); if (s.phone === 'custom') b.my = Math.max(...o.filter((x) => b.mx < x.mx + x.mw && x.mx < b.mx + b.mw).map((x) => x.my + x.mh)); if (s.tablet === 'custom' && b.tw > 0) { b.ty = Math.max(...o.filter((x) => x.tw > 0 && b.tx < x.tx + x.tw && x.tx < b.tx + b.tw).map((x) => x.ty + x.th), 0); s.trows = Math.max(s.trows || 1, b.ty + b.th); } s.rows = Math.max(s.rows || 1, b.y + b.h); } },
  overlap: { label: 'Put a solid background behind it', run: (d, i) => { const b = blockOf(d, i); if (b) { b.bg = d.theme.bg; b.pad = Math.max(b.pad || 0, 16); } } }
};
export const blockOf = (d, i) => d.pages.find((p) => p.id === i.page)?.sections.find((s) => s.id === i.section)?.blocks?.find((b) => b.id === i.block);

// Reads finished pages for anything that slipped past the rules above. Plain text work, so the server can do it too.
export function auditHtml(html) {
  const out = [], body = html.replace(/<(script|style)\b[\s\S]*?<\/\1>/g, '');
  const ids = [...body.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]), twice = ids.find((x, i) => ids.indexOf(x) !== i); if (twice) out.push(`Two parts of the page share the id ${twice}`);
  if (/<img(?![^>]*\salt=)[^>]*>/.test(body)) out.push('A picture has no description at all'); if (/<iframe(?![^>]*\stitle="[^"]+")[^>]*>/.test(body)) out.push('A frame has no title');
  const h = [...body.matchAll(/<h([1-6])((?:\s[^>]*)?)>/g)].filter((m) => !/<dialog/.test(body.slice(Math.max(0, m.index - 4000), m.index).split('</dialog>').pop())).map((m) => +(/aria-level="(\d)"/.exec(m[2])?.[1] || m[1]));
  if (h.filter((x) => x === 1).length !== 1) out.push('The page needs exactly one main heading');
  if (!/<html[^>]*\slang="[a-z]/.test(html)) out.push('The page has no language'); if (!/<title>[^<]+<\/title>/.test(html)) out.push('The page has no title'); if (!/class="skip"/.test(body)) out.push('The skip link is missing');
  return out;
}
// The whole gate: the document and every page it makes. Returns { ok, errors, review, advice, pages }.
export function gate(doc, media = {}, opts = {}) {
  const r = auditDoc(doc, media);
  for (const p of doc.pages.filter((p) => p.kind === 'page' || (p.kind === 'item' && p.status === 'live' && parentOf(doc, p)))) {
    const html = renderPage(makeCtx({ doc, page: p, media, isStatic: !!opts.isStatic }), { path: '/' + pathOf(doc, p) });
    for (const t of auditHtml(html)) r.errors.push({ id: hash(p.id + t), rule: 'page', wcag: '4.1.2', title: t, why: 'Assistive technology depends on this.', text: '', page: p.id, pageTitle: p.title });
  }
  return { ok: !r.errors.length && !r.review.length, ...r };
}
