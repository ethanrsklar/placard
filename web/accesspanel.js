// The Access panel: what stands between a site and Publish, in words anyone at a school can act on.
import { html, useState, useEffect, useRef } from '../vendor/preact.js';
import { Icon, Modal, ask, fail, patch, toast } from './ui.js';
import { Fields, thumbUrl } from './fields.js';
import { FIX, auditDoc } from '../shared/audit.js';
import { esc, webVideo } from '../shared/util.js';
import { Pic } from './sign.js';
import { LOCAL } from './env.js';

const signer = { get: () => { try { return localStorage.getItem('placard-signer') || ''; } catch { return ''; } }, set: (v) => { try { localStorage.setItem('placard-signer', v); } catch { /* it is only a convenience */ } } };
export const countOf = (S) => { const q = S.quick, axe = S.full && S.full.doc === S.doc ? S.full.errors.filter((e) => e.rule === 'axe' || e.rule === 'page') : []; return { errors: [...q.errors, ...axe], review: q.review, advice: q.advice, n: q.errors.length + axe.length + q.review.length, fresh: !!S.full && S.full.doc === S.doc && !S.full.failed }; };

// Asks for a picture's description, with the picture in view and the choice to say that it is only decoration.
export function AltDialog({ siteId, m, deco, onDone, onClose, later }) {
  const [v, set] = useState(m.alt || ''), [only, setOnly] = useState(!!deco), [busy, setBusy] = useState(false), u = m.kind === 'image' && thumbUrl(m.id, { [m.id]: m }, siteId);
  const bad = !only && /^[\w\s()+,-]*\.(jpe?g|png|gif|webp|svg|heic)$/i.test(v.trim());
  const save = async (e) => { e.preventDefault(); setBusy(true); try { const r = only && !v.trim() ? { media: m } : await patch(`/sites/${siteId}/media/${m.id}`, { alt: v.trim() }); onDone(r.media, only); } catch (x) { fail(x); setBusy(false); } };
  return html`<${Modal} title="Describe this picture" onClose=${onClose}><form class="altd" onSubmit=${save}>${u && html`<img src=${u} alt=${v || 'The picture to describe'} />`}
    <label class="f"><span>What does it show?</span><textarea rows="3" maxlength="500" value=${v} disabled=${only} autofocus onInput=${(e) => set(e.target.value)}></textarea><small>Say what matters on this page, in a sentence. For example: \u201cTwo students measure a roof beam in the carpentry shop.\u201d Skip \u201cpicture of\u201d. If the picture has words in it, include them.</small></label>
    ${bad && html`<p class="err" role="alert">That is the name of the file. Say what the picture shows.</p>`}
    <label class="f tog"><input type="checkbox" checked=${only} onChange=${(e) => setOnly(e.target.checked)} /><span>This picture is only decoration<small>Screen readers skip it. Use this for patterns and backgrounds, never for a picture with information or words in it.</small></span></label>
    <div class="row end"><button type="button" class="b ghost" onClick=${onClose}>${later ? 'Do this later' : 'Cancel'}</button><button class="b" disabled=${busy || bad || (!only && !v.trim())}>Save description</button></div></form><//>`;
}

