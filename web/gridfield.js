// The table editor in the panel: cells to type in, like a small spreadsheet. The same rows can be edited on the page itself.
import { html, useState, useRef, useEffect } from '../vendor/preact.js';
import { Icon, IconBtn, Modal, ask, toast, fail } from './ui.js';
import { pickFile } from './import.js';
import { readSheet } from './sheet.js';
import { GRIDS, GROUP, toRows, toText, change } from '../shared/rows.js';

function Grid({ kind, v, set, label }) {
  const G = GRIDS[kind], rows = toRows(kind, v), box = useRef(), want = useRef(null), [cur, setCur] = useState([kind === 'table' ? 1 : 0, 0]), [draft, setDraft] = useState(null), table = kind === 'table', cols = G.cols || rows[0].map((h, i) => h || `Column ${i + 1}`), at = (r, c) => box.current?.querySelector(`[data-at="${r}.${c}"]`);
  useEffect(() => { if (!want.current) return; const n = at(...want.current) || at(want.current[0], 0); want.current = null; if (n) { n.focus(); n.select(); } });
  const run = (op, r = cur[0], c = cur[1], text) => { const [n, fr, fc] = change(kind, rows, op, r, c, text); want.current = [fr, fc]; setDraft(null); setCur([fr, fc]); set(toText(kind, n)); };
  const type = (r, c, x) => { setDraft({ r, c, x }); set(toText(kind, change(kind, rows, 'set', r, c, x)[0]), true); };
  const step = (r, c, d) => { for (let i = r + d; i >= 0 && i < rows.length; i += d) if (at(i, c)) { at(i, c).focus(); at(i, c).select(); return; } if (d > 0) run('below', r, c); };
  const cell = (r, c, name, cls = '') => html`<input type="text" class=${cls} data-at=${`${r}.${c}`} aria-label=${name} value=${draft && draft.r === r && draft.c === c ? draft.x : rows[r][c]} onFocus=${() => setCur([r, c])} onBlur=${() => setDraft(null)} onInput=${(e) => type(r, c, e.target.value)}
    onKeyDown=${(e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); step(r, c, e.shiftKey ? -1 : 1); } }} onPaste=${(e) => { const t = e.clipboardData.getData('text/plain'); if (/[\t\n]/.test(t.trim())) { e.preventDefault(); run('fill', r, c, t); } }} />`;
  const [r, c] = cur, head = table && r === 0, what = G.item, B = (op, n, l, off) => html`<${IconBtn} n=${n} label=${l} disabled=${off} onClick=${() => run(op)} />`;
  return html`<div class="gtools" role="toolbar" aria-label=${`Change the ${label.toLowerCase()}`}>
      <span role="group" aria-label=${what}><b>${what[0].toUpperCase() + what.slice(1)}</b>${B('below', 'plus', `Add a ${what} below this one`)}${B('up', 'up', `Move this ${what} up`, head || r <= (table ? 1 : 0))}${B('down', 'down', `Move this ${what} down`, head || r >= rows.length - 1)}${B('del', 'trash', `Delete this ${what}`, head)}</span>
      ${table && html`<span role="group" aria-label="Column"><b>Column</b>${B('right', 'plus', 'Add a column to the right')}${B('colup', 'left', 'Move this column left', c < 1)}${B('coldown', 'next', 'Move this column right', c >= cols.length - 1)}${B('coldel', 'trash', 'Delete this column', cols.length < 3)}</span>`}</div>
    <div class="gwrap" ref=${box}><table class=${'gtab g-' + kind}>${table ? html`<thead><tr>${cols.map((_, i) => html`<th scope="col" class=${c === i ? 'on' : ''}>${cell(0, i, `Name of column ${i + 1}`)}</th>`)}</tr></thead>` : html`<thead><tr>${cols.map((x) => html`<th scope="col"><span>${x}</span></th>`)}</tr></thead>`}
      <tbody>${rows.map((row, i) => (table && !i ? null : html`<tr class=${r === i ? 'on' : ''}>${row[0] === GROUP ? html`<td colspan="3" class="grp">${cell(i, 1, 'Day or group')}</td>` : row.map((_, k) => html`<td>${cell(i, k, `${cols[k]}, ${what} ${table ? i : i + 1}`)}</td>`)}</tr>`))}</tbody></table></div>
    <div class="row"><button type="button" class="b ghost sm" onClick=${() => run('end')}><${Icon} n="plus" s="16" /> Add ${/^[aeiou]/.test(what) ? 'an' : 'a'} ${what}</button>${table && html`<button type="button" class="b ghost sm" onClick=${() => run('colend')}><${Icon} n="plus" s="16" /> Add a column</button>`}${G.groups && html`<button type="button" class="b ghost sm" onClick=${() => run('group')}><${Icon} n="plus" s="16" /> Add a day</button>`}</div>`;
}
export function GridField({ f, v, set }) {
  const [big, setBig] = useState(false), kind = f.grid;
  const upload = async () => { try { const file = await pickFile('.xlsx,.xls,.csv,.tsv,.txt'); if (!file) return; const rows = (await readSheet(file)).map((r) => r.map((x) => String(x).replace(/[\t\r\n]+/g, ' ').trim())); if (!rows.length) return toast('That file has no rows.', { bad: true }); if (!(await ask({ title: `Use the ${rows.length} rows from ${file.name}?`, text: 'They take the place of what is here now. Undo brings it back.', ok: 'Use these rows' }))) return; set(toText(kind, toRows(kind, rows.map((r) => r.join({ chart: ', ', menu: ' | ' }[kind] || '\t')).join('\n')))); toast(`${rows.length} rows added`); } catch (e) { fail(e); } };
  const tools = html`<div class="row gmore">${!big && html`<button type="button" class="b sm" onClick=${() => setBig(true)}><${Icon} n="open" s="16" /> Open larger</button>`}<button type="button" class="b ghost sm" onClick=${upload}><${Icon} n="up" s="16" /> Upload Excel or CSV</button></div>`;
  return html`<div class="f gfield" role="group" aria-label=${f.label}><span>${f.label}</span>${!big && html`<${Grid} kind=${kind} v=${v} set=${set} label=${f.label} />`}${tools}${f.hint && html`<small>${f.hint}</small>`}
    ${big && html`<${Modal} title=${f.label} cls="gbig" onClose=${() => setBig(false)} foot=${html`<button type="button" class="b" onClick=${() => setBig(false)}>Done</button>`}><${Grid} kind=${kind} v=${v} set=${set} label=${f.label} />${tools}<//>`}</div>`;
}
