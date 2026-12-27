// The full check: the rules in shared/audit.js, then axe-core on every finished page at computer and phone width.
import { BASE, LOCAL, BLOBS } from './env.js';
import { gate, hash } from '../shared/audit.js';
import { livePage, liveDoc } from './live.js';
import { parentOf } from '../shared/collections.js';

const FRAME = LOCAL ? BASE + '/audit.html' : '/audit-frame';
// Plain words for what axe finds most. Anything else uses axe's own sentence.
const SAY = {
  'color-contrast': ['Text is hard to read against its background', 'People with low vision need a stronger difference between text and background.'], reflow: ['The page scrolls sideways on a small screen', 'At 400% zoom, people should only have to scroll one way.'],
  'image-alt': ['A picture has no description', 'People who cannot see it get nothing.'], 'link-name': ['A link has no words', 'A screen reader would only say "link".'], 'button-name': ['A button has no words', 'A screen reader would only say "button".'],
  'heading-order': ['Headings skip a level', 'People move through a page by its headings.'], 'target-size': ['Something is too small to press', 'People with a tremor need at least 24 by 24 pixels.'], label: ['A form field has no label', 'Nobody using a screen reader would know what to type.'],
  'link-in-text-block': ['A link looks the same as the text around it', 'Color alone is not enough to find it.'], 'frame-title': ['An embed has no name', 'The name is read aloud before someone steps into it.']
};
const crit = (tags) => { const t = tags.map((x) => /^wcag(\d)(\d)(\d+)$/.exec(x)).find(Boolean); return t ? `${t[1]}.${t[2]}.${t[3]}` : 'Good practice'; };
const known = new Map(); // Finished page -> what was found, so an unchanged page is not checked twice.

export async function checkSite({ doc, media, siteId, onProgress = () => {}, cancelled = () => false }) {
  const quick = gate(doc, media, { isStatic: LOCAL }), all = liveDoc({ ...doc, pages: doc.pages.map((p) => (p.kind === 'item' && p.status === 'live' ? { ...p, date: '2000-01-01T00:00' } : p)) });
  const pages = all.pages.filter((p) => p.kind === 'page' || (p.kind === 'item' && parentOf(all, p))), found = []; let frame, waiting = null, failed = '';
  const box = document.createElement('div'); box.style.cssText = 'position:fixed;left:-9999px;top:0;width:1280px;height:900px;overflow:hidden;visibility:hidden'; box.setAttribute('aria-hidden', 'true');
  const on = (e) => { if (frame && e.source === frame.contentWindow && e.data?.ps && waiting && (e.data.type === waiting.type)) { const w = waiting; waiting = null; clearTimeout(w.t); w.ok(e.data); } };
  const next = (type) => new Promise((ok, no) => { waiting = { type, ok, t: setTimeout(() => { waiting = null; no(new Error('A page took too long to check. Try again.')); }, 30000) }; });
  addEventListener('message', on); document.body.append(box);
  try {
    for (const [i, p] of pages.entries()) {
      if (cancelled()) return null; onProgress(i, pages.length, p.title);
      const out = livePage(all, p.id, { media, siteId }), key = hash(out.html); let got = known.get(key);
      if (!got) {
        frame?.remove(); frame = document.createElement('iframe'); frame.setAttribute('sandbox', 'allow-scripts'); frame.title = 'Accessibility check'; frame.tabIndex = -1; frame.style.cssText = 'border:0;width:1280px;height:900px'; frame.src = FRAME;
        const ready = next('ready'); box.append(frame); await ready; const blobs = {}; for (const u of out.html.match(/blob:https?:[^"'\s),\\]+/g) || []) if (BLOBS.has(u)) blobs[u] = BLOBS.get(u);
        let r = next('result'); frame.contentWindow.postMessage({ ps: 1, type: 'page', id: p.id, html: out.html, blobs }, '*'); const a = await r; if (a.error) throw new Error(a.error);
        frame.style.width = '320px'; await new Promise((x) => setTimeout(x, 80)); r = next('result'); frame.contentWindow.postMessage({ ps: 1, type: 'again', id: p.id }, '*'); const b = await r; if (b.error) throw new Error(b.error);
        got = [...a.found.map((x) => ({ ...x, phone: false })), ...b.found.filter((x) => !a.found.some((y) => y.rule === x.rule && y.section === x.section && y.block === x.block && y.words === x.words)).map((x) => ({ ...x, phone: true }))]; known.set(key, got);
      }
      for (const x of got) {
        const every = !x.section && ['header', 'footer', 'bar', 'popup'].includes(x.part), id = hash([x.rule, every ? '' : p.id, x.section, x.block, x.part, x.words].join('|')); if (found.some((y) => y.id === id)) continue;
        const [title, why] = SAY[x.rule] || [x.help, x.detail]; found.push({ id, rule: 'axe', wcag: crit(x.tags), title, why, text: [x.words && `\u201c${x.words}\u201d`, x.phone && 'on small screens'].filter(Boolean).join(', '), detail: x.detail, ...(every ? { where: 'Every page', part: x.part } : { page: p.id, pageTitle: p.title }), section: x.section, block: x.block, phone: x.phone });
      }
    }
  } catch (e) { failed = e.message; } finally { removeEventListener('message', on); if (waiting) clearTimeout(waiting.t); box.remove(); }
  onProgress(pages.length, pages.length, ''); const errors = [...quick.errors, ...found.filter((x) => !quick.errors.some((q) => q.rule === 'page' && q.page === x.page && q.title === x.title))];
  return { ok: !errors.length && !quick.review.length && !failed, failed, errors, review: quick.review, advice: quick.advice, pages: pages.length, at: Date.now() };
}
