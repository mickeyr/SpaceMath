import { test } from 'node:test';
import assert from 'node:assert/strict';
import { celebration } from '../src/celebration.js';
import { CONFETTI, celebrationBox, celebrationMarkup, drawCelebration } from '../src/ui/celebration-view.js';

const ALONE = celebration('comet', []);
const EVERYONE = celebration('comet', ['zib', 'tumble', 'puff', 'glim']);

test('the celebration view module loads without a document', () => {
  assert.equal(typeof globalThis.document, 'undefined');
  assert.equal(typeof drawCelebration, 'function');
});

test('the picture is one hidden outer box holding one slot per figure, in order, each named by its move, then the confetti', () => {
  for (const figures of [ALONE, EVERYONE]) {
    const markup = celebrationMarkup(figures);
    const outer = /^<div class="celebration" aria-hidden="true">([\s\S]*)<\/div>$/.exec(markup);
    assert.ok(outer, markup);
    const [slots, confetti] = outer[1].split('<div class="confetti">');
    const found = [...slots.matchAll(/<div class="celebrate celebrate-(\w+)"><\/div>/g)];
    assert.equal(found.map(([whole]) => whole).join(''), slots);
    assert.deepEqual(found.map(([, move]) => move), figures.map(({ move }) => move));
    const pieces = confetti.match(/<span class="confetti-piece" style="[^"]*"><\/span>/g);
    assert.equal(pieces.join('') + '</div>', confetti);
    assert.equal(pieces.length, CONFETTI.length);
  }
});

test('every piece of confetti rests inside the picture', () => {
  for (const [x, y] of CONFETTI) {
    assert.ok(x >= 0 && x <= 95, `x ${x}`);
    assert.ok(y >= 50 && y <= 96, `y ${y}: the burst rises 30% above where it rests`);
  }
});

test('the picture has no line, id, focusable element or text for a screen reader or Next to pick up', () => {
  for (const figures of [ALONE, EVERYONE]) {
    const markup = celebrationMarkup(figures);
    assert.doesNotMatch(markup, /<p[\s>]/);
    assert.doesNotMatch(markup, /\bid=/);
    assert.doesNotMatch(markup, /<button|<a[\s>]|tabindex/);
    assert.doesNotMatch(markup, />[^<]+</);
  }
});

const rect = (left, top, right, bottom) => ({ left, top, right, bottom });
const inside = (box, area) => box.left >= area.left && box.top >= area.top
  && box.left + box.width <= area.right && box.top + box.height <= area.bottom;
const clear = (box, b) => box.left + box.width <= b.left - 8 || box.left >= b.right + 8
  || box.top + box.height <= b.top - 8 || box.top >= b.bottom + 8;

test('in an empty space the picture is as large as allowed, centred on the banner\'s lines', () => {
  const area = rect(0, 0, 1000, 800);
  assert.deepEqual(celebrationBox(area, [], 1, { x: 500, y: 400 }), { left: 200, top: 330, width: 600, height: 140 });
  assert.deepEqual(celebrationBox(area, [], 5, { x: 500, y: 400 }), { left: 200, top: 340, width: 600, height: 120 });
});

test('the picture keeps 8px clear of everything it must leave in sight, and stays inside the tool', () => {
  const area = rect(0, 0, 768, 1000);
  // A tree, the closing line and the strip's lines and Next, as on an upright iPad.
  const blocks = [rect(88, 260, 680, 660), rect(340, 880, 428, 910), rect(92, 956, 257, 1004), rect(273, 965, 515, 994), rect(531, 948, 675, 1012)];
  const box = celebrationBox(area, blocks, 5, { x: 384, y: 980 });
  assert.ok(inside(box, area), JSON.stringify(box));
  for (const b of blocks) assert.ok(clear(box, b), `${JSON.stringify(box)} meets ${JSON.stringify(b)}`);
  // The band between the tree and the closing line is the largest free space: 212px tall, all 768px wide.
  assert.equal(box.height, 120);
  assert.ok(box.top >= 668 && box.top + box.height <= 872, JSON.stringify(box));
});

