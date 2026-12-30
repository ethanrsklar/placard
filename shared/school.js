// Sections that schools need: quick links, a staff directory, a document library, tables and the accessibility statement.
// Like the rest of shared/, nothing here touches the DOM.
import { esc, slugify, fmtDate, zoned } from './util.js';
import { ICONS, icon } from './icons.js';
import { statement } from './statement.js';

const label = (k) => ({ check: 'Attendance', family: 'People', portal: 'Sign in', apply: 'Pointer', jobs: 'Briefcase', staff: 'ID badge', heart: 'Handshake', gavel: 'Government building', access: 'Accessibility', programs: 'Graduation cap', lunch: 'Fork and knife', health: 'Stethoscope', dollar: 'Money', chef: 'Chef hat', plug: 'Electrical plug', chat: 'Conversation' }[k] || k[0].toUpperCase() + k.slice(1));
export const ICON_OPTIONS = Object.keys(ICONS).filter((k) => !k.startsWith('ui')).map((k) => [k, label(k)]);

// Rows pasted from Excel or Google Sheets arrive with tabs between the cells. Typed rows use | instead.
// keep: rows with nothing typed in them yet stay, for the editor.
export function cells(text, max = 2000, keep) {
  const l = String(text || '').split('\n').map((x) => x.replace(/\r$/, '')).filter((x) => x.trim() || (keep && x.includes('\t'))).slice(0, max), sep = l.some((x) => x.includes('\t')) ? '\t' : '|';
  return l.map((x) => x.split(sep).map((c) => c.trim()));
}
// A header row says which column is which, so a spreadsheet can keep its own order. Without one, the order is fixed and
// an email address is recognized wherever it is.
const COLS = { name: /^(full |staff )?name$/i, first: /^first( name)?$/i, last: /^last( name)?$|^surname$/i, title: /title|role|position|job/i, dept: /dep(t|artment)|office|school|building|team/i, phone: /phone|tel|ext/i, email: /mail/i, web: /web|url|site|link/i };
export function people(text, keep) {
  const l = cells(text, 2000, keep), ours = l[0]?.[0] === 'Name' && l[0][1] === 'Job title', head = l[0]?.map((h) => Object.keys(COLS).find((k) => COLS[k].test(h)) || ''), named = (ours || l.length > 1) && head && (head.includes('name') || (head.includes('first') && head.includes('last'))) && !l[0].some((x) => /@|\d{3}/.test(x));
  const rows = named ? l.slice(1).map((r) => { const o = {}; head.forEach((k, i) => { if (k && r[i]) o[k] ??= r[i]; }); return { ...o, name: o.name || [o.first, o.last].filter(Boolean).join(' ') }; })
    : l.map((r) => { const at = r.findIndex((x, i) => i && /^[^\s@]+@[^\s@]+$/.test(x)); if (at > 0 && at !== 4) { const [e] = r.splice(at, 1); while (r.length < 4) r.push(''); r.splice(4, 0, e); } const [name, title, dept, phone, email, web] = r; return { name, title, dept, phone, email, web }; });
  return rows.filter((r) => keep || r.name).map(({ name = '', title = '', dept = '', phone = '', email = '', web = '' }) => ({ name, title, dept, phone, email, web }));
}
const tel = (p) => { const m = /^(.*?)(?:\s*(?:ext\.?|x)\s*(\d+))?$/i.exec(p), n = m[1].replace(/[^\d+]/g, ''); return n ? n + (m[2] ? ',' + m[2] : '') : ''; };
export const KIND = { pdf: 'PDF', image: 'image', audio: 'audio', video: 'video' };
export const bytes = (b) => (b >= 1048576 ? (b / 1048576).toFixed(b >= 10485760 ? 0 : 1) + ' MB' : b ? Math.max(1, Math.round(b / 1024)) + ' KB' : '');
// What a link to a file has to say besides its name: the type and the size, so nobody opens a download by surprise.
export const fileNote = (m) => (m ? [m.ext ? m.ext.toUpperCase() : '', bytes(m.bytes)].filter(Boolean).join(', ') : '');

