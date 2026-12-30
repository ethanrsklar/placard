# Placard

A free, open source website builder for schools. Build in a visual editor, and publish only when the accessibility gate is clear.

**[Open the builder](https://ethanrsklar.github.io/placard/)**

![The editor, with the Access panel open](docs/images/editor.png)

## What Placard guarantees

**A site does not go live while Placard knows about an accessibility barrier on it.** Publish runs three checks, and all three have to be clear:

1. **Content rules.** Picture descriptions, link words, captions, transcripts, form labels, table captions, page names, overlapping text and more.
2. **axe-core on every finished page**, for WCAG 2.0, 2.1 and 2.2 at Levels A and AA, at 1280 pixels wide and at 320, which is what a visitor gets at 400% zoom.
3. **A person's signature** on what software cannot judge. Someone looks at the captions, the linked PDFs, the embeds, the picture descriptions and the site's keyboard use, agrees to a plain sentence, and signs. The signature covers that exact version, so a changed file or video needs a new one.

**It does not guarantee that a site complies with the ADA, and no software can.** Automated tools find only some barriers, and compliance also depends on what people upload, on other companies' embeds and on how a school answers complaints. In 2025 the Federal Trade Commission [ordered accessiBe to pay $1 million](https://www.ftc.gov/news-events/news/press-releases/2025/01/ftc-order-requires-online-marketer-pay-1-million-deceptive-claims-its-ai-product-could-make-websites) over claims that its tool could make any website compliant. Test with people who use assistive technology, and ask a lawyer about your duties. Placard is not legal advice.

The federal rule for public schools (28 CFR Part 35, Subpart H) uses WCAG 2.1 Level AA. WCAG 2.2 AA includes everything in it that still applies.

### Where each check runs

| | In the editor | On the server, at Publish | In a zip export |
| --- | --- | --- | --- |
| Content rules | Yes, as you type | Yes. The server refuses a site that fails, however the request is sent | Finished pages are left out until they pass |
| Signatures | Yes | Yes | Yes |
| axe-core | Yes, on every page | No, because it needs a browser | No |

## What else keeps a site usable

- **Colors that stay readable.** Pick any school colors. Text, links, buttons and form borders shift in shade until they reach the contrast WCAG asks for.
- **One main heading and no skipped levels** on every page, whatever order the sections are in.
- **An accessibility statement on every site**, linked from every footer, with your contact person and how to file a complaint. It cannot be deleted.
- **A Pause motion button** wherever something moves, and nothing moves for people who ask their device for less motion.
- **No custom HTML or scripts**, because Placard could not check them. Custom CSS is allowed and needs a signature.
- **A record you can file.** Download what was checked, what is open, who signed and when.

## Made for schools

- **Alert bar** for closings, delays and early dismissals, with one-press starters, urgency levels and an end time
- **Staff directory** with search and a department filter. Type in it on the page, or bring it in from Excel
- **Document library** in folders, showing each file's type and size
- **Calendars** in the side menu: click a day, add an event, repeat it weekly or monthly. Keep several, each with a color. Import from Google, Outlook, Apple or a spreadsheet, export any of them, and let families subscribe in their own calendar app
- **Calendar pages** in month and list views, with search and a page for each event. Put one calendar, or all of them together, on any other page
- **Program finder** with search, categories and a page for each program, class, club or team
- **News** in the side menu, and a live feed, with categories, scheduling and RSS
- **Quick links** with pictograms, **bell schedules and other tables** and **lunch menus** that you type straight into on the page, or fill from an Excel file, **forms** and **maps**
- **Translate menu** that lists each language in its own name and opens Google Translate
- **A header that always fits on one line.** Links that stop fitting move closer, then fold into the menu button at the right. Six styles for the open menu, from a side drawer to tiles, and none of them covers an alert
- **Nondiscrimination notice** in the footer, with a starting text to replace with your own
- **Nine templates** for a district, career and technical center, high school, elementary school, college department, adult education program, library, arts program and single class, plus a blank one

![The templates](docs/images/templates.png)

It also has a block grid on every section, separate tablet and phone layouts, embed codes and link-out covers in the video grid, dropdown menus, page passwords, version history, redirects, a school store, 40 self-hosted typefaces and export to a zip.

**Not here:** a phone app, push notifications, text alerts, single sign-on, and links to a student information system. Translations come from Google and are not part of the check.

## Two ways to run it

| | On GitHub Pages | On your own server |
| --- | --- | --- |
| Where | [ethanrsklar.github.io/placard](https://ethanrsklar.github.io/placard/) | A computer you run |
| Sites are hosted | In your own GitHub account | On your server |
| Accounts | GitHub, needed only to publish | Built in, with invites and roles |
| Custom domains | Yes | Yes |
| Contact forms | Email button, or a form service | Built in, with an inbox |
| Mailing list, bookings, card payments | No | Yes |
| Drafts are kept | In the browser | On the server |

### Publish with GitHub Pages

1. Open the builder, pick a template and edit it. Drafts save in your browser, so export a zip after each session.
2. Clear the list in **Access**.
3. Choose **Publish** and follow the steps: make an empty public repository, make an access key for that one repository, and paste the key.

The key stays in the tab's memory, goes only to GitHub, and is forgotten when you close or reload the page. The repository is public, so anyone can see the files of a published site.

### Try the server version

You need [Node.js](https://nodejs.org) 22 or newer.

```sh
npm install
npm start
```

Open http://localhost:3000 and create an account. The first account is the administrator.

### Put the server version online

You need Docker, a domain, and ports 80 and 443 open. Point `placard.example.org` and `*.placard.example.org` at the server, then:

```sh
cp .env.example .env    # set APP_DOMAIN, ACME_EMAIL and SERVER_IPV4
docker compose up -d --build
```

Create the first account right away, because it becomes the administrator. [docs/DEPLOY.md](docs/DEPLOY.md) covers existing web servers, Cloudflare, backups and updates.

## Settings

| Name | Default | What it does |
| --- | --- | --- |
| `BASE_URL` | `http://localhost:3000` | Address of the editor. Docker builds it from `APP_DOMAIN`. |
| `SITES_DOMAIN` | host of `BASE_URL` | Sites are published at `name.SITES_DOMAIN` |
| `SERVER_IPV4`, `SERVER_IPV6` | looked up from DNS | Shown to people connecting a domain |
| `CNAME_TARGET` | `SITES_DOMAIN` | Name that custom subdomains point to |
| `SIGNUPS` | `open` (`invite` in Docker) | `open`, `invite` or `closed` |
| `QUOTA_MB` | `2048` | Storage per account |
| `MAX_UPLOAD_MB` | `512` | Largest single file |
| `MAX_SITES` | `10` | Sites per account |
| `SMTP_URL`, `MAIL_FROM` | none | Email for password resets and contact form copies |
| `MAIL_DAILY` | `2000` | Newsletter emails each site may send in a day |
| `OPERATOR_EMAIL` | none | Shown to people who need help |
| `TRUST_PROXY` | `false` (`true` in Docker) | Read visitor IPs from your reverse proxy |
| `DNS_SERVERS` | `1.1.1.1,8.8.8.8` | Used to check domain records |
| `DATA_DIR` | `./data` | Database and uploads |

## How it is built

Node.js, Express, SQLite and sharp on the server. Preact in the browser, with no build step. The same code draws the editor's canvas, the checked page and the published page.

| Folder | Contents |
| --- | --- |
| `shared/audit.js` | The content rules, the signatures and the gate |
| `web/check.js`, `runtime/audit.js` | axe-core on finished pages, in a sandboxed frame |
| `shared/access.js`, `shared/statement.js` | Heading order and the accessibility statement |
| `shared/` | Section types, collections, themes, templates and the page renderer |
| `server/` | Accounts, API, uploads, domains, publishing |
| `web/` | The editor and the rest of the interface |
| `runtime/` | CSS and JavaScript that published sites load |

`npm test` runs the tests. `npm run check:pages` runs axe-core on every page of every template, and needs Playwright.

## Where it comes from

Placard began as a copy of [Proofsheet](https://github.com/ethanrsklar/proofsheet), a builder for people who make pictures. Zips from Proofsheet open in Placard. Effects that cannot be made accessible, such as scrolling text, see-through headers and loading screens, are gone. [docs/CLEAN-ROOM.md](docs/CLEAN-ROOM.md) says how the original was written.

## License

[AGPL-3.0](LICENSE). You can use, change and host it. If you run a changed version for other people, you must share your changes. Sites made with Placard belong to the people who made them. [docs/THIRD-PARTY.md](docs/THIRD-PARTY.md) lists the fonts, icons and the checker.
