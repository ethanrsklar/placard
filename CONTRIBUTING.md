# Contributing

```sh
npm install
npm run dev    # restarts when server files change
npm test
```

There is no build step. Reload the browser to see changes to `web/`, `shared/` and `runtime/`.

To work on the GitHub Pages version, run `npm run build:pages` and serve `dist/` with any static file server. `test/fake-github.js` stands in for GitHub in the tests.

**Adding a section type.** Add an entry to `SECTIONS` in `shared/sections.js` with a label, a group, fields and a `render` function that returns HTML, then style it in `runtime/site.css` and add sample content to `SAMPLE` in `web/editor.js`, which the section browser uses for its previews. Always pass text through `c.text`, `c.rich` or `esc`, and links through `c.href`. The tests render every section with hostile input.

**Accessibility rules.** Rules live in `shared/audit.js`. An entry in `errors` or `review` stops publishing, so add one only for a real failure or for something a person has to judge, and add a test in `test/access.test.js`. New sections and new parts of the interface must pass axe-core with no exceptions, work from the keyboard, and hold up at 320 pixels wide. Never write that Placard makes a site compliant.

**Adding a kind of collection.** Add it to `COLLECTIONS` in `shared/collections.js`. Site-wide settings live in `GROUPS` in the same file, and their forms are built from the fields.

**Other products.** Read [docs/CLEAN-ROOM.md](docs/CLEAN-ROOM.md) first. Do not copy from another builder's code, templates or artwork.

**Adding a template.** Add an entry to `shared/templates.js` with a type and a topic. Use the built-in placeholder pictures and made-up names. Then run `npm run check:pages`.

**Interface text.** Plain words, sentence case, and say what happens when a button is pressed.