// A person's sign-off. The words they agree to are kept with their name and the date.
function SignDialog({ S, item, onClose }) {
  const [by, setBy] = useState(signer.get()), [yes, setYes] = useState(false), web = item.video && webVideo(item.video), m = item.media && S.media[item.media];
  const file = m && (m.urls?.[`file.${m.ext}`] || (!LOCAL && `/media/${S.siteId}/${m.id}/file.${m.ext}`)), link = web?.page || item.url || file;
  const done = (e) => { e.preventDefault(); signer.set(by.trim()); S.update((d) => { d.a11y.signed[item.key] = { by: by.trim(), at: Date.now() }; }); toast('Signed'); onClose(); };
  return html`<${Modal} title=${item.title} wide=${!!item.list} onClose=${onClose}><form onSubmit=${done}><p class="lede">${item.why}</p>${item.text && !item.list && html`<p class="what">${item.text}${link && html` <a href=${link} target="_blank" rel="noopener">Open it in a new tab</a>`}</p>`}
    ${item.list && html`<div class="alts">${item.list.map(([id, alt]) => html`<figure key=${id}><img src=${thumbUrl(id, S.media, S.siteId)} alt="" /><figcaption>${alt} <button type="button" class="lnk2" onClick=${() => S.describe(id)}>Change<span class="sr"> the description \u201c${alt.slice(0, 40)}\u201d</span></button></figcaption></figure>`)}</div>`}
    <label class="agree"><input type="checkbox" checked=${yes} required onChange=${(e) => setYes(e.target.checked)} /><span>${item.sign}</span></label>
    <label class="f"><span>Your name</span><input type="text" value=${by} required maxlength="120" autocomplete="name" onInput=${(e) => setBy(e.target.value)} /><small>Kept with the site as a record of who checked this, and when.</small></label>
    <div class="row end"><button type="button" class="b ghost" onClick=${onClose}>Cancel</button><button class="b" disabled=${!yes || !by.trim()}>Sign</button></div></form><//>`;
}

const WHERE = { header: 'Header, on every page', footer: 'Footer, on every page', bar: 'Alert, on every page', popup: 'Pop-up, on every page', access: 'Contact details' };
function Item({ S, x, show, setTab, open }) {
  const [more, setMore] = useState(false), at = x.pageTitle || WHERE[x.part] || (x.menu ? 'Menu' : 'Whole site');
  const act = x.key ? html`<button type="button" class="b sm" onClick=${() => open(x)}>Review and sign</button>`
    : x.rule === 'alt' || x.rule === 'altname' ? html`<button type="button" class="b sm" onClick=${() => S.describe(x.media)}>Describe it</button>`
    : x.rule === 'contact' ? html`<button type="button" class="b sm" onClick=${() => setTab('Statement')}>Add contact details</button>`
    : FIX[x.rule] ? html`<button type="button" class="b sm" onClick=${() => { S.update((d) => { FIX[x.rule].run(d, x); }); toast('Fixed. Undo brings it back.'); }}>${FIX[x.rule].label}</button>` : '';
  return html`<li class="ai"><p class="ai-w">${at}<abbr title=${`WCAG success criterion ${x.wcag}`}>${/\d/.test(x.wcag) ? 'WCAG ' + x.wcag : x.wcag}</abbr></p><h3>${x.title}</h3>${x.text && html`<p class="ai-t">${x.text}</p>`}
    ${more && html`<p class="ai-y">${x.why}${x.detail && x.detail !== x.why ? html`<small>${x.detail}</small>` : ''}</p>`}
    <div class="ai-b">${act}${(x.page || x.part) && x.part !== 'access' && html`<button type="button" class=${'b sm' + (act ? ' ghost' : '')} onClick=${() => show(x)}>Show me<span class="sr">: ${x.title}, ${at}</span></button>`}<button type="button" class="lnk2" aria-expanded=${more} onClick=${() => setMore(!more)}>Why<span class="sr"> ${x.title}</span></button></div></li>`;
}

const STATE = [{ key: 'org', type: 'text', label: 'Name of your school or district', hint: 'Empty uses the site title' }, { key: 'contact', type: 'text', label: 'Person or office to contact', ph: 'Section 504 coordinator' }, { key: 'email', type: 'text', label: 'Email', ph: 'accessibility@yourschool.org' }, { key: 'phone', type: 'text', label: 'Phone' }, { key: 'address', type: 'textarea', label: 'Mailing address' }, { key: 'days', type: 'num', label: 'Business days to reply', min: 0, max: 30, hint: '0 leaves this out' }, { key: 'limits', type: 'textarea', label: 'Known limits', hint: 'Anything that does not work for everyone yet, one on each line, with what you offer instead' }, { key: 'us', type: 'toggle', label: 'Say how to file a complaint in the United States' }];

