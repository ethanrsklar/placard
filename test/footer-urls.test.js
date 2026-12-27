import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanDoc, renderFooter, renderPage, makeCtx } from '../shared/render.js';
import { buildStatic } from '../shared/static.js';

const site = (footer = {}) => cleanDoc({ title: 'Ada', footer, pages: [{ title: 'Home', slug: 'home' }, { title: 'Work', slug: 'work' }, { title: 'About', slug: 'about' }] });
const foot = (doc) => renderFooter(makeCtx({ doc, page: doc.pages[0], isStatic: true }));

test('the designer credit links to its address in the same tab', () => {
  assert.match(foot(site({ dc: true, dcText: 'Website by', dcName: 'Blue Eye Visual', dcHref: 'https://blueeyevisual.com' })), /<p class="fdc">Website by <a href="https:\/\/blueeyevisual\.com">Blue Eye Visual<\/a><\/p>/);
  assert.match(foot(site({ dc: true, dcName: 'Ada', dcHref: '', dcAt: 'own' })), /<div class="fown"><p class="fdc">Website by Ada<\/p><\/div>/);
  assert.ok(!foot(site({ dc: false, dcName: 'Ada' })).includes('fdc'));
});

test('footer link columns and options render, and every footer links to the accessibility statement', () => {
  const h = foot(site({ layout: 'columns', groups: [{ title: 'Services', links: [{ name: 'Prints', href: 'https://a.co' }, { name: '' }] }, { title: 'Empty', links: [] }], sep: 'dot', caps: true, botAlign: 'center', mCenter: true, iconSize: 28, social: true }));
  assert.match(h, /<h2 class="h3">Services<\/h2><nav aria-label="Services"><a href="https:\/\/a\.co">Prints<\/a><\/nav>/);
  assert.ok(!h.includes('Empty')); assert.match(h, /class="ft ft-columns fb-center fmc fcaps fsep-dot"/); assert.match(h, /--sis:28px/);
  for (const layout of ['columns', 'simple', 'center', 'none', 'big']) assert.match(foot(site({ layout })), /href="\/?[./]*accessibility[^"]*">Accessibility</, layout);
  assert.ok(!foot(site({ fg: 'red;x' })).includes('red;x'), 'colors must be hex');
});

test('exported pages link to clean folder addresses, never index.html', () => {
  const { text } = buildStatic({ doc: site(), media: {} });
  for (const [k, v] of Object.entries(text).filter(([k]) => k.endsWith('.html'))) {
    const hrefs = [...v.matchAll(/<a [^>]*href="([^"]+)"/g)].map((m) => m[1]);
    assert.ok(hrefs.length, k);
    assert.ok(!hrefs.some((u) => /index\.html|\.html(\W|$)/.test(u)), `${k}: ${hrefs.join(' ')}`);
  }
  assert.match(text['work/index.html'], /href="\.\.\/about\/"/);
  assert.ok(buildStatic({ doc: site(), media: {}, pretty: false }).text['work/index.html'].includes('../about/index.html'), 'the old form is still available');
});

test('the phone menu icon is sized from the logo unless a size is set', async () => {
  const { renderHeader } = await import('../shared/render.js');
  const hd = (header, logo) => { const doc = cleanDoc({ title: 'Ada', logo, header: { burger: 'icon', ...header }, pages: [{ title: 'Home', slug: 'home' }, { title: 'Work', slug: 'work' }] }); return renderHeader(makeCtx({ doc, page: doc.pages[0], isStatic: true })); };
  assert.match(hd({ logoHeight: 60 }, 'demo:campus'), /style="--mh:60px;--nc/);
  assert.match(hd({ nameSize: 20 }), /--mh:32px;/);
  assert.match(hd({ logoHeight: 60, burgerSize: 22 }, 'demo:campus'), /--mh:60px;--bw:22px;/);
});

test('no image hover effects unless asked for', async () => {
  const { TEMPLATES } = await import('../shared/templates.js');
  for (const t of TEMPLATES) assert.equal(cleanDoc(structuredClone(t.doc)).theme.hover, 'none', t.name || t.id);
});

test('static sites ask for fresh site.css and site.js after an update', () => {
  const { text } = buildStatic({ doc: site(), media: {}, version: 'v42' });
  assert.match(text['work/index.html'], /href="\.\.\/_ps\/site\.css\?v=v42"/);
  assert.match(text['work/index.html'], /src="\.\.\/_ps\/site\.js\?v=v42"/);
});

test('sites that had the Brighten hover effect lose it', () => {
  assert.equal(cleanDoc({ title: 'T', theme: { hover: 'lift' }, pages: [{ title: 'H' }] }).theme.hover, 'none');
  assert.equal(cleanDoc({ title: 'T', theme: { hover: 'zoom' }, pages: [{ title: 'H' }] }).theme.hover, 'zoom');
});

test('zip downloads include a 404.html that works at any depth', () => {
  const doc = cleanDoc({ title: 'Ada', notFound: 'nf', pages: [{ id: 'h', title: 'Home' }, { id: 'w', title: 'Work' }, { id: 'nf', title: 'Lost', slug: 'lost', inNav: false, sections: [{ type: 'hero', heading: 'This page got cut' }] }] });
  const h = buildStatic({ doc, media: {}, version: 'v1' }).text['404.html'];
  assert.ok(h && h.includes('This page got cut'), 'uses the chosen page');
  assert.match(h, /href="\/_ps\/site\.css\?v=v1"/); assert.match(h, /href="\/work\/"/); assert.match(h, /noindex/);
  assert.match(buildStatic({ doc: site(), media: {} }).text['404.html'], /Page not found/);
  assert.match(buildStatic({ doc, media: {}, origin: 'https://ada.github.io/site' }).text['404.html'], /href="\/site\/work\/"/);
});
