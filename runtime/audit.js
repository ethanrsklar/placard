// Loads one finished page in a sandboxed frame, exactly as a visitor gets it, and runs axe-core on it.
// The editor sends the page and a width, and gets back what failed and where it is.
(function () {
  var d = document, w = window, files = {}; if (self.origin !== 'null' || parent === w) return;
  var base = d.currentScript.src.replace(/audit\.js.*$/, ''), post = function (m) { parent.postMessage(Object.assign({ ps: 1 }, m), '*'); };
  var fake = function () { var s = {}; return { getItem: function (k) { return k in s ? s[k] : null; }, setItem: function (k, v) { s[k] = String(v); }, removeItem: function (k) { delete s[k]; } }; };
  ['localStorage', 'sessionStorage'].forEach(function (n) { try { Object.defineProperty(w, n, { value: fake(), configurable: true }); } catch (e) {} });
  w.fetch = function () { return Promise.reject(new Error('off')); }; w.PS_STILL = true;
  function where(sel) {
    var el; try { el = d.querySelector([].concat(sel[sel.length - 1] || sel).pop()); } catch (e) {} if (!el) return {};
    var s = el.closest('[data-section-id]'), b = el.closest('.fb[id^=block-]');
    return { section: s ? s.dataset.sectionId : '', block: b ? b.id.slice(6) : '', part: s ? '' : el.closest('header.hd') ? 'header' : el.closest('footer.ft') ? 'footer' : el.closest('.abar') ? 'bar' : el.closest('.pops') ? 'popup' : '', words: (el.innerText || el.getAttribute('aria-label') || el.getAttribute('alt') || '').trim().replace(/\s+/g, ' ').slice(0, 80) };
  }
  function run(id) {
    // Everything a visitor can open is opened, so nothing hides from the check. The closed phone menu covers the page, so it steps aside.
    d.querySelectorAll('details:not(.lang)').forEach(function (x) { x.open = true; }); d.querySelectorAll('.an').forEach(function (x) { x.classList.add('in'); }); d.querySelectorAll('.wait').forEach(function (x) { x.classList.remove('wait'); });
    var rules = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'], want = w.axe.getRules(rules).map(function (r) { return r.ruleId; }).concat(['heading-order', 'page-has-heading-one', 'landmark-one-main', 'empty-heading']);
    // The iframe rule would try to look inside embeds from other companies, which a person signs off instead.
    w.axe.run(d, { runOnly: { type: 'rule', values: want }, resultTypes: ['violations'], iframes: false }).then(function (r) {
      var out = []; r.violations.forEach(function (v) { v.nodes.slice(0, 20).forEach(function (n) { var c = n.any[0] || n.all[0] || n.none[0]; out.push(Object.assign({ rule: v.id, help: v.help, tags: v.tags, detail: c ? c.message : '' }, where(n.target))); }); });
      var de = d.documentElement; if (de.scrollWidth > w.innerWidth + 1 && w.innerWidth <= 400) { var big = Array.prototype.filter.call(d.querySelectorAll('main *'), function (e) { return e.getBoundingClientRect().right > w.innerWidth + 1 && !e.closest('.tblw,.strip,.slides,.cl-carousel,.sr'); })[0]; out.push(Object.assign({ rule: 'reflow', help: '', tags: ['wcag1410'], detail: '' }, big ? where([big.id ? '#' + CSS.escape(big.id) : big.closest('.fb[id]') ? '#' + big.closest('.fb[id]').id : 'main']) : {})); }
      post({ type: 'result', id: id, width: w.innerWidth, found: out });
    }).catch(function (e) { post({ type: 'result', id: id, width: w.innerWidth, error: String(e && e.message || e) }); });
  }
  function listen() {
    w.addEventListener('message', function (e) {
      var m = e.data; if (e.source !== parent || !m || !m.ps) return;
      if (m.type === 'again') setTimeout(function () { run(m.id); }, 60);
      if (m.type !== 'page') return;
      for (var k in m.blobs) files[k] = URL.createObjectURL(m.blobs[k]);
      var html = m.html.replace(/blob:https?:[^"'\s),\\]+/g, function (u) { return files[u] || u; }).replace('</head>', '<style>@media(max-width:860px){.js body:not(.menu-open) .hd nav{display:none!important}}*,*::before,*::after{animation:none!important;transition:none!important}</style></head>');
      d.open(); listen(); d.write(html); d.close();
      var go = function () { var s = d.createElement('script'); s.src = base + 'axe.js'; s.onload = function () { var wait = d.fonts ? Promise.race([d.fonts.ready, new Promise(function (r) { setTimeout(r, 2500); })]) : Promise.resolve(); wait.then(function () { setTimeout(function () { run(m.id); }, 60); }); }; s.onerror = function () { post({ type: 'result', id: m.id, error: 'The checker did not load.' }); }; d.head.appendChild(s); };
      if (d.readyState === 'complete') go(); else w.addEventListener('load', go);
    });
  }
  listen(); post({ type: 'ready' });
})();
