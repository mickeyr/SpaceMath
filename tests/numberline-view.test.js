import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sizePrompt, lineScale, hopLabels, hopWay, arrowHead, wayArrow } from '../src/ui/numberline-view.js';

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
  test(`turning back over a hop of ${size} keeps the two labels apart`, () => {
    const arcs = run(703, [703 - size, `−${size}`], [703, `+${size}`]);
    const boxes = hopLabels(arcs, x);
    assertNoOverlaps(boxes);
    assertOverOwnArcs(arcs, boxes);
    assertMovedLabelsClearOfArcs(arcs, boxes);
  });
}

test('hopWay words each direction, with the arrow on the side it points to and only in the face', () => {
  assert.deepEqual(hopWay(1), { face: 'Hop →', name: 'Hop right. Tap to hop left.', said: 'Next hop goes right.' });
  assert.deepEqual(hopWay(-1), { face: '← Hop', name: 'Hop left. Tap to hop right.', said: 'Next hop goes left.' });
  const chars = (text) => [...text.replace(/[←→]/, '')].sort().join('');
  assert.equal(chars(hopWay(1).face), chars(hopWay(-1).face));
  for (const dir of [1, -1]) {
    const { face, name, said } = hopWay(dir);
    assert.equal(face.match(/ /g).length, 1, 'one no-break space between the word and the arrow');
    assert.ok(!face.includes(' '), 'no breaking space in the face');
    assert.match(face, dir > 0 ? /^Hop →$/ : /^← Hop$/);
    for (const words of [name, said]) assert.doesNotMatch(words, /[←→⇄]/);
  }
});

const near = (a, b) => Math.abs(a - b) < 1e-9;
const unit = ([fx, fy], [tx, ty]) => {
  const length = Math.hypot(tx - fx, ty - fy);
  return [(tx - fx) / length, (ty - fy) / length];
};

// The head's tip is the given point, its axis runs from the middle of its back edge to the tip along control → tip, and
// it is at least 28 units long.
function assertHeadAlong(head, control, tip) {
  assert.equal(head.length, 3);
  assert.deepEqual(head[0], tip);
  const back = [(head[1][0] + head[2][0]) / 2, (head[1][1] + head[2][1]) / 2];
  const [ux, uy] = unit(control, tip);
  const [ax, ay] = unit(back, tip);
  assert.ok(near(ux, ax) && near(uy, ay), `the head points along ${[ax, ay]}, not ${[ux, uy]}`);
  assert.ok(Math.hypot(tip[0] - back[0], tip[1] - back[1]) >= 28, 'the head is under 28 units long');
}

test('arrowHead puts its tip on the given point and points along control → tip', () => {
  assertHeadAlong(arrowHead([0, 0], [100, 0]), [0, 0], [100, 0]);
  assertHeadAlong(arrowHead([300, 50], [250, 200]), [300, 50], [250, 200]);
  // A pending hop's head, as drawing() makes it: from its control point at the arc's middle to its landing on the axis.
  for (const [from, to] of [[266, 466], [703, 503]]) {
    const x1 = x(from);
    const x2 = x(to);
    const control = [(x1 + x2) / 2, BASE - 2 * Math.min(110, 24 + Math.abs(x2 - x1) * 0.6)];
    const head = arrowHead(control, [x2, BASE]);
    assertHeadAlong(head, control, [x2, BASE]);
    assert.equal(Math.sign(x2 - (head[1][0] + head[2][0]) / 2), Math.sign(to - from), `the head of ${from} → ${to} points back`);
  }
});

// The curve and the filled head, sampled densely, so a box any of them crosses holds at least one sample.
function arrowSamples({ from, control, to, head }) {
  const points = [];
  for (let k = 0; k <= 400; k++) {
    const t = k / 400;
    points.push([0, 1].map((i) => (1 - t) ** 2 * from[i] + 2 * (1 - t) * t * control[i] + t ** 2 * to[i]));
  }
  const [a, b, c] = head;
  for (let i = 0; i <= 40; i++) {
    for (let j = 0; i + j <= 40; j++) points.push([0, 1].map((n) => a[n] + (i / 40) * (b[n] - a[n]) + (j / 40) * (c[n] - a[n])));
  }
  return points;
}

const inBox = (box, gap = 0) => ([px, py]) => px > box.left - gap && px < box.right + gap && py > box.top - gap && py < box.bottom + gap;
// The current number is drawn at 40px under the line, at BASE + 52.
const nowBox = (at) => {
  const half = (String(at).length * 0.7 * 40) / 2;
  return { left: x(at) - half, right: x(at) + half, top: BASE + 52 - 30, bottom: BASE + 52 };
};

function assertWayArrow(arrow, at, dir) {
  const { from, control, to } = arrow;
  assert.ok(Math.abs(from[0] - x(at)) <= 20, `starts ${from[0] - x(at)} across from the ship`);
  assert.ok(from[1] >= BASE - 50 && from[1] <= BASE - 34, `starts at ${from[1]}`);
  assert.equal(Math.sign(to[0] - from[0]), dir);
  assert.ok(control[1] < from[1], 'the curve rises');
  assertHeadAlong(arrow.head, control, to);
  const samples = arrowSamples(arrow);
  assert.ok(samples.every(([px, py]) => px >= 0 && px <= 1000 && py >= 0 && py <= 240), 'part of the arrow leaves the drawing');
  assert.ok(!samples.some(inBox(nowBox(at), 3)), 'the arrow comes within 3 units of the current number');
}

test('wayArrow adding at the start rises from the ship and curves right at least 100 units', () => {
  const arrow = wayArrow(x, 266, 1, { goal: null, label: null });
  assertWayArrow(arrow, 266, 1);
  assert.ok(arrow.to[0] - arrow.from[0] >= 100);
});

test('wayArrow turned left at the left end of the line is shortened, never flipped, and stays in the drawing', () => {
  const arrow = wayArrow(x, 266, -1, { goal: null, label: null });
  assertWayArrow(arrow, 266, -1);
  assert.ok(Math.min(...arrowSamples(arrow).map(([px]) => px)) >= 0);
});

test('wayArrow taking away turned right at the right end of the line is shortened, never flipped, and stays in the drawing', () => {
  const arrow = wayArrow(x, 703, 1, { goal: null, label: null });
  assertWayArrow(arrow, 703, 1);
  assert.ok(Math.max(...arrowSamples(arrow).map(([px]) => px)) <= 1000);
});

test('wayArrow counting up with the goal close by in its direction stays 3 units clear of the goal ring', () => {
  for (const [at, goal] of [[700, 703], [702, 703], [690, 703], [266, 269]]) {
    const arrow = wayArrow(x, at, 1, { goal, label: null });
    assertWayArrow(arrow, at, 1);
    const ring = { left: x(goal) - 25, right: x(goal) + 25, top: BASE - 25, bottom: BASE + 25 };
    assert.ok(!arrowSamples(arrow).some(inBox(ring, 3)), `at ${at} the arrow comes within 3 units of the ring around ${goal}`);
  }
});

for (const [size, text] of [[400, '−400'], [1, '−1']]) {
  test(`wayArrow turning back after 703 ${text} stays clear of that hop's label`, () => {
    const at = 703 - size;
    const [label] = hopLabels(run(703, [at, text]), x);
    const arrow = wayArrow(x, at, 1, { goal: null, label });
    assertWayArrow(arrow, at, 1);
    assert.ok(!arrowSamples(arrow).some(inBox(label)), `the arrow crosses the label at ${JSON.stringify(label)}`);
  });
}
