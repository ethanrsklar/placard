// The accessibility statement that every Placard site carries, written from the answers in the Access panel.
// It says what was checked and by whom. It never says "fully compliant", because no check can show that.
import { esc, fmtDate } from './util.js';

export function statement(c) {
  const a = c.doc.a11y, who = esc(a.org || c.doc.title), day = (t) => esc(fmtDate(t, c.doc.tz, c.doc.lang)), tel = a.phone.replace(/[^\d+]/g, '');
  const reach = [a.email && `<li>Email: <a href="mailto:${esc(a.email)}">${esc(a.email)}</a></li>`, a.phone && `<li>Phone: ${tel ? `<a href="tel:${tel}">${esc(a.phone)}</a>` : esc(a.phone)}</li>`, a.address && `<li>Mail: ${esc(a.address).split('\n').join(', ')}</li>`].filter(Boolean).join('');
  const lines = (t) => t.split('\n').map((x) => x.trim()).filter(Boolean);
  return `<div class="prose rt"><h1 class="h2">Accessibility statement</h1>
<p>${who} wants everyone to be able to use this website, including people who use a screen reader, a keyboard, captions, large text or other assistive technology.</p>
<h2>The standard we work to</h2><p>We build and check this website against the Web Content Accessibility Guidelines (WCAG) 2.2, Level AA. That includes everything in WCAG 2.1, Level AA, the technical standard in the U.S. Department of Justice rule for state and local governments under Title II of the Americans with Disabilities Act.</p>
<h2>How we check it</h2><p>Automated checks run on every page each time we publish, and a page with a known failure is not published. A member of our staff also signs off on what software cannot judge, such as whether captions and image descriptions are accurate.</p>${a.checked.at ? `<p>Last checked on ${day(a.checked.at)}${a.checked.by ? ` by ${esc(a.checked.by)}` : ''}.</p>` : ''}
${a.limits ? `<h2>Known limits</h2><ul>${lines(a.limits).map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
<h2>Tell us about a problem</h2><p>If something here does not work for you, or you need information in another format, contact ${a.contact ? esc(a.contact) : 'us'}. ${a.days > 0 ? `We reply within ${a.days} business ${a.days === 1 ? 'day' : 'days'}. ` : ''}It helps to include the address of the page and what you were trying to do.</p>${reach ? `<ul>${reach}</ul>` : ''}
${a.us ? '<h2>Filing a complaint</h2><p>You can also file a complaint with the <a href="https://www.ed.gov/ocr">Office for Civil Rights at the U.S. Department of Education</a> or with the <a href="https://www.ada.gov/file-a-complaint/">U.S. Department of Justice</a>.</p>' : ''}</div>`;
}
