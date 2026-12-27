// The About page: what Placard is, where a site's files live, and what the software is made of.
import { html } from '../vendor/preact.js';
import { LOCAL } from './env.js';
import { A } from './ui.js';

const REPO = 'https://github.com/ethanrsklar/placard';

// Where the work lives depends on which version is running, so that part of the page says what is true here.
const WHERE = LOCAL
  ? [
    ['While you edit', 'Drafts, photos and settings stay in this browser on this computer. Nothing is sent anywhere while you work, and nobody else can see your drafts.'],
    ['When you publish', 'Your site goes to your own GitHub account as plain web pages, at a free github.io address or a domain you own. Placard keeps no copy and runs no server of its own.'],
    ['To keep it safe', 'Clearing this browser\u2019s data deletes the drafts in it. Export a zip from the editor after each session and keep it somewhere safe. The zip opens in Placard on any computer.'],
  ]
  : [
    ['While you edit', 'Drafts, photos and settings are stored on this server, under your account. People you invite to a site can edit it too.'],
    ['When you publish', 'This server hosts your site at a free address or a domain you own, with forms, a store, members and page passwords.'],
    ['To keep it safe', 'Export a zip from the editor whenever you like. It opens in Placard on any computer, and its plain web pages run on any web host.'],
  ];

const MAKE = [
  ['A visual editor', 'Place text, pictures, video, tables and forms on an even grid, and see each change as you make it. Every control works from the keyboard too.'],
  ['Parts made for schools', 'A staff directory, document library, calendar, alert bar, program finder, translate menu, bell schedule and lunch menu.'],
  ['Colors that stay readable', 'Pick your school colors. Placard adjusts the shade of the text wherever a pair would be hard to read.'],
  ['A statement on every site', 'Each site has an accessibility statement with your contact person, linked from every page.'],
  ['Phones and tablets', 'Every page stacks for small screens by itself, or you can arrange the phone layout yourself.'],
  ['A record you can file', 'Download who checked what and when, along with anything still open.'],
];

export function About() {
  document.title = 'About | Placard';
  return html`<main class="about">
    <section class="ab-hero"><h1>A website builder for schools, with a gate in front of Publish</h1>
      <p>A federal rule gives public schools in the United States until April 2027 or April 2028, depending on size, to bring their websites up to WCAG 2.1 Level AA. Placard checks against the newer 2.2, which includes it, and keeps a site from going live while it has a barrier it knows about.</p>
      <div class="row"><${A} href="/templates" cls="b big">Start a site<//><a class="b ghost big" href=${REPO}>Read the source code</a></div></section>
    <section class="ab-sec ab-paper"><h2>How the gate works</h2><div class="ab-grid">
      <div><h3>It checks what software can check</h3><p>Every finished page is tested with axe-core at computer width and at the width of a page zoomed to 400%. Placard\u2019s own rules look at the content: descriptions, link words, headings, captions and more.</p></div>
      <div><h3>It asks a person about the rest</h3><p>Software cannot tell whether captions are correct or a PDF is tagged properly. For those, someone looks, agrees to a plain sentence and signs their name.</p></div>
      <div><h3>It does not claim more than that</h3><p>No software can guarantee that a site complies with the ADA. Test with people who use assistive technology, and ask a lawyer about your duties.</p></div></div></section>
    <section class="ab-sec"><h2>Where your work lives</h2><div class="ab-grid">${WHERE.map(([h, p]) => html`<div><h3>${h}</h3><p>${p}</p></div>`)}</div></section>
    <section class="ab-sec ab-paper"><h2>What you can make</h2><div class="ab-grid">${MAKE.map(([h, p]) => html`<div><h3>${h}</h3><p>${p}</p></div>`)}</div></section>
    <section class="ab-sec"><h2>Two ways to run it</h2><div class="ab-two">
      <div><h3>In your browser</h3><p>The version on GitHub Pages needs no account and no install. Open it, build, and publish to your own GitHub account.</p></div>
      <div><h3>On your own server</h3><p>Run Placard with Docker or Node to host sites for a school or a whole district, with sign-ins, contact forms, a school store and pages behind a password.</p><p><a href=${REPO + '#readme'}>Setup instructions</a></p></div></div></section>
    <section class="ab-sec ab-paper"><h2>Open source</h2><div class="ab-text">
      <p>Placard began as a copy of <a href="https://github.com/ethanrsklar/proofsheet">Proofsheet</a>, a website builder for people who make pictures.</p>
      <p>Placard is free software under the GNU Affero General Public License, version 3. You can use it, change it and host it, including for paid work. If you run a changed version for other people, you share your changes under the same license.</p>
      <p>The sites you make belong to you. Placard claims nothing in your words, photos or designs.</p>
      <p>The typefaces are under the SIL Open Font License. The placeholder pictures were drawn for Placard and are CC0. The checker is axe-core by Deque (MPL 2.0). The pictograms are from Lucide (ISC), platform logos from Simple Icons (CC0) and a few icons from Tabler Icons (MIT). The full list is in the repository.</p>
      <p class="ab-links"><a href=${REPO}>Source code</a><a href=${REPO + '/issues'}>Report a problem or ask for a feature</a><a href=${REPO + '/blob/main/LICENSE'}>License</a><a href=${REPO + '/blob/main/docs/THIRD-PARTY.md'}>Credits</a></p></div></section>
  </main>`;
}
