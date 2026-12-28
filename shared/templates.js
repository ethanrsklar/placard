// Starting points for school sites. The schools and people are made up, and every picture is a built-in drawing (shared/demo.js).
import { PALETTES, FONT_PAIRS } from './theme.js';
import { cleanDoc } from './render.js';
import { newSection } from './sections.js';
import { newBlock, toGrid } from './grid.js';

const pal = (n) => { const { name, ...p } = PALETTES.find((x) => x.name === n); return p; };
const fonts = (n) => { const { name, ...p } = FONT_PAIRS.find((x) => x.name === n); return p; };
const D = (n) => 'demo:' + n, S = newSection;
const day = (n, t = '09:00') => { const d = new Date(Date.now() + n * 864e5); if (d.getDay() % 6 === 0) d.setDate(d.getDate() + (d.getDay() ? 2 : 1)); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}T${t}`; };

// Blocks on the 24-column grid: column, row, width, height. Column -1 reaches the edge of the page.
const at = (x, y, w, h) => ({ x, y, w, h });
const H = (x, y, w, h, words, size = 'l', o) => newBlock('heading', { ...at(x, y, w, h), words, size, ...o });
const T = (x, y, w, h, text, size = 'm', o) => newBlock('text', { ...at(x, y, w, h), body: text.split('\n').map((p) => `<p>${p}</p>`).join(''), size, ...o });
const I = (x, y, w, h, n, o) => newBlock('image', { ...at(x, y, w, h), media: D(n), ...o });
const B = (x, y, w, h, btn, href, o) => newBlock('button', { ...at(x, y, w, h), btn, href, ...o });
const R = (x, y, w, h, tone, o) => newBlock('shape', { ...at(x, y, w, h), shape: 'rect', tone, on: 'desktop', ...o });
const N = (x, y, w, h, type, extra, o) => newBlock('section', { ...at(x, y, w, h), sec: S(type, extra), ...o });
const G = (style, set, ...blocks) => { let my = 0; blocks.forEach((b, i) => { b.ord = i; b.my = my; my += b.mh; }); return S('free', { gap: 12, rows: 1, ...set, blocks, style: { width: 'content', ...style } }); };
const page = (id, title, sections, extra = {}) => ({ id, title, slug: id, sections, ...extra });
const folder = (id, title) => ({ id, kind: 'folder', title });
const item = (parent, n, title, data, sections = [], date = day(-n * 6 - 1)) => ({ id: parent + n, kind: 'item', parent, title, status: 'live', date, data, sections });
const links = (l) => l.map(([title, icon, href, sub]) => ({ title, icon, href, sub }));
const words = (t) => [S('text', { heading: '', body: t.split('\n').map((p) => `<p>${p}</p>`).join(''), style: { width: 'narrow', padTop: 's' } })];
const social = [{ type: 'Facebook', url: 'https://www.facebook.com/' }, { type: 'Instagram', url: 'https://www.instagram.com/' }, { type: 'YouTube', url: 'https://www.youtube.com/' }];
const NOTICE = (n) => `${n} does not discriminate on the basis of race, color, national origin, sex, disability or age in its programs and activities, and provides equal access to the Boy Scouts and other designated youth groups. Replace this paragraph with the notice your district or solicitor has approved, and name your Title IX and Section 504 coordinators here.`;
const contact = (o = {}) => S('contact', { heading: 'Contact the office', variant: 'split', text: '<p>We answer within two school days. For something urgent, please call.</p>', fields: [{ label: 'Name', kind: 'text', required: true, half: true }, { label: 'Email', kind: 'email', required: true, half: true }, { label: 'I am a', kind: 'select', options: 'Parent or guardian\nStudent\nMember of the community\nSomeone else', half: true }, { label: 'Phone', kind: 'tel', half: true }, { label: 'Message', kind: 'textarea', required: true }], email: 'office@example.org', phone: '555-010-0100', ...o });
const staff = 'Name | Job title | Department | Phone | Email\nDana Whitfield | Director | Administration | 555-010-0100 ext. 101 | dwhitfield@example.org\nLuis Ortega | Assistant director | Administration | 555-010-0100 ext. 102 | lortega@example.org\nPriya Raman | Admissions counselor | Student services | 555-010-0100 ext. 114 | praman@example.org\nHelen Cho | School nurse | Student services | 555-010-0100 ext. 120 | hcho@example.org\nMarcus Bell | Automotive instructor | Program instructors | 555-010-0100 ext. 210 | mbell@example.org\nTessa Lund | Culinary arts instructor | Program instructors | 555-010-0100 ext. 212 | tlund@example.org\nOmar Haddad | Web and media instructor | Program instructors | 555-010-0100 ext. 215 | ohaddad@example.org\nGrace Novak | Health careers instructor | Program instructors | 555-010-0100 ext. 219 | gnovak@example.org\nWill Tran | Facilities manager | Facilities | 555-010-0100 ext. 408 | wtran@example.org';
const events = (id, l) => l.map(([title, d, t, venue, excerpt], i) => item(id, i + 1, title, { start: day(d, t), end: day(d, t.replace(/^\d\d/, (h) => String(Math.min(23, +h + 2)).padStart(2, '0'))), venue, excerpt }));

const PROGRAMS = [['Automotive technology', 'Transportation', 'auto', 'Diagnose and repair cars in a working shop, and earn industry certificates.'], ['Culinary arts', 'Hospitality', 'kitchen', 'Run a restaurant kitchen that serves the public twice a week.'], ['Health careers', 'Health and safety', 'health', 'Learn patient care and spend senior year in clinical placements.'], ['Web design and media', 'Arts and technology', 'computers', 'Design sites, shoot video and build a portfolio for real clients.'], ['Construction trades', 'Construction', 'workshop', 'Frame, wire and finish a house from the foundation up.'], ['Horticulture', 'Agriculture', 'garden', 'Grow plants for sale in the greenhouse and design landscapes.']];

const L = [
  {
    id: 'ironwork', name: 'Ironwork', type: ['ctc'], topic: ['Program finder', 'Quick links', 'Live feed'], blurb: 'A career and technical center with a program finder, eight quick links and fast facts',
    doc: {
      title: 'Riverbend Institute of Technology', desc: 'Career and technical education for four school districts.', theme: { ...pal('Maroon and gold'), ...fonts('Workshop'), headingScale: 96, btnRadius: 4, btnSize: 'l', radius: 4 },
      header: { layout: 'left', sub: 'Learn it by doing it', line: true, lineW: 5, translate: true, cta: 'Apply', ctaHref: 'page:apply', nameSize: 22 }, social,
      footer: { layout: 'columns', scheme: 'accent', nav: false, address: '100 Mill Road\nRiverbend, PA 00000', tel: '555-010-0100', hours: 'Monday to Friday\n7:30 am to 3:30 pm', notice: NOTICE('Riverbend Institute of Technology'), groups: [{ title: 'Families', links: [{ name: 'Report an absence', href: 'page:contact' }, { name: 'Calendar', href: 'page:events' }, { name: 'Documents', href: 'page:documents' }] }] },
      pages: [
        page('home', 'Home', [
          G({ scheme: 'accent', padTop: 'none', padBottom: 'none' }, {}, I(12, 0, 13, 20, 'workshop'), H(0, 4, 11, 6, 'Learn a trade.\nStart a career.', 'xl'), T(0, 11, 10, 3, 'Six programs, open to students from four districts.', 'l'), B(0, 15, 6, 2, 'Find a program', 'page:programs')),
          S('quicklinks', { heading: '', columns: 4, items: links([['Attendance', 'check', 'page:contact'], ['Parent portal', 'portal', 'https://example.org/portal'], ['Programs', 'programs', 'page:programs'], ['Apply', 'apply', 'page:apply'], ['Post a job', 'jobs', 'page:contact'], ['Staff directory', 'staff', 'page:staff'], ['Calendar', 'calendar', 'page:events'], ['Documents', 'folder', 'page:documents']]), style: { padTop: 's', padBottom: 's' } }),
          S('stats', { heading: 'Fast facts', variant: 'ruled', items: [{ value: '94%', label: 'Go on to college, a job or the military' }, { value: '88%', label: 'Earn an industry certificate' }, { value: '120', label: 'Employers in our co-op program' }, { value: '6', label: 'Programs of study' }], style: { scheme: 'inverse' } }),
          G({ padTop: 'l' }, {}, H(0, 0, 14, 2, 'Coming up', 'm'), N(0, 3, 13, 12, 'listing', { source: 'events', variant: 'lines', count: 5, more: false, showText: false }), R(15, 0, 9, 17, 'tint'), H(16, 1, 7, 2, 'Latest news', 's'), N(16, 4, 7, 12, 'listing', { source: 'news', variant: 'grid', columns: 1, count: 3, more: false, showImage: false, showText: false })),
          S('tiles', { heading: 'Beyond the classroom', items: [{ title: 'Work-based learning', body: 'Paid co-op placements for juniors and seniors.', media: D('auto'), size: 'l', href: 'page:programs' }, { title: 'Adult education', body: 'Evening classes start twice a year.', size: 'w', tone: 'accent', href: 'page:apply' }, { title: 'Student restaurant', body: 'Open Wednesdays and Thursdays.', media: D('kitchen'), size: 's', href: 'page:contact' }, { title: 'Campus tours', size: 's', tone: 'second', href: 'page:contact' }], style: { padTop: 'm' } })]),
        page('programs', 'Programs', [S('listing', { heading: 'Find a program', source: 'programs', variant: 'grid', columns: 3, count: 24, find: true, filter: true })], { coll: 'portfolio' }),
        ...PROGRAMS.map(([t, c, m, x], i) => item('programs', i + 1, t, { image: D(m), cats: c, excerpt: x, client: 'Grades 10 to 12' }, [S('imageText', { media: D(m), heading: 'What you will learn', body: `<p>${x}</p><p>Describe a normal week, the certificates students can earn, and what graduates do next.</p>` }), S('credits', { heading: 'At a glance', items: [{ when: 'Length', title: 'Three years, half days', detail: '' }, { when: 'Certificates', title: 'List them here', detail: '' }, { when: 'College credit', title: 'Up to 9 credits', detail: '' }] })])),
        page('apply', 'Apply', [S('steps', { heading: 'How to apply', variant: 'list', items: [{ title: 'Visit a program', body: 'Spend a morning in up to two shops.' }, { title: 'Talk to your counselor', body: 'They send us your record and attendance.' }, { title: 'Fill in the application', body: 'It takes about ten minutes. Applications close on February 15.' }, { title: 'Hear from us', body: 'We write to every family by March 31.' }] }), S('faq', { heading: 'Common questions', items: [{ q: 'Does it cost anything?', a: 'No. Your home school district pays tuition.' }, { q: 'Can I still go to college?', a: 'Yes. More than half of our graduates do, and many start with credits they earned here.' }, { q: 'Do you support students with an IEP or a 504 plan?', a: 'Yes. Tell your counselor, and our learning support team joins the first meeting.' }] })], { inNav: false }),
        folder('about', 'About'), page('staff', 'Staff', [S('directory', { heading: 'Staff directory', rows: staff })], { folder: 'about' }),
        page('events', 'Calendar', [S('calendar', { heading: 'School calendar', source: 'events' })], { coll: 'events' }),
        ...events('events', [['Joint operating committee meeting', 6, '19:00', 'Board room', 'Open to the public. The agenda is posted 24 hours before.'], ['Program open house', 13, '17:30', 'All shops', 'Meet instructors and see every program at work.'], ['Early dismissal', 20, '11:30', 'All programs', 'Buses leave at 11:40.'], ['Career fair', 27, '09:00', 'Gymnasium', 'More than forty employers.'], ['Certificate testing', 41, '08:00', 'Room 112', '']]),
        page('news', 'News', [S('listing', { heading: 'News', source: 'news', variant: 'list', count: 10, ratio: '3/2' })], { coll: 'blog', folder: 'about' }),
        item('news', 1, 'Seniors finish their tenth house', { image: D('workshop'), excerpt: 'Construction students hand over the keys this month.', cats: 'Programs' }, words('Write the story here.')), item('news', 2, 'Program guide for next year is out', { image: D('computers'), excerpt: 'Read about all six programs and how to apply.', cats: 'Admissions' }, words('Write the story here.')), item('news', 3, 'Student restaurant opens for lunch', { image: D('kitchen'), excerpt: 'Reservations open on Monday.', cats: 'Community' }, words('Write the story here.')),
        page('feed', 'Live feed', [S('listing', { heading: 'Live feed', source: 'news', variant: 'updates', count: 10 })], { folder: 'about' }),
        page('documents', 'Documents', [S('documents', { heading: 'Documents', text: '<p>Agendas, minutes, handbooks and forms. Add your own files in the panel.</p>', items: [{ title: 'Calendar for families', folder: 'Families', href: 'page:events' }, { title: 'How to apply', folder: 'Families', href: 'page:apply' }, { title: 'Public meeting dates', folder: 'Board', href: 'page:events' }] })], { folder: 'about' }),
        page('contact', 'Contact', [contact(), S('map', { heading: 'Find us', address: '1600 Pennsylvania Avenue NW, Washington, DC' })])]
    }
  },
  {
    id: 'commonground', name: 'Common Ground', type: ['district'], topic: ['Alerts', 'Board documents', 'News'], blurb: 'A district front door: schools, board meetings, news and an alert bar',
    doc: {
      title: 'Fairhaven School District', desc: 'Five schools, one community.', theme: { ...pal('Navy and gold'), ...fonts('Collegiate'), radius: 8, btnRadius: 6 },
      header: { layout: 'center', translate: true, line: true, scheme: 'inverse', nameSize: 30 }, social, bar: { on: true, level: 'news', text: 'Kindergarten registration opens on March 1', href: 'page:enroll', scheme: 'tint', close: true },
      footer: { layout: 'columns', scheme: 'inverse', nav: true, address: '12 Orchard Street\nFairhaven, PA 00000', tel: '555-010-0100', notice: NOTICE('Fairhaven School District') },
      pages: [
        page('home', 'Home', [
          S('hero', { heading: 'Every child, every day', text: '<p>Five schools serving 3,200 students from kindergarten to graduation.</p>', media: D('campus'), height: 70, pos: 'bl', size: 'l', overlay: 60, buttons: [{ btn: 'Enroll a student', href: 'page:enroll' }, { btn: 'See the calendar', href: 'page:events' }] }),
          S('quicklinks', { variant: 'row', items: links([['Lunch menus', 'lunch', 'page:lunch'], ['Bus routes', 'bus', 'page:contact'], ['Parent portal', 'portal', 'https://example.org/portal'], ['Calendar', 'calendar', 'page:events'], ['Jobs', 'jobs', 'page:contact'], ['Board meetings', 'gavel', 'page:board']]), style: { padTop: 's', padBottom: 's', scheme: 'tint' } }),
          S('projects', { heading: 'Our schools', variant: 'grid', columns: 3, ratio: '3/2', items: [['Fairhaven High School', 'Grades 9 to 12', 'field'], ['Orchard Middle School', 'Grades 6 to 8', 'lab'], ['Brook Elementary', 'Kindergarten to grade 5', 'garden']].map(([title, m, x]) => ({ title, meta: m, media: D(x), href: 'page:contact' })) }),
          G({ scheme: 'tint', padTop: 'l', padBottom: 'l' }, {}, I(0, 0, 9, 12, 'students'), H(11, 1, 13, 3, 'A note from the superintendent', 'm'), T(11, 5, 12, 5, 'Say what the district is working on this year and how families can take part.\nTwo short paragraphs are plenty.'), B(11, 10, 6, 2, 'Write to me', 'page:contact')),
          S('listing', { heading: 'District news', source: 'news', variant: 'feature', columns: 3, count: 4, more: false })]),
        page('enroll', 'Enroll', [S('steps', { heading: 'How to enroll' }), S('cta', { heading: 'Questions about enrollment?', buttons: [{ btn: 'Contact the district', href: 'page:contact' }] })]),
        page('events', 'Calendar', [S('calendar', { heading: 'District calendar', source: 'events' })], { coll: 'events' }),
        ...events('events', [['School board meeting', 5, '19:00', 'High school library', 'Public comment opens at 7:15 pm.'], ['No school: teacher training', 12, '08:00', 'All schools', ''], ['Winter concert', 18, '18:30', 'High school auditorium', 'Free and open to everyone. Assistive listening devices are available at the door.'], ['Kindergarten open house', 33, '10:00', 'Brook Elementary', '']]),
        page('board', 'School board', [S('table', { heading: 'Meeting dates', caption: 'School board meetings this term', rows: 'Date | Time | Place\nFirst Tuesday of the month | 7:00 pm | High school library\nThird Tuesday of the month | 6:00 pm | District office' }), S('documents', { heading: 'Agendas and minutes', items: [{ title: 'Board meeting calendar', folder: 'This year', href: 'page:events' }, { title: 'How to speak at a meeting', folder: 'Taking part', href: 'page:contact' }] })]),
        page('lunch', 'Lunch', [S('menu', { heading: 'This week\u2019s lunch', variant: 'two' })]),
        page('news', 'News', [S('listing', { heading: 'News', source: 'news', variant: 'list', count: 10, filter: true })], { coll: 'blog' }),
        item('news', 1, 'New science labs open at the high school', { image: D('lab'), excerpt: 'Students moved in this week.', cats: 'High school' }, words('Write the story here.')), item('news', 2, 'Fifth graders plant a pollinator garden', { image: D('garden'), excerpt: 'A project two years in the making.', cats: 'Elementary' }, words('Write the story here.')), item('news', 3, 'Late buses return this month', { image: D('bus'), excerpt: 'Three routes, Tuesday to Thursday.', cats: 'District' }, words('Write the story here.')), item('news', 4, 'Seniors earn state music honors', { image: D('stage'), excerpt: 'Eleven students were recognized.', cats: 'High school' }, words('Write the story here.')),
        page('contact', 'Contact', [contact({ heading: 'Contact the district' })])]
    }
  },
  {
    id: 'homestand', name: 'Homestand', type: ['high'], topic: ['Athletics', 'News'], blurb: 'Big condensed type and color for a high school with a lot going on',
    doc: {
      title: 'Eastgate High School', theme: { ...pal('Orange and black'), ...fonts('Game day'), headingCase: 'uppercase', headingScale: 116, btnCase: 'uppercase', btnRadius: 0 },
      header: { layout: 'left', scheme: 'inverse', navCase: 'uppercase', nameSize: 30, search: true }, social, footer: { layout: 'columns', scheme: 'inverse', nav: true, address: '400 Stadium Way\nEastgate, OH 00000', tel: '555-010-0100', notice: NOTICE('Eastgate High School') },
      pages: [
        page('home', 'Home', [
          G({ scheme: 'accent', padTop: 'm', padBottom: 'm', fx: 'stripes' }, {}, H(0, 0, 16, 11, 'Home of\nthe Herons', 'xxl'), T(0, 12, 11, 3, 'Forty clubs, twenty-two teams and one very loud gym.', 'l'), B(0, 16, 6, 2, 'What\u2019s on', 'page:events'), I(16, 0, 9, 19, 'field')),
          S('quicklinks', { variant: 'cards', columns: 5, items: links([['Bell schedule', 'clock', 'page:schedule'], ['Schedules and scores', 'trophy', 'page:events'], ['Counseling', 'heart', 'page:contact'], ['Report an absence', 'check', 'page:contact'], ['Clubs', 'star', 'page:clubs']]), style: { padTop: 'm', padBottom: 's' } }),
          S('listing', { heading: 'This week', source: 'events', variant: 'lines', count: 5, more: false, showText: false }),
          S('listing', { heading: 'Heron news', source: 'news', variant: 'grid', columns: 3, count: 3, more: false, style: { scheme: 'tint' } })]),
        page('schedule', 'Bell schedule', [S('table', { heading: 'Bell schedule', caption: 'Regular days' }), S('table', { heading: '', caption: 'Two-hour delay', rows: 'Period | Starts | Ends\nPeriod 1 | 10:00 am | 10:32 am\nPeriod 2 | 10:36 am | 11:08 am\nLunch | 11:12 am | 11:42 am' })]),
        page('clubs', 'Clubs', [S('listing', { heading: 'Clubs and teams', source: 'clubs', variant: 'grid', columns: 3, find: true, filter: true, count: 40 })], { coll: 'portfolio' }),
        item('clubs', 1, 'Robotics', { image: D('computers'), cats: 'Clubs', client: 'Tuesdays, room 214', excerpt: 'Build, program and compete.' }), item('clubs', 2, 'Track and field', { image: D('field'), cats: 'Teams', client: 'Spring season', excerpt: 'Open to every student.' }), item('clubs', 3, 'Drama club', { image: D('stage'), cats: 'Clubs', client: 'Mondays, auditorium', excerpt: 'Two shows a year.' }),
        page('events', 'Events', [S('calendar', { heading: 'Events and games', source: 'events' })], { coll: 'events' }),
        ...events('events', [['Boys basketball at Northside', 3, '19:00', 'Northside High School', ''], ['Girls volleyball, home', 4, '18:00', 'Main gym', 'Accessible seating is at the south entrance.'], ['Spring musical auditions', 9, '15:00', 'Auditorium', ''], ['College night', 16, '18:30', 'Cafeteria', 'Twenty colleges, plus financial aid help in English and Spanish.']]),
        page('news', 'News', [S('listing', { heading: 'News', source: 'news', variant: 'list' })], { coll: 'blog' }), item('news', 1, 'Track team breaks two school records', { image: D('field'), excerpt: 'Both had stood since 1998.' }, words('Write the story here.')), item('news', 2, 'Class of 2027 ring orders open', { image: D('graduation'), excerpt: 'Order by the end of the month.' }, words('Write the story here.')), item('news', 3, 'Spring musical announced', { image: D('stage'), excerpt: 'Auditions start next week.' }, words('Write the story here.')),
        page('contact', 'Contact', [contact()])]
    }
  },
  {
    id: 'sunnyside', name: 'Sunnyside', type: ['elementary'], topic: ['Lunch menu', 'Families'], blurb: 'Rounded and friendly, for an elementary school or preschool',
    doc: {
      title: 'Brook Elementary', theme: { ...pal('Playground'), ...fonts('Reading corner'), radius: 28, btnRadius: 40, btnSize: 'l', bodySize: 18, card: 'fill' },
      header: { layout: 'left', nameSize: 28, translate: true, active: 'pill' }, social: [], footer: { layout: 'columns', scheme: 'tint', nav: true, address: '8 Brook Lane\nFairhaven, PA 00000', tel: '555-010-0100', hours: 'Doors open 8:15 am\nDismissal 3:05 pm', notice: NOTICE('Brook Elementary') },
      pages: [
        page('home', 'Home', [
          G({ scheme: 'tint', padTop: 'm', padBottom: 'l' }, {}, H(0, 3, 12, 6, 'A place\nto grow', 'xl'), T(0, 10, 10, 3, 'Kindergarten to fifth grade, in the heart of Fairhaven.', 'l'), B(0, 14, 6, 2, 'Visit us', 'page:contact'), I(12, 0, 12, 18, 'garden', { rad: 28 })),
          S('quicklinks', { heading: 'For families', variant: 'cards', columns: 4, items: links([['Lunch menu', 'lunch', 'page:lunch'], ['Bus and drop-off', 'bus', 'page:day'], ['Report an absence', 'check', 'page:contact'], ['School supplies', 'pencil', 'page:day']]) }),
          G({ padTop: 'm' }, {}, I(0, 0, 10, 14, 'bus', { rad: 28 }), H(12, 1, 12, 2, 'Your child\u2019s day', 'm'), N(12, 4, 12, 10, 'table', { heading: '', caption: 'A school day at Brook', rows: 'What happens | When\nBreakfast and arrival | 8:15 am\nMorning meeting | 8:45 am\nLunch and recess | 11:45 am\nDismissal | 3:05 pm' })),
          S('listing', { heading: 'Coming up', source: 'events', variant: 'lines', count: 4, more: false, showText: false, style: { scheme: 'tint' } })]),
        page('day', 'The school day', [S('faq', { heading: 'What families ask', items: [{ q: 'Where do I drop off?', a: 'Use the loop on Brook Lane from 8:15. An accessible entrance is to the left of the main doors.' }, { q: 'What if my child is sick?', a: 'Call the office or use the absence form before 9:00 am.' }, { q: 'Is there care after school?', a: 'Yes, until 6:00 pm in the cafeteria.' }] })]),
        page('lunch', 'Lunch', [S('menu', { heading: 'Lunch this week' })]),
        page('events', 'Calendar', [S('calendar', { heading: 'School calendar', source: 'events' })], { coll: 'events' }), ...events('events', [['Family reading night', 5, '18:00', 'Library', 'Pajamas welcome.'], ['Picture day', 10, '09:00', 'Gym', ''], ['No school', 17, '08:00', 'All grades', ''], ['Garden work day', 24, '10:00', 'School garden', 'The paths are paved and level.']]),
        page('contact', 'Contact', [contact()])]
    }
  },
  {
    id: 'faculty', name: 'Faculty', type: ['college'], topic: ['Courses', 'Directory'], blurb: 'A quiet sidebar layout for a college department or program',
    doc: {
      title: 'Department of Environmental Science', theme: { ...pal('Forest'), ...fonts('Lecture hall'), btnRadius: 2 },
      header: { layout: 'side', sub: 'Harrow State College', nameSize: 23, scheme: 'accent' }, social: [], footer: { layout: 'columns', scheme: 'tint', address: 'Ward Hall 210\nHarrow, VT 00000', tel: '555-010-0100', email: 'envsci@example.org', notice: NOTICE('Harrow State College') },
      pages: [
        page('home', 'Overview', [
          G({ padTop: 'm' }, {}, H(0, 0, 20, 6, 'Study the place\nyou live in', 'xl'), T(0, 7, 14, 4, 'A four-year degree built around fieldwork, from river chemistry to city trees.', 'l'), I(0, 12, 24, 14, 'garden')),
          S('text', { heading: 'About the department', variant: 'aside', body: '<p>Say what the department is known for, how many students it teaches and what they go on to do.</p><p>Link to the course list and to the people a new student should meet first.</p>', buttons: [{ btn: 'See the courses', href: 'page:courses' }] }),
          S('stats', { heading: '', variant: 'ruled', items: [{ value: '14', label: 'Faculty' }, { value: '9:1', label: 'Students to faculty' }, { value: '3', label: 'Field stations' }], style: { scheme: 'tint' } }),
          S('listing', { heading: 'Department news', source: 'news', variant: 'lines', count: 4, more: false })]),
        page('courses', 'Courses', [S('table', { heading: 'Courses this spring', caption: 'Courses, credits and meeting times', rows: 'Course | Credits | Meets | Instructor\nENV 101 Earth systems | 4 | Mon and Wed, 9:00 am | R. Asante\nENV 210 Soils | 4 | Tue and Thu, 10:30 am | M. Kowalski\nENV 330 River ecology | 3 | Friday, 1:00 pm | J. Park' })]),
        page('people', 'People', [S('directory', { heading: 'People', variant: 'table', rows: 'Rebecca Asante | Professor and chair | Faculty | 555-010-0101 | rasante@example.org\nMarek Kowalski | Associate professor | Faculty | 555-010-0102 | mkowalski@example.org\nJi-woo Park | Assistant professor | Faculty | 555-010-0103 | jpark@example.org\nTom Reyes | Lab manager | Staff | 555-010-0104 | treyes@example.org' })]),
        page('news', 'News', [S('listing', { heading: 'News', source: 'news', variant: 'list' })], { coll: 'blog' }), item('news', 1, 'Field station reopens on the Ware River', { image: D('garden'), excerpt: 'Students return this month.' }, words('Write the story here.')), item('news', 2, 'Three seniors present at a national meeting', { image: D('lab'), excerpt: 'Their work tracks road salt in streams.' }, words('Write the story here.')),
        page('events', 'Events', [S('calendar', { heading: 'Department events', source: 'events' })], { coll: 'events' }), ...events('events', [['Soil judging practice', 5, '16:00', 'Greenhouse 2', ''], ['Seminar: rivers after drought', 11, '15:00', 'Science 114', 'Free and open to the public.'], ['Advising week begins', 18, '09:00', 'Science 101', 'Book a time with your adviser.']]),
        page('contact', 'Contact', [contact({ heading: 'Contact the department', email: 'envsci@example.org' })])]
    }
  },
  {
    id: 'nightschool', name: 'Night School', type: ['adult', 'ctc'], topic: ['Courses', 'Registration'], blurb: 'Dark and calm, for evening classes and adult education',
    doc: {
      title: 'Riverbend Adult Education', theme: { ...pal('Evening classes'), ...fonts('Studio'), btnRadius: 6, radius: 10, card: 'outline', bodySize: 18 },
      header: { layout: 'left', nameSize: 22, cta: 'Register', ctaHref: 'page:register' }, social: [], footer: { layout: 'row', scheme: 'tint', email: 'evening@example.org', tel: '555-010-0100', notice: NOTICE('Riverbend Adult Education') },
      pages: [
        page('home', 'Home', [
          G({ padTop: 'l', padBottom: 'l', fx: 'grid' }, {}, H(0, 0, 13, 9, 'Learn\nsomething\nafter work', 'xl'), T(0, 10, 11, 3, 'Ten-week evening classes for adults. No diploma needed.', 'l'), B(0, 14, 7, 2, 'See spring classes', 'page:classes'), I(14, 0, 11, 17, 'computers', { rad: 10 })),
          S('services', { heading: 'Where to start', items: [{ title: 'Get certified', price: 'From $290', body: 'Welding, HVAC, electrical and medical assistant.', btn: 'See trade classes', href: 'page:classes' }, { title: 'Try something new', price: 'From $95', body: 'Photography, cooking and conversational Spanish.', btn: 'See hobby classes', href: 'page:classes' }, { title: 'Train your team', price: 'Custom', body: 'Courses for employers, here or at your site.', btn: 'Ask about training', href: 'page:contact' }] }),
          S('steps', { heading: 'How it works', items: [{ title: 'Choose a class', body: 'Read who it is for and what to bring.' }, { title: 'Register', body: 'Online, by phone or in person.' }, { title: 'Tell us what you need', body: 'Interpreters, large print and seating, with two weeks\u2019 notice.' }, { title: 'Come to class', body: 'Free parking by the east entrance.' }], style: { scheme: 'tint' } })]),
        page('classes', 'Classes', [S('table', { heading: 'Spring classes', caption: 'Spring evening classes, with times and fees', rows: 'Class | Day | Time | Weeks | Fee\nWelding 1 | Monday | 6:00 to 9:00 pm | 10 | $480\nDigital photography | Tuesday | 6:30 to 8:30 pm | 8 | $165\nHome wiring basics | Wednesday | 6:00 to 9:00 pm | 10 | $290\nCooking on a budget | Thursday | 6:00 to 8:00 pm | 6 | $95' }), S('cta', { heading: 'Found one you like?', buttons: [{ btn: 'Register now', href: 'page:register' }] })]),
        page('register', 'Register', [contact({ heading: 'Register for a class', text: '<p>Send this form and we will confirm your place within two business days. You pay when you hear from us.</p>', email: 'evening@example.org', btn: 'Send registration', fields: [{ label: 'Name', kind: 'text', required: true, half: true }, { label: 'Email', kind: 'email', required: true, half: true }, { label: 'Class', kind: 'select', required: true, options: 'Welding 1\nDigital photography\nHome wiring basics\nCooking on a budget' }, { label: 'Is there anything you need to take part?', kind: 'textarea', help: 'For example an interpreter, large print or a place near the door' }] })]),
        page('events', 'Calendar', [S('calendar', { heading: 'Class calendar', source: 'events' })], { coll: 'events' }), ...events('events', [['Registration closes', 6, '17:00', 'Main office', 'Late registration depends on open seats.'], ['Classes begin', 13, '18:00', 'East entrance', 'Staff at the door will point you to your room.'], ['Open shop night', 24, '18:00', 'Welding shop', 'See the shop and meet the instructors.']]),
        page('contact', 'Contact', [S('imageText', { media: D('hallway'), heading: 'Find us', body: '<p>We use the east entrance after 5:00 pm. It has a ramp and automatic doors, and the elevator is straight ahead.</p><p>Call 555-010-0100 or write to evening@example.org.</p>' })])]
    }
  },
  {
    id: 'stacks', name: 'Stacks', type: ['library'], topic: ['Search', 'Hours'], blurb: 'A school or campus library with search, hours and guides',
    doc: {
      title: 'Harrow Learning Commons', theme: { ...pal('Teal'), ...fonts('Library'), radius: 6, btnRadius: 4 },
      header: { layout: 'split', nameSize: 24 }, social: [], footer: { layout: 'columns', scheme: 'accent', nav: true, hours: 'Mon to Thu, 7:30 am to 9 pm\nFri, 7:30 am to 5 pm\nSun, noon to 6 pm', email: 'library@example.org', notice: NOTICE('Harrow Learning Commons') },
      pages: [
        page('home', 'Home', [
          S('hero', { heading: 'Find it. Read it.\nMake something of it.', variant: 'split', media: D('library'), height: 70, text: '<p>Books, laptops, quiet rooms and people who know where things are.</p>', buttons: [{ btn: 'See the guides', href: 'page:guides' }] }),
          S('search', { heading: 'Search this site', style: { scheme: 'tint' } }),
          S('quicklinks', { variant: 'grid', columns: 3, items: links([['Book a study room', 'key', 'page:contact', 'Up to three hours'], ['Borrow a laptop', 'laptop', 'page:contact', 'Two-day loan'], ['Ask a librarian', 'chat', 'page:contact', 'Reply the same day'], ['Research guides', 'book', 'page:guides', 'By subject'], ['Assistive technology', 'access', 'page:guides', 'Screen readers, magnifiers, scanners'], ['Print and scan', 'file', 'page:guides', 'Ten cents a page']]) }),
          S('table', { heading: 'Hours', caption: 'Opening hours this term', rows: 'Day | Opens | Closes\nMonday to Thursday | 7:30 am | 9:00 pm\nFriday | 7:30 am | 5:00 pm\nSaturday | Closed | Closed\nSunday | Noon | 6:00 pm' })]),
        page('guides', 'Guides', [S('documents', { heading: 'Research guides', items: [{ title: 'How to cite a source', folder: 'Writing', href: 'https://owl.purdue.edu/owl/research_and_citation/resources.html' }, { title: 'Ask for help', folder: 'Getting started', href: 'page:contact' }] })]),
        page('events', 'Calendar', [S('calendar', { heading: 'Library calendar', source: 'events' })], { coll: 'events' }), ...events('events', [['Author visit', 7, '13:00', 'Reading room', 'Bring a book to be signed.'], ['Book club', 12, '15:00', 'Reading room', 'New members are welcome at any meeting.'], ['Book fair', 19, '08:00', 'Library', 'Open before school and at lunch.']]),
        page('contact', 'Contact', [contact({ heading: 'Ask a librarian', email: 'library@example.org' })])]
    }
  },
  {
    id: 'matinee', name: 'Matinee', type: ['high', 'arts'], topic: ['Events', 'Gallery'], blurb: 'Curtain up: an arts school or department with shows and a gallery',
    doc: {
      title: 'Eastgate School for the Arts', theme: { ...pal('Purple and silver'), ...fonts('Gallery'), headingScale: 112, btnRadius: 40 },
      header: { layout: 'center', nameSize: 34 }, social, footer: { layout: 'center', scheme: 'accent', tel: '555-010-0100', notice: NOTICE('Eastgate School for the Arts') },
      pages: [
        page('home', 'Home', [
          G({ padTop: 's', padBottom: 'l' }, {}, I(-1, 0, 26, 17, 'stage'), H(0, 18, 15, 5, 'The season\nstarts here', 'xl'), T(16, 19, 8, 3, 'Theater, music, dance and visual art for grades 9 to 12.', 'l'), B(16, 22, 6, 2, 'See what\u2019s on', 'page:events')),
          S('listing', { heading: 'On stage next', source: 'events', variant: 'lines', count: 4, more: false, style: { scheme: 'accent' } }),
          S('imageText', { media: D('students'), heading: 'Audition', shape: 'arch', split: 40, body: '<p>Say who can apply, what to prepare and how to ask for an accommodation at an audition.</p>', buttons: [{ btn: 'Ask about auditions', href: 'page:contact' }] })]),
        page('events', 'Events', [S('calendar', { heading: 'Shows and concerts', source: 'events', variant: 'list' })], { coll: 'events' }), ...events('events', [['Winter one-acts', 8, '19:00', 'Black box theater', 'The Friday show has a sign language interpreter.'], ['Jazz band concert', 15, '19:30', 'Main stage', ''], ['Senior art show opens', 22, '17:00', 'Lobby gallery', 'Audio descriptions are available on your phone.'], ['Spring dance concert', 40, '19:00', 'Main stage', '']]),
        page('gallery', 'Gallery', [S('gallery', { heading: 'Student work', variant: 'mosaic', gap: 14, captions: 'below', images: ['stage', 'computers', 'graduation', 'library', 'campus', 'lab'].map((m) => ({ media: D(m) })) })]),
        page('contact', 'Contact', [contact()])]
    }
  },
  {
    id: 'room12', name: 'Room 12', type: ['class'], topic: ['Teachers', 'One page'], blurb: 'One page for one class: this week, homework and how to reach the teacher',
    doc: {
      title: 'Ms. Tanaka\u2019s science class', theme: { ...pal('Kelly'), ...fonts('Easy reading'), radius: 14, btnRadius: 10, bodySize: 18 },
      header: { layout: 'left', nameSize: 22, search: false }, social: [], footer: { layout: 'row', scheme: 'tint', email: 'mtanaka@example.org' },
      pages: [page('home', 'Home', [
        G({ scheme: 'accent', padTop: 'm', padBottom: 'm' }, {}, H(0, 2, 12, 5, 'Room 12,\neighth grade science', 'l'), T(0, 8, 11, 3, 'Everything for class in one place. Updated every Monday.', 'l'), I(14, 0, 10, 13, 'lab', { rad: 14 })),
        S('table', { heading: 'This week', caption: 'Lessons and homework for the week', rows: 'Day | In class | Homework\nMonday | Density lab | Finish the data table\nTuesday | Density lab, part 2 | None\nWednesday | Reading: floating and sinking | Questions 1 to 4\nThursday | Review | Study guide\nFriday | Quiz | None' }),
        S('faq', { heading: 'Good to know', items: [{ q: 'What if I miss a day?', a: 'The work is in the table above. Come by at lunch and I will go over it with you.' }, { q: 'Can I retake a quiz?', a: 'Yes, once, within two weeks.' }, { q: 'I need the notes in another format.', a: 'Tell me which one. Large print, audio and digital copies are ready for every unit.' }] }),
        S('cta', { heading: 'Questions?', buttons: [{ btn: 'Email Ms. Tanaka', href: 'mailto:mtanaka@example.org' }] })])]
    }
  },
  { id: 'blank', name: 'Blank', type: [], topic: [], blurb: 'One empty page', doc: { title: 'Our school', theme: { ...pal('Navy and gold'), ...fonts('Hyperlegible') }, pages: [page('home', 'Home', [])] } }
];
export const TYPES = [['district', 'School district'], ['ctc', 'Career and technical'], ['high', 'High school'], ['elementary', 'Elementary'], ['college', 'College or department'], ['adult', 'Adult education'], ['library', 'Library'], ['arts', 'Arts'], ['class', 'One class']];
export const TEMPLATES = L.map((t) => ({ ...t, doc: cleanDoc({ ...t.doc, pages: t.doc.pages.map((p) => ({ ...p, sections: (p.sections || []).map(toGrid) })), footer: { ...t.doc.footer } }) }));
export const TOPICS = [...new Set(L.flatMap((t) => t.topic))].sort();

// A new site gets its own name everywhere the template used the made-up one.
export function fromTemplate(t, name, more = {}) {
  const old = JSON.stringify(t.doc.title).slice(1, -1), own = JSON.stringify(name).slice(1, -1), s = JSON.stringify(t.doc);
  return { ...JSON.parse(t.id === 'blank' ? s : s.split(old).join(own)), title: name, ...more };
}
