import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sizePrompt, lineScale, hopLabels } from '../src/ui/numberline-view.js';

for (const [dir, sign] of [[1, '+'], [-1, '−']]) {
  test(`the size prompt for dir ${dir} joins ${sign} to "hop" with a no-break space`, () => {
    const text = sizePrompt(dir);
    assert.equal(text, `How big is your ${sign} hop?`);
    assert.doesNotMatch(text, /[+−][^\S ]hop/);
    assert.match(text, /[+−] hop\?$/);
  });

  test(`the size prompt for dir ${dir} reads the same words with its one no-break space`, () => {
    const text = sizePrompt(dir);
    assert.equal(text.split(' ').length, 2);
    assert.equal(text.replace(' ', ' '), `How big is your ${sign} hop?`);
  });
}

const BASE = 170;
const x = lineScale([703, 266]);

const arcHeight = ({ from, to }) => Math.min(110, 24 + Math.abs(x(to) - x(from)) * 0.6);
const naturalY = (arc) => BASE - arcHeight(arc) - 12;
const todaysSpot = (arc) => ({ x: (x(arc.from) + x(arc.to)) / 2, y: naturalY(arc) });
const boxAt = (text, { x: mid, y }) => {
  const half = (text.length * 0.7 * 32) / 2;
  return { left: mid - half, right: mid + half, top: y - 24, bottom: y };
};
const overlaps = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

// Each hop starts where the one before landed.
function run(start, ...hops) {
  const arcs = [];
  let at = start;
  for (const [to, text] of hops) {
    arcs.push({ from: at, to, text });
    at = to;
  }
  return arcs;
}

function assertNoOverlaps(boxes) {
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      assert.ok(!overlaps(boxes[i], boxes[j]), `labels ${i} and ${j} overlap: ${JSON.stringify([boxes[i], boxes[j]])}`);
    }
  }
}

function assertOverOwnArcs(arcs, boxes) {
  arcs.forEach((arc, i) => {
    const box = boxes[i];
    assert.ok(box.left >= 0 && box.right <= 1000 && box.top >= 0 && box.bottom <= 240, `label ${i} leaves the drawing`);
    assert.ok(box.left < Math.max(x(arc.from), x(arc.to)) && box.right > Math.min(x(arc.from), x(arc.to)), `label ${i} is off its arc`);
    assert.ok(box.bottom <= naturalY(arc) + 1e-9, `label ${i} sits below its arc's natural baseline`);
    assert.equal(box.bottom, box.y);
    assert.equal(box.left + box.right, 2 * box.x);
  });
}

// Samples each other hop's curve, the quadratic from (x(from), BASE) through (mid, BASE - 2h) to (x(to), BASE).
function assertMovedLabelsClearOfArcs(arcs, boxes) {
  arcs.forEach((own, i) => {
    const spot = todaysSpot(own);
    if (boxes[i].x === spot.x && boxes[i].y === spot.y) return;
    arcs.forEach((arc, j) => {
      if (j === i) return;
      const x1 = x(arc.from);
      const x2 = x(arc.to);
      const cy = BASE - 2 * arcHeight(arc);
      for (let k = 0; k <= 400; k++) {
        const t = k / 400;
        const px = (1 - t) ** 2 * x1 + 2 * (1 - t) * t * ((x1 + x2) / 2) + t ** 2 * x2;
        const py = (1 - t) ** 2 * BASE + 2 * (1 - t) * t * cy + t ** 2 * BASE;
        const box = boxes[i];
        assert.ok(!(px > box.left && px < box.right && py > box.top && py < box.bottom), `hop ${j}'s arc crosses moved label ${i}`);
      }
    });
  });
}

