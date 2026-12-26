// Run with: node test/core.test.js
const assert = require('assert');
const KF = require('../src/core.js');
let n = 0;
function t(name, fn) { fn(); n++; console.log('ok  ' + name); }

t('gauge from a 40 x 60 swatch', () => {
  const g = KF.gaugeFromMeasure(40, 60, 133, 143);
  assert.strictEqual(g.sts10, 30.1);
  assert.strictEqual(g.rows10, 42);
});
t('stitches and rows for a size', () => {
  assert.strictEqual(KF.stitchesFor(22, 30), 66);
  assert.strictEqual(KF.stitchesFor(34, 30), 102);
  assert.strictEqual(KF.rowsFor(40, 42), 168);
});
t('needle range has no needle 0', () => {
  assert.strictEqual(KF.needleRange(66), 'L33 to R33');
  assert.strictEqual(KF.needleRange(67), 'L34 to R33');
  assert.strictEqual(KF.needleRange(200), 'L100 to R100');
});
t('convert a pattern count to my gauge', () => {
  assert.strictEqual(KF.convertCount(120, 28, 30), 129);
  assert.strictEqual(KF.convertCount(100, 30, 30), 100);
});
t('sleeve: 66 to 102 stitches over 168 rows', () => {
  const p = KF.shapePlan({ from: 66, to: 102, rows: 168, edges: 'both' });
  assert.deepStrictEqual(p.groups.map(g => [g.every, g.times]), [[9, 12], [10, 6]]);
  assert.strictEqual(p.events.length, 18);
  assert.strictEqual(p.events[0].row, 9);
  assert.strictEqual(p.events[17].row, 168);
  const sum = p.events.reduce((a, e) => a + e.left + e.right, 0);
  assert.strictEqual(sum, 36);
  assert.ok(/every 9th row 12 times, then every 10th row 6 times/.test(p.summary));
});
t('decrease 12 at one edge over 60 rows is every 5th row', () => {
  const p = KF.shapePlan({ from: 80, to: 68, rows: 60, edges: 'left' });
  assert.deepStrictEqual(p.groups.map(g => [g.every, g.times]), [[5, 12]]);
  assert.ok(p.events.every(e => e.left === -1 && e.right === 0));
});
t('straight rows at the end are kept plain', () => {
  const p = KF.shapePlan({ from: 60, to: 80, rows: 50, edges: 'both', straightEnd: 10 });
  assert.strictEqual(p.events[p.events.length - 1].row, 40);
});
t('odd change puts the spare stitch on the last event', () => {
  const p = KF.shapePlan({ from: 60, to: 67, rows: 30, edges: 'both' });
  const sum = p.events.reduce((a, e) => a + e.left + e.right, 0);
  assert.strictEqual(sum, 7);
  assert.strictEqual(p.warnings.length, 1);
});
t('more shapings than rows doubles up', () => {
  const p = KF.shapePlan({ from: 100, to: 60, rows: 8, edges: 'both' });
  const sum = p.events.reduce((a, e) => a + e.left + e.right, 0);
  assert.strictEqual(sum, -40);
  assert.ok(p.events.every(e => e.row >= 1 && e.row <= 8));
});
t('any shaping always lands exactly on the target', () => {
  for (let from = 10; from < 60; from += 7) for (let to = 4; to < 90; to += 5) for (let rows = 1; rows < 70; rows += 9) {
    ['both', 'left', 'right'].forEach(edges => {
      const p = KF.shapePlan({ from, to, rows, edges });
      const sum = p.events.reduce((a, e) => a + e.left + e.right, 0);
      assert.strictEqual(from + sum, to, `${from}->${to} over ${rows} ${edges}`);
      let last = 0;
      p.events.forEach(e => { assert.ok(e.row > last && e.row <= rows); last = e.row; });
    });
  }
});
const sw = { sts10: 30, rows10: 42, weightG: 6, wSts: 40, wRows: 60 };
t('compile a sleeve into a row-by-row guide', () => {
  const piece = { sections: KF.TEMPLATES.sleeve.build({ start: 22, end: 34, length: 40 }) };
  const c = KF.compile(piece, sw);
  assert.strictEqual(c.rows, 168);
  assert.strictEqual(c.endSts, 102);
  assert.strictEqual(c.steps[0].text, 'Cast on 66 stitches (needles L33 to R33)');
  assert.strictEqual(c.steps.filter(s => s.type === 'shape').length, 18);
  assert.strictEqual(KF.stitchesAt(c, 0), 66);
  assert.strictEqual(KF.stitchesAt(c, 8), 66);
  assert.strictEqual(KF.stitchesAt(c, 9), 68);
  assert.strictEqual(KF.stitchesAt(c, 168), 102);
  assert.strictEqual(c.perRow.length, 168);
  assert.strictEqual(c.perRow[8], 66);
  assert.strictEqual(c.perRow[9], 68);
});
t('yarn estimate from a weighed swatch', () => {
  const piece = { sections: KF.TEMPLATES.rectangle.build({ width: 40, length: 50 }) };
  const c = KF.compile(piece, sw);
  assert.strictEqual(c.rows, 210);
  assert.strictEqual(c.stitchTotal, 120 * 210);
  assert.strictEqual(c.grams, Math.round(120 * 210 * 6 / 2400));
});
t('too wide for the bed gives a warning', () => {
  const c = KF.compile({ sections: [{ type: 'castOn', width: { by: 'sts', value: 220 } }] }, sw);
  assert.ok(c.warnings.some(w => /200 needles/.test(w)));
});
t('carriage side alternates', () => {
  assert.strictEqual(KF.carriageSide(0, 'R'), 'R');
  assert.strictEqual(KF.carriageSide(1, 'R'), 'L');
  assert.strictEqual(KF.carriageSide(2, 'R'), 'R');
});
t('punchcard edits', () => {
  let rows = KF.blankRows(4);
  rows = KF.setCell(rows, 0, 0, 1);
  assert.strictEqual(rows[0][0], '1');
  assert.strictEqual(KF.flipH(rows)[0][23], '1');
  assert.strictEqual(KF.flipV(rows)[3][0], '1');
  assert.strictEqual(KF.shift(rows, 1, 0)[0][1], '1');
  assert.strictEqual(KF.shift(rows, -1, 0)[0][23], '1');
  assert.strictEqual(KF.shift(rows, 0, 1)[1][0], '1');
  assert.strictEqual(KF.invert(rows)[0], '0' + '1'.repeat(23));
  assert.strictEqual(KF.resizeRows(rows, 6).length, 6);
  assert.strictEqual(KF.resizeRows(rows, 6)[2][0], '1');
});
t('floats wrap round the card edge', () => {
  const row = '111' + '0'.repeat(18) + '111';   // 6 ones wrapping, 18 zeros
  const f = KF.floats([row], 5);
  assert.strictEqual(f.long.length, 2);
  assert.strictEqual(f.longest, 18);
  const ok = KF.floats(KF.tileMotif(['#...', '..#.'], 8), 5);
  assert.strictEqual(ok.long.length, 0);
  assert.strictEqual(KF.floats(KF.blankRows(3), 5).plain.length, 3);
});
t('starter patterns all pass the float check', () => {
  KF.STARTERS.forEach(s => {
    const rows = KF.tileMotif(s.motif, s.motif.length * 2);
    assert.strictEqual(rows[0].length, 24);
    assert.strictEqual(KF.floats(rows, 5).long.length, 0, s.name);
    assert.strictEqual(24 % s.motif[0].length, 0, s.name + ' tiles evenly');
  });
});
t('long designs split into cards from the bottom', () => {
  const rows = KF.blankRows(130).map((s, i) => i === 129 ? '1' + s.slice(1) : s);
  const cards = KF.cardsFor(rows, 60);
  assert.deepStrictEqual(cards.map(c => c.length), [60, 60, 10]);
  assert.strictEqual(cards[0][59][0], '1');
  assert.strictEqual(KF.fillCard(KF.blankRows(12), 60).length, 60);
  assert.strictEqual(KF.fillCard(KF.blankRows(40), 60).length, 40);
});
t('cut file geometry', () => {
  const rows = KF.tileMotif(['#.', '.#'], 60);
  const out = KF.cardSVG(rows, null, { mode: 'holes' });
  assert.strictEqual(out.holes, 720);
  // right-most hole is column 22 on odd rows / 23 on even rows
  assert.strictEqual(out.widthMm, 6 + 19.25 + 23 * 4.5 + 1.75);
  assert.strictEqual(out.heightMm, 6 + 12.5 + 59 * 5 + 1.75);
  assert.ok(out.svg.includes('width="' + out.widthMm + 'mm"'));
  const jig = KF.cardSVG(rows, null, { mode: 'jig' });
  assert.strictEqual(jig.holes, 0);
  assert.strictEqual(jig.widthMm, 148);
  assert.strictEqual(jig.heightMm, 326);
  const whole = KF.cardSVG(rows, null, { mode: 'whole' });
  assert.strictEqual(whole.heightMm, 6 + 25 + 59 * 5);
  const one = KF.cardSVG(['1' + '0'.repeat(23)], null, { mode: 'holes', mirror: true });
  assert.strictEqual(one.widthMm, 6 + 19.25 + 23 * 4.5 + 1.75);
  const custom = KF.cardSVG(['1' + '0'.repeat(23)], { firstColX: 20, holeD: 3 }, { mode: 'holes' });
  assert.strictEqual(custom.widthMm, 6 + 20 + 1.5);
});
console.log('\n' + n + ' tests passed');
