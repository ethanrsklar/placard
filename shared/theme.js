import { clamp, isHex } from './util.js';
import { FONTS, fontById, fontStack, fontFaces } from './fonts.js';

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const hex = (a) => '#' + a.map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
export const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v * (1 - t) + y[i] * t)); };
const lum = (h) => { const c = rgb(h).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
export const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
// Text on bg. White or black always reaches 4.5:1, so this never returns a color that fails.
export const readableOn = (bg, ...c) => [...c, '#ffffff', '#111111', '#000000'].find((x) => contrast(x, bg) >= 4.5);
// The color itself when it is clear enough on bg. Otherwise the nearest shade of it that is.
export function legible(c, bg, min = 4.5, to = contrast('#ffffff', bg) > contrast('#000000', bg) ? '#ffffff' : '#000000') {
  if (contrast(c, bg) >= min) return c;
  for (let i = 1; i <= 20; i++) { const x = mix(c, to, i / 20); if (contrast(x, bg) >= min) return x; }
  return to;
}

// School colors. Any pair can be chosen: scheme() below shifts whatever would be hard to read.
export const PALETTES = [
  { name: 'Maroon and gold', bg: '#ffffff', fg: '#221a1b', accent: '#6b0f1a', accent2: '#f0b429', tint: '#f6eeee' },
  { name: 'Navy and gold', bg: '#ffffff', fg: '#141c2e', accent: '#14306b', accent2: '#f2b632', tint: '#ecf0f8' },
  { name: 'Forest', bg: '#ffffff', fg: '#16211b', accent: '#17573a', accent2: '#e0b84c', tint: '#e9f2ec' },
  { name: 'Royal', bg: '#ffffff', fg: '#12182b', accent: '#1d46c8', accent2: '#ff8a3d', tint: '#eaf0ff' },
  { name: 'Crimson and gray', bg: '#ffffff', fg: '#1f2123', accent: '#a5162b', accent2: '#8b949c', tint: '#eff1f3' },
  { name: 'Purple and silver', bg: '#ffffff', fg: '#1e1730', accent: '#4d2a90', accent2: '#a9b2c3', tint: '#f1edf9' },
  { name: 'Orange and black', bg: '#ffffff', fg: '#161616', accent: '#b84300', accent2: '#161616', tint: '#fbf0e8' },
  { name: 'Teal', bg: '#ffffff', fg: '#10252a', accent: '#0d6471', accent2: '#f47c4c', tint: '#e5f3f4' },
  { name: 'Black and gold', bg: '#ffffff', fg: '#17150f', accent: '#17150f', accent2: '#d9a514', tint: '#f5f1e4' },
  { name: 'Sky and navy', bg: '#ffffff', fg: '#10233a', accent: '#1f5f96', accent2: '#8cc7ee', tint: '#e6f2fb' },
  { name: 'Brick and slate', bg: '#ffffff', fg: '#23282d', accent: '#8f3a22', accent2: '#4d6474', tint: '#eef1f3' },
  { name: 'Kelly', bg: '#ffffff', fg: '#13231a', accent: '#13743a', accent2: '#ffd23c', tint: '#e8f6ec' },
  { name: 'Playground', bg: '#ffffff', fg: '#1d2440', accent: '#2b50c7', accent2: '#ffcf33', tint: '#fff4cf' },
  { name: 'Evening classes', bg: '#111b2a', fg: '#f2f6fb', accent: '#ffc857', accent2: '#69b7e6', tint: '#1c2a3f' },
  { name: 'High contrast', bg: '#ffffff', fg: '#000000', accent: '#000000', accent2: '#ffd400', tint: '#f0f0f0' }
];
export const FONT_PAIRS = [
  { name: 'Hyperlegible', heading: 'atkinson-hyperlegible-next', body: 'atkinson-hyperlegible-next', headingWeight: 750, tracking: -2 },
  { name: 'Easy reading', heading: 'lexend', body: 'lexend', headingWeight: 650, tracking: -3 },
  { name: 'Collegiate', heading: 'source-serif-4', body: 'atkinson-hyperlegible-next', headingWeight: 650, tracking: -2 },
  { name: 'Workshop', heading: 'archivo', body: 'archivo', headingWeight: 750, tracking: -3 },
  { name: 'Library', heading: 'literata', body: 'literata', headingWeight: 600, tracking: -2 },
  { name: 'Campus', heading: 'plus-jakarta-sans', body: 'atkinson-hyperlegible-next', headingWeight: 800, tracking: -4 },
  { name: 'Game day', heading: 'big-shoulders', body: 'atkinson-hyperlegible-next', headingWeight: 800, tracking: 0 },
  { name: 'Reading corner', heading: 'fredoka', body: 'lexend', headingWeight: 600, tracking: -1 },
  { name: 'Lecture hall', heading: 'newsreader', body: 'source-serif-4', headingWeight: 550, tracking: -2 },
  { name: 'Studio', heading: 'space-grotesk', body: 'work-sans', headingWeight: 600, tracking: -3 },
  { name: 'Gallery', heading: 'instrument-serif', body: 'instrument-sans', headingWeight: 400, tracking: -1 },
  { name: 'Front office', heading: 'inter', body: 'inter', headingWeight: 650, tracking: -2 }
];

export const THEME_FIELDS = [
  { group: 'Colors', fields: [
    { key: 'bg', type: 'color', label: 'Background', def: '#ffffff' },
    { key: 'fg', type: 'color', label: 'Text', def: '#16181a' },
    { key: 'accent', type: 'color', label: 'Accent', hint: 'Placard shifts the shade wherever text would be hard to read on it', def: '#16181a' },
    { key: 'accent2', type: 'color', label: 'Second accent', hint: 'Used by tiles, shapes and charts', def: '#5b8def' },
    { key: 'tint', type: 'color', label: 'Tinted sections', def: '#f1f2f2' }] },
  { group: 'Type', fields: [
    { key: 'heading', type: 'font', label: 'Headings', def: 'atkinson-hyperlegible-next' },
    { key: 'body', type: 'font', label: 'Body', def: 'atkinson-hyperlegible-next' },
    { key: 'headingWeight', type: 'range', label: 'Heading weight', min: 100, max: 900, step: 50, def: 600 },
    { key: 'headingScale', type: 'range', label: 'Heading size', min: 60, max: 180, step: 5, unit: '%', def: 100 },
    { key: 'tracking', type: 'range', label: 'Heading letter spacing', min: -8, max: 20, step: 1, def: -2 },
    { key: 'headingCase', type: 'select', label: 'Heading case', options: [['none', 'As typed'], ['uppercase', 'Uppercase'], ['lowercase', 'Lowercase']], def: 'none' },
    { key: 'headingLook', type: 'select', label: 'Heading look', options: [['solid', 'Solid'], ['shadow', 'Hard shadow']], def: 'solid' },
    { key: 'bodySize', type: 'range', label: 'Body size', min: 16, max: 22, step: 1, unit: 'px', def: 17 },
    { key: 'lineHeight', type: 'range', label: 'Body line height', min: 150, max: 200, step: 5, unit: '%', def: 160 }] },
  { group: 'Layout', fields: [
    { key: 'pageWidth', type: 'range', label: 'Content width', min: 880, max: 1800, step: 20, unit: 'px', def: 1280 },
    { key: 'gutter', type: 'range', label: 'Side margin', min: 12, max: 96, step: 4, unit: 'px', def: 40 },
    { key: 'spacing', type: 'range', label: 'Space between sections', min: 40, max: 200, step: 5, unit: '%', def: 100 },
    { key: 'card', type: 'select', label: 'Cards', hint: 'Services, testimonials, steps and numbers', options: [['none', 'Plain'], ['fill', 'Filled'], ['outline', 'Outlined'], ['hard', 'Hard shadow']], def: 'none' },
    { key: 'frame', type: 'range', label: 'Frame around the page', min: 0, max: 40, step: 2, unit: 'px', def: 0 }] },
  { group: 'Images', fields: [
    { key: 'radius', type: 'range', label: 'Corner radius', min: 0, max: 40, step: 1, unit: 'px', def: 0 },
    { key: 'hover', type: 'select', label: 'On hover', options: [['none', 'Nothing'], ['zoom', 'Zoom in'], ['dim', 'Dim'], ['tilt', 'Tilt']], def: 'none' },
    { key: 'imgShadow', type: 'select', label: 'Shadow', options: [['none', 'None'], ['soft', 'Soft'], ['hard', 'Hard']], def: 'none' }] },
  { group: 'Buttons', fields: [
    { key: 'btnStyle', type: 'select', label: 'Style', options: [['solid', 'Solid'], ['outline', 'Outline'], ['text', 'Underlined text'], ['hard', 'Hard shadow']], def: 'solid' },
    { key: 'btnCase', type: 'select', label: 'Letters', options: [['none', 'As typed'], ['uppercase', 'Uppercase'], ['lowercase', 'Lowercase']], def: 'none' },
    { key: 'btnRadius', type: 'range', label: 'Corner radius', min: 0, max: 40, step: 1, unit: 'px', def: 0 },
    { key: 'btnSize', type: 'select', label: 'Size', options: [['s', 'Small'], ['m', 'Medium'], ['l', 'Large']], def: 'm' }] },
  { group: 'Motion', fields: [
    { key: 'motion', type: 'select', label: 'As sections scroll in', options: [['none', 'Nothing'], ['fade', 'Fade'], ['rise', 'Rise'], ['wipe', 'Wipe images'], ['pop', 'Pop'], ['slide', 'Slide in']], def: 'none' }] }
];
export const ALL_THEME_FIELDS = THEME_FIELDS.flatMap((g) => g.fields);

export function cleanField(f, v) {
  switch (f.type) {
    case 'color': return isHex(v) ? v.toLowerCase() : f.def ?? '';
    case 'font': return FONTS.some((x) => x.id === v) || /^c:\w{4,40}$/.test(v || '') ? v : f.def;
    case 'range': return v == null || !Number.isFinite(+v) ? f.def : clamp(v, f.min, f.max);
    case 'toggle': return v == null ? !!f.def : !!v;
    case 'media': return typeof v === 'string' && /^(demo:)?[\w-]{1,40}$/.test(v) ? v : '';
    case 'select': return f.options.some(([o]) => o === v) ? v : f.def ?? f.options[0][0];
    default: return v;
  }
}
export const cleanTheme = (t = {}) => Object.fromEntries(ALL_THEME_FIELDS.map((f) => [f.key, cleanField(f, t?.[f.key])]));

// One set of colors for a background. Whatever goes in, everything that comes out can be read on it:
// text and links reach 4.5:1 (WCAG 1.4.3), and the edges of boxes you type in reach 3:1 (WCAG 1.4.11).
export const scheme = (bg, fg, accent, tint, accent2 = accent) => {
  fg = legible(fg, bg, 7); const end = lum(fg) > lum(bg) ? '#ffffff' : '#000000', far = end === '#ffffff' ? '#000000' : '#ffffff';
  if (contrast(fg, tint) < 5.5) tint = mix(bg, fg, 0.06); if (contrast(fg, tint) < 4.6) tint = mix(bg, far, 0.1); // Away from the text, which only makes it clearer.
  const worse = contrast(fg, bg) > contrast(fg, tint) ? tint : bg, both = (c, min) => legible(legible(c, bg, min, end), worse, min, end);
  return `--bg:${bg};--fg:${fg};--accent:${accent};--on-accent:${readableOn(accent, bg)};--link:${both(accent, 4.6)};--link2:${both(accent2, 4.6)};--muted:${both(mix(bg, fg, 0.68), 4.6)};--line:${mix(bg, fg, 0.2)};--ctl:${both(mix(bg, fg, 0.5), 3.1)};--tint:${tint};`;
};

export function themeCss(t, fontBase) {
  const w = fontById(t.heading).w;
  const hw = clamp(t.headingWeight, w[0], w[1]);
  return `${fontFaces([t.heading, t.body], fontBase)}
:root{${scheme(t.bg, t.fg, t.accent, t.tint, t.accent2)}--font-h:${fontStack(t.heading)};--font-b:${fontStack(t.body)};--hw:${hw};--hs:${t.headingScale / 100};--ht:${t.tracking / 100}em;--hc:${t.headingCase};--fs:${t.bodySize}px;--lh:${t.lineHeight / 100};--pw:${t.pageWidth}px;--gut:${t.gutter}px;--sp:${t.spacing / 100};--frame:${t.frame}px;--rad:${t.radius}px;--brad:${t.btnRadius}px;--a1:${t.accent};--a2:${t.accent2};--on-a1:${readableOn(t.accent, t.bg)};--on-a2:${readableOn(t.accent2, t.bg, t.fg)};--bc:${t.btnCase};--pg:${t.bg};--tx:${legible(t.fg, t.bg, 7)};--lite:${lum(t.bg) < lum(t.fg) ? '#ffffff' : t.bg};--deep:${lum(t.bg) < lum(t.fg) ? t.bg : legible(t.fg, t.bg, 7)};}
.sc-tint{${scheme(t.tint, readableOn(t.tint, t.fg, t.bg), t.accent, mix(t.tint, t.fg, 0.08), t.accent2)}}
.sc-inverse{${scheme(t.fg, readableOn(t.fg, t.bg), contrast(t.accent, t.fg) >= 3 ? t.accent : t.bg, mix(t.fg, t.bg, 0.1), t.accent2)}}
.sc-accent{${scheme(t.accent, readableOn(t.accent, t.bg, t.fg), readableOn(t.accent, t.bg, t.fg), mix(t.accent, t.bg, 0.12))}}`;
}
