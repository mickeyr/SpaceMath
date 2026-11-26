import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pressedColumn, drawingFor, tableDrawing, besidePlace, overWritten, labelSize, tallyFit, diskNumberSize, TALL, WIDE } from '../src/ui/disks-view.js';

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
  // About a 25.5px column, narrower than the 38.8px a 14px 100s needs.
  const size = labelSize(0.1962);
  assert.ok(size < 14 / 0.1962);
  assert.ok(size * 2.6 <= TALL.CW - 8);
  assert.ok(size > 30);
});

test('the column labels have a size even at a scale of 0', () => {
  assert.ok(Number.isFinite(labelSize(0)));
});

// The em widths tallyFit allows for "took 6 of 6" and "6 of 6".
const WORDS_EM = { long: 5.1, short: 2.8 };

test('the took counts read N of M at 14px or more at the scales small windows give the tall drawing', () => {
  for (const [s, where] of [
    [0.369, '640×360 Mine ready'], [0.387, '568×320'], [0.409, '320×568 ready'], [0.434, '667×375 Mine ready'],
    [0.440, '640×360 lesson'], [0.451, '320×568'], [0.463, '667×375 lesson'], [0.536, '375×667 keypad open'],
  ]) {
    const { size, words } = tallyFit(s, TALL);
    assert.equal(words, 'short', where);
    assert.ok(size * s >= 14 - 1e-9, `${where}: ${size * s}px`);
  }
});

test('the took counts keep their full words where the column has room for them', () => {
  assert.equal(tallyFit(0.598, TALL).words, 'long', '375×667 keypad closed');
  const wide = tallyFit(0.413, WIDE);
  assert.equal(wide.words, 'long', '390×480 wide drawing');
  assert.ok(wide.size * 0.413 >= 14 - 1e-9, `390×480 wide drawing: ${wide.size * 0.413}px`);
});

test('the took counts stay at 22 units with their full words on large screens', () => {
  for (const s of [0.722, 0.862, 1]) assert.deepEqual(tallyFit(s, TALL), { size: 22, words: 'long' }, `tall at ${s}`);
});

test('no took count is drawn where even N of M at 14px would leave its band', () => {
  assert.equal(tallyFit(0.125, TALL).words, null, '390×480 Mine ready');
  assert.equal(tallyFit(0.311, WIDE).words, null, '390×480 lesson ready');
});

test('a drawn took count is 14px or more and fits its column and band at every scale in both drawings', () => {
  for (const drawn of [TALL, WIDE]) {
    for (let k = 100; k <= 1500; k++) {
      const s = k / 1000;
      const { size, words } = tallyFit(s, drawn);
      if (words === null) continue;
      const where = `${drawn === WIDE ? 'wide' : 'tall'} at ${s}`;
      assert.ok(size * s >= 14 - 1e-9, where);
      assert.ok(size >= 22, where);
      assert.ok(1.2 * size <= drawn.H - drawn.BOTTOM - 12, where);
      assert.ok(WORDS_EM[words] * size <= drawn.CW, where);
    }
  }
});

test('the disk numbers stay at 18 units on large screens and with the keypad closed at 390×844', () => {
  for (const [s, where] of [[1, '1280×800'], [0.9435, 'large screen'], [0.862, '390×844 keypad closed']]) {
    assert.equal(diskNumberSize(s), 18, where);
  }
});

test('the disk numbers draw at 14px or more with the keypad open at 390×844', () => {
  const size = diskNumberSize(0.722);
  assert.ok(size !== null && size * 0.722 >= 14 - 1e-9, `390×844 keypad open: ${size}`);
});

test('no disk number is drawn at the scales small windows give', () => {
  for (const [s, where] of [
    [0.598, '375×667 keypad closed'], [0.536, '375×667 keypad open'], [0.463, '667×375 lesson'], [0.452, '667×375'],
    [0.433, '667×375 Mine ready'], [0.451, '320×568'], [0.409, '320×568 ready'], [0.44, '640×360 lesson'],
    [0.388, '640×360'], [0.368, '640×360 Mine ready'], [0.387, '568×320'], [0.413, '390×480 wide drawing'],
    [0.311, '390×480 lesson ready'], [0.125, '390×480 Mine ready'],
  ]) assert.equal(diskNumberSize(s), null, where);
});

// The box diskNumberSize allows a bold "100", in ems, and the inside of a disk's 2-unit ring.
const NUMBER_EM = { wide: 2.0, high: 0.75 };
const INSIDE = 22;

