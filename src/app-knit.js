/* KnitiFi: projects, piece editor and the knit-along. */
(function () {
  'use strict';
  var KF = window.KF, A = window.KApp, h = A.h, btn = A.btn, field = A.field;
  var FALLBACK = { sts10: 30, rows10: 42 };

  function K() { return A.ui.knit || (A.ui.knit = { mode: 'list' }); }
  function proj() { return A.byId(A.state.projects, K().projectId); }
  function piece() { var p = proj(); return p ? A.byId(p.pieces, K().pieceId) : null; }
  function swFor(p) { return A.byId(A.state.swatches, p.swatchId); }
  function setMode(m, extra) { var k = K(); k.mode = m; if (extra) for (var x in extra) k[x] = extra[x]; A.rerender(false); }
  function pad3(n) { n = String(n); while (n.length < 3) n = '0' + n; return n; }
  function summary(c) {
    return c.rows + ' rows · up to ' + c.maxSts + ' stitches' + (c.grams != null ? ' · about ' + c.grams + ' g' : '');
  }

  A.views.knit = function (root) {
    var k = K();
    if (k.mode !== 'list' && !proj()) k.mode = 'list';
    if ((k.mode === 'edit' || k.mode === 'along') && !piece()) k.mode = 'project';
    ({ list: list, project: project, add: addPiece, edit: editPiece, along: along })[k.mode](root);
  };

  /* ----- projects ----- */
  function list(root) {
    var sw = A.currentSwatch();
    root.appendChild(A.head('Knit', 'Each project holds the pieces you knit, with a step-by-step guide for each.',
      sw ? btn('New project', function () {
        var p = { id: KF.uid(), name: 'New project', swatchId: sw.id, pieces: [] };
        A.state.projects.unshift(p); A.save(); setMode('project', { projectId: p.id });
      }, 'primary') : null));
    if (!sw) root.appendChild(h('div', { class: 'card' }, h('p', { text: 'Add a swatch first. The guides are worked out from your gauge.' }), h('a', { class: 'btn primary', href: '#swatches' }, 'Add a swatch')));
    var box = h('div', { class: 'list' });
    A.state.projects.forEach(function (p) {
      var s = swFor(p), done = 0, total = 0;
      p.pieces.forEach(function (pc) { var c = KF.compile(pc, s || FALLBACK); total += c.steps.length; done += Math.min(pc.stepIdx || 0, c.steps.length); });
      box.appendChild(h('button', { class: 'item', type: 'button', onclick: function () { setMode('project', { projectId: p.id }); } },
        h('span', { class: 'dot', style: 'background:' + (s ? s.colour : 'var(--line)') }),
        h('span', { class: 'grow' }, h('span', { class: 'title', text: p.name }), p.example ? h('span', { class: 'pill', style: 'margin-left:8px', text: 'Example' }) : null,
          h('div', { class: 'muted small', text: p.pieces.length + (p.pieces.length === 1 ? ' piece' : ' pieces') + (total ? ' · ' + Math.round(done / total * 100) + '% knitted' : '') })),
        h('span', { class: 'chev', text: '›' })));
    });
    if (!A.state.projects.length && sw) box.appendChild(h('div', { class: 'card soft' }, h('p', { text: 'No projects yet. Start one and add a piece from a template.' })));
    root.appendChild(box);
  }

  function project(root) {
    var p = proj(), s = swFor(p), grams = 0, haveG = !!s && KF.gramsPerStitch(s) != null;
    root.appendChild(A.back('Projects', function () { setMode('list'); }));
    root.appendChild(h('div', { class: 'card' },
      field('Project name', A.textInput(p.name, function (v) { p.name = v; A.save(); })),
      A.state.swatches.length ? field('Swatch', A.swatchSelect(s ? s.id : null, function (id) { p.swatchId = id; A.save(); A.rerender(); })) : null,
      !s ? h('div', { class: 'note', text: 'This project’s swatch is missing. Pick one above so the numbers are right.' }) : null));
    var box = h('div', { class: 'list' });
    p.pieces.forEach(function (pc) {
      var c = KF.compile(pc, s || FALLBACK), idx = Math.min(pc.stepIdx || 0, c.steps.length);
      if (c.grams != null) grams += c.grams;
      box.appendChild(h('div', { class: 'card' },
        h('div', { class: 'row spread' }, h('h2', { text: pc.name }),
          idx >= c.steps.length && c.steps.length ? h('span', { class: 'pill ok', text: 'Finished' }) : idx > 0 ? h('span', { class: 'pill', text: 'Step ' + (idx + 1) + ' of ' + c.steps.length }) : null),
        h('div', { class: 'muted small', text: summary(c) }),
        c.warnings.length ? h('div', { class: 'note', text: c.warnings[0] }) : null,
        idx > 0 ? h('div', { class: 'bar' }, h('i', { style: 'width:' + Math.round(idx / Math.max(1, c.steps.length) * 100) + '%' })) : null,
        h('div', { class: 'row' },
          btn(idx > 0 && idx < c.steps.length ? 'Continue knitting' : 'Knit this', function () { setMode('along', { pieceId: pc.id }); }, 'primary'),
          btn('Edit', function () { setMode('edit', { pieceId: pc.id }); }),
          btn('Copy', function () {
            var cp = JSON.parse(JSON.stringify(pc)); cp.id = KF.uid(); cp.name = pc.name + ' copy'; cp.stepIdx = 0;
            p.pieces.push(cp); A.save(); A.rerender();
          }),
          btn('Delete', function () {
            A.confirmDlg('Delete ' + pc.name + '?', 'Its guide and your place in it will be removed.', 'Delete', function () {
              p.pieces = p.pieces.filter(function (x) { return x.id !== pc.id; }); A.save(); A.rerender();
            });
          }, 'danger'))));
    });
    if (!p.pieces.length) box.appendChild(h('div', { class: 'card soft' }, h('p', { text: 'No pieces yet. A jumper is usually a back, a front and two sleeves.' })));
    root.appendChild(box);
    root.appendChild(h('div', { class: 'row' }, btn('Add a piece', function () { setMode('add', { tpl: 'rectangle', vals: {}, pname: '' }); }, 'primary')));
    if (p.pieces.length && haveG) root.appendChild(h('div', { class: 'result' }, h('div', { class: 'big', text: 'About ' + grams + ' g of yarn' }),
      h('div', { class: 'muted', text: 'For all the pieces, worked out from the weight of your swatch. Allow extra for hems, seams and sampling.' })));
    else if (p.pieces.length && s) root.appendChild(h('p', { class: 'muted small', text: 'Add the swatch’s weight in Swatches to see how much yarn this needs.' }));
    root.appendChild(h('div', { class: 'row' }, btn('Delete project', function () {
      A.confirmDlg('Delete ' + p.name + '?', 'All its pieces go with it.', 'Delete', function () {
        A.state.projects = A.state.projects.filter(function (x) { return x.id !== p.id; }); A.save(); setMode('list');
      });
    }, 'danger sm')));
  }

  /* ----- add a piece from a template ----- */
  function addPiece(root) {
    var k = K(), p = proj(), s = swFor(p) || FALLBACK;
    root.appendChild(A.back(p.name, function () { setMode('project'); }));
    root.appendChild(A.head('Add a piece', 'Pick a shape and type the finished measurements.'));
    var pick = h('div', { class: 'list' });
    Object.keys(KF.TEMPLATES).forEach(function (key) {
      var t = KF.TEMPLATES[key];
      pick.appendChild(h('button', { class: 'item', type: 'button', 'aria-pressed': String(k.tpl === key), style: k.tpl === key ? 'border-color:var(--accent);box-shadow:0 0 0 1px var(--accent)' : null,
        onclick: function () { k.tpl = key; k.vals = {}; A.rerender(); } },
        h('span', { class: 'grow' }, h('span', { class: 'title', text: t.name }), h('div', { class: 'muted small', text: t.hint }))));
    });
    root.appendChild(pick);
    var t = KF.TEMPLATES[k.tpl], out = h('div', { class: 'result' });
    t.fields.forEach(function (f) { if (k.vals[f.key] == null) k.vals[f.key] = f.def; });
    function show() {
      var c = KF.compile({ sections: t.build(k.vals) }, s);
      out.textContent = '';
      out.appendChild(h('div', { class: 'big', text: summary(c) }));
      c.steps.slice(0, 3).forEach(function (st) { out.appendChild(h('div', { class: 'small', text: st.text })); });
      c.warnings.forEach(function (w) { out.appendChild(h('div', { class: 'note', text: w })); });
    }
    var form = h('div', { class: 'card' }, field('Piece name', A.textInput(k.pname, function (v) { k.pname = v; }, { placeholder: t.name })));
    if (t.fields.length) {
      var g = h('div', { class: 'grid2' });
      t.fields.forEach(function (f) {
        g.appendChild(field(f.label, A.withUnit(A.numInput(A.fromCm(k.vals[f.key]), function (v) { k.vals[f.key] = A.toCm(v); show(); }), A.unit())));
      });
      form.appendChild(g);
    }
    form.appendChild(out); show();
    form.appendChild(h('div', { class: 'row' }, btn('Add this piece', function () {
      var pc = { id: KF.uid(), name: (k.pname || '').trim() || t.name, stepIdx: 0, sections: t.build(k.vals) };
      p.pieces.push(pc); delete p.example; A.save();
      setMode(k.tpl === 'blank' ? 'edit' : 'project', { pieceId: pc.id });
    }, 'primary')));
    root.appendChild(form);
  }

  /* ----- piece editor ----- */
  var KIND = { castOn: 'Cast on', knit: 'Knit straight', shape: 'Shape', bindOff: 'Cast off at the edges', note: 'Note', finish: 'Finish' };
  function editPiece(root) {
    var p = proj(), pc = piece(), s = swFor(p) || FALLBACK;
    var guide = h('div', { class: 'card' });
    function showGuide() {
      var c = KF.compile(pc, s);
      guide.textContent = '';
      guide.appendChild(h('div', { class: 'row spread' }, h('h2', { text: 'The guide' }), h('span', { class: 'muted small', text: summary(c) })));
      c.warnings.forEach(function (w) { guide.appendChild(h('div', { class: 'note', text: w })); });
      guide.appendChild(stepList(c.steps, -1));
    }
    function changed(structural) { A.save(); if (structural) A.rerender(); else showGuide(); }
    // a value that can be given as a count or a measurement
    function dual(label, obj, countName, countLabel, per10) {
      var isCm = obj.by === 'cm';
      var input = A.numInput(isCm ? A.fromCm(obj.value) : obj.value, function (v) { obj.value = isCm ? A.toCm(v) : Math.round(v); changed(false); });
      var sel = h('select', { style: 'width:auto', 'aria-label': label + ' unit', onchange: function (e) {
        var to = e.target.value;
        if (to === 'cm' && !isCm) obj.value = A.r1(obj.value * 10 / per10);
        if (to !== 'cm' && isCm) obj.value = Math.round(obj.value * per10 / 10);
        obj.by = to; changed(true);
      } }, h('option', { value: countName, text: countLabel }), h('option', { value: 'cm', text: A.unit() }));
      sel.value = obj.by;
      return field(label, h('div', { class: 'unit' }, input, sel));
    }
    function edgeSelect(sec) {
      var sel = h('select', { onchange: function (e) { sec.edges = e.target.value; changed(false); } },
        h('option', { value: 'both', text: 'Both edges' }), h('option', { value: 'left', text: 'Left edge only' }), h('option', { value: 'right', text: 'Right edge only' }));
      sel.value = sec.edges || 'both';
      return sel;
    }
    root.appendChild(A.back(p.name, function () { setMode('project'); }));
    root.appendChild(h('div', { class: 'card' }, field('Piece name', A.textInput(pc.name, function (v) { pc.name = v; A.save(); }))));
    root.appendChild(h('p', { class: 'muted small', text: 'Sections are knitted top to bottom of this list. For a published pattern, a line like “decrease 1 each end every 4th row 10 times” is a Shape section to 20 fewer stitches over 40 rows.' }));
    var box = h('div', { class: 'list' });
    pc.sections.forEach(function (sec, i) {
      var body = h('div', { class: 'grid2 wide' });
      if (sec.type === 'castOn') body.appendChild(dual('Width', sec.width, 'sts', 'stitches', s.sts10));
      if (sec.type === 'knit') body.appendChild(dual('Length', sec.len, 'rows', 'rows', s.rows10));
      if (sec.type === 'shape') {
        body.appendChild(dual('Shape to', sec.to, 'sts', 'stitches', s.sts10));
        body.appendChild(dual('Over', sec.len, 'rows', 'rows', s.rows10));
        body.appendChild(field('Shape at', edgeSelect(sec)));
        body.appendChild(field('Straight rows at the end', A.numInput(sec.straightEnd || 0, function (v) { sec.straightEnd = Math.round(v); changed(false); })));
      }
      if (sec.type === 'bindOff') {
        body.appendChild(field('Stitches at each edge', A.numInput(sec.each, function (v) { sec.each = Math.round(v); changed(false); })));
        body.appendChild(field('Cast off at', edgeSelect(sec)));
      }
      if (sec.type === 'note') body = field('Reminder shown at this point', A.textInput(sec.text, function (v) { sec.text = v; changed(false); }, { placeholder: 'Change to main yarn, hang weights…' }));
      if (sec.type === 'finish') body = field('How to finish (optional)', A.textInput(sec.text, function (v) { sec.text = v; changed(false); }, { placeholder: 'Leave empty for: cast off the remaining stitches' }));
      box.appendChild(h('div', { class: 'card sec' },
        h('div', { class: 'row spread' }, h('span', { class: 'kind', text: (i + 1) + '. ' + KIND[sec.type] }),
          h('span', { class: 'row', style: 'gap:6px' },
            h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Move up', disabled: i === 0, onclick: function () { pc.sections.splice(i - 1, 0, pc.sections.splice(i, 1)[0]); changed(true); } }, '↑'),
            h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Move down', disabled: i === pc.sections.length - 1, onclick: function () { pc.sections.splice(i + 1, 0, pc.sections.splice(i, 1)[0]); changed(true); } }, '↓'),
            h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Remove section', onclick: function () { pc.sections.splice(i, 1); changed(true); } }, '×'))),
        body));
    });
    root.appendChild(box);
    function add(sec) {
      var last = pc.sections[pc.sections.length - 1];
      if (last && last.type === 'finish' && sec.type !== 'finish') pc.sections.splice(pc.sections.length - 1, 0, sec); else pc.sections.push(sec);
      changed(true);
    }
    var endSts = KF.compile(pc, s).endSts;
    root.appendChild(h('div', { class: 'card soft' }, h('h3', { text: 'Add a section' }), h('div', { class: 'row' },
      btn('Knit straight', function () { add({ type: 'knit', len: { by: 'rows', value: 20 } }); }, 'sm'),
      btn('Shape', function () { add({ type: 'shape', to: { by: 'sts', value: Math.max(2, endSts - 10) }, len: { by: 'rows', value: 20 }, edges: 'both', straightEnd: 0 }); }, 'sm'),
      btn('Cast off at the edges', function () { add({ type: 'bindOff', each: 5, edges: 'both' }); }, 'sm'),
      btn('Note', function () { add({ type: 'note', text: '' }); }, 'sm'),
      btn('Finish', function () { add({ type: 'finish' }); }, 'sm'),
      pc.sections.length && pc.sections[0].type === 'castOn' ? null : btn('Cast on', function () { pc.sections.unshift({ type: 'castOn', width: { by: 'sts', value: 60 } }); changed(true); }, 'sm'))));
    showGuide();
    root.appendChild(guide);
    root.appendChild(h('div', { class: 'row' }, btn('Knit this piece', function () { setMode('along'); }, 'primary')));
  }

  function stepList(steps, doneBefore, onpick) {
    var box = h('div', { class: 'steps' });
    steps.forEach(function (st, i) {
      var row = h('div', { class: 'st' + (i < doneBefore ? ' done' : '') }, h('div', { class: 'rc', text: pad3(st.row) }), h('div', null, st.text,
        (st.type === 'shape' || st.type === 'bindOff') ? h('span', { class: 'muted', text: ' → ' + st.sts + ' stitches' }) : null));
      if (onpick) { row.style.cursor = 'pointer'; row.addEventListener('click', function () { onpick(i); }); }
      box.appendChild(row);
    });
    if (!steps.length) box.appendChild(h('p', { class: 'muted', text: 'Nothing to knit yet.' }));
    return box;
  }

  /* ----- knit-along ----- */
  var wake = null, wantWake = false;
  function askWake() {
    if (!('wakeLock' in navigator)) { wantWake = false; A.toast('This browser cannot keep the screen on. Set Auto-Lock to Never while you knit.'); return; }
    navigator.wakeLock.request('screen').then(function (w) { wake = w; }).catch(function () { wantWake = false; A.toast('Could not keep the screen on.'); A.rerender(); });
  }
  document.addEventListener('visibilitychange', function () { if (wantWake && document.visibilityState === 'visible' && A.route() === 'knit' && K().mode === 'along') askWake(); });

  function along(root) {
    var p = proj(), pc = piece(), s = swFor(p) || FALLBACK, c = KF.compile(pc, s), steps = c.steps;
    var idx = Math.max(0, Math.min(pc.stepIdx || 0, steps.length));
    function setIdx(i) { pc.stepIdx = Math.max(0, Math.min(i, steps.length)); pc.touched = Date.now(); A.save(); A.rerender(false); }
    root.appendChild(A.back(p.name, function () { if (wake) { wake.release(); wake = null; } wantWake = false; setMode('project'); }));
    root.appendChild(h('div', null, h('h1', { text: pc.name }), h('p', { class: 'muted', text: p.name + ' · ' + summary(c) })));
    c.warnings.forEach(function (w) { root.appendChild(h('div', { class: 'note', text: w })); });
    if (!steps.length) { root.appendChild(h('div', { class: 'card' }, h('p', { text: 'This piece has no steps yet.' }), btn('Edit the piece', function () { setMode('edit'); }, 'primary'))); return; }

    if (idx >= steps.length) {
      root.appendChild(h('div', { class: 'card now' }, h('div', { class: 'do', text: 'Piece finished' }),
        h('p', { class: 'muted', text: 'The counter should read ' + pad3(c.rows) + ' with ' + c.endSts + ' stitches worked.' }),
        h('div', { class: 'row' }, btn('Back one step', function () { setIdx(idx - 1); }), btn('Start again from row 000', function () { setIdx(0); }))));
    } else {
      var st = steps[idx], prev = idx > 0 ? steps[idx - 1].row : 0, gap = st.row - prev;
      var side = KF.carriageSide(st.row, A.state.settings.startSide);
      var digits = h('div', { class: 'counter', role: 'img', 'aria-label': 'Row counter ' + st.row });
      pad3(st.row).split('').forEach(function (d) { digits.appendChild(h('span', { text: d })); });
      root.appendChild(h('div', { class: 'stack' },
        h('div', { class: 'counter-cap', text: gap > 0 ? 'Knit ' + gap + (gap === 1 ? ' row' : ' rows') + ', until the row counter reads' : 'With the row counter at' }),
        digits,
        h('div', { class: 'stack', style: 'gap:6px' }, h('div', { class: 'bed', 'aria-hidden': 'true' }, h('i', { class: side })),
          h('div', { class: 'muted small', style: 'text-align:center', text: 'Carriage on the ' + (side === 'R' ? 'right' : 'left') }))));
      var after = (st.type === 'castOn' || st.type === 'shape' || st.type === 'bindOff')
        ? 'Then you have ' + st.sts + ' stitches' + (st.type === 'castOn' ? '.' : ', needles ' + KF.needleRange(st.sts) + ' if the piece is centred.') : null;
      var label = st.type === 'knit' || st.type === 'shapeStart' ? 'Got it, next' : st.type === 'finish' ? 'Finished' : 'Done, next';
      root.appendChild(h('div', { class: 'card now' }, h('div', { class: 'muted small', text: 'Step ' + (idx + 1) + ' of ' + steps.length }),
        h('div', { class: 'do', text: st.text }), after ? h('p', { class: 'muted', text: after }) : null,
        btn(label, function () { setIdx(idx + 1); }, 'primary big')));
      root.appendChild(h('div', { class: 'row' },
        btn('Back one step', function () { setIdx(idx - 1); }, null, { disabled: idx === 0 }),
        btn(wantWake ? 'Screen stays on' : 'Keep the screen on', function () {
          wantWake = !wantWake;
          if (wantWake) askWake(); else if (wake) { wake.release(); wake = null; }
          A.rerender();
        }, null, { 'aria-pressed': String(wantWake) })));
      root.appendChild(h('div', { class: 'bar', role: 'img', 'aria-label': 'Progress' }, h('i', { style: 'width:' + Math.round(idx / steps.length * 100) + '%' })));
      var next = steps.slice(idx + 1, idx + 5);
      if (next.length) root.appendChild(h('div', { class: 'card soft' }, h('h3', { text: 'Coming up' }), stepList(next, -1)));
    }
    var all = h('details', { class: 'card' }, h('summary', { style: 'font-weight:700;cursor:pointer', text: 'All ' + steps.length + ' steps (tap one to jump there)' }), stepList(steps, idx, function (i) { setIdx(i); }));
    root.appendChild(all);
  }
})();
