/* KnitiFi: punchcard designer and Cricut cut files. */
(function () {
  'use strict';
  var KF = window.KF, A = window.KApp, h = A.h, btn = A.btn, field = A.field;
  var COLS = KF.CARD_COLS;

  function C() { return A.ui.cards || (A.ui.cards = { mode: 'list' }); }
  function pat() { return A.byId(A.state.patterns, C().patternId); }
  function setMode(m, extra) { var c = C(); c.mode = m; if (extra) for (var x in extra) c[x] = extra[x]; A.rerender(false); }
  function cssVar(n) { return getComputedStyle(document.documentElement).getPropertyValue(n).trim() || '#888'; }
  function floatPill(rows) {
    var f = KF.floats(rows, A.state.settings.floatMax);
    if (f.long.length) return h('span', { class: 'pill bad', text: f.rowCount + (f.rowCount === 1 ? ' row' : ' rows') + ' with long floats' });
    return h('span', { class: 'pill ok', text: 'Floats fine' });
  }
  function thumb(p, scale) {
    scale = scale || 3;
    var n = Math.min(p.rows.length, 40), cv = h('canvas', { class: 'thumb', width: COLS * scale, height: n * scale, 'aria-hidden': 'true' });
    var ctx = cv.getContext('2d'), start = p.rows.length - n;
    ctx.fillStyle = p.main || '#f1ede2'; ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.fillStyle = p.contrast || '#b3324a';
    for (var r = 0; r < n; r++) for (var c = 0; c < COLS; c++) if (p.rows[start + r][c] === '1') ctx.fillRect(c * scale, r * scale, scale, scale);
    return cv;
  }
  function newPattern(name, rows) {
    var sw = A.currentSwatch();
    var p = { id: KF.uid(), name: name, rows: rows, main: '#f1ede2', contrast: sw ? sw.colour : '#b3324a' };
    A.state.patterns.unshift(p); A.save(); A.ui.hist = [];
    setMode('edit', { patternId: p.id });
  }

  A.views.cards = function (root) {
    var c = C();
    if ((c.mode === 'edit' || c.mode === 'export') && !pat()) c.mode = 'list';
    if (c.mode === 'import' && !c.img) c.mode = 'new';
    ({ list: list, 'new': create, 'import': importView, edit: edit, 'export': exportView })[c.mode](root);
  };

  function list(root) {
    root.appendChild(A.head('Punchcards', 'Draw a 24-stitch design, check it, then cut the card on the Cricut.',
      btn('New design', function () { setMode('new'); }, 'primary')));
    var box = h('div', { class: 'list' });
    A.state.patterns.forEach(function (p) {
      box.appendChild(h('button', { class: 'item', type: 'button', onclick: function () { A.ui.hist = []; setMode('edit', { patternId: p.id }); } },
        thumb(p), h('span', { class: 'grow' }, h('span', { class: 'title', text: p.name }), p.example ? h('span', { class: 'pill', style: 'margin-left:8px', text: 'Example' }) : null,
          h('div', { class: 'row', style: 'margin-top:4px' }, h('span', { class: 'muted small', text: p.rows.length + ' rows' }), floatPill(p.rows))),
        h('span', { class: 'chev', text: '›' })));
    });
    if (!A.state.patterns.length) box.appendChild(h('div', { class: 'card soft' }, h('p', { text: 'No designs yet.' })));
    root.appendChild(box);
  }

  function create(root) {
    var c = C(); c.newRows = c.newRows || 24;
    root.appendChild(A.back('Designs', function () { setMode('list'); }));
    root.appendChild(A.head('New design'));
    root.appendChild(h('div', { class: 'card' }, h('h2', { text: 'Blank grid' }),
      field('Rows', A.numInput(c.newRows, function (v) { c.newRows = Math.round(v); }), 'A blank card holds 60. Longer designs are split across cards.'),
      h('div', { class: 'row' }, btn('Start drawing', function () {
        var n = Math.max(2, Math.min(600, c.newRows || 24)); newPattern('New design', KF.blankRows(n));
      }, 'primary'))));
    var st = h('div', { class: 'list' });
    KF.STARTERS.forEach(function (s) {
      var rows = KF.tileMotif(s.motif, s.motif.length * Math.max(1, Math.round(24 / s.motif.length)));
      st.appendChild(h('button', { class: 'item', type: 'button', onclick: function () { newPattern(s.name, rows); } },
        thumb({ rows: rows, main: cssVar('--surface'), contrast: cssVar('--ink') }), h('span', { class: 'grow title', text: s.name }), h('span', { class: 'chev', text: '›' })));
    });
    root.appendChild(h('div', { class: 'card' }, h('h2', { text: 'Start from a classic' }), st));
    var file = h('input', { type: 'file', accept: 'image/*', style: 'display:none', onchange: function (e) {
      var f = e.target.files[0]; if (!f) return;
      var img = new Image(), url = URL.createObjectURL(f);
      img.onload = function () { c.img = img; c.imp = { threshold: 128, invert: false, rows: 0 }; setMode('import'); };
      img.onerror = function () { A.toast('That picture could not be opened.'); };
      img.src = url; e.target.value = '';
    } });
    root.appendChild(h('div', { class: 'card' }, h('h2', { text: 'From a picture' }),
      h('p', { class: 'small muted', text: 'Simple, high-contrast pictures work best: a silhouette, a letter, a bold motif. It becomes 24 stitches wide.' }),
      h('div', { class: 'row' }, btn('Choose a picture', function () { file.click(); }), file)));
  }

  function importView(root) {
    var c = C(), o = c.imp, sw = A.currentSwatch() || { sts10: 30, rows10: 42 };
    if (!o.rows) o.rows = Math.max(4, Math.min(300, Math.round(COLS * (c.img.height / c.img.width) * (sw.rows10 / sw.sts10))));
    var holder = h('div', { class: 'canvas-box' }), rows;
    function compute() {
      var n = Math.max(2, Math.min(600, Math.round(o.rows) || 24));
      var cv = document.createElement('canvas'); cv.width = COLS; cv.height = n;
      var ctx = cv.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, COLS, n); ctx.drawImage(c.img, 0, 0, COLS, n);
      var d = ctx.getImageData(0, 0, COLS, n).data, luma = [];
      for (var i = 0; i < d.length; i += 4) luma.push(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]);
      rows = KF.fromLuma(luma, n, o.threshold, o.invert);
      holder.textContent = '';
      holder.appendChild(thumb({ rows: rows, main: cssVar('--surface'), contrast: cssVar('--ink') }, 8));
    }
    root.appendChild(A.back('New design', function () { c.img = null; setMode('new'); }));
    root.appendChild(A.head('From a picture', 'Adjust until the shape reads clearly.'));
    var range = h('input', { type: 'range', min: '10', max: '245', value: o.threshold, oninput: function (e) { o.threshold = Number(e.target.value); compute(); } });
    var inv = h('input', { type: 'checkbox', id: 'imp-inv', checked: o.invert, onchange: function (e) { o.invert = e.target.checked; compute(); } });
    root.appendChild(h('div', { class: 'card' }, holder,
      field('Light and dark cut-off', range),
      h('div', { class: 'check' }, inv, h('label', { for: 'imp-inv', text: 'Swap the two colours' })),
      field('Rows tall', A.numInput(o.rows, function (v) { o.rows = v; compute(); }), 'Worked out from the picture’s shape and your gauge, so it is not stretched when knitted.'),
      h('div', { class: 'row' }, btn('Use this', function () { var r = rows; c.img = null; newPattern('From a picture', r); }, 'primary'))));
    compute();
  }

  /* ----- editor ----- */
  function drawGrid(cv, p, fl) {
    var boxW = cv.parentNode.clientWidth || 340, gut = 30, right = 12;
    var cell = Math.max(11, Math.min(24, Math.floor((boxW - gut - right) / COLS)));
    var n = p.rows.length, w = gut + cell * COLS + right, hgt = n * cell + 2, dpr = window.devicePixelRatio || 1;
    cv.width = Math.round(w * dpr); cv.height = Math.round(hgt * dpr); cv.style.width = w + 'px'; cv.style.height = hgt + 'px';
    cv._cell = cell; cv._gut = gut;
    var ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var ink = cssVar('--ink'), line = cssVar('--line'), muted = cssVar('--muted'), surf = cssVar('--surface'), berry = cssVar('--berry'), acc = cssVar('--accent');
    ctx.fillStyle = surf; ctx.fillRect(gut, 0, cell * COLS, n * cell);
    ctx.strokeStyle = line; ctx.lineWidth = 1;
    for (var c = 0; c <= COLS; c += 6) { ctx.beginPath(); ctx.moveTo(gut + c * cell + 0.5, 0); ctx.lineTo(gut + c * cell + 0.5, n * cell); ctx.stroke(); }
    ctx.strokeStyle = acc; ctx.beginPath(); ctx.moveTo(gut + 12 * cell + 0.5, 0); ctx.lineTo(gut + 12 * cell + 0.5, n * cell); ctx.stroke();
    var bad = {}; fl.long.forEach(function (f) { bad[f.row] = true; });
    ctx.font = '11px ' + (cssVar('--mono') || 'monospace'); ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    for (var r = 0; r < n; r++) {
      var y = r * cell + cell / 2, num = n - r;
      if (num % 5 === 0 || num === 1) {
        ctx.fillStyle = muted; ctx.fillText(String(num), gut - 6, y);
        ctx.strokeStyle = line; ctx.beginPath(); ctx.moveTo(gut, (r + 1) * cell + 0.5); ctx.lineTo(gut + cell * COLS, (r + 1) * cell + 0.5); ctx.stroke();
      }
      if (bad[r]) { ctx.fillStyle = berry; ctx.fillRect(gut + cell * COLS + 3, r * cell + 2, 5, cell - 4); }
      for (c = 0; c < COLS; c++) {
        var x = gut + c * cell + cell / 2, on = p.rows[r][c] === '1';
        ctx.beginPath(); ctx.arc(x, y, on ? cell * 0.37 : 1.5, 0, Math.PI * 2);
        ctx.fillStyle = on ? ink : line; ctx.fill();
      }
    }
  }
  function shade(hex, amt) {
    var m = /^#?([0-9a-f]{6})$/i.exec(hex || ''); if (!m) return hex;
    var v = parseInt(m[1], 16), out = '#';
    [16, 8, 0].forEach(function (s) { var ch = Math.max(0, Math.min(255, ((v >> s) & 255) + amt)); out += (ch < 16 ? '0' : '') + ch.toString(16); });
    return out;
  }
  function drawFabric(cv, p) {
    var sw = A.currentSwatch() || { sts10: 30, rows10: 42 };
    var w = cv.parentNode.clientWidth || 340, reps = w > 520 ? 3 : 2, sts = COLS * reps;
    var sx = w / sts, sy = sx * (sw.sts10 / sw.rows10), n = p.rows.length;
    var vr = Math.max(1, Math.ceil(36 / n)), total = n * vr, hgt = Math.min(360, total * sy), dpr = window.devicePixelRatio || 1;
    cv.width = Math.round(w * dpr); cv.height = Math.round(hgt * dpr); cv.style.height = hgt + 'px';
    var ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var main = p.main || '#f1ede2', con = p.contrast || '#b3324a';
    ctx.fillStyle = shade(main, -34); ctx.fillRect(0, 0, w, hgt);
    ctx.lineCap = 'round'; ctx.lineWidth = sx * 0.4;
    for (var pass = 0; pass < 2; pass++) {
      ctx.strokeStyle = pass ? con : main; ctx.beginPath();
      for (var r = 0; r < total; r++) {
        var y = hgt - (r + 1) * sy, src = p.rows[n - 1 - (r % n)];
        if (y + sy * 1.4 < 0) break;
        for (var c = 0; c < sts; c++) {
          if ((src[c % COLS] === '1') !== !!pass) continue;
          var x = c * sx;
          ctx.moveTo(x + sx * 0.24, y); ctx.lineTo(x + sx * 0.5, y + sy * 1.15);
          ctx.moveTo(x + sx * 0.76, y); ctx.lineTo(x + sx * 0.5, y + sy * 1.15);
        }
      }
      ctx.stroke();
    }
  }

  function edit(root) {
    var p = pat(), ui = A.ui, hist = ui.hist || (ui.hist = []);
    var cv = h('canvas', { 'aria-label': 'Punchcard grid, ' + p.rows.length + ' rows of 24' }), fab = h('canvas', { class: 'fabric', 'aria-label': 'Preview of the knitted fabric' });
    var status = h('div', { class: 'stack', style: 'gap:8px' }), undoBtn;
    function refresh() {
      if (undoBtn) undoBtn.disabled = !hist.length;
      var f = KF.floats(p.rows, A.state.settings.floatMax);
      drawGrid(cv, p, f); drawFabric(fab, p);
      cv.style.touchAction = ui.tool === 'scroll' ? 'auto' : 'none';
      status.textContent = '';
      status.appendChild(h('div', { class: 'row' }, floatPill(p.rows), h('span', { class: 'muted small', text: 'Longest strand: ' + f.longest + ' stitches (limit ' + A.state.settings.floatMax + ')' })));
      if (f.long.length) status.appendChild(h('div', { class: 'note', text: 'Rows marked in red on the right carry a strand further than ' + A.state.settings.floatMax + ' stitches across the back. Fingers catch on long floats. Break them up with a stitch of the other colour.' }));
      if (f.plain.length) status.appendChild(h('div', { class: 'muted small', text: f.plain.length + (f.plain.length === 1 ? ' row is' : ' rows are') + ' all one colour. In fair isle, take the second yarn out for those rows or it floats the full width.' }));
    }
    function apply(rows, structural) {
      if (rows === p.rows) return;
      hist.push(p.rows); if (hist.length > 40) hist.shift();
      p.rows = rows; A.save();
      if (structural) A.rerender(); else refresh();
    }
    // painting
    var down = false, startRows = null;
    function cellAt(e) {
      var b = cv.getBoundingClientRect();
      return { c: Math.floor((e.clientX - b.left - cv._gut) / cv._cell), r: Math.floor((e.clientY - b.top) / cv._cell) };
    }
    function paint(e) {
      var at = cellAt(e), next = KF.setCell(p.rows, at.r, at.c, ui.tool === 'erase' ? 0 : 1);
      if (next !== p.rows) { p.rows = next; drawGrid(cv, p, { long: [] }); }
    }
    cv.addEventListener('pointerdown', function (e) {
      if (ui.tool === 'scroll') return;
      down = true; startRows = p.rows; try { cv.setPointerCapture(e.pointerId); } catch (err) {}
      paint(e); e.preventDefault();
    });
    cv.addEventListener('pointermove', function (e) { if (down) { paint(e); e.preventDefault(); } });
    function up() {
      if (!down) return; down = false;
      if (startRows !== p.rows) { hist.push(startRows); if (hist.length > 40) hist.shift(); A.save(); }
      refresh();
    }
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);

    root.appendChild(A.back('Designs', function () { setMode('list'); }));
    root.appendChild(h('div', { class: 'card' }, field('Design name', A.textInput(p.name, function (v) { p.name = v; A.save(); }))));
    function ib(label, glyph, fn) { return h('button', { class: 'icon-btn', type: 'button', 'aria-label': label, title: label, onclick: fn }, glyph); }
    var rowsIn = A.numInput(p.rows.length, function () {}, { style: 'width:90px', 'aria-label': 'Number of rows' });
    undoBtn = btn('Undo', function () { if (hist.length) { p.rows = hist.pop(); A.save(); if (p.rows.length !== Number(rowsIn.value)) A.rerender(); else refresh(); } }, 'sm');
    root.appendChild(h('div', { class: 'card' },
      h('div', { class: 'toolbar' },
        A.seg([['draw', 'Punch'], ['erase', 'Erase'], ['scroll', 'Scroll']], ui.tool, function (t) { ui.tool = t; A.rerender(); }, 'Tool'),
        undoBtn),
      h('p', { class: 'muted small', text: 'A filled dot is a punched hole and knits the second colour. Row 1 at the bottom is knitted first. The teal line is the middle of the repeat.' + (ui.tool === 'scroll' ? '' : ' Switch to Scroll to move the page with your finger on the grid.') }),
      h('div', { class: 'canvas-box' }, cv),
      status,
      h('div', { class: 'toolbar' },
        ib('Move design left', '←', function () { apply(KF.shift(p.rows, -1, 0)); }), ib('Move design right', '→', function () { apply(KF.shift(p.rows, 1, 0)); }),
        ib('Move design up', '↑', function () { apply(KF.shift(p.rows, 0, -1)); }), ib('Move design down', '↓', function () { apply(KF.shift(p.rows, 0, 1)); }),
        btn('Flip sideways', function () { apply(KF.flipH(p.rows)); }, 'sm'), btn('Flip top to bottom', function () { apply(KF.flipV(p.rows)); }, 'sm'),
        btn('Swap colours', function () { apply(KF.invert(p.rows)); }, 'sm'),
        btn('Clear', function () { apply(KF.blankRows(p.rows.length)); }, 'sm danger')),
      h('div', { class: 'toolbar' }, h('span', { class: 'muted small', text: 'Rows' }), rowsIn,
        btn('Set', function () {
          var n = Math.max(2, Math.min(600, Math.round(A.num(rowsIn.value)) || p.rows.length));
          apply(KF.resizeRows(p.rows, n), true);
        }, 'sm'), h('span', { class: 'muted small', text: 'Rows are added or removed at the top.' }))));

    function colour(key, label) {
      var inp = h('input', { type: 'color', value: p[key], oninput: function (e) { p[key] = e.target.value; A.save(); drawFabric(fab, p); } });
      return field(label, inp);
    }
    root.appendChild(h('div', { class: 'card' }, h('h2', { text: 'How it knits' }),
      h('div', { class: 'row' }, colour('main', 'Main yarn'), colour('contrast', 'Second yarn')),
      fab, h('p', { class: 'muted small', text: 'The repeat tiled across the fabric, drawn to the proportions of your swatch.' })));
    root.appendChild(h('div', { class: 'row' },
      btn('Make a cut file for the Cricut', function () { setMode('export'); }, 'primary'),
      btn('Duplicate', function () { newPattern(p.name + ' copy', p.rows.slice()); }),
      btn('Delete', function () {
        A.confirmDlg('Delete ' + p.name + '?', 'The design will be removed from this device.', 'Delete', function () {
          A.state.patterns = A.state.patterns.filter(function (x) { return x.id !== p.id; }); A.save(); setMode('list');
        });
      }, 'danger')));
    A.ui.redraw = refresh;
  }

  /* ----- cut files ----- */
  function exportView(root) {
    var p = pat(), o = A.ui.exp, g = A.state.settings.geom;
    var canFill = p.rows.length * 2 <= KF.CARD_ROWS;
    var rows = (o.fill && canFill) ? KF.fillCard(p.rows) : p.rows;
    var cards = KF.cardsFor(rows), base = 'knitifi-' + A.safeName(p.name);
    function mm(out) { return out.widthMm + ' × ' + out.heightMm + ' mm (' + (Math.round(out.widthMm / 25.4 * 100) / 100) + ' × ' + (Math.round(out.heightMm / 25.4 * 100) / 100) + ' in)'; }
    function check(id, label, val, fn, hint) {
      var inp = h('input', { type: 'checkbox', id: id, checked: val, onchange: function (e) { fn(e.target.checked); A.rerender(); } });
      return h('div', { class: 'check' }, inp, h('div', null, h('label', { for: id, style: 'font-weight:700', text: label }), hint ? h('div', { class: 'muted small', text: hint }) : null));
    }
    root.appendChild(A.back(p.name, function () { setMode('edit'); }));
    root.appendChild(A.head('Cut file', 'An SVG to upload to Cricut Design Space.'));
    root.appendChild(h('div', { class: 'note', text: 'This has not been tried on a real Maker 3 yet. Cut the test strip first, hold it against a real punchcard, and correct the measurements in Setup if the holes are off.' }));
    root.appendChild(h('div', { class: 'card' }, h('h2', { text: 'Options' }),
      h('div', { class: 'field' }, h('div', { class: 'lab', text: 'Cut into' }),
        A.seg([['holes', 'A blank punchcard'], ['whole', 'Plain plastic sheet']], o.mode, function (m) { o.mode = m; A.rerender(); }, 'Material'),
        h('div', { class: 'hint', text: o.mode === 'holes' ? 'Cuts only the pattern holes. The blank already has its feed holes.' : 'Experimental. Cuts the card outline, the feed holes down both sides and the pattern. Compare with a real card before trusting it.' })),
      check('exp-mirror', 'Mirror the card', o.mirror, function (v) { o.mirror = v; },
        'A punchcard knits its picture back to front on the knit side, so leave this on for letters and one-way designs. If a test knit comes out backwards, switch it off. Symmetrical patterns are the same either way.'),
      canFill ? check('exp-fill', 'Repeat the design to fill the card', o.fill, function (v) { o.fill = v; },
        'A card has to be long enough to clip into a loop. This repeats your ' + p.rows.length + ' rows ' + Math.floor(KF.CARD_ROWS / p.rows.length) + ' times.') : null));

    var files = h('div', { class: 'list' });
    cards.forEach(function (rowsOfCard, i) {
      var out = KF.cardSVG(rowsOfCard, g, { mode: o.mode, mirror: o.mirror, title: p.name + ' card ' + (i + 1) });
      var name = base + (cards.length > 1 ? '-card' + (i + 1) : '') + '.svg';
      files.appendChild(h('div', { class: 'card' },
        h('div', { class: 'row spread' }, h('h3', { text: cards.length > 1 ? 'Card ' + (i + 1) + ' of ' + cards.length : 'Your card' }),
          h('span', { class: 'pill', text: rowsOfCard.length + ' rows · ' + out.holes + ' holes' })),
        h('div', { class: 'small', text: 'Size check in Design Space: ' + mm(out) }),
        h('div', { class: 'row' }, btn('Save ' + name, function () { A.saveFile(name, out.svg, 'image/svg+xml'); }, 'primary'))));
    });
    if (cards.length > 1) files.appendChild(h('p', { class: 'muted small', text: 'Card 1 is knitted first. Clip the cards together in order, card 2 above card 1.' }));
    root.appendChild(files);

    var strip = KF.cardSVG(KF.tileMotif(['#'], 4), g, { mode: o.mode, title: 'KnitiFi test strip' });
    var jig = KF.cardSVG([], g, { mode: 'jig', title: 'KnitiFi alignment jig' });
    root.appendChild(h('div', { class: 'card' }, h('h2', { text: 'Before the first real card' }),
      h('div', { class: 'row' },
        btn('Save the test strip', function () { A.saveFile('knitifi-test-strip.svg', strip.svg, 'image/svg+xml'); }),
        o.mode === 'holes' ? btn('Save the alignment jig', function () { A.saveFile('knitifi-alignment-jig.svg', jig.svg, 'image/svg+xml'); }) : null),
      h('div', { class: 'small muted', text: 'Test strip: 4 full rows of holes, ' + mm(strip) + '.' + (o.mode === 'holes' ? ' Jig: ' + mm(jig) + '.' : '') })));

    var how = h('ol', { class: 'how' });
    (o.mode === 'holes' ? [
      'Once only: upload the alignment jig, and cut it from a sheet of paper or thin card stuck to a 12 × 24 in mat. Peel out the rectangle and leave the rest on the mat. The window shows exactly where a punchcard sits.',
      'Cut the test strip from scrap card sitting in the window. Lay it over a real punchcard. If the holes do not line up, adjust the measurements in Setup and try again.',
      'Press a blank punchcard into the window, top edge to the top of the mat.',
      'Upload the card file. Check the size matches the numbers above with the padlock closed. Do not move it on the mat preview: every file has a small corner dot that keeps it lined up with the jig.',
      'Cut with a sharp fine-point blade. Start with a cardstock setting at more pressure and one pass, then adjust.',
      'Push out any holes that did not release, and brush the dots off the mat.'
    ] : [
      'Use thin, stiff plastic sheet about the thickness of a real card, on a 12 × 24 in mat.',
      'Cut the test strip first and compare its width, feed holes and hole spacing with a real card. Adjust the measurements in Setup.',
      'Upload the card file and check the size matches the numbers above with the padlock closed.',
      'Cut, weed the holes, and try the card in the machine with the carriage off the needles before knitting with it.'
    ]).forEach(function (t) { how.appendChild(h('li', { text: t })); });
    root.appendChild(h('div', { class: 'card soft' }, h('h2', { text: 'How to cut it' }), how,
      h('a', { class: 'btn sm', href: '#setup' }, 'Card measurements in Setup')));
  }
})();