test('a drawn disk number is 14px or more, fits inside its disk and stays drawn on larger disks at every scale', () => {
  let drawnAt = null;
  for (let k = 100; k <= 1500; k++) {
    const s = k / 1000;
    const size = diskNumberSize(s);
    if (size === null) {
      assert.equal(drawnAt, null, `none at ${s} though drawn at ${drawnAt}`);
      continue;
    }
    drawnAt ??= s;
    assert.ok(size >= 18, `at ${s}`);
    assert.ok(size * s >= 14 - 1e-9, `at ${s}`);
    assert.ok(Math.hypot(NUMBER_EM.wide / 2, NUMBER_EM.high / 2) * size <= INSIDE, `at ${s}`);
  }
});

test('the disk numbers have an answer even at a scale of 0', () => {
  const size = diskNumberSize(0);
  assert.ok(size === null || Number.isFinite(size));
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

// Boxes, drawing edges and written problems as measured in Chromium beside the open keypad, − in Practice.
test('the focused controls stand stacked over the free space above the written problem at 320×707', () => {
  assert.equal(besidePlace({ top: 112, bottom: 526 }, 207, { left: 213, top: 319 }, 320), 'stack');
});

test('the focused controls stand side by side above the written problem where it leaves no room for the stack', () => {
  assert.equal(besidePlace({ top: 112, bottom: 420 }, 215, { left: 233, top: 213 }, 340), 'row', '340×601');
  assert.equal(besidePlace({ top: 112, bottom: 420 }, 205, { left: 213, top: 213 }, 320), 'row', '320×601');
  // 320×601 has 3px to spare at the window's right edge.
  assert.equal(besidePlace({ top: 112, bottom: 420 }, 208, { left: 213, top: 213 }, 320), 'row');
  assert.equal(besidePlace({ top: 112, bottom: 420 }, 209, { left: 213, top: 213 }, 320), null);
});

test('the focused controls get no place above a written problem too high for the row', () => {
  assert.equal(besidePlace({ top: 112, bottom: 379 }, 193, { left: 213, top: 172 }, 320), null, '320×560 after taking away');
});

test('the stack stands beside a written problem it keeps 6px from, however high that problem is', () => {
  assert.equal(besidePlace({ top: 112, bottom: 220 }, 150, { left: 216, top: 150 }, 400), 'stack');
  assert.equal(besidePlace({ top: 112, bottom: 220 }, 151, { left: 216, top: 150 }, 400), null);
});

test('the focused controls get no place whose ring would pass the window\'s right edge', () => {
  assert.equal(besidePlace({ top: 112, bottom: 526 }, 207, { left: 213, top: 319 }, 267), 'stack');
  assert.equal(besidePlace({ top: 112, bottom: 526 }, 207, { left: 213, top: 319 }, 267 - 1), null);
  assert.equal(besidePlace({ top: 112, bottom: 420 }, 205, { left: 213, top: 213 }, 317 - 1), null);
});

test('a box too low for the stack and its rings takes the row, and one too low for the row takes neither', () => {
  assert.equal(besidePlace({ top: 112, bottom: 220 }, 150, { left: 400, top: 400 }, 400), 'stack');
  assert.equal(besidePlace({ top: 112, bottom: 219 }, 150, { left: 400, top: 400 }, 400), 'row');
  assert.equal(besidePlace({ top: 112, bottom: 168 }, 150, { left: 400, top: 400 }, 400), 'row');
  assert.equal(besidePlace({ top: 112, bottom: 167 }, 150, { left: 400, top: 400 }, 400), null);
});

// Sideways windows with the keypad open, as measured in Chromium with no control focused: the table's box, the drawing's
// right edge, the box's width, then the keys, Count it, the display, the prompt and the message line.
const rect = (left, top, right, bottom) => ({ left, top, right, bottom });
const SIDEWAYS = {
  '480×320 Mine': [{ top: 87.19, bottom: 312 }, 150, 138, [rect(162, 214, 468, 312), rect(249.02, 162, 363.91, 210),
    rect(376, 166, 468, 206), rect(249, 93, 468, 114), rect(249, 118, 468, 158)], 480],
  '480×320 lesson': [{ top: 52, bottom: 312 }, 150, 138, [rect(162, 214, 468, 312), rect(237.64, 162, 352.53, 210),
    rect(376, 166, 468, 206), rect(233.83, 93, 468, 114), rect(233.83, 118, 468, 158)], 480],
  '500×320 Mine': [{ top: 87.19, bottom: 312 }, 160.91, 158, [rect(182, 214, 488, 312), rect(269.02, 162, 383.91, 210),
    rect(396, 166, 488, 206), rect(269, 93, 488, 114), rect(269, 118, 488, 158)], 500],
  '520×320 Mine': [{ top: 87.19, bottom: 312 }, 170.91, 178, [rect(202, 214, 508, 312), rect(289.02, 162, 403.91, 210),
    rect(416, 166, 508, 206), rect(289, 93, 508, 114), rect(289, 118, 508, 158)], 520],
  '540×360 Mine': [{ top: 87.19, bottom: 352 }, 193.34, 198, [rect(222, 254, 528, 352), rect(309.02, 202, 423.91, 250),
    rect(436, 206, 528, 246), rect(309, 133, 528, 154), rect(309, 158, 528, 198)], 540],
  '568×320 Mine': [{ top: 52, bottom: 312 }, 205.84, 226, [rect(250, 214, 556, 312), rect(337.02, 162, 451.91, 210),
    rect(464, 166, 556, 206), rect(337, 93, 556, 114), rect(337, 118, 556, 158)], 568],
};

test('the focused stack stands over the written problem where the strip would draw the column labels under 14px', () => {
  for (const where of ['480×320 Mine', '480×320 lesson', '500×320 Mine', '520×320 Mine']) {
    assert.equal(overWritten(...SIDEWAYS[where]), true, where);
  }
});

test('the focused stack takes the strip where the strip keeps the column labels at 14px', () => {
  for (const where of ['540×360 Mine', '568×320 Mine']) assert.equal(overWritten(...SIDEWAYS[where]), false, where);
});

// At 480×320 in a lesson the stack's ring ends at 210px across and 160px down.
test('the focused stack stands over the written problem only where its ring stays 6px clear of the keys, Count it and the prompt', () => {
  const [box, right, unfocused, [keys, count, display, prompt, message], width] = SIDEWAYS['480×320 lesson'];
  const moving = (i, moved) => {
    const keep = [keys, count, display, prompt, message];
    keep[i] = { ...keep[i], ...moved };
    return overWritten(box, right, unfocused, keep, width);
  };
  assert.equal(moving(0, { top: 166 }), true);
  assert.equal(moving(0, { top: 165 }), false, 'keys');
  assert.equal(moving(1, { left: 216 }), true);
  assert.equal(moving(1, { left: 215 }), false, 'Count it');
  assert.equal(moving(3, { left: 216 }), true);
  assert.equal(moving(3, { left: 215 }), false, 'prompt');
  assert.equal(moving(4, { left: 215 }), false, 'message');
});

test('the focused stack does not stand over the written problem where its ring would pass the window\'s right edge', () => {
  const [box, right, unfocused, keep] = SIDEWAYS['480×320 lesson'];
  assert.equal(overWritten(box, right, unfocused, keep, 210), true);
  assert.equal(overWritten(box, right, unfocused, keep, 209), false);
});

test('a hidden element\'s empty rect never keeps the focused stack from standing over the written problem', () => {
  const [box, right, unfocused, keep, width] = SIDEWAYS['480×320 lesson'];
  assert.equal(overWritten(box, right, unfocused, [...keep, rect(0, 0, 0, 0), rect(170, 100, 170, 100)], width), true);
});

test('a short upright phone gets the wide drawing where it draws the disks larger', () => {
  for (const [w, h] of [[296, 128], [366, 206], [476, 254], [242, 128]]) {
    assert.equal(drawingFor(w, h, true), WIDE, `${w}×${h}`);
    assert.equal(drawingFor(w, h, false), TALL, `${w}×${h}`);
  }
  assert.equal(drawingFor(296, 500, true), TALL);
});

test('a solved table lower than the stack keeps the wide drawing even with no room beside it', () => {
  assert.equal(tableDrawing(296, 78, true, false, false), WIDE);
});

test('a table showing controls lower than the stack takes the tall drawing where they have no room beside the wide one', () => {
  assert.equal(tableDrawing(296, 78, true, true, false), TALL);
});

test('a table showing controls lower than the stack keeps the wide drawing where they have room beside it', () => {
  assert.equal(tableDrawing(296, 78, true, true, true), WIDE);
});

test('a table as tall as the stack keeps the wide drawing whether or not its controls have room beside it', () => {
  assert.equal(tableDrawing(296, 128, true, true, false), WIDE);
  assert.equal(tableDrawing(296, 108, true, true, false), WIDE);
});

test('away from a short upright phone the table keeps the tall drawing whatever its controls', () => {
  for (const controls of [true, false]) {
    for (const room of [true, false]) {
      assert.equal(tableDrawing(296, 78, false, controls, room), TALL, `controls ${controls}, room ${room}`);
    }
  }
});
