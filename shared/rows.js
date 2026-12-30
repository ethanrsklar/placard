// Rows behind the visual table editor. A table, a staff list, a lunch menu and a chart are each kept as plain text in the
// site file. This turns that text into rows and cells and back, so nobody has to type the text form.
import { cells, people } from './school.js';

const one = (v) => String(v ?? '').replace(/[\t\r\n]+/g, ' ').replace(/ {2,}/g, ' ').trim();
const PEOPLE = ['Name', 'Job title', 'Department', 'Phone', 'Email', 'Web page'];
export const GRIDS = {
  table: { item: 'row', cols: null },
  people: { item: 'person', cols: PEOPLE },
  chart: { item: 'number', cols: ['Label', 'Number'] },
  menu: { item: 'item', cols: ['Item', 'Price', 'Description'], groups: true }
};
const even = (l, n) => l.map((r) => Array.from({ length: n }, (_, i) => r[i] ?? ''));
// A menu row that starts with GROUP is a heading, such as a day of the week.
export const GROUP = '\u0000';
export function toRows(kind, text) {
  const t = String(text || '');
  if (kind === 'table') { const l = cells(t, 2000, true); return even(l.length ? l : [['', ''], ['', '']], Math.max(2, ...l.map((r) => r.length))); }
  if (kind === 'people') { const l = people(t, true).map((p) => [p.name, p.title, p.dept, p.phone, p.email, p.web]); return l.length ? l : [['', '', '', '', '', '']]; }
  const lines = t.split('\n').map((x) => x.trim()).filter(Boolean);
  if (kind === 'chart') { const l = lines.map((x) => { const i = x.lastIndexOf(','); return i < 0 ? [x, ''] : [x.slice(0, i).trim(), x.slice(i + 1).trim()]; }); return l.length ? l : [['', '']]; }
  const l = lines.map((x) => (x[0] === '#' ? [GROUP, x.replace(/^#+\s*/, ''), ''] : even([x.split('|').map((c) => c.trim())], 3)[0])); return l.length ? l : [['', '', '']];
}
export function toText(kind, rows) {
  const l = rows.map((r) => r.map((c) => (c === GROUP ? c : one(c))));
  if (kind === 'table') return l.map((r) => r.join('\t')).join('\n');
  if (kind === 'people') return [PEOPLE, ...l].map((r) => r.join('\t')).join('\n');
  if (kind === 'chart') return l.map((r) => `${r[0]}, ${r[1].replace(/,/g, '')}`).join('\n');
  const bar = (x) => x.replace(/\|/g, '/').trim();
  return l.map((r) => (r[0] === GROUP ? `# ${bar(r[1])}` : [bar(r[0]).replace(/^#+\s*/, ''), ...r.slice(1, 3).map(bar)].join(' | '))).join('\n');
}
// Changes to the rows. Each returns [rows, row, column]: the new rows and the cell to go on typing in.
export function change(kind, rows, op, r = 0, c = 0, text = '') {
  rows = rows.map((x) => [...x]); const n = kind === 'table' ? rows[0].length : GRIDS[kind].cols.length, blank = () => Array(n).fill(''), last = rows.length - 1, first = kind === 'table' ? 1 : 0;
  const swap = (a, b) => { [rows[a], rows[b]] = [rows[b], rows[a]]; };
  switch (op) {
    case 'above': { const at = Math.max(first, r); rows.splice(at, 0, blank()); return [rows, at, 0]; }
    case 'below': rows.splice(r + 1, 0, blank()); return [rows, r + 1, 0];
    case 'end': rows.push(blank()); return [rows, last + 1, 0];
    case 'group': rows.push([GROUP, '', ''], blank()); return [rows, last + 1, 1];
    case 'del': if (rows.length > first + 1 && r >= first) rows.splice(r, 1); else if (r >= first) rows[r] = blank(); return [rows, Math.max(first, Math.min(r, rows.length - 1)), rows[Math.min(r, rows.length - 1)]?.[0] === GROUP ? 1 : c];
    case 'up': if (r > first) { swap(r, r - 1); return [rows, r - 1, c]; } return [rows, r, c];
    case 'down': if (r < last && r >= first) { swap(r, r + 1); return [rows, r + 1, c]; } return [rows, r, c];
  }
  if (kind === 'table') switch (op) {
    case 'left': rows.forEach((x) => x.splice(c, 0, '')); return [rows, r, c];
    case 'right': rows.forEach((x) => x.splice(c + 1, 0, '')); return [rows, r, c + 1];
    case 'colend': rows.forEach((x) => x.push('')); return [rows, 0, n];
    case 'coldel': if (n > 2) rows.forEach((x) => x.splice(c, 1)); return [rows, r, Math.min(c, rows[0].length - 1)];
    case 'colup': if (c > 0) rows.forEach((x) => { [x[c], x[c - 1]] = [x[c - 1], x[c]]; }); return [rows, r, Math.max(0, c - 1)];
    case 'coldown': if (c < n - 1) rows.forEach((x) => { [x[c], x[c + 1]] = [x[c + 1], x[c]]; }); return [rows, r, Math.min(n - 1, c + 1)];
  }
  if (op === 'set') { if (rows[r] && c < rows[r].length) rows[r][c] = one(text); return [rows, r, c]; }
  // Cells copied from a spreadsheet land in place, and the table grows to hold them.
  if (op === 'fill') {
    const p = String(text).replace(/\r/g, '').replace(/\n+$/, '').split('\n').map((x) => x.split('\t')); let w = n;
    if (kind === 'table') { w = Math.max(n, c + Math.max(...p.map((x) => x.length))); rows.forEach((x) => { while (x.length < w) x.push(''); }); }
    p.slice(0, 2000).forEach((x, i) => { while (!rows[r + i]) rows.push(Array(w).fill('')); if (rows[r + i][0] === GROUP) rows[r + i] = Array(w).fill(''); x.forEach((v, k) => { if (c + k < w) rows[r + i][c + k] = one(v); }); });
    return [rows, Math.min(r + p.length - 1, rows.length - 1), c];
  }
  return [rows, r, c];
}
