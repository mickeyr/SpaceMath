import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pressedColumn, drawingFor, labelSize, TALL, WIDE } from '../src/ui/disks-view.js';

// About an 8.7px disk, as on a 320×450 phone.
const SMALL = 0.19;
const FULL = [3, 4, 5];

test('a press in the middle of a column gives that column', () => {
  assert.equal(pressedColumn(65, SMALL, FULL), 2);
  assert.equal(pressedColumn(209, SMALL, FULL), 1);
  assert.equal(pressedColumn(353, SMALL, FULL), 0);
});

test('a press in a gap goes to the column on its side of the middle', () => {
  assert.equal(pressedColumn(134, SMALL, FULL), 2);
  assert.equal(pressedColumn(140, SMALL, FULL), 1);
  assert.equal(pressedColumn(278, SMALL, FULL), 1);
  assert.equal(pressedColumn(284, SMALL, FULL), 0);
});

test('a press beside the drawing goes to the outer column on that side', () => {
  assert.equal(pressedColumn(-100, SMALL, FULL), 2);
  assert.equal(pressedColumn(518, SMALL, FULL), 0);
});

test('a press in an empty column gives nothing', () => {
  assert.equal(pressedColumn(209, SMALL, [3, 0, 5]), null);
});

test('disks drawn at 44px or more only count when pressed themselves', () => {
  assert.equal(pressedColumn(209, 1, FULL), null);
  assert.equal(pressedColumn(209, 0.96, FULL), null);
});

test('disks drawn just under 44px still give the column', () => {
  assert.equal(pressedColumn(209, 0.95, FULL), 1);
});

// About a 15px disk, as with the wide drawing on a 320×450 phone.
const WIDE_SMALL = 0.33;

test('with the wide drawing a press in the middle of a column gives that column', () => {
  assert.equal(pressedColumn(143, WIDE_SMALL, FULL, WIDE), 2);
  assert.equal(pressedColumn(443, WIDE_SMALL, FULL, WIDE), 1);
  assert.equal(pressedColumn(743, WIDE_SMALL, FULL, WIDE), 0);
});

test('with the wide drawing a press in a gap goes to the column on its side of the middle', () => {
  assert.equal(pressedColumn(292, WIDE_SMALL, FULL, WIDE), 2);
  assert.equal(pressedColumn(294, WIDE_SMALL, FULL, WIDE), 1);
  assert.equal(pressedColumn(592, WIDE_SMALL, FULL, WIDE), 1);
  assert.equal(pressedColumn(594, WIDE_SMALL, FULL, WIDE), 0);
});

test('with the wide drawing a press beside it goes to the outer column on that side', () => {
  assert.equal(pressedColumn(-100, WIDE_SMALL, FULL, WIDE), 2);
  assert.equal(pressedColumn(986, WIDE_SMALL, FULL, WIDE), 0);
});

test('with the wide drawing a press in an empty column gives nothing', () => {
  assert.equal(pressedColumn(443, WIDE_SMALL, [3, 0, 5], WIDE), null);
});

test('with the wide drawing disks drawn at 44px or more only count when pressed themselves', () => {
  assert.equal(pressedColumn(443, 44 / 46, FULL, WIDE), null);
  assert.equal(pressedColumn(443, 1, FULL, WIDE), null);
});

test('once taking away is done and the keypad is open a press beside the drawing gives nothing', () => {
  for (const x of [-100, -1, 419, 518]) assert.equal(pressedColumn(x, SMALL, FULL, TALL, true), null, `tall ${x}`);
  for (const x of [-100, -1, 887, 986]) assert.equal(pressedColumn(x, WIDE_SMALL, FULL, WIDE, true), null, `wide ${x}`);
});

test('once taking away is done and the keypad is open a press inside the drawing still gives its column', () => {
  for (const [x, col] of [[0, 2], [65, 2], [134, 2], [140, 1], [209, 1], [353, 0], [418, 0]]) {
    assert.equal(pressedColumn(x, SMALL, FULL, TALL, true), col, `tall ${x}`);
  }
  for (const [x, col] of [[0, 2], [292, 2], [294, 1], [443, 1], [886, 0]]) {
    assert.equal(pressedColumn(x, WIDE_SMALL, FULL, WIDE, true), col, `wide ${x}`);
  }
});

test('once taking away is done and the keypad is open an empty column or a large disk still gives nothing', () => {
  assert.equal(pressedColumn(209, SMALL, [3, 0, 5], TALL, true), null);
  assert.equal(pressedColumn(443, WIDE_SMALL, [3, 0, 5], WIDE, true), null);
  assert.equal(pressedColumn(209, 1, FULL, TALL, true), null);
  assert.equal(pressedColumn(443, 1, FULL, WIDE, true), null);
});