test('the line scale pads the range by 8% on each side of the 1000-unit drawing', () => {
  const span = 703 - 266;
  const pad = span * 0.08;
  for (const v of [266, 500, 703]) assert.equal(x(v), ((v - 266 + pad) / (span + 2 * pad)) * 1000);
  assert.ok(Math.abs(x(266) - 80 / 1.16) < 1e-9);
  assert.ok(Math.abs(x(703) - 1080 / 1.16) < 1e-9);
  assert.equal(lineScale([266, 703, 500])(500), x(500));
});

test('on 703 − 437 a hop of 9 then a hop of 1 no longer draw their labels on top of each other', () => {
  const arcs = run(703, [694, '−9'], [693, '−1']);
  assert.ok(overlaps(boxAt('−9', todaysSpot(arcs[0])), boxAt('−1', todaysSpot(arcs[1]))), 'today\'s spots should collide');
  const boxes = hopLabels(arcs, x);
  assertNoOverlaps(boxes);
  assert.deepEqual({ x: boxes[0].x, y: boxes[0].y }, todaysSpot(arcs[0]));
  assertOverOwnArcs(arcs, boxes);
  assertMovedLabelsClearOfArcs(arcs, boxes);
});

for (const hops of [
  [[702, '−1'], [693, '−9']],
  [[693, '−10'], [692, '−1']],
  [[702, '−1'], [692, '−10']],
]) {
  test(`on 703 − 437 the labels of ${hops.map(([, text]) => text).join(' then ')} do not overlap`, () => {
    const arcs = run(703, ...hops);
    const boxes = hopLabels(arcs, x);
    assertNoOverlaps(boxes);
    assertOverOwnArcs(arcs, boxes);
    assertMovedLabelsClearOfArcs(arcs, boxes);
  });
}

test('an entered hop\'s label clears the finished ones and stays put when the hop lands', () => {
  const finished = { from: 703, to: 694, text: '−9' };
  const entered = { from: 694, to: 693, text: '−1' };
  const pending = hopLabels([finished, entered], x);
  assertNoOverlaps(pending);
  assertOverOwnArcs([finished, entered], pending);
  const landed = hopLabels([finished, { ...entered }], x);
  assert.equal(landed[1].x, pending[1].x);
  assert.equal(landed[1].y, pending[1].y);
});

for (const [name, arcs] of [
  ['count back 703 −400, −30, −7', run(703, [303, '−400'], [273, '−30'], [266, '−7'])],
  ['count up 437 +3, +60, +200, +3', run(437, [440, '+3'], [500, '+60'], [700, '+200'], [703, '+3'])],
]) {
  test(`an ordinary path, ${name}, keeps every label where it was drawn before`, () => {
    const boxes = hopLabels(arcs, x);
    arcs.forEach((arc, i) => assert.deepEqual({ x: boxes[i].x, y: boxes[i].y }, todaysSpot(arc)));
    assertOverOwnArcs(arcs, boxes);
  });
}

for (const size of [1, 10]) {
  test(`five hops of ${size} keep the newest label clear of the one before it after every hop`, () => {
    const all = run(703, ...[1, 2, 3, 4, 5].map((n) => [703 - n * size, `−${size}`]));
    for (let n = 1; n <= all.length; n++) {
      const arcs = all.slice(0, n);
      const boxes = hopLabels(arcs, x);
      if (n > 1) assert.ok(!overlaps(boxes.at(-1), boxes.at(-2)), `after hop ${n} the last two labels overlap`);
      if (size === 10) assertNoOverlaps(boxes);
      assertOverOwnArcs(arcs, boxes);
      assertMovedLabelsClearOfArcs(arcs, boxes);
    }
  });
}

for (const size of [400, 100]) {
  test(`flipping back over a hop of ${size} keeps the two labels apart`, () => {
    const arcs = run(703, [703 - size, `−${size}`], [703, `+${size}`]);
    const boxes = hopLabels(arcs, x);
    assertNoOverlaps(boxes);
    assertOverOwnArcs(arcs, boxes);
    assertMovedLabelsClearOfArcs(arcs, boxes);
  });
}