export function AccessPanel({ S, c, Head, back, show }) {
  const [tab, setTab] = useState('To finish'), [sign, setSign] = useState(null), n = countOf(S), run = S.checking, box = useRef();
  useEffect(() => { if (S.wantTab) { setTab(S.wantTab); S.wantTab = ''; } }, [S.wantTab]);
  const set = (k, v, live) => S.update((d) => { d.a11y[k] = v; }, live && 'a11y' + k);
  const list = (l) => html`<ul class="ais">${l.map((x) => html`<${Item} key=${x.id} S=${S} x=${x} show=${show} setTab=${setTab} open=${setSign} />`)}</ul>`;
  const signed = Object.entries(S.doc.a11y.signed).sort((a, b) => b[1].at - a[1].at);
  const state = run ? 'run' : n.n ? 'no' : n.fresh ? 'yes' : 'half';
  return html`<${Head} title="Access" back=${back} /><div class="qbody acc" ref=${box}>
    <div class=${'gatesign ' + state} role="status"><${Pic} n=${state === 'no' ? 'alert' : state === 'yes' ? 'shield' : 'access'} s="34" /><div><strong>${run ? 'Checking' : n.n ? `${n.n} to finish` : n.fresh ? 'Ready to publish' : 'Run the full check'}</strong><span>${run ? `Page ${Math.min(run.at + 1, run.of || 1)} of ${run.of || 1}${run.name ? ': ' + run.name : ''}` : n.n ? 'Publish opens when this list is empty' : n.fresh ? `${S.full.pages} pages checked, nothing found` : 'Nothing on the list. Publish checks every page once more.'}</span></div></div>
    ${run ? html`<progress class="pbar" max=${run.of || 1} value=${run.at} aria-label="Pages checked"></progress><button type="button" class="b ghost wide" onClick=${S.stopCheck}>Stop</button>` : html`<button type="button" class="b wide" onClick=${() => S.check()}>Check every page</button>`}
    ${S.full?.failed && S.full.doc === S.doc && html`<p class="err" role="alert">${S.full.failed}</p>`}
    <div class="ptabs" role="group" aria-label="Access">${['To finish', 'Statement', 'Record'].map((k) => html`<button type="button" aria-pressed=${tab === k} onClick=${() => setTab(k)}>${k}</button>`)}</div>
    ${tab === 'To finish' && html`${n.errors.length > 0 && html`<h3 class="ach">Fix <b>${n.errors.length}</b></h3>${list(n.errors)}`}${n.review.length > 0 && html`<h3 class="ach">Check yourself and sign <b>${n.review.length}</b></h3>${list(n.review)}`}${!n.n && html`<p class="lede">Nothing left to do here. ${n.fresh ? 'You can publish.' : ''}</p>`}${n.advice.length > 0 && html`<h3 class="ach">Suggestions <b>${n.advice.length}</b></h3><p class="lede small">These never stop you from publishing.</p>${list(n.advice)}`}`}
    ${tab === 'Statement' && html`<p class="lede">These answers fill in the accessibility statement on your site. Every page links to it from the footer.</p><${Fields} c=${c} fields=${STATE} value=${S.doc.a11y} onChange=${set} /><button type="button" class="b ghost wide" onClick=${() => show({ page: S.doc.pages.find((p) => p.sys === 'a11y')?.id })}>Read the statement</button>`}
    ${tab === 'Record' && html`<p class="lede">Who checked what. Keep a copy with your compliance files.</p><button type="button" class="b wide" onClick=${() => report(S)}><${Icon} n="download" s="16" /> Download the record</button>${signed.length ? html`<ul class="recs">${signed.map(([k, v]) => html`<li><strong>${KEYS[k.split(':')[0]] || k}</strong><span>${v.by}, ${new Date(v.at).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}</span></li>`)}</ul>` : html`<p class="lede">Nothing has been signed yet.</p>`}`}
    <p class="fine">Placard runs automated checks on every page and asks a person about the main things those checks cannot judge. That is strong evidence of care. It is not a legal guarantee that a site complies with the ADA.</p></div>
    ${sign && html`<${SignDialog} S=${S} item=${sign} onClose=${() => setSign(null)} />`}`;
}
const KEYS = { vid: 'Video captions', aud: 'Transcript', doc: 'Document', url: 'Linked PDF', emb: 'Embed', alts: 'Picture descriptions', keys: 'Keyboard and zoom', css: 'Custom CSS' };

