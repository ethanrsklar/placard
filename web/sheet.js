// Reads the first sheet of an Excel file, or a CSV, as rows of text. Nothing is sent anywhere.
import { parseCsv } from './import.js';
import { source } from './zip.js';

async function unzip(file) {
  const z = source(file), tail = await z.read(Math.max(0, file.size - 66000), 66000); let e = tail.length - 22; while (e >= 0 && !(tail[e] === 0x50 && tail[e + 1] === 0x4b && tail[e + 2] === 5 && tail[e + 3] === 6)) e--; if (e < 0) throw new Error('That file could not be read. Save it as .xlsx or .csv and try again.');
  const v = new DataView(tail.buffer, tail.byteOffset + e), n = v.getUint16(10, true), size = v.getUint32(12, true), dir = await z.read(v.getUint32(16, true), size), D = new DataView(dir.buffer, dir.byteOffset), out = {}, T = new TextDecoder(); let at = 0;
  for (let i = 0; i < n && at + 46 <= dir.length; i++) { const nl = D.getUint16(at + 28, true); out[T.decode(dir.subarray(at + 46, at + 46 + nl))] = { how: D.getUint16(at + 10, true), packed: D.getUint32(at + 20, true), full: D.getUint32(at + 24, true), at: D.getUint32(at + 42, true) }; at += 46 + nl + D.getUint16(at + 30, true) + D.getUint16(at + 32, true); }
  return async (name) => { const f = out[name]; if (!f) return null; if (f.full > 4e7) throw new Error('That spreadsheet is too large.'); const h = await z.read(f.at, 30), hv = new DataView(h.buffer, h.byteOffset), b = await z.read(f.at + 30 + hv.getUint16(26, true) + hv.getUint16(28, true), f.packed); return new DOMParser().parseFromString(T.decode(f.how ? await z.inflate(b, f.full) : b), 'text/xml'); };
}
const DATES = new Set([14, 15, 16, 17, 22]), TIMES = new Set([18, 19, 20, 21, 45, 46, 47]);
export function shown(n, id, code = '') {
  const c = code.replace(/"[^"]*"|\[[^\]]*\]|\\./g, ''), time = TIMES.has(id) || id === 22 || /h|s/i.test(c), date = DATES.has(id) || /y|d/i.test(c) || (/m/i.test(c) && !time);
  if (date || time) { const t = Math.round((n - 25569) * 86400) * 1000, o = { timeZone: 'UTC' }, d = new Date(t); if (Number.isNaN(+d)) return String(n); return [date && n >= 1 && d.toLocaleDateString('en-US', { ...o, month: 'short', day: 'numeric', year: 'numeric' }), time && d.toLocaleTimeString('en-US', { ...o, hour: 'numeric', minute: '2-digit' })].filter(Boolean).join(', ').replace(/\u202f/g, ' '); }
  if (id === 9 || id === 10 || /%/.test(c)) return `${+(n * 100).toFixed(2)}%`; if (/\$/.test(code) || [5, 6, 7, 8, 44].includes(id)) return n.toLocaleString('en-US', { style: 'currency', currency: 'USD' }); return String(+n.toFixed(10));
}
export async function readSheet(file) {
  if (/\.xls$/i.test(file.name)) throw new Error('That is an older Excel file. In Excel choose Save As, pick .xlsx, and try again.');
  if (!/\.xlsx$/i.test(file.name)) { const t = await file.text(); return /\t/.test(t.split('\n')[0]) ? t.replace(/\r/g, '').split('\n').filter((x) => x.trim()).map((x) => x.split('\t')) : parseCsv(t); }
  const get = await unzip(file), all = (d, q) => (d ? [...d.getElementsByTagName(q)] : []), book = await get('xl/workbook.xml'), rels = await get('xl/_rels/workbook.xml.rels'), sheet = all(book, 'sheet').find((x) => x.getAttribute('state') !== 'hidden');
  const rid = sheet?.getAttribute('r:id'), to = all(rels, 'Relationship').find((x) => x.getAttribute('Id') === rid)?.getAttribute('Target') || 'worksheets/sheet1.xml', doc = await get(to.startsWith('/') ? to.slice(1) : 'xl/' + to); if (!doc) throw new Error('No sheet was found in that file.');
  const strings = all(await get('xl/sharedStrings.xml'), 'si').map((x) => all(x, 't').filter((t) => t.parentNode.nodeName !== 'rPh').map((t) => t.textContent).join('')), css = await get('xl/styles.xml'), codes = Object.fromEntries(all(css, 'numFmt').map((x) => [x.getAttribute('numFmtId'), x.getAttribute('formatCode')])), xf = all(all(css, 'cellXfs')[0], 'xf').map((x) => +x.getAttribute('numFmtId') || 0);
  const rows = []; for (const r of all(doc, 'row')) { const out = []; for (const c of all(r, 'c')) { const ref = /^[A-Z]+/.exec(c.getAttribute('r') || ''), k = ref ? [...ref[0]].reduce((a, x) => a * 26 + x.charCodeAt(0) - 64, 0) - 1 : out.length, t = c.getAttribute('t'), v = all(c, 'v')[0]?.textContent ?? '', id = xf[+c.getAttribute('s') || 0] || 0; if (k > 200) continue; while (out.length < k) out.push('');
    out[k] = t === 's' ? strings[+v] ?? '' : t === 'inlineStr' ? all(c, 't').map((x) => x.textContent).join('') : t === 'b' ? (v === '1' ? 'Yes' : 'No') : t === 'str' || t === 'e' || v === '' ? v : shown(+v, id, codes[id]); } if (out.some((x) => x.trim())) rows.push(out); }
  return rows;
}