// Buttons under a table in the editor. They are never part of a finished page.
export const adds = (...l) => `<p class="ps-adds">${l.map(([op, t]) => `<button type="button" data-g="${op}">+ ${t}</button>`).join('')}</p>`;

export const school = ({ opt, HEAD, heading, empty }) => {
  const filter = (id, text, extra = '') => `<div class="flt" data-filter hidden><div class="fd"><label for="${id}">${esc(text)}</label><input type="search" id="${id}" autocomplete="off"></div>${extra}<p class="flt-n" role="status"></p></div>`;
  return {
    quicklinks: {
      label: 'Quick links', group: 'School', hint: 'Icon buttons for what families look for most', style: { width: 'content' },
      variants: opt(['grid', 'Grid with lines'], ['cards', 'Cards'], ['row', 'Compact row']),
      fields: [HEAD, { key: 'items', type: 'items', label: 'Links', max: 24, title: 'title', fields: [{ key: 'title', type: 'text', label: 'Label', ph: 'Attendance' }, { key: 'icon', type: 'select', label: 'Icon', options: ICON_OPTIONS, def: 'info' }, { key: 'href', type: 'link', label: 'Link' }, { key: 'sub', type: 'text', label: 'Line under the label' }] },
        { key: 'columns', type: 'range', label: 'Columns', min: 2, max: 6, step: 1, def: 4, when: (s) => s.variant !== 'row' }],
      preset: { items: [['Attendance', 'check'], ['Parent portal', 'portal'], ['Programs', 'programs'], ['Apply', 'apply'], ['Lunch menu', 'lunch'], ['Staff directory', 'staff'], ['Bus routes', 'bus'], ['Contact us', 'phone']].map(([title, i]) => ({ title, icon: i })) },
      render: (c, s) => `${heading(c, s)}${s.items.length ? `<ul class="qk qk-${s.variant}" style="--n:${s.columns}">${s.items.map((l, i) => `<li><a ${c.href(l.href)}>${icon(l.icon, 34)}<span>${c.text(s, `items.${i}.title`, 'strong', '', 'Label')}${c.text(s, `items.${i}.sub`, 'small', '', '')}</span></a></li>`).join('')}</ul>` : empty(c, 'Add a link in the panel')}`
    },
    directory: {
      label: 'Staff directory', group: 'School', hint: 'Search by name and filter by department. Paste it from a spreadsheet.', style: { width: 'content' },
      variants: opt(['cards', 'Cards'], ['table', 'Table']),
      fields: [HEAD, { key: 'text', type: 'rich', label: 'Intro' },
        { key: 'rows', type: 'textarea', grid: 'people', label: 'People', max: 200000, hint: 'Click a name or detail on the page to change it, or edit the list here. You can also paste rows copied from Excel or Google Sheets.', def: 'Jordan Rivera | Principal | Administration | 555-010-0100 ext. 101 | jrivera@example.org\nSam Okafor | School counselor | Student services | 555-010-0100 ext. 114 | sokafor@example.org\nMei Tanaka | Science teacher | Science | 555-010-0100 ext. 212 | mtanaka@example.org' }],
      render(c, s) {
        const l = people(s.rows, c.edit); if (!l.length) return heading(c, s) + empty(c, 'Add your staff in the panel');
        const deps = [...new Set(l.map((p) => p.dept).filter(Boolean))].sort((a, b) => a.localeCompare(b)), id = 'dir' + s.id;
        const pick = deps.length > 1 ? `<div class="fd"><label for="${id}d">Department</label><select id="${id}d"><option value="">All departments</option>${deps.map((d) => `<option>${esc(d)}</option>`).join('')}</select></div>` : '';
        const ce = (r, k, ph) => (c.edit ? ` data-e="rows@${r}.${k}" data-ph="${ph}"` : '');
        const ph = (p) => (c.edit ? esc(p.phone) : p.phone ? (tel(p.phone) ? `<a href="tel:${esc(tel(p.phone))}">${esc(p.phone)}</a>` : esc(p.phone)) : ''), em = (p) => (c.edit ? esc(p.email) : /^[^\s@]+@[^\s@]+$/.test(p.email) ? `<a href="mailto:${esc(p.email)}">${esc(p.email)}</a>` : esc(p.email));
        const web = (p) => { const u = c.resolve(p.web); return u ? `<a href="${esc(u)}">${esc(p.name)}\u2019s page</a>` : ''; };
        const tag = (p) => ` data-f="${esc([p.name, p.title, p.dept, p.email].join(' ').toLowerCase())}" data-g="${esc(p.dept)}"`;
        const list = s.variant === 'table'
          ? `<div class="tblw" role="region" aria-labelledby="${id}c" tabindex="0"><table class="tbl"><caption id="${id}c">${esc(s.heading || 'Staff directory')}</caption><thead><tr><th scope="col">Name</th><th scope="col">Job title</th><th scope="col">Department</th><th scope="col">Phone</th><th scope="col">Email</th></tr></thead><tbody>${l.map((p, i) => `<tr${tag(p)}><th scope="row"${ce(i, 0, 'Name')}>${esc(p.name)}</th><td${ce(i, 1, 'Job title')}>${esc(p.title)}</td><td${ce(i, 2, 'Department')}>${esc(p.dept)}</td><td${ce(i, 3, 'Phone')}>${ph(p)}</td><td${ce(i, 4, 'Email')}>${em(p)}</td></tr>`).join('')}</tbody></table></div>`
          : `<ul class="ppl">${l.map((p, i) => `<li${tag(p)}><h3 class="h3"${ce(i, 0, 'Name')}>${esc(p.name)}</h3>${p.title || c.edit ? `<p${ce(i, 1, 'Job title')}>${esc(p.title)}</p>` : ''}${p.dept || c.edit ? `<p class="meta"${ce(i, 2, 'Department')}>${esc(p.dept)}</p>` : ''}${ph(p) || c.edit ? `<p${ce(i, 3, 'Phone')}>${ph(p)}</p>` : ''}${p.email || c.edit ? `<p${ce(i, 4, 'Email')}>${em(p)}</p>` : ''}${web(p) ? `<p>${web(p)}</p>` : ''}</li>`).join('')}</ul>`;
        return `${heading(c, s)}${c.rich(s, 'text', 'intro', '')}<div data-find-in="people"${c.edit ? ' data-grid="people"' : ''}>${filter(id, 'Search by name, job or department', pick)}${list}${c.edit ? adds(['end', 'Add a person']) : ''}</div>`;
      }
    },
    documents: {
      label: 'Documents', group: 'School', hint: 'Handbooks, forms, agendas and minutes in folders, with file types and sizes', style: { width: 'content' },
      variants: opt(['folders', 'Folders that open'], ['list', 'One list']),
      fields: [HEAD, { key: 'text', type: 'rich', label: 'Intro' }, { key: 'items', type: 'items', label: 'Documents', max: 1000, title: 'title', fields: [{ key: 'title', type: 'text', label: 'Name', ph: 'Student handbook, 2026\u20132027' }, { key: 'folder', type: 'text', label: 'Folder', ph: 'Handbooks' }, { key: 'href', type: 'link', label: 'File, page or web address' }, { key: 'date', type: 'date', label: 'Date' }, { key: 'note', type: 'text', label: 'Detail', ph: 'Also available in Spanish' }] },
        { key: 'first', type: 'toggle', label: 'Open the first folder', def: true, when: (s) => s.variant === 'folders' }, { key: 'help', type: 'toggle', label: 'Offer another format', hint: 'Tells people how to ask for a document in a format that works for them', def: true }],
      preset: { heading: 'Documents', items: [] },
      render(c, s) {
        if (!s.items.length) return heading(c, s) + empty(c, 'Add a document in the panel');
        const g = new Map(), id = 'doc' + s.id; for (const d of s.items) { const k = d.folder.trim() || (s.variant === 'folders' && s.items.some((x) => x.folder.trim()) ? 'Other documents' : ''); g.set(k, [...(g.get(k) || []), d]); }
        const row = (d) => {
          const m = /^media:(\S+)$/.exec(d.href || ''), f = m && c.media(m[1]), out = !m && /\.pdf($|[?#])/i.test(d.href || ''), kind = f ? fileNote(f) : out ? 'PDF' : '';
          const day = d.date ? fmtDate(zoned(d.date, c.doc.tz), c.doc.tz, c.doc.lang) : '';
          return `<li data-f="${esc([d.title, d.folder, d.note].join(' ').toLowerCase())}">${icon(kind ? 'file' : 'globe', 22)}<span><a ${c.href(d.href)}>${esc(d.title || 'Untitled document')}${kind ? ` <span class="ft-k">(${esc(kind)})</span>` : ''}</a>${day || d.note ? `<span class="meta">${[day, d.note].filter(Boolean).map(esc).join('. ')}</span>` : ''}</span></li>`;
        };
        const list = (l) => `<ul class="dcs">${l.map(row).join('')}</ul>`, who = c.doc.a11y.email;
        const body = [...g].map(([k, l], i) => (k && s.variant === 'folders' ? `<details class="dcf"${s.first && i === 0 ? ' open' : ''}><summary>${icon('folder', 22)}<span>${esc(k)}</span><span class="meta">${l.length} ${l.length === 1 ? 'document' : 'documents'}</span></summary>${list(l)}</details>` : `${k ? `<h3 class="h3 dch">${esc(k)}</h3>` : ''}${list(l)}`)).join('');
        return `${heading(c, s)}${c.rich(s, 'text', 'intro', '')}<div data-find-in="documents">${s.items.length > 7 ? filter(id, 'Search documents') : ''}${body}</div>${s.help ? `<p class="meta dcx">Need a document in another format? ${who ? `Email <a href="mailto:${esc(who)}">${esc(who)}</a>` : 'Contact the school office'} and we will provide it.</p>` : ''}`;
      }
    },
    table: {
      label: 'Table', group: 'School', hint: 'Bell schedules, fees, meeting dates and anything else in rows', style: { width: 'content' },
      fields: [HEAD, { key: 'caption', type: 'text', label: 'What this table shows', hint: 'Read aloud first, so people know whether to go through it', def: 'Bell schedule' }, { key: 'rows', type: 'textarea', grid: 'table', label: 'Rows', max: 100000, hint: 'Click a cell on the page to type in it, or edit the table here. You can also paste cells copied from Excel or Google Sheets.', def: 'Period | Starts | Ends\nHomeroom | 7:45 am | 7:55 am\nPeriod 1 | 8:00 am | 8:47 am\nPeriod 2 | 8:51 am | 9:38 am\nLunch | 11:30 am | 12:05 pm' }, { key: 'side', type: 'toggle', label: 'The first column names each row', def: true }],
      render(c, s) {
        const l = cells(s.rows, 2000, c.edit), n = Math.max(0, ...l.map((r) => r.length)), id = 'tb' + s.id; if (l.length < 2) return heading(c, s) + empty(c, 'Add at least two rows in the panel');
        const ce = (r, k) => (c.edit ? ` data-e="rows@${r}.${k}" data-ph="${r ? '' : 'Column name'}"` : '');
        return `${c.edit ? '<div data-grid="table">' : ''}${heading(c, s)}<div class="tblw" role="region" aria-labelledby="${id}" tabindex="0"><table class="tbl"><caption id="${id}">${esc(s.caption || s.heading || 'Table')}</caption><thead><tr>${Array.from({ length: n }, (_, i) => (l[0][i] || c.edit ? `<th scope="col"${ce(0, i)}>${esc(l[0][i] || '')}</th>` : '<td></td>')).join('')}</tr></thead><tbody>${l.slice(1).map((r, k) => `<tr>${Array.from({ length: n }, (_, i) => (i === 0 && s.side && (r[0] || c.edit) ? `<th scope="row"${ce(k + 1, i)}>${esc(r[0])}</th>` : `<td${ce(k + 1, i)}>${esc(r[i] || '')}</td>`)).join('')}</tr>`).join('')}</tbody></table></div>${c.edit ? adds(['end', 'Add a row'], ['colend', 'Add a column']) + '</div>' : ''}`;
      }
    },
    statement: {
      label: 'Accessibility statement', group: 'School', hint: 'Written from your answers in Access. Every site has one.', style: { width: 'narrow' }, system: true,
      fields: [], render: (c) => statement(c)
    }
  };
};
export { slugify };
