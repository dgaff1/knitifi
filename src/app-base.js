/* KnitiFi app shell: helpers, storage, navigation, Home, Swatches, Calculate, Setup. */
(function () {
  'use strict';
  var KF = window.KF;
  var A = window.KApp = { views: {}, ui: { calcTab: 'size', exp: { mode: 'holes', mirror: true, fill: true }, tool: 'draw' } };

  /* ---------- DOM helpers ---------- */
  function append(el, c) {
    if (c == null || c === false) return;
    if (Array.isArray(c)) { c.forEach(function (x) { append(el, x); }); return; }
    el.appendChild(c.nodeType ? c : document.createTextNode(String(c)));
  }
  function h(tag, attrs) {
    var el = document.createElement(tag), k, v;
    if (attrs) for (k in attrs) {
      v = attrs[k];
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
      else if (k === 'style') el.style.cssText = v;
      else if (k === 'value') el.value = v;
      else if (k === 'checked' || k === 'disabled') el[k] = !!v;
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (var i = 2; i < arguments.length; i++) append(el, arguments[i]);
    if (attrs && attrs.value != null && tag === 'select') el.value = attrs.value;
    return el;
  }
  function num(v) { var n = parseFloat(String(v).replace(',', '.')); return isFinite(n) ? n : 0; }
  function r1(n) { return Math.round(n * 10) / 10; }
  var ICONS = {
    home: '<path d="M4 11l8-6 8 6v8a1 1 0 0 1-1 1h-4v-6h-6v6H5a1 1 0 0 1-1-1z"/>',
    swatches: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 9.3h16M4 14.7h16M9.3 4v16M14.7 4v16"/>',
    calc: '<path d="M3 17L17 3l4 4L7 21z"/><path d="M7.5 12.5l2 2M10.5 9.5l2 2M13.5 6.5l2 2"/>',
    knit: '<rect x="3" y="7" width="18" height="10" rx="2"/><path d="M9 7v10M15 7v10"/>',
    cards: '<rect x="5" y="3" width="14" height="18" rx="2"/><circle cx="9" cy="8" r="1"/><circle cx="15" cy="8" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="9" cy="16" r="1"/><circle cx="15" cy="16" r="1"/>',
    setup: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/>'
  };
  function icon(name) {
    var s = h('span', { 'aria-hidden': 'true', style: 'display:inline-flex' });
    s.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + ICONS[name] + '</svg>';
    return s.firstChild;
  }
  function btn(label, onclick, cls, attrs) {
    var a = { class: 'btn' + (cls ? ' ' + cls : ''), type: 'button', onclick: onclick };
    if (attrs) for (var k in attrs) a[k] = attrs[k];
    return h('button', a, label);
  }
  var fid = 0;
  function field(label, input, hint) {
    if (!input.id) input.id = 'f' + (++fid);
    return h('div', { class: 'field' }, h('label', { for: input.id, text: label }), input, hint ? h('div', { class: 'hint', text: hint }) : null);
  }
  function numInput(value, oninput, attrs) {
    var a = { type: 'number', inputmode: 'decimal', step: 'any', min: '0', value: value == null ? '' : value,
      oninput: function (e) { oninput(num(e.target.value), e); } };
    if (attrs) for (var k in attrs) a[k] = attrs[k];
    return h('input', a);
  }
  function textInput(value, oninput, attrs) {
    var a = { type: 'text', value: value || '', oninput: function (e) { oninput(e.target.value); } };
    if (attrs) for (var k in attrs) a[k] = attrs[k];
    return h('input', a);
  }
  function withUnit(input, unit) { return h('div', { class: 'unit' }, input, h('span', { text: unit })); }
  function seg(options, current, onpick, label) {
    var box = h('div', { class: 'seg', role: 'group', 'aria-label': label || null });
    options.forEach(function (o) {
      box.appendChild(h('button', { type: 'button', 'aria-pressed': String(o[0] === current), onclick: function () { onpick(o[0]); } }, o[1]));
    });
    return box;
  }
  function head(title, sub, action) {
    return h('div', { class: 'head' }, h('div', null, h('h1', { text: title }), sub ? h('p', { text: sub }) : null), action || null);
  }
  function back(label, fn) { return h('button', { class: 'back', type: 'button', onclick: fn }, '‹ ' + label); }
  var toastT;
  function toast(msg) {
    var t = document.getElementById('toast');
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove('show'); }, 2600);
  }
  function modal(title, body, actions) {
    var d = h('dialog', null, h('div', { class: 'stack' }, h('h2', { text: title }), body, h('div', { class: 'row', style: 'justify-content:flex-end' }, actions)));
    d.addEventListener('close', function () { d.remove(); });
    document.body.appendChild(d);
    if (d.showModal) d.showModal(); else d.setAttribute('open', '');
    return d;
  }
  function confirmDlg(title, msg, okLabel, fn) {
    var d = modal(title, h('p', { text: msg }), [
      btn('Cancel', function () { d.close(); }),
      btn(okLabel, function () { d.close(); fn(); }, 'danger')
    ]);
  }

  /* ---------- Units ---------- */
  function unit() { return A.state.settings.units === 'in' ? 'in' : 'cm'; }
  function fromCm(cm) { return unit() === 'in' ? Math.round(cm / 2.54 * 100) / 100 : r1(cm); }
  function toCm(v) { return unit() === 'in' ? v * 2.54 : v; }
  function showLen(cm) { return fromCm(cm) + ' ' + unit(); }

  /* ---------- Storage ---------- */
  var KEY = 'knitifi.v1';
  function seed() {
    var sw = { id: 'ex-swatch', name: 'Example swatch', yarn: '4-ply wool', colour: '#2c7a7b', tension: '7', sts10: 30, rows10: 42,
      weightG: 6, wSts: 40, wRows: 60, example: true };
    return {
      v: 1,
      settings: { units: 'cm', startSide: 'R', floatMax: 5, geom: JSON.parse(JSON.stringify(KF.DEFAULT_GEOM)),
        dedication: { to: 'Fiona', note: 'Merry Christmas 2026', from: 'Dominic' } },
      swatches: [sw],
      projects: [{ id: 'ex-project', name: 'Example jumper', swatchId: sw.id, example: true, pieces: [
        { id: 'ex-p1', name: 'Sleeve', stepIdx: 0, sections: KF.TEMPLATES.sleeve.build({ start: 22, end: 34, length: 40 }) },
        { id: 'ex-p2', name: 'Back', stepIdx: 0, sections: KF.TEMPLATES.body.build({ width: 52, length: 58, armhole: 22 }) }
      ] }],
      patterns: [
        { id: 'ex-pat1', name: 'Little hearts', rows: KF.tileMotif(KF.STARTERS[4].motif, 24), main: '#f1ede2', contrast: '#b3324a', example: true },
        { id: 'ex-pat2', name: 'Small diamonds', rows: KF.tileMotif(KF.STARTERS[2].motif, 24), main: '#17262a', contrast: '#e9c46a', example: true }
      ]
    };
  }
  function normalise(s) {
    var d = seed();
    if (!s || typeof s !== 'object') return d;
    s.settings = s.settings || {};
    ['units', 'startSide', 'floatMax'].forEach(function (k) { if (s.settings[k] == null) s.settings[k] = d.settings[k]; });
    s.settings.geom = s.settings.geom || {};
    for (var k in KF.DEFAULT_GEOM) if (s.settings.geom[k] == null) s.settings.geom[k] = KF.DEFAULT_GEOM[k];
    s.settings.dedication = s.settings.dedication || { to: '', note: '', from: '' };
    ['swatches', 'projects', 'patterns'].forEach(function (k) { if (!Array.isArray(s[k])) s[k] = []; });
    return s;
  }
  function load() {
    try { var raw = localStorage.getItem(KEY); if (raw) return normalise(JSON.parse(raw)); } catch (e) { A.storageBroken = true; }
    return seed();
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(A.state)); A.storageBroken = false; }
    catch (e) { if (!A.storageBroken) toast('Could not save on this device. Use Backup in Setup.'); A.storageBroken = true; }
  }
  function byId(list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return null; }
  function currentSwatch() {
    var s = A.state.swatches;
    return byId(s, A.ui.swatchId) || s[0] || null;
  }
  function swatchSelect(currentId, onchange) {
    var sel = h('select', { onchange: function (e) { onchange(e.target.value); } });
    A.state.swatches.forEach(function (s) { sel.appendChild(h('option', { value: s.id, text: s.name + ' (' + s.sts10 + ' sts, ' + s.rows10 + ' rows)' })); });
    if (currentId) sel.value = currentId;
    return sel;
  }

  /* ---------- Saving files ---------- */
  var claudeDownloads = null;
  if (window.claude && typeof window.claude.use === 'function') {
    window.claude.use('downloads').then(function (d) { claudeDownloads = d; }).catch(function () {});
  }
  function safeName(s) { return String(s).replace(/[^A-Za-z0-9 _.-]+/g, '').trim().replace(/\s+/g, '-') || 'knitifi'; }
  function showText(filename, text) {
    var ta = h('textarea', { readonly: true, style: 'min-height:140px;font:13px var(--mono)', value: text });
    var d = modal('Copy ' + filename, h('div', { class: 'stack' },
      h('p', { class: 'small muted', text: 'Saving a file is not available in this view. Copy the text and save it as ' + filename + ', or open KnitiFi in a browser.' }), ta), [
      btn('Close', function () { d.close(); }),
      btn('Copy', function () {
        var done = function () { toast('Copied'); };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, function () { ta.select(); });
        else ta.select();
      }, 'primary')
    ]);
  }
  function saveFile(filename, text, mime) {
    if (claudeDownloads) {
      claudeDownloads.save({ filename: filename, data: text }).then(function () { toast('Saved ' + filename); }, function (err) {
        if (err && err.code === 'declined') return;
        showText(filename, text);
      });
      return;
    }
    if (window.claude) { showText(filename, text); return; }
    try {
      var url = URL.createObjectURL(new Blob([text], { type: mime || 'text/plain' }));
      var a = h('a', { href: url, download: filename, style: 'display:none' });
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
      toast('Saved ' + filename);
    } catch (e) { showText(filename, text); }
  }

  /* ---------- Navigation ---------- */
  var TABS = [['home', 'Home'], ['swatches', 'Swatches'], ['calc', 'Calculate'], ['knit', 'Knit'], ['cards', 'Cards']];
  function route() {
    var r = (location.hash || '').replace('#', '');
    return A.views[r] ? r : 'home';
  }
  function go(r, reset) {
    if (reset) reset();
    if (route() === r) render(); else location.hash = r;
  }
  function render() {
    var r = route(), view = document.getElementById('view'), nav = document.getElementById('nav');
    A.ui.redraw = null;
    nav.textContent = '';
    nav.appendChild(h('div', { class: 'brand', text: 'KnitiFi' }));
    TABS.concat([['setup', 'Setup']]).forEach(function (t) {
      if (t[0] === 'setup' && window.innerWidth < 860) return;
      nav.appendChild(h('a', { href: '#' + t[0], 'aria-current': t[0] === r ? 'page' : null }, icon(t[0]), h('span', { text: t[1] })));
    });
    view.textContent = '';
    var wrap = h('div', { class: 'wrap' });
    view.appendChild(wrap);
    A.views[r](wrap);
    if (A.ui.redraw) requestAnimationFrame(A.ui.redraw);
  }
  function rerender(keepScroll) {
    var view = document.getElementById('view'), y = view.scrollTop;
    render();
    view.scrollTop = keepScroll === false ? 0 : y;
  }

  /* ---------- Logo: the name punched into a card ---------- */
  var GLYPHS = {
    K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
    n: ['00000', '00000', '10110', '11001', '10001', '10001', '10001'],
    i: ['00100', '00000', '01100', '00100', '00100', '00100', '01110'],
    t: ['00100', '00100', '01110', '00100', '00100', '00101', '00010'],
    F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000']
  };
  function logo() {
    var p = 11, word = 'KnitiFi', w = (word.length * 6 - 1) * p + 44, ht = 7 * p + 66, x, k, r, c;
    var s = '<rect x="0.5" y="0.5" width="' + (w - 1) + '" height="' + (ht - 1) + '" rx="10" fill="#f1ede2" stroke="#cfc7b2"/>';
    for (x = 14; x < w - 8; x += p) s += '<circle cx="' + x + '" cy="11" r="2.6" fill="#b9b09a"/><circle cx="' + x + '" cy="' + (ht - 11) + '" r="2.6" fill="#b9b09a"/>';
    for (k = 0; k < word.length; k++) for (r = 0; r < 7; r++) for (c = 0; c < 5; c++) {
      var on = GLYPHS[word[k]][r][c] === '1';
      s += '<circle cx="' + (22 + (k * 6 + c) * p + p / 2) + '" cy="' + (33 + r * p + p / 2) + '" r="' + (on ? 4.3 : 1.2) + '" fill="' + (on ? (k >= 5 ? '#b3324a' : '#0e6f63') : '#d6cfbc') + '"/>';
    }
    var box = h('div', { class: 'logo', role: 'img', 'aria-label': 'KnitiFi' });
    box.innerHTML = '<svg viewBox="0 0 ' + w + ' ' + ht + '" aria-hidden="true">' + s + '</svg>';
    return box;
  }

  /* ---------- Home ---------- */
  A.views.home = function (root) {
    var st = A.state, d = st.settings.dedication || {};
    root.appendChild(h('div', null, h('div', { class: 'row spread', style: 'align-items:flex-start;flex-wrap:nowrap' }, logo(),
      h('a', { class: 'btn sm', href: '#setup' }, 'Setup')),
      h('p', { class: 'muted', style: 'margin-top:10px', text: 'A bench companion for the Brother KH-881.' })));
    if (d.to || d.note) {
      root.appendChild(h('div', { class: 'card gift' }, d.to ? h('div', { class: 'to', text: 'For ' + d.to }) : null,
        d.note ? h('p', { text: d.note }) : null, d.from ? h('p', { class: 'muted small', text: 'From ' + d.from }) : null));
    }
    // continue where she left off
    var cont = null;
    st.projects.forEach(function (p) { p.pieces.forEach(function (pc) { if (pc.stepIdx > 0 && (!cont || (pc.touched || 0) > (cont.pc.touched || 0))) cont = { p: p, pc: pc }; }); });
    if (cont) {
      root.appendChild(h('div', { class: 'card now' }, h('div', { class: 'muted small', text: 'Pick up where you left off' }),
        h('div', { class: 'do', text: cont.pc.name + ' · ' + cont.p.name }),
        btn('Continue knitting', function () { A.ui.knit = { projectId: cont.p.id, pieceId: cont.pc.id, mode: 'along' }; go('knit'); }, 'primary')));
    }
    var tiles = h('div', { class: 'tiles' });
    [['swatches', 'Swatches', 'Save each tension swatch once. ' + st.swatches.length + ' saved.'],
     ['calc', 'Calculate', 'Sizes into stitches and rows, pattern conversion, shaping.'],
     ['knit', 'Knit', 'Step-by-step guides that match the row counter. ' + st.projects.length + (st.projects.length === 1 ? ' project.' : ' projects.')],
     ['cards', 'Punchcards', 'Design 24-stitch cards and cut them on the Cricut. ' + st.patterns.length + ' designs.']
    ].forEach(function (t) {
      tiles.appendChild(h('a', { class: 'tile', href: '#' + t[0] }, icon(t[0]), h('b', { text: t[1] }), h('span', { class: 'muted small', text: t[2] })));
    });
    root.appendChild(tiles);
    var hasEx = st.swatches.concat(st.projects, st.patterns).some(function (x) { return x.example; });
    if (hasEx) root.appendChild(h('p', { class: 'muted small', text: 'The swatch, project and designs marked Example are samples to show how things work. Edit them, or remove them all in Setup.' }));
    if (A.storageBroken) root.appendChild(h('div', { class: 'note', text: 'This browser is not letting KnitiFi save. Anything you add may be lost when you close it.' }));
  };

  /* ---------- Swatches ---------- */
  A.views.swatches = function (root) {
    if (A.ui.swatchDraft) return swatchEditor(root);
    root.appendChild(head('Swatches', 'Knit a tension swatch, measure it once, and every tool here uses it.',
      btn('Add swatch', function () { A.ui.swatchDraft = { id: null, name: '', yarn: '', colour: '#2c7a7b', tension: '', method: 'measure', mSts: 40, mRows: 60, mW: '', mH: '' }; rerender(false); }, 'primary')));
    var list = h('div', { class: 'list' });
    A.state.swatches.forEach(function (s) {
      list.appendChild(h('button', { class: 'item', type: 'button', onclick: function () {
        var dft = JSON.parse(JSON.stringify(s)); dft.method = 'known'; A.ui.swatchDraft = dft; rerender(false);
      } }, h('span', { class: 'dot', style: 'background:' + s.colour }),
        h('span', { class: 'grow' }, h('span', { class: 'title', text: s.name }), s.example ? h('span', { class: 'pill', style: 'margin-left:8px', text: 'Example' }) : null,
          h('div', { class: 'muted small', text: s.sts10 + ' stitches and ' + s.rows10 + ' rows to 10 cm' + (s.tension ? ' · tension ' + s.tension : '') + (s.yarn ? ' · ' + s.yarn : '') })),
        h('span', { class: 'chev', text: '›' })));
    });
    if (!A.state.swatches.length) list.appendChild(h('div', { class: 'card soft' }, h('p', { text: 'No swatches yet. Add one to unlock the calculator and knit-along.' })));
    root.appendChild(list);
    root.appendChild(h('div', { class: 'card soft' }, h('h3', { text: 'How to measure' }),
      h('p', { class: 'small', text: 'Brother’s method: knit a swatch with 40 stitches and 60 rows marked in a contrast yarn. Let it rest, then measure the width of the 40 stitches and the height of the 60 rows in millimetres.' })));
  };
  function swatchEditor(root) {
    var d = A.ui.swatchDraft, out = h('div', { class: 'result' });
    function gauge() {
      if (d.method === 'measure') {
        if (!(d.mSts > 0 && d.mRows > 0 && d.mW > 0 && d.mH > 0)) return null;
        return KF.gaugeFromMeasure(d.mSts, d.mRows, d.mW, d.mH);
      }
      return d.sts10 > 0 && d.rows10 > 0 ? { sts10: d.sts10, rows10: d.rows10 } : null;
    }
    function show() {
      var g = gauge(); out.textContent = '';
      if (!g) { out.appendChild(h('p', { class: 'muted', text: 'Fill in the numbers to see the gauge.' })); return; }
      out.appendChild(h('div', { class: 'big', text: g.sts10 + ' stitches × ' + g.rows10 + ' rows' }));
      out.appendChild(h('div', { class: 'muted', text: 'to 10 cm (4 in is ' + r1(g.sts10 * 1.016) + ' stitches, ' + r1(g.rows10 * 1.016) + ' rows)' }));
    }
    root.appendChild(back('Swatches', function () { A.ui.swatchDraft = null; rerender(false); }));
    root.appendChild(head(d.id ? 'Edit swatch' : 'New swatch'));
    var colour = h('input', { type: 'color', value: d.colour || '#2c7a7b', oninput: function (e) { d.colour = e.target.value; } });
    root.appendChild(h('div', { class: 'card' },
      field('Name', textInput(d.name, function (v) { d.name = v; }, { placeholder: 'Navy lambswool, tension 7' })),
      h('div', { class: 'grid2' },
        field('Yarn', textInput(d.yarn, function (v) { d.yarn = v; }, { placeholder: 'Brand, weight, fibre' })),
        field('Tension dial', textInput(d.tension, function (v) { d.tension = v; }, { placeholder: '7' })),
        field('Yarn colour', colour, 'Used in the punchcard preview.'))));
    var body = h('div', { class: 'card' }, seg([['measure', 'Measure a swatch'], ['known', 'I know the gauge']], d.method, function (m) {
      var g = gauge(); if (g) { d.sts10 = g.sts10; d.rows10 = g.rows10; }
      d.method = m; rerender();
    }, 'How to enter the gauge'));
    if (d.method === 'measure') {
      body.appendChild(h('div', { class: 'grid2' },
        field('Stitches counted', numInput(d.mSts, function (v) { d.mSts = v; show(); })),
        field('Their width', withUnit(numInput(d.mW, function (v) { d.mW = v; show(); }), 'mm')),
        field('Rows counted', numInput(d.mRows, function (v) { d.mRows = v; show(); })),
        field('Their height', withUnit(numInput(d.mH, function (v) { d.mH = v; show(); }), 'mm'))));
    } else {
      body.appendChild(h('div', { class: 'grid2' },
        field('Stitches to 10 cm', numInput(d.sts10, function (v) { d.sts10 = v; show(); })),
        field('Rows to 10 cm', numInput(d.rows10, function (v) { d.rows10 = v; show(); }))));
    }
    body.appendChild(out); show();
    root.appendChild(body);
    root.appendChild(h('div', { class: 'card' }, h('h3', { text: 'Weigh it for yarn estimates (optional)' }),
      h('p', { class: 'small muted', text: 'Weigh the whole swatch on kitchen scales and say how big it is. KnitiFi then estimates how much yarn each piece needs.' }),
      h('div', { class: 'grid2' },
        field('Swatch weight', withUnit(numInput(d.weightG, function (v) { d.weightG = v; }), 'g')),
        field('Stitches cast on', numInput(d.wSts, function (v) { d.wSts = v; })),
        field('Rows knitted in total', numInput(d.wRows, function (v) { d.wRows = v; })))));
    root.appendChild(h('div', { class: 'row' },
      btn('Save swatch', function () {
        var g = gauge();
        if (!d.name.trim()) return toast('Give the swatch a name.');
        if (!g) return toast('Enter the gauge numbers first.');
        var rec = { id: d.id || KF.uid(), name: d.name.trim(), yarn: d.yarn || '', colour: d.colour, tension: d.tension || '', sts10: g.sts10, rows10: g.rows10,
          weightG: d.weightG || null, wSts: d.wSts || null, wRows: d.wRows || null };
        var i = A.state.swatches.findIndex(function (s) { return s.id === rec.id; });
        if (i >= 0) A.state.swatches[i] = rec; else A.state.swatches.push(rec);
        save(); A.ui.swatchDraft = null; A.ui.swatchId = rec.id; rerender(false); toast('Swatch saved');
      }, 'primary'),
      d.id ? btn('Delete', function () {
        confirmDlg('Delete this swatch?', 'Projects that use it will ask you to pick another.', 'Delete', function () {
          A.state.swatches = A.state.swatches.filter(function (s) { return s.id !== d.id; });
          save(); A.ui.swatchDraft = null; rerender(false);
        });
      }, 'danger') : null));
  }

  /* ---------- Calculate ---------- */
  A.views.calc = function (root) {
    var sw = currentSwatch(), ui = A.ui;
    root.appendChild(head('Calculate', 'The sums, done from your swatch.'));
    if (!sw) { root.appendChild(h('div', { class: 'card' }, h('p', { text: 'Add a swatch first so the sums know your gauge.' }), h('a', { class: 'btn primary', href: '#swatches' }, 'Add a swatch'))); return; }
    root.appendChild(h('div', { class: 'card' }, field('Swatch', swatchSelect(sw.id, function (id) { ui.swatchId = id; rerender(); }))));
    root.appendChild(seg([['size', 'Size'], ['convert', 'Convert a pattern'], ['shape', 'Shaping']], ui.calcTab, function (t) { ui.calcTab = t; rerender(); }, 'Calculator'));
    var c = ui.calc = ui.calc || { w: 50, l: 60, pS: 28, pR: 36, cS: 120, cR: 100, from: 66, to: 102, rows: 168, edges: 'both', end: 0 };
    var out = h('div', { class: 'result' }), card = h('div', { class: 'card' });
    function line(big, small) { out.appendChild(h('div', null, h('div', { class: 'big', text: big }), small ? h('div', { class: 'muted', text: small }) : null)); }
    var show;
    if (ui.calcTab === 'size') {
      show = function () {
        out.textContent = '';
        var s = KF.stitchesFor(c.w, sw.sts10), r = KF.rowsFor(c.l, sw.rows10);
        line('Cast on ' + s + ' stitches', s > 0 ? 'Needles ' + KF.needleRange(s) + '. That comes out ' + showLen(KF.widthOf(s, sw.sts10)) + ' wide.' : '');
        line('Knit ' + r + ' rows', 'That comes out ' + showLen(KF.lengthOf(r, sw.rows10)) + ' long.');
        if (s > KF.BED_NEEDLES) out.appendChild(h('div', { class: 'note', text: 'That is wider than the 200 needles on the bed. Knit it in two panels.' }));
      };
      card.appendChild(h('div', { class: 'grid2' },
        field('Width', withUnit(numInput(fromCm(c.w), function (v) { c.w = toCm(v); show(); }), unit())),
        field('Length', withUnit(numInput(fromCm(c.l), function (v) { c.l = toCm(v); show(); }), unit()))));
    } else if (ui.calcTab === 'convert') {
      show = function () {
        out.textContent = '';
        if (!(c.pS > 0 && c.pR > 0)) { out.appendChild(h('p', { class: 'muted', text: 'Enter the gauge printed on the pattern.' })); return; }
        var s = KF.convertCount(c.cS, c.pS, sw.sts10), r = KF.convertCount(c.cR, c.pR, sw.rows10);
        line(c.cS + ' stitches becomes ' + s, 'Needles ' + KF.needleRange(s));
        line(c.cR + ' rows becomes ' + r);
        out.appendChild(h('div', { class: 'muted small', text: 'Your stitches are ' + Math.round(sw.sts10 / c.pS * 100) + '% and your rows ' + Math.round(sw.rows10 / c.pR * 100) + '% of the pattern’s count.' }));
      };
      card.appendChild(h('p', { class: 'small muted', text: 'For a pattern written for a different tension. Type the pattern’s gauge once, then any stitch or row count from it.' }));
      card.appendChild(h('div', { class: 'grid2' },
        field('Pattern stitches to 10 cm', numInput(c.pS, function (v) { c.pS = v; show(); })),
        field('Pattern rows to 10 cm', numInput(c.pR, function (v) { c.pR = v; show(); })),
        field('Pattern says: stitches', numInput(c.cS, function (v) { c.cS = v; show(); })),
        field('Pattern says: rows', numInput(c.cR, function (v) { c.cR = v; show(); }))));
    } else {
      show = function () {
        out.textContent = '';
        var p = KF.shapePlan({ from: Math.round(c.from), to: Math.round(c.to), rows: Math.round(c.rows), edges: c.edges, straightEnd: c.end });
        line(p.summary || 'Enter the numbers above');
        p.warnings.forEach(function (w) { out.appendChild(h('div', { class: 'note', text: w })); });
        if (p.events.length) {
          var chips = h('div', { class: 'chips' }), sts = Math.round(c.from);
          p.events.forEach(function (e) { sts += e.left + e.right; chips.appendChild(h('span', { class: 'chip', text: 'row ' + e.row + ' → ' + sts })); });
          out.appendChild(h('div', { class: 'muted small', text: 'Row counter reading, then stitches after the shaping:' }));
          out.appendChild(chips);
          out.appendChild(h('div', { class: 'muted small', text: 'That is ' + showLen(KF.widthOf(Math.round(c.from), sw.sts10)) + ' to ' + showLen(KF.widthOf(Math.round(c.to), sw.sts10)) + ' wide over ' + showLen(KF.lengthOf(Math.round(c.rows), sw.rows10)) + '.' }));
        }
      };
      var edges = h('select', { onchange: function (e) { c.edges = e.target.value; show(); } },
        h('option', { value: 'both', text: 'Both edges' }), h('option', { value: 'left', text: 'Left edge only' }), h('option', { value: 'right', text: 'Right edge only' }));
      edges.value = c.edges;
      card.appendChild(h('div', { class: 'grid2' },
        field('Stitches now', numInput(c.from, function (v) { c.from = v; show(); })),
        field('Stitches wanted', numInput(c.to, function (v) { c.to = v; show(); })),
        field('Over how many rows', numInput(c.rows, function (v) { c.rows = v; show(); })),
        field('Shape at', edges),
        field('Straight rows at the end', numInput(c.end, function (v) { c.end = v; show(); }))));
    }
    card.appendChild(out); show();
    root.appendChild(card);
  };

  /* ---------- Setup ---------- */
  A.views.setup = function (root) {
    var s = A.state.settings;
    root.appendChild(head('Setup'));
    root.appendChild(h('div', { class: 'card' }, h('h2', { text: 'Preferences' }),
      h('div', { class: 'field' }, h('div', { class: 'lab', text: 'Measurements in' }),
        seg([['cm', 'Centimetres'], ['in', 'Inches']], s.units, function (u) { s.units = u; save(); rerender(); }, 'Units')),
      h('div', { class: 'field' }, h('div', { class: 'lab', text: 'Carriage starts on the' }),
        seg([['R', 'Right'], ['L', 'Left']], s.startSide, function (u) { s.startSide = u; save(); rerender(); }, 'Carriage start side')),
      field('Longest float allowed', withUnit(numInput(s.floatMax, function (v) { s.floatMax = Math.max(1, Math.round(v)) || 5; save(); }), 'stitches'),
        'The punchcard checker flags any strand longer than this across the back.')));

    var g = s.geom, geom = h('div', { class: 'grid2' });
    [['cardWidth', 'Card width'], ['cardLength', 'Card length'], ['firstColX', 'Left edge to centre of first hole column'],
     ['topMargin', 'Top edge to centre of first pattern row'], ['pitchX', 'Hole spacing across'], ['pitchY', 'Hole spacing down'],
     ['holeD', 'Hole size'], ['sprocketX', 'Side edge to centre of feed holes'], ['sprocketD', 'Feed hole size']
    ].forEach(function (f) {
      geom.appendChild(field(f[1], withUnit(numInput(g[f[0]], function (v) { if (v > 0) { g[f[0]] = v; save(); } }), 'mm')));
    });
    root.appendChild(h('div', { class: 'card' }, h('h2', { text: 'Punchcard measurements' }),
      h('p', { class: 'small muted', text: 'These place the holes in the Cricut cut file. The spacing is the standard 4.5 by 5 mm. The edge distances are estimates until you check them against a real card: measure one with a ruler, type the numbers here, then cut the test strip from the Cards section.' }),
      geom, h('div', { class: 'row' }, btn('Reset to defaults', function () { s.geom = JSON.parse(JSON.stringify(KF.DEFAULT_GEOM)); save(); rerender(); toast('Measurements reset'); }, 'sm'))));

    var d = s.dedication;
    root.appendChild(h('div', { class: 'card' }, h('h2', { text: 'Message on the home screen' }),
      h('div', { class: 'grid2' },
        field('For', textInput(d.to, function (v) { d.to = v; save(); })),
        field('From', textInput(d.from, function (v) { d.from = v; save(); }))),
      field('Message', textInput(d.note, function (v) { d.note = v; save(); }), 'Leave For and Message empty to hide it.')));

    var file = h('input', { type: 'file', accept: '.json,application/json', style: 'display:none', onchange: function (e) {
      var f = e.target.files[0]; if (!f) return;
      var rd = new FileReader();
      rd.onload = function () {
        try {
          var data = JSON.parse(rd.result);
          if (!data || !Array.isArray(data.swatches) || !Array.isArray(data.projects) || !Array.isArray(data.patterns)) throw new Error('shape');
          confirmDlg('Replace everything with this backup?', 'Your current swatches, projects and designs on this device will be replaced.', 'Replace', function () {
            A.state = normalise(data); save(); rerender(false); toast('Backup restored');
          });
        } catch (err) { toast('That file is not a KnitiFi backup.'); }
      };
      rd.readAsText(f); e.target.value = '';
    } });
    root.appendChild(h('div', { class: 'card' }, h('h2', { text: 'Backup' }),
      h('p', { class: 'small muted', text: 'Everything is stored in this browser on this device only. Save a backup file now and then, and use it to move to another device.' }),
      h('div', { class: 'row' },
        btn('Save a backup file', function () { saveFile('knitifi-backup-' + new Date().toISOString().slice(0, 10) + '.json', JSON.stringify(A.state, null, 1), 'application/json'); }),
        btn('Restore from a file', function () { file.click(); }), file,
        btn('Remove the examples', function () {
          ['swatches', 'projects', 'patterns'].forEach(function (k) { A.state[k] = A.state[k].filter(function (x) { return !x.example; }); });
          save(); rerender(); toast('Examples removed');
        }))));
  };

  /* ---------- exports ---------- */
  A.h = h; A.num = num; A.r1 = r1; A.icon = icon; A.btn = btn; A.field = field; A.numInput = numInput; A.textInput = textInput;
  A.withUnit = withUnit; A.seg = seg; A.head = head; A.back = back; A.toast = toast; A.modal = modal; A.confirmDlg = confirmDlg;
  A.unit = unit; A.fromCm = fromCm; A.toCm = toCm; A.showLen = showLen; A.save = save; A.byId = byId;
  A.currentSwatch = currentSwatch; A.swatchSelect = swatchSelect; A.saveFile = saveFile; A.safeName = safeName;
  A.go = go; A.render = render; A.rerender = rerender; A.route = route;

  /* ---------- Offline: only when served from a website, not inside a Claude artifact or a lone file ---------- */
  function offline() {
    if (window.claude || !('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;
    navigator.serviceWorker.register('sw.js').catch(function () {});
    navigator.serviceWorker.ready.then(function (reg) {
      var css = document.querySelector('link[rel="stylesheet"][href^="https://fonts.googleapis.com/"]');
      if (reg.active && css) reg.active.postMessage({ fontCss: css.href });
    }).catch(function () {});
  }

  A.start = function () {
    A.state = load();
    window.addEventListener('hashchange', function () { render(); document.getElementById('view').scrollTop = 0; });
    var rt, lastW = window.innerWidth;
    window.addEventListener('resize', function () {
      clearTimeout(rt);
      rt = setTimeout(function () {
        var w = window.innerWidth;
        if ((w < 860) !== (lastW < 860)) render(); else if (A.ui.redraw) A.ui.redraw();
        lastW = w;
      }, 150);
    });
    render();
    offline();
  };
})();
