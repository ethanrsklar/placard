// A short guided tour of the editor. It runs once, right after someone creates their first site.
import { html, useState, useEffect, useRef, useLayoutEffect } from '../vendor/preact.js';
import { LOCAL } from './env.js';

const SEEN = 'ps-tour-seen', NEXT = 'ps-tour-site';
const store = (s, k, v) => { try { return v === undefined ? s.getItem(k) : v === null ? s.removeItem(k) : s.setItem(k, v); } catch { return null; } };
// Called before a new site is created. Only a first site, in a browser that has not seen the tour, gets one.
export const tourFor = (first) => first && !store(localStorage, SEEN);
export const planTour = (siteId) => store(sessionStorage, NEXT, siteId);
// True once, when the editor opens the site the tour was planned for.
export function takeTour(siteId) { if (store(sessionStorage, NEXT) !== siteId) return false; store(sessionStorage, NEXT, null); return true; }
const finish = () => store(localStorage, SEEN, '1');

// sel is what to point at. open is the panel to show for the step.
export const STEPS = [
  { title: 'Welcome to your new site', text: 'Here is a quick look around. It takes about a minute, and you can leave at any time.' },
  { sel: '.rail', title: 'Everything starts here', text: 'Each sign opens one panel, and the panel always appears in the same place. Press the sign again to close it.' },
  { sel: '.panel', open: 'page', title: 'This page', text: 'Every part of the page you are working on, in order. Choose one here, or click it on the page. Then change its words, layout and colors.' },
  { sel: '.stage', open: 'page', title: 'Click to choose, click again to type', text: 'Drag a block to move it, or pull a dot to resize it. If you would rather not drag, the Layout tab has the same controls as numbers and buttons.', pad: -24 },
  { sel: '.rail [data-r=add]', open: 'add', title: 'Add', text: 'Staff directories, documents, calendars, quick links, tables, forms and more.' },
  { sel: '.rail [data-r=alert]', open: 'alert', title: 'Alert', text: 'For closings, delays and early dismissals. It shows on every page as soon as you publish.' },
  { sel: '.rail [data-r=access]', open: 'access', title: 'Access', text: 'The list of what stands between you and Publish. Each item says what is wrong, why it matters and how to fix it. A few need you to look for yourself and sign.' },
  { sel: '.bar-r', open: 'access', title: 'Publish', text: 'The sign next to Publish shows how many things are left. Publish checks every page once more, and goes live only when nothing is found.', tip: LOCAL ? 'Your drafts live only in this browser, and clearing its data deletes them. Export after each session and keep the zip somewhere safe.' : 'Export after big changes and keep the zip somewhere safe. It is your copy, and it goes wherever you go.' },
  { title: 'You are all set', text: 'Start with the words on the home page. You can replay this tour from Settings at any time.', last: true }
];

export function Tour({ openPanel, onClose }) {
  const [i, setI] = useState(0), [r, setR] = useState(null), card = useRef(), next = useRef(); const s = STEPS[i];
  const close = () => { finish(); openPanel('page'); onClose(); };
  useEffect(() => { if (s.open) openPanel(s.open); }, [i]);
  // Finds the thing the step points at, once the editor has drawn it, and follows it when the window changes size.
  useLayoutEffect(() => {
    let t = 0, n = 0;
    const find = () => { const el = s.sel && document.querySelector(s.sel); if (s.sel && !el && n++ < 20) { t = setTimeout(find, 60); return; } if (!el) return setR(null); const b = el.getBoundingClientRect(), p = s.pad ?? 6; setR({ x: b.left - p, y: b.top - p, w: b.width + 2 * p, h: b.height + 2 * p }); };
    // Measured again once the editor has finished sliding its panels into place.
    find(); const t2 = setTimeout(find, 450), t3 = setTimeout(find, 900); addEventListener('resize', find); return () => { clearTimeout(t); clearTimeout(t2); clearTimeout(t3); removeEventListener('resize', find); };
  }, [i]);
  useEffect(() => { next.current?.focus(); }, [i, r]);
  useEffect(() => { const k = (e) => { if (e.key === 'Escape') { e.preventDefault(); close(); } if (e.key === 'ArrowRight' && i < STEPS.length - 1) setI(i + 1); if (e.key === 'ArrowLeft' && i) setI(i - 1); }; addEventListener('keydown', k, true); return () => removeEventListener('keydown', k, true); }, [i]);
  // The card sits beside the spotlight where there is room: below, above, to the left or right, or in the middle.
  const [pos, setPos] = useState({ left: 0, top: 0 });
  useLayoutEffect(() => {
    const c = card.current; if (!c) return; const W = innerWidth, H = innerHeight, cw = c.offsetWidth, ch = c.offsetHeight, m = 14;
    if (!r) return setPos({ left: (W - cw) / 2, top: (H - ch) / 2 });
    const clampX = (x) => Math.max(m, Math.min(W - cw - m, x)), clampY = (y) => Math.max(m, Math.min(H - ch - m, y));
    if (W < 700) return setPos({ left: m, top: r.y + r.h / 2 > H / 2 ? m : H - ch - m });
    if (r.y + r.h + m + ch < H) return setPos({ left: clampX(r.x + r.w / 2 - cw / 2), top: r.y + r.h + m });
    if (r.y - m - ch > 0) return setPos({ left: clampX(r.x + r.w / 2 - cw / 2), top: r.y - m - ch });
    if (r.x + r.w + m + cw < W) return setPos({ left: r.x + r.w + m, top: clampY(r.y) });
    if (r.x - m - cw > 0) return setPos({ left: r.x - m - cw, top: clampY(r.y) });
    setPos({ left: (W - cw) / 2, top: H - ch - 24 });
  }, [r, i]);
  return html`<div class="tour" role="dialog" aria-modal="true" aria-labelledby="tour-t" aria-describedby="tour-x">
    <div class=${'tspot' + (r ? '' : ' none')} style=${r ? `left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px` : ''}></div>
    <div class="tcard" ref=${card} style=${`left:${pos.left}px;top:${pos.top}px`}>
      <p class="tstep">${i + 1} of ${STEPS.length}</p><h2 id="tour-t">${s.title}</h2><p id="tour-x">${s.text}</p>${s.tip && html`<p class="ttip"><strong>Save often.</strong> ${s.tip}</p>`}
      <div class="tbtns">${!s.last && html`<button type="button" class="tskip" onClick=${close}>Skip tour</button>`}<span>${i > 0 && html`<button type="button" class="b ghost" onClick=${() => setI(i - 1)}>Back</button>`}<button type="button" class="b" ref=${next} onClick=${() => (s.last ? close() : setI(i + 1))}>${s.last ? 'Start editing' : i ? 'Next' : 'Show me around'}</button></span></div>
      <div class="tdots" aria-hidden="true">${STEPS.map((_, k) => html`<i class=${k === i ? 'on' : ''}></i>`)}</div></div></div>`;
}
