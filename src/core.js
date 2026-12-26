/* KnitiFi core: knitting maths and punchcard logic. No DOM in this file.
   Works in the browser (window.KF) and in Node (module.exports) for tests. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.KF = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var BED_NEEDLES = 200;      // Brother KH-881: 200 needles, L100..L1, R1..R100
  var CARD_COLS = 24;         // 24-stitch punchcard
  var CARD_ROWS = 60;         // pattern rows on a standard blank card

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }
  function ord(n) {
    var s = ['th', 'st', 'nd', 'rd'], v = n % 100;
    return n + (s[(v - 20) % 10] || s[v] || s[0]);
  }
  function plural(n, word) { return n + ' ' + word + (n === 1 ? '' : (word === 'stitch' ? 'es' : 's')); }

  /* ---------- Gauge ---------- */

  // Brother swatch method: count stitches and rows, measure in mm.
  function gaugeFromMeasure(stitches, rows, widthMm, heightMm) {
    return {
      sts10: Math.round((stitches / widthMm) * 1000) / 10,
      rows10: Math.round((rows / heightMm) * 1000) / 10
    };
  }
  function stitchesFor(cm, sts10) { return Math.round(cm * sts10 / 10); }
  function rowsFor(cm, rows10) { return Math.round(cm * rows10 / 10); }
  function widthOf(stitches, sts10) { return stitches * 10 / sts10; }
  function lengthOf(rows, rows10) { return rows * 10 / rows10; }

  // Needles to bring out for N stitches centred on the bed. There is no needle 0.
  function needleRange(n) {
    if (n <= 0) return '';
    var l = Math.ceil(n / 2), r = Math.floor(n / 2);
    return r === 0 ? 'L1' : 'L' + l + ' to R' + r;
  }

  // Convert a number from a pattern written for another gauge.
  function convertCount(count, patternPer10, minePer10) {
    return Math.round(count * minePer10 / patternPer10);
  }

  // Grams of yarn in one stitch, from a weighed swatch.
  function gramsPerStitch(sw) {
    if (!sw || !sw.weightG || !sw.wSts || !sw.wRows) return null;
    return sw.weightG / (sw.wSts * sw.wRows);
  }

  /* ---------- Shaping ---------- */

  // Spread `events` shapings over `rows` rows. Each event happens at the end of
  // its interval, so the last one lands on the last row.
  function distribute(events, rows) {
    if (events <= 0 || rows <= 0) return [];
    if (events > rows) events = rows;
    var base = Math.floor(rows / events), extra = rows - base * events;
    var groups = [];
    if (events - extra > 0) groups.push({ every: base, times: events - extra });
    if (extra > 0) groups.push({ every: base + 1, times: extra });
    return groups;
  }

  /* Plan a change from `from` to `to` stitches over `rows` rows.
     edges: 'both' | 'left' | 'right'. straightEnd: rows left plain after the
     last shaping. Returns events with a 1-based row offset. */
  function shapePlan(o) {
    var from = o.from, to = o.to, edges = o.edges || 'both';
    var rows = Math.max(0, Math.round(o.rows || 0));
    var straightEnd = Math.max(0, Math.min(rows - 1, Math.round(o.straightEnd || 0)));
    var avail = rows - straightEnd;
    var total = Math.abs(to - from), dir = to > from ? 1 : -1;
    var out = { events: [], groups: [], summary: '', warnings: [], dir: dir, total: total, rows: rows };
    if (total === 0) { out.summary = 'No shaping needed'; return out; }
    if (avail <= 0) { out.warnings.push('There are no rows to shape over.'); return out; }

    var both = edges === 'both';
    var units = both ? Math.floor(total / 2) : total;   // one unit = 1 stitch per shaped edge
    var odd = both ? total % 2 : 0;
    if (both && units === 0) { both = false; edges = 'right'; units = 1; odd = 0; }

    var per = Math.ceil(units / avail);                 // stitches per edge per event
    var count = Math.ceil(units / per);
    var groups = distribute(count, avail);
    var row = 0, left = units, i, g, t;
    for (g = 0; g < groups.length; g++) {
      groups[g].amount = per;
      for (t = 0; t < groups[g].times; t++) {
        row += groups[g].every;
        var amt = Math.min(per, left); left -= amt;
        var ev = { row: row, left: 0, right: 0 };
        if (both || edges === 'left') ev.left = amt * dir;
        if (both || edges === 'right') ev.right = amt * dir;
        out.events.push(ev);
      }
    }
    if (odd && out.events.length) {
      out.events[out.events.length - 1].right += dir;
      out.warnings.push('The change is an odd number of stitches, so the last shaping has one extra stitch on the right.');
    }
    if (per > 1) out.warnings.push('This is steep: more than one stitch per edge each time.');
    out.groups = groups;

    var verb = dir > 0 ? 'Increase' : 'Decrease';
    var where = both ? 'at each end' : 'at the ' + edges + ' edge';
    var parts = groups.map(function (gr) {
      return (gr.every === 1 ? 'every row' : 'every ' + ord(gr.every) + ' row') + ' ' +
        gr.times + (gr.times === 1 ? ' time' : ' times');
    });
    out.summary = verb + ' ' + plural(per, 'stitch') + ' ' + where + ' ' + parts.join(', then ') +
      (straightEnd ? ', then knit ' + plural(straightEnd, 'row') + ' straight' : '') + '.';
    return out;
  }

  function eventText(ev) {
    var l = ev.left, r = ev.right, dir = (l || r) > 0 ? 1 : -1;
    var verb = dir > 0 ? 'Increase' : 'Decrease';
    l = Math.abs(l); r = Math.abs(r);
    if (l && r && l === r) return verb + ' ' + plural(l, 'stitch') + ' at each end';
    if (l && r) return verb + ' ' + l + ' at the left and ' + r + ' at the right';
    if (l) return verb + ' ' + plural(l, 'stitch') + ' at the left edge';
    return verb + ' ' + plural(r, 'stitch') + ' at the right edge';
  }

  /* ---------- Pieces: sections -> row-by-row guide ---------- */

  function resolveRows(len, sw) {
    if (!len) return 0;
    var v = Number(len.value) || 0;
    return Math.max(0, len.by === 'cm' ? rowsFor(v, sw.rows10) : Math.round(v));
  }
  function resolveSts(w, sw) {
    if (!w) return 0;
    var v = Number(w.value) || 0;
    return Math.max(0, w.by === 'cm' ? stitchesFor(v, sw.sts10) : Math.round(v));
  }

  /* Section types:
     castOn  { width:{by,value} }
     knit    { len:{by,value} }
     shape   { to:{by,value}, len:{by,value}, edges, straightEnd }
     bindOff { each, edges }
     note    { text }
     finish  { text? }
     `row` in a step is the row counter reading at which to do it. */
  function compile(piece, sw) {
    var rc = 0, sts = 0, steps = [], spans = [], perRow = [], warnings = [], maxSts = 0;
    var secs = (piece && piece.sections) || [];
    function see() { if (sts > maxSts) maxSts = sts; }
    secs.forEach(function (sec, idx) {
      var n, k;
      if (sec.type === 'castOn') {
        sts = resolveSts(sec.width, sw); see();
        steps.push({ row: rc, type: 'castOn', sec: idx, sts: sts,
          text: 'Cast on ' + plural(sts, 'stitch') + ' (needles ' + needleRange(sts) + ')' });
      } else if (sec.type === 'knit') {
        n = resolveRows(sec.len, sw);
        if (n > 0) {
          steps.push({ row: rc, type: 'knit', sec: idx, sts: sts,
            text: 'Knit ' + plural(n, 'row') + ' straight, to row ' + (rc + n) });
          spans.push({ from: rc, to: rc + n, sec: idx, label: 'Knitting straight' });
          for (k = 0; k < n; k++) perRow.push(sts);
          rc += n;
        }
      } else if (sec.type === 'shape') {
        n = resolveRows(sec.len, sw);
        var to = resolveSts(sec.to, sw);
        var plan = shapePlan({ from: sts, to: to, rows: n, edges: sec.edges, straightEnd: sec.straightEnd });
        plan.warnings.forEach(function (w) { warnings.push(w); });
        if (n > 0) {
          steps.push({ row: rc, type: 'shapeStart', sec: idx, sts: sts,
            text: 'Shaping from ' + sts + ' to ' + to + ' stitches by row ' + (rc + n) + '. ' + plan.summary });
          spans.push({ from: rc, to: rc + n, sec: idx, label: (to >= sts ? 'Increasing' : 'Decreasing') + ' to ' + to + ' stitches' });
          var byRow = {};
          plan.events.forEach(function (e) { byRow[e.row] = e; });
          for (k = 1; k <= n; k++) {
            perRow.push(sts);
            if (byRow[k]) {
              sts += byRow[k].left + byRow[k].right; see();
              steps.push({ row: rc + k, type: 'shape', sec: idx, sts: sts, text: eventText(byRow[k]) });
            }
          }
          rc += n;
        } else if (to !== sts) {
          warnings.push('A shaping section has no rows, so it was skipped.');
        }
      } else if (sec.type === 'bindOff') {
        var each = Math.max(0, Math.round(sec.each || 0));
        var sides = sec.edges === 'both' || !sec.edges ? 2 : 1;
        sts -= each * sides;
        steps.push({ row: rc, type: 'bindOff', sec: idx, sts: sts,
          text: sides === 2
            ? 'Cast off ' + plural(each, 'stitch') + ' at each edge (carriage side now, the other side after the next row)'
            : 'Cast off ' + plural(each, 'stitch') + ' at the ' + sec.edges + ' edge' });
      } else if (sec.type === 'note') {
        if (sec.text) steps.push({ row: rc, type: 'note', sec: idx, sts: sts, text: sec.text });
      } else if (sec.type === 'finish') {
        steps.push({ row: rc, type: 'finish', sec: idx, sts: sts,
          text: sec.text || 'Cast off the remaining ' + plural(sts, 'stitch') });
      }
      if (sts < 0) { warnings.push('The stitch count drops below zero. Check the sections.'); sts = 0; }
    });
    if (maxSts > BED_NEEDLES) warnings.push('This piece needs ' + maxSts + ' stitches, more than the ' + BED_NEEDLES + ' needles on the bed.');
    var stitchTotal = perRow.reduce(function (a, b) { return a + b; }, 0);
    var gps = gramsPerStitch(sw);
    return {
      rows: rc, steps: steps, spans: spans, perRow: perRow, warnings: warnings,
      maxSts: maxSts, endSts: sts, stitchTotal: stitchTotal,
      grams: gps ? Math.round(stitchTotal * gps) : null
    };
  }

  // Stitches on the needles once the counter reads `rc`.
  function stitchesAt(compiled, rc) {
    var s = 0;
    for (var i = 0; i < compiled.steps.length; i++) {
      if (compiled.steps[i].row > rc) break;
      s = compiled.steps[i].sts;
    }
    return s;
  }

  // Which side the carriage is on after `rc` rows.
  function carriageSide(rc, startSide) {
    var other = startSide === 'L' ? 'R' : 'L';
    return rc % 2 === 0 ? startSide : other;
  }

  /* ---------- Piece templates ---------- */

  var TEMPLATES = {
    rectangle: {
      name: 'Rectangle', hint: 'Scarf, blanket square, swatch or any straight panel.',
      fields: [
        { key: 'width', label: 'Width', def: 40 },
        { key: 'length', label: 'Length', def: 50 }
      ],
      build: function (v) {
        return [
          { type: 'castOn', width: { by: 'cm', value: v.width } },
          { type: 'knit', len: { by: 'cm', value: v.length } },
          { type: 'finish' }
        ];
      }
    },
    sleeve: {
      name: 'Sleeve or tapered piece', hint: 'Starts narrow and widens evenly, or the other way round.',
      fields: [
        { key: 'start', label: 'Width at cast on', def: 22 },
        { key: 'end', label: 'Width at the top', def: 34 },
        { key: 'length', label: 'Length', def: 40 }
      ],
      build: function (v) {
        return [
          { type: 'castOn', width: { by: 'cm', value: v.start } },
          { type: 'shape', to: { by: 'cm', value: v.end }, len: { by: 'cm', value: v.length }, edges: 'both', straightEnd: 0 },
          { type: 'finish' }
        ];
      }
    },
    body: {
      name: 'Jumper body panel', hint: 'Drop-shoulder back or front, with a marker where the armhole starts.',
      fields: [
        { key: 'width', label: 'Panel width (half the chest)', def: 52 },
        { key: 'length', label: 'Total length', def: 58 },
        { key: 'armhole', label: 'Armhole depth', def: 22 }
      ],
      build: function (v) {
        var lower = Math.max(0, v.length - v.armhole);
        return [
          { type: 'castOn', width: { by: 'cm', value: v.width } },
          { type: 'knit', len: { by: 'cm', value: lower } },
          { type: 'note', text: 'Hang a marker on each edge stitch. The armhole starts here.' },
          { type: 'knit', len: { by: 'cm', value: v.armhole } },
          { type: 'finish' }
        ];
      }
    },
    blank: {
      name: 'Start from scratch', hint: 'Add your own sections, or type in a published pattern.',
      fields: [],
      build: function () {
        return [
          { type: 'castOn', width: { by: 'sts', value: 60 } },
          { type: 'knit', len: { by: 'rows', value: 40 } },
          { type: 'finish' }
        ];
      }
    }
  };

  /* ---------- Punchcards ---------- */
  // A pattern is an array of 24-character strings of '0' and '1', top row first.
  // The bottom row is the first one the machine knits.

  function blankRows(n) {
    var r = [], z = new Array(CARD_COLS + 1).join('0');
    for (var i = 0; i < n; i++) r.push(z);
    return r;
  }
  function setCell(rows, r, c, v) {
    if (r < 0 || r >= rows.length || c < 0 || c >= CARD_COLS) return rows;
    var s = rows[r];
    if (s[c] === String(v)) return rows;
    var out = rows.slice();
    out[r] = s.slice(0, c) + v + s.slice(c + 1);
    return out;
  }
  function invert(rows) {
    return rows.map(function (s) { return s.replace(/[01]/g, function (ch) { return ch === '1' ? '0' : '1'; }); });
  }
  function flipH(rows) { return rows.map(function (s) { return s.split('').reverse().join(''); }); }
  function flipV(rows) { return rows.slice().reverse(); }
  function shift(rows, dx, dy) {
    var n = rows.length, out = [];
    for (var r = 0; r < n; r++) {
      var s = rows[((r - dy) % n + n) % n], k = ((dx % CARD_COLS) + CARD_COLS) % CARD_COLS;
      out.push(k ? s.slice(CARD_COLS - k) + s.slice(0, CARD_COLS - k) : s);
    }
    return out;
  }
  function resizeRows(rows, n) {
    if (n <= rows.length) return rows.slice(rows.length - n);       // keep the bottom (first knitted) rows
    return blankRows(n - rows.length).concat(rows);
  }
  // Fill a card by repeating a small motif (array of strings using '#' or '1' for holes).
  function tileMotif(motif, nRows) {
    var h = motif.length, w = motif[0].length, out = [];
    for (var r = 0; r < nRows; r++) {
      var src = motif[r % h], s = '';
      for (var c = 0; c < CARD_COLS; c++) { var ch = src[c % w]; s += (ch === '#' || ch === '1') ? '1' : '0'; }
      out.push(s);
    }
    return out;
  }
  // Turn brightness values (0..255, row-major, w must be 24) into a pattern. Dark = hole.
  function fromLuma(luma, h, threshold, inv) {
    var out = [];
    for (var r = 0; r < h; r++) {
      var s = '';
      for (var c = 0; c < CARD_COLS; c++) {
        var dark = luma[r * CARD_COLS + c] < threshold;
        s += (dark !== !!inv) ? '1' : '0';
      }
      out.push(s);
    }
    return out;
  }

  /* Float check for two-colour (fair isle) knitting. The 24 stitches repeat
     across the bed, so runs wrap round the edges of the card. */
  function floats(rows, max) {
    var long = [], plain = [], longest = 0;
    rows.forEach(function (s, r) {
      if (s.indexOf('1') < 0 || s.indexOf('0') < 0) { plain.push(r); return; }
      var start = 0;
      while (s[start] === s[(start + CARD_COLS - 1) % CARD_COLS]) start++;
      var i = 0;
      while (i < CARD_COLS) {
        var v = s[(start + i) % CARD_COLS], len = 0;
        while (i + len < CARD_COLS && s[(start + i + len) % CARD_COLS] === v) len++;
        if (len > longest) longest = len;
        if (len > max) long.push({ row: r, start: (start + i) % CARD_COLS, len: len, v: v });
        i += len;
      }
    });
    var rowsHit = {};
    long.forEach(function (f) { rowsHit[f.row] = true; });
    return { long: long, plain: plain, longest: longest, rowCount: Object.keys(rowsHit).length };
  }

  // Split a long design into cards. Card 1 holds the first rows knitted (the bottom).
  function cardsFor(rows, perCard) {
    perCard = perCard || CARD_ROWS;
    var out = [];
    for (var end = rows.length; end > 0; end -= perCard) out.push(rows.slice(Math.max(0, end - perCard), end));
    return out;
  }
  // Repeat a short design up the card so the card is long enough to join into a loop.
  function fillCard(rows, perCard) {
    perCard = perCard || CARD_ROWS;
    var n = Math.floor(perCard / rows.length), out = [];
    if (n < 2) return rows;
    for (var i = 0; i < n; i++) out = out.concat(rows);
    return out;
  }

  var DEFAULT_GEOM = {
    cardWidth: 142,     // mm, full width of a 24-stitch card
    cardLength: 320,    // mm, full length of a 60-row blank
    pitchX: 4.5,        // mm between hole centres across
    pitchY: 5,          // mm between hole centres down
    holeD: 3.5,         // mm pattern hole diameter
    firstColX: 19.25,   // mm from the left edge to the centre of the first column
    topMargin: 12.5,    // mm from the top edge to the centre of the first pattern row
    sprocketD: 3,       // mm feed hole diameter (whole-card mode only)
    sprocketX: 6.5,     // mm from each side edge to the feed hole centres
    overlapRows: 2,     // extra feed-hole rows at each end for joining clips
    anchorGap: 6        // mm between the corner mark and the card corner
  };

  function circlePath(cx, cy, r) {
    function f(n) { return (Math.round(n * 1000) / 1000).toString(); }
    return 'M' + f(cx - r) + ',' + f(cy) + 'a' + f(r) + ',' + f(r) + ' 0 1,0 ' + f(2 * r) + ',0a' + f(r) + ',' + f(r) + ' 0 1,0 ' + f(-2 * r) + ',0Z';
  }
  function rectPath(x, y, w, h) {
    return 'M' + x + ',' + y + 'h' + w + 'v' + h + 'h' + (-w) + 'Z';
  }

  /* Build a cut file for one card.
     mode 'holes': pattern holes only, to cut into a ready-made blank card.
     mode 'whole': card outline, feed holes and pattern holes, to cut from plain sheet.
     mode 'jig'  : card outline only, cut once from paper to show where the card sits.
     Every file has the same small corner mark at its top left. Design Space puts
     a file's top-left corner at the same place on the mat each time, so the mark
     keeps the jig and the holes lined up. Everything is one path so it stays
     one layer. */
  function cardSVG(rows, geom, opts) {
    var g = {}, k;
    for (k in DEFAULT_GEOM) g[k] = (geom && geom[k] != null && !isNaN(Number(geom[k]))) ? Number(geom[k]) : DEFAULT_GEOM[k];
    opts = opts || {};
    var mode = opts.mode || 'holes';
    var src = opts.mirror ? flipH(rows) : rows;
    var ox = g.anchorGap, oy = g.anchorGap;
    var d = [circlePath(1, 1, 1)], holes = 0;
    var cardH = mode === 'whole' ? 2 * g.topMargin + (src.length - 1) * g.pitchY : g.cardLength;
    var maxX = 2, maxY = 2;

    if (mode === 'jig' || mode === 'whole') {
      d.push(rectPath(ox, oy, g.cardWidth, cardH));
      maxX = ox + g.cardWidth; maxY = oy + cardH;
    }
    if (mode === 'whole') {
      for (var i = -g.overlapRows; i < src.length + g.overlapRows; i++) {
        var sy = oy + g.topMargin + i * g.pitchY;
        if (sy - g.sprocketD / 2 < oy + 0.8 || sy + g.sprocketD / 2 > oy + cardH - 0.8) continue;
        d.push(circlePath(ox + g.sprocketX, sy, g.sprocketD / 2));
        d.push(circlePath(ox + g.cardWidth - g.sprocketX, sy, g.sprocketD / 2));
      }
    }
    if (mode !== 'jig') {
      for (var r = 0; r < src.length; r++) {
        for (var c = 0; c < CARD_COLS; c++) {
          if (src[r][c] !== '1') continue;
          var cx = ox + g.firstColX + c * g.pitchX, cy = oy + g.topMargin + r * g.pitchY;
          d.push(circlePath(cx, cy, g.holeD / 2)); holes++;
          if (cx + g.holeD / 2 > maxX) maxX = cx + g.holeD / 2;
          if (cy + g.holeD / 2 > maxY) maxY = cy + g.holeD / 2;
        }
      }
    }
    var W = Math.round(maxX * 100) / 100, H = Math.round(maxY * 100) / 100;
    var svg = '<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + 'mm" height="' + H + 'mm" viewBox="0 0 ' + W + ' ' + H + '">\n' +
      '<title>' + String(opts.title || 'KnitiFi punchcard').replace(/[<>&]/g, '') + '</title>\n' +
      '<path fill="#000000" fill-rule="evenodd" d="' + d.join('') + '"/>\n</svg>\n';
    return { svg: svg, widthMm: W, heightMm: H, holes: holes };
  }

  var STARTERS = [
    { name: 'Card 1: every other needle', motif: ['#.', '.#'] },
    { name: 'Birdseye', motif: ['#...', '..#.'] },
    { name: 'Small diamonds', motif: ['..#...', '.#.#..', '#...#.', '.#.#..'] },
    { name: 'Zigzag', motif: ['#.....', '.#...#', '..#.#.', '...#..'] },
    { name: 'Little hearts', motif: ['.#.#..', '#####.', '#####.', '.###..', '..#...', '.....#'] },
    { name: 'Lattice', motif: ['#...#...', '.#.#.#.#', '..#...#.', '.#.#.#.#'] }
  ];

  return {
    BED_NEEDLES: BED_NEEDLES, CARD_COLS: CARD_COLS, CARD_ROWS: CARD_ROWS,
    uid: uid, ord: ord, plural: plural,
    gaugeFromMeasure: gaugeFromMeasure, stitchesFor: stitchesFor, rowsFor: rowsFor,
    widthOf: widthOf, lengthOf: lengthOf, needleRange: needleRange, convertCount: convertCount,
    gramsPerStitch: gramsPerStitch,
    distribute: distribute, shapePlan: shapePlan, eventText: eventText,
    compile: compile, stitchesAt: stitchesAt, carriageSide: carriageSide, TEMPLATES: TEMPLATES,
    blankRows: blankRows, setCell: setCell, invert: invert, flipH: flipH, flipV: flipV, shift: shift,
    resizeRows: resizeRows, tileMotif: tileMotif, fromLuma: fromLuma, floats: floats,
    cardsFor: cardsFor, fillCard: fillCard, DEFAULT_GEOM: DEFAULT_GEOM, cardSVG: cardSVG, STARTERS: STARTERS
  };
});