// A plain web page that anyone can open, print or file.
function report(S) {
  const r = S.full, a = S.doc.a11y, q = auditDoc(S.doc, S.media), when = (t) => new Date(t).toLocaleString(undefined, { dateStyle: 'long', timeStyle: 'short' }), rows = (l) => l.map((x) => `<tr><td>${esc(x.pageTitle || x.where || 'Every page')}</td><td>${esc(x.title)}</td><td>${esc(x.text)}</td><td>${esc(x.wcag)}</td></tr>`).join('');
  const now = r && r.doc === S.doc && !r.failed, left = now ? [...r.errors, ...r.review] : [...q.errors, ...q.review];
  const t = (cap, head, body) => `<table><caption>${cap}</caption><thead><tr>${head.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table>`;
  const page = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Accessibility record: ${esc(S.doc.title)}</title><style>body{font:17px/1.6 system-ui,sans-serif;max-width:60rem;margin:2rem auto;padding:0 1.25rem;color:#10232a}h1{line-height:1.2}table{border-collapse:collapse;width:100%;margin:1.5rem 0}caption{text-align:left;font-weight:700;font-size:1.2rem;padding-bottom:.5rem}th,td{border:1px solid #6d8087;padding:.5rem .7rem;text-align:left;vertical-align:top}th{background:#e8eef0}</style></head><body><main><h1>Accessibility record: ${esc(S.doc.title)}</h1><p>Made on ${when(Date.now())}${S.site.url ? ` for ${esc(S.site.url)}` : ''}.</p>
<h2>What was checked</h2><p>${now ? `${r.pages} finished pages were checked on ${when(r.at)} with axe-core (WCAG 2.0, 2.1 and 2.2, Levels A and AA) at 1280 and 320 pixels wide, and with Placard\u2019s own rules for content.` : 'The full check has not been run on this version of the site. The lists below come from Placard\u2019s own content rules.'} ${a.checked.at ? `The site was last cleared for publishing on ${when(a.checked.at)}${a.checked.by ? ` by ${esc(a.checked.by)}` : ''}.` : 'The site has not been published yet.'}</p>
<h2>Result</h2><p>${left.length ? `${left.length} open ${left.length === 1 ? 'item' : 'items'}.` : 'No open items.'}</p>${left.length ? t('Open items', ['Page', 'Item', 'Detail', 'WCAG'], rows(left)) : ''}
${Object.keys(a.signed).length ? t('Checked by a person', ['What', 'Who', 'When'], Object.entries(a.signed).sort((x, y) => y[1].at - x[1].at).map(([k, v]) => `<tr><td>${esc(KEYS[k.split(':')[0]] || k)}</td><td>${esc(v.by)}</td><td>${when(v.at)}</td></tr>`).join('')) : '<p>Nobody has signed anything yet.</p>'}
<h2>What this record is not</h2><p>Automated tools find only some accessibility barriers. This record shows what was checked and who checked it. It is not a certification, and it is not legal advice.</p></main></body></html>`;
  const u = URL.createObjectURL(new Blob([page], { type: 'text/html' })), l = document.createElement('a'); l.href = u; l.download = 'accessibility-record.html'; l.click(); setTimeout(() => URL.revokeObjectURL(u), 5000);
}
