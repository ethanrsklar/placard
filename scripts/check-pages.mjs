// Runs axe-core over every page of every template, as finished pages with their scripts, at computer and phone width.
// Usage: npm run check:pages. Needs Playwright (npx playwright install chromium). Exits with 1 when anything fails.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
import { TEMPLATES } from '../shared/templates.js'; import { buildStatic } from '../shared/static.js';
const root = path.resolve(import.meta.dirname, '..'), only = process.argv[2];
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright'); const axe = fs.readFileSync(path.join(root, 'node_modules/axe-core/axe.min.js'), 'utf8');
const TYPE = { css: 'text/css', js: 'text/javascript', webp: 'image/webp', woff2: 'font/woff2', json: 'application/json', html: 'text/html' }; let site;
const srv = http.createServer((q, r) => { let u = decodeURIComponent(q.url.split('?')[0]); if (u.endsWith('/')) u += 'index.html'; const ext = u.split('.').pop(); r.setHeader('content-type', TYPE[ext] || 'text/plain'); if (site.text[u.slice(1)]) return r.end(site.text[u.slice(1)]); const m = /_ps\/(fonts|demo)\/(.*)/.exec(u), f = m ? path.join(root, m[1], m[2]) : path.join(root, 'runtime', path.basename(u)); if (fs.existsSync(f)) return r.end(fs.readFileSync(f)); r.statusCode = 404; r.end(); }).listen(0);
const at = `http://localhost:${srv.address().port}`, b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}); let bad = 0, n = 0; const seen = {};
for (const t of TEMPLATES) {
  if (only && t.id !== only) continue; site = buildStatic({ doc: t.doc, media: {}, siteId: 'x' });
  for (const w of [1280, 320]) {
    const c = await b.newContext({ viewport: { width: w, height: 900 } }), p = await c.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('response', (r) => r.status() >= 400 && r.url().startsWith(at) && errs.push(`${r.status()} ${r.url()}`)); await p.route((u) => !u.href.startsWith(at), (r) => r.abort());
    for (const f of Object.keys(site.text).filter((x) => x.endsWith('.html') && x !== '404.html')) {
      await p.goto(`${at}/${f.replace(/index\.html$/, '')}`, { waitUntil: 'load' }); await p.evaluate(async () => { await document.fonts.ready; document.querySelectorAll('details:not(.lang)').forEach((d) => { d.open = true; }); document.querySelectorAll('.an').forEach((x) => x.classList.add('in')); window.scrollTo(0, 0); const st = document.createElement('style'); st.textContent = '@media(max-width:860px){.js body:not(.menu-open) .hd nav{display:none!important}}'; document.head.append(st); }); await p.waitForTimeout(120); await p.evaluate(axe); n++;
      const r = await p.evaluate(async () => { const r = await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'], resultTypes: ['violations', 'incomplete'] }); const d = document.documentElement; return { v: r.violations.map((x) => [x.id, x.nodes.length, x.nodes[0].html.slice(0, 160), (x.nodes[0].any[0] || x.nodes[0].all[0] || x.nodes[0].none[0])?.message.slice(0, 200)]), i: r.incomplete.map((x) => [x.id, x.nodes.length, x.nodes[0].html.slice(0, 110)]), wide: d.scrollWidth > innerWidth ? [d.scrollWidth, [...document.querySelectorAll('body *')].filter((e) => e.getBoundingClientRect().right > innerWidth + 1 && !e.closest('.tblw,.strip,.cl-carousel,.sr,[hidden]')).slice(0, 3).map((e) => e.outerHTML.slice(0, 90))] : 0 }; });
      for (const [id, k, h, m] of r.v) { bad++; const key = id + h.replace(/\d+/g, '').slice(0, 60); if (!seen[key]) { seen[key] = 1; console.log(`${t.id} /${f} ${w}px  ${id} (${k})\n    ${h}\n    ${m}`); } }
      if (process.env.ALL) for (const [id, k, h] of r.i) { const key = 'i' + id + h.slice(0, 40); if (!seen[key]) { seen[key] = 1; console.log(`  needs a look: ${t.id} /${f} ${id} (${k}) ${h}`); } }
      if (r.wide && w === 320) { bad++; console.log(`${t.id} /${f} scrolls sideways at 320px: ${JSON.stringify(r.wide)}`); } for (const e of errs.splice(0)) { bad++; console.log(`${t.id} /${f} script: ${e}`); }
    } await c.close();
  }
}
await b.close(); srv.close(); console.log(`${n} page checks, ${bad} problems`); process.exit(bad ? 1 : 0);
