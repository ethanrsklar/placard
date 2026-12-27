// The parts of accessibility that the page renderer needs: a site's answers, its statement page, and heading order.
import { esc } from './util.js';

const str = (v, n) => String(v ?? '').replace(/\u0000/g, '').slice(0, n).trim();
export const STATEMENT = { id: 'a11y', kind: 'page', sys: 'a11y', title: 'Accessibility', slug: 'accessibility', inNav: false, seoTitle: '', seoDesc: '', seoImage: '', hideIndex: false, hideChrome: false, sections: [] };

// deco: pictures that are only decoration. signed: what a person has checked, by key. checked: the last full check.
export function cleanA11y(a) {
  a = a && typeof a === 'object' ? a : {}; const c = a.checked && typeof a.checked === 'object' ? a.checked : {};
  return {
    org: str(a.org, 160), contact: str(a.contact, 160), email: /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(a.email || '') ? str(a.email, 200) : '', phone: str(a.phone, 60), address: str(a.address, 400), limits: str(a.limits, 4000),
    days: Math.max(0, Math.min(30, Math.round(+(a.days ?? 2)) || 0)), us: a.us !== false,
    deco: [...new Set((Array.isArray(a.deco) ? a.deco : []).filter((x) => typeof x === 'string' && /^[\w:-]{1,60}$/.test(x)))].slice(0, 5000),
    signed: Object.fromEntries(Object.entries(a.signed && typeof a.signed === 'object' ? a.signed : {}).filter(([k, v]) => /^[\w:.-]{3,120}$/.test(k) && v && Number.isFinite(+v.at)).slice(-5000).map(([k, v]) => [k, { by: str(v.by, 120), at: +v.at }])),
    checked: { at: Number.isFinite(+c.at) && +c.at > 0 ? +c.at : 0, by: str(c.by, 120), pages: Math.max(0, +c.pages || 0) }
  };
}

// Gives the page one h1 and no skipped heading levels. Headings keep their look, because the look comes from classes.
// Headings typed in running text are styled by tag, so those keep their tag and get aria-level instead.
export function outline(html, title = '') {
  const re = /<h([1-6])((?:\s[^>]*)?)>([\s\S]*?)<\/h\1>/g, all = [...html.matchAll(re)].filter((m) => m[3].replace(/<[^>]+>/g, '').trim());
  // With no h1, the first section heading becomes one. A smaller heading, such as a name in a list, never does.
  const lone = !all.some((m) => m[1] === '1') && +all[0]?.[1] > 2; if (!all.length) return `<h1 class="sr">${esc(title)}</h1>${html}`;
  const top = lone ? -1 : Math.max(0, all.findIndex((m) => m[1] === '1')), stack = lone ? [[0, 1]] : []; let i = -1;
  return (lone ? `<h1 class="sr">${esc(title)}</h1>` : '') + html.replace(re, (whole, l, attrs, inner) => {
    if (!inner.replace(/<[^>]+>/g, '').trim()) return `<p${attrs}>${inner}</p>`; // An empty heading would be announced as one.
    i++; let to; const from = i === top ? 0 : +l === 1 ? 2 : +l;
    if (i === top) { stack.length = 0; stack.push([0, 1]); to = 1; } else {
      while (stack.length && stack.at(-1)[0] >= from) stack.pop();
      to = Math.min(6, (stack.at(-1)?.[1] ?? 1) + 1); stack.push([from, to]);
    }
    if (to === +l) return whole;
    return /\bclass="[^"]*\b(?:h[1-4]|ll-name)\b/.test(attrs) ? `<h${to}${attrs}>${inner}</h${to}>` : `<h${l}${attrs.replace(/ aria-level="\d"/, '')} aria-level="${to}">${inner}</h${l}>`;
  });
}