test('where the free space can\'t hold a 50px slot there is no picture at all, so the confetti never plays alone', () => {
  const area = rect(0, 0, 400, 300);
  assert.equal(celebrationBox(area, [rect(0, 0, 400, 250)], 5, { x: 200, y: 290 }), null);
  assert.equal(celebrationBox(area, [rect(-10, -10, 410, 310)], 5, { x: 200, y: 150 }), null);
  // 258px wide, so five slots of 51.6px fit beside the block.
  assert.equal(celebrationBox(area, [rect(0, 0, 134, 300)], 5, { x: 200, y: 150 }).height, 258 / 5);
});

// The search as it stood before it skipped the spaces that can't win: every free space between the edges, measured.
function everySpace(area, blocks, count, near) {
  const kept = blocks.map((b) => ({ left: b.left - 8, top: b.top - 8, right: b.right + 8, bottom: b.bottom + 8 }));
  const edges = (lo, hi) => [...new Set([area[lo], area[hi], ...kept.flatMap((b) => [b[lo], b[hi]])])]
    .filter((v) => v >= area[lo] && v <= area[hi]).sort((p, q) => p - q);
  const xs = edges('left', 'right');
  const ys = edges('top', 'bottom');
  let best = null;
  for (const [i, left] of xs.entries()) {
    for (const right of xs.slice(i + 1)) {
      for (const [j, top] of ys.entries()) {
        for (const bottom of ys.slice(j + 1)) {
          if (kept.some((b) => b.left < right && left < b.right && b.top < bottom && top < b.bottom)) continue;
          const width = Math.min(right - left, 600);
          const height = Math.min(bottom - top, 140, width / count);
          const x = Math.min(Math.max(near.x - width / 2, left), right - width);
          const y = Math.min(Math.max(near.y - height / 2, top), bottom - height);
          const away = Math.hypot(x + width / 2 - near.x, y + height / 2 - near.y);
          const closer = height > best?.height - 0.5 && (away < best.away - 0.5 || (away <= best.away + 0.5 && height > best.height));
          if (!best || height > best.height + 0.5 || closer) best = { left: x, top: y, width, height, away };
        }
      }
    }
  }
  return best && best.height >= 50 ? { left: best.left, top: best.top, width: best.width, height: best.height } : null;
}

// The banner's lines and Next over a number line at 1024x768 counted from 30 in 60 hops of 1: a "+1" over every hop,
// raised in three tiers where they would collide, and the numbers under the line.
const MANY_HOPS = {
  area: rect(0, 116, 1024, 768),
  near: { x: 512, y: 442 },
  blocks: [
    rect(396, 346, 628, 413), rect(391, 429, 633, 458), rect(440, 474, 584, 538),
    ...Array.from({ length: 60 }, (_, i) => rect(40 + i * 12, 280 - (i % 3) * 34, 64 + i * 12, 306 - (i % 3) * 34)),
    ...Array.from({ length: 7 }, (_, i) => rect(30 + i * 110, 420, 62 + i * 110, 448)),
  ],
};

// Where the picture went on this number line before the search skipped anything: under Next, as large as allowed.
const PINNED = { left: 212, top: 546, width: 600, height: 120 };

test('on a number line counted in ones the picture lands where measuring every space put it', () => {
  const { area, blocks, near } = MANY_HOPS;
  assert.deepEqual(celebrationBox(area, blocks, 5, near), everySpace(area, blocks, 5, near));
  assert.deepEqual(celebrationBox(area, blocks, 5, near), PINNED);
});

test('skipping the spaces that can\'t win never moves the picture, across 100 made-up tools', () => {
  let seed = 7;
  const random = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  for (let k = 0; k < 100; k++) {
    const area = rect(0, 0, 300 + random() * 1100, 300 + random() * 1100);
    const blocks = Array.from({ length: Math.floor(random() * 20) }, () => {
      const x = random() * area.right;
      const y = random() * area.bottom;
      return rect(x, y, x + 10 + random() * area.right / 3, y + 10 + random() * area.bottom / 4);
    });
    const count = 1 + Math.floor(random() * 5);
    const near = { x: random() * area.right, y: random() * area.bottom };
    assert.deepEqual(celebrationBox(area, blocks, count, near), everySpace(area, blocks, count, near), `case ${k}`);
  }
});