test('before the table is ready a press beside the drawing still goes to the outer column', () => {
  assert.equal(pressedColumn(-100, SMALL, FULL, TALL, false), 2);
  assert.equal(pressedColumn(518, SMALL, FULL, TALL, false), 0);
});

test('the column labels draw at 14px or more at the scales small windows give the tall drawing', () => {
  for (const [s, where] of [
    [0.3158, '480×320 Mine 800 − 588, keypad open'], [0.3254, '480×320 Mine, keypad open'],
    [0.3301, '480×320 lesson, keypad open'], [0.3869, '568×320 keypad open'], [0.3876, '640×360 Mine, keypad open'],
    [0.4092, '320×568 lesson, keypad open'], [0.4286, '320×568 keypad step'], [0.4405, '640×360 lesson'],
    [0.4509, '320×568 lesson'], [0.4522, '667×375 Mine, keypad open'], [0.4628, '667×375 lesson'],
  ]) {
    assert.ok(labelSize(s) * s >= 14 - 1e-9, `${where}: ${labelSize(s) * s}px`);
  }
});

test('the column labels draw at 14px or more at the scales small windows give the wide drawing', () => {
  for (const [s, where] of [
    [0.2731, '320×450 Mine, control focused'], [0.3341, '320×450 lesson'], [0.3521, '390×480 Mine, control focused'],
    [0.3111, '390×480 lesson, keypad open'], [0.4131, '390×480 lesson'],
  ]) {
    assert.ok(labelSize(s, WIDE) * s >= 14 - 1e-9, `${where}: ${labelSize(s, WIDE) * s}px`);
  }
});

test('the column labels stay at 30 units on large screens', () => {
  for (const s of [0.8616, 0.9435, 1, 14 / 30]) {
    assert.equal(labelSize(s, TALL), 30, `tall at ${s}`);
    assert.equal(labelSize(s, WIDE), 30, `wide at ${s}`);
  }
});

test('where a column is too narrow for a 14px 100s the label is as wide as the column holds', () => {
  // 480×320, Mine, keypad open, a disk control focused.
  const size = labelSize(0.1962);
  assert.ok(size < 14 / 0.1962);
  assert.ok(size * 2.6 <= TALL.CW - 8);
  assert.ok(size > 30);
});

test('the column labels have a size even at a scale of 0', () => {
  assert.ok(Number.isFinite(labelSize(0)));
});

test('the wide drawing is 886 by 360 with columns 286 wide and the tall one is unchanged', () => {
  assert.deepEqual([WIDE.W, WIDE.H, WIDE.CW, WIDE.FRAME, WIDE.BOTTOM], [886, 360, 286, 104, 300]);
  assert.deepEqual([TALL.W, TALL.H, TALL.CW, TALL.FRAME, TALL.BOTTOM], [418, 672, 130, 260, 612]);
});

test('the wide drawing lays each ten five across and two down, the second ten in the lower frame', () => {
  // The tens column starts at 300: disks sit 13 + 26 in from its edge, and the top row's centres at 66 + 26.
  assert.deepEqual(WIDE.spot(1, 0, 19), { x: 339, y: 92 });
  assert.deepEqual(WIDE.spot(1, 4, 19), { x: 547, y: 92 });
  assert.deepEqual(WIDE.spot(1, 5, 19), { x: 339, y: 144 });
  assert.deepEqual(WIDE.spot(1, 9, 19), { x: 547, y: 144 });
  assert.deepEqual(WIDE.spot(1, 10, 19), { x: 339, y: 222 });
  assert.deepEqual(WIDE.spot(1, 0, 4, 1), { x: 339, y: 222 });
});

test('every disk of up to 29 in a column stays inside its column in both drawings', () => {
  for (const drawn of [TALL, WIDE]) {
    for (let col = 0; col < 3; col++) {
      for (let n = 1; n <= 29; n++) {
        for (let i = 0; i < n; i++) {
          const { x, y } = drawn.spot(col, i, n);
          const where = `${drawn === WIDE ? 'wide' : 'tall'} column ${col}, disk ${i} of ${n}`;
          assert.ok(x - 23 >= drawn.colX(col) && x + 23 <= drawn.colX(col) + drawn.CW, where);
          assert.ok(y - 23 >= 4 && y + 23 <= drawn.BOTTOM + 12, where);
        }
      }
    }
  }
});

test('a short upright phone gets the wide drawing where it draws the disks larger', () => {
  for (const [w, h] of [[296, 128], [366, 206], [476, 254], [242, 128]]) {
    assert.equal(drawingFor(w, h, true), WIDE, `${w}×${h}`);
    assert.equal(drawingFor(w, h, false), TALL, `${w}×${h}`);
  }
  assert.equal(drawingFor(296, 500, true), TALL);
});
