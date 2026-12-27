// Room signs. Placard's look comes from the tactile signs beside classroom doors: a rounded plate, a pictogram, plain words and
// the same words in uncontracted braille underneath. The braille is drawn, not typed, and screen readers skip it.
import { html } from '../vendor/preact.js';
import { icon } from '../shared/icons.js';

const DOTS = { a: '1', b: '12', c: '14', d: '145', e: '15', f: '124', g: '1245', h: '125', i: '24', j: '245', k: '13', l: '123', m: '134', n: '1345', o: '135', p: '1234', q: '12345', r: '1235', s: '234', t: '2345', u: '136', v: '1236', w: '2456', x: '1346', y: '13456', z: '1356', '#': '3456', ',': '2', '.': '256' };
const DIGIT = 'jabcdefghi';
export function braille(text) {
  let num = false; return [...text.toLowerCase()].flatMap((ch) => { if (/\d/.test(ch)) { const c = DOTS[DIGIT[+ch]]; if (num) return [c]; num = true; return [DOTS['#'], c]; } num = false; return ch === ' ' ? [''] : DOTS[ch] ? [DOTS[ch]] : []; });
}
export function Braille({ t, s = 3 }) {
  const cells = braille(t), w = cells.length * s * 6, h = s * 8;
  return html`<svg class="brl" width=${w} height=${h} viewBox=${`0 0 ${w} ${h}`} aria-hidden="true">${cells.flatMap((c, i) => [...c].map((d) => { const n = +d - 1; return html`<circle cx=${i * s * 6 + s * (n > 2 ? 3.6 : 1.1)} cy=${s * (1.2 + (n % 3) * 2.5)} r=${s * 0.78} fill="currentColor" />`; }))}</svg>`;
}
export const Pic = ({ n, s = 24 }) => html`<span class="pic" aria-hidden="true" dangerouslySetInnerHTML=${{ __html: icon(n, s) }}></span>`;
// A sign that is only something to read.
export const Sign = ({ pic, children, say, cls = '' }) => html`<div class=${'sign ' + cls}>${pic && html`<${Pic} n=${pic} s="40" />`}<strong>${children}</strong><${Braille} t=${say || String(children)} s=${cls.includes('big') ? 4 : 2.6} /></div>`;
export const Mark = () => html`<span class="mark"><b>Placard</b><${Braille} t="placard" s=${1.9} /></span>`;
