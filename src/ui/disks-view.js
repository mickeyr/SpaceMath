import {
  newTable, addDisk, removeDisk, confirmBuild, bundle, unbundle, takeDisk, submitTotal, countBlocker, diskControls, moveDisk, countsLine, PLACES,
} from '../disks.js';
import { digits } from '../problems.js';
import { enclosed } from '../lasso.js';
import { say } from '../messages.js';
import { writtenForm } from '../written.js';
import { createKeypad } from './keypad.js';
import { speakerLine } from './speaker-view.js';

const P = 52;
const R = 23;
const PAD = 13;
const GAP = 14;
const TOP = 66;
const FG = 26;
const TAP = 10;
const VALUES = [1, 10, 100];
const HEADS = ['O', 'T', 'H'];
const SIGNS = { '+': '+', '-': '−' };
const GLYPHS = { add: '+', remove: '−', take: '−', bundle: '←', unbundle: '→' };
const KEY = 44;
const KEY_GAP = 12;
// Beside the drawing a stack's buttons sit 8px apart, and each focus ring reaches 6px past its button.
const SPAN = 2 * KEY + 8;
const STACK = SPAN + 2 * 6;
// The narrow layout can widen the table's box by 6px in landscape (style.css), about 2px of column, so a narrow table
// goes back to the row only with this much column to spare; otherwise the two would undo each other every frame.
const BACK = 4;

// Each column holds two ten-frames, one above the other, so 19 fit as one full ten and nine more. A ten-frame is
// `across` disks wide and `down` deep: the tall drawing's 2 × 5 frames make thin columns, the wide drawing's 5 × 2
// frames make a drawing about as wide as it is high, for a short upright phone whose table has width to spare.
function layout(across, down) {
  const CW = across * P + 2 * PAD;
  const FRAME = down * P;
  const BOTTOM = TOP + 2 * FRAME + FG;
  // Hundreds sit on the left, as on a paper place-value chart.
  const colX = (col) => (2 - col) * (CW + GAP);
  return {
    CW,
    FRAME,
    BOTTOM,
    W: 3 * CW + 2 * GAP,
    H: BOTTOM + 60,
    colX,
    colAt: (x) => 2 - Math.max(0, Math.min(2, Math.floor((x + GAP / 2) / (CW + GAP)))),
    spot(col, i, n, frame0 = 0) {
      const x = colX(col) + PAD + P / 2 + (i % across) * P;
      // Unbundling twice into one column can push it past 20; squeeze rather than spill out of the column.
      const y = n > 20
        ? Math.floor(i / across) * ((2 * FRAME + FG - P) / (Math.ceil(n / across) - 1))
        : (frame0 + Math.floor(i / 10)) * (FRAME + FG) + Math.floor((i % 10) / across) * P;
      return { x, y: TOP + P / 2 + y };
    },
  };
}

export const TALL = layout(2, 5);
export const WIDE = layout(5, 2);

// The wide drawing is only for the short upright phones of `short` in mountDiskTable, and only where it draws the disks
// larger; everywhere else the table keeps the tall drawing it has always had.
export function drawingFor(width, height, short) {
  const wide = Math.min(width / WIDE.W, height / WIDE.H);
  return short && wide > Math.min(width / TALL.W, height / TALL.H) ? WIDE : TALL;
}

// The table's drawing: drawingFor's, except that a box lower than the stack whose row of controls has no `room` right of
// the wide drawing keeps the tall one, but only while it shows `controls`.
export function tableDrawing(width, height, short, controls, room) {
  const drawing = drawingFor(width, height, short);
  return drawing === WIDE && height < STACK && controls && !room ? TALL : drawing;
}

// Where the written problem stands beside the table (style.css), the stacked controls can stand right of the drawing at
// the top of the table's `box`, over the free space above the `written` problem, instead of taking a strip from the
// table: 'stack' where the two buttons one above the other and their rings fit there inside the window's `width` and
// the box and stay 6px clear of the written problem, else 'row' where the two side by side do, else null. `right` is
// the drawing's right edge in the box without the strip, so focus never changes the answer.
export function besidePlace(box, right, written, width) {
  for (const [place, across, down] of [['stack', KEY, SPAN], ['row', SPAN, KEY]]) {
    const placeRight = right + 10 + across + 6;
    const placeBottom = box.top + 6 + down + 6;
    const clear = placeRight + 6 <= written.left || placeBottom + 6 <= written.top;
    if (placeRight <= width && placeBottom <= box.bottom && clear) return place;
  }
  return null;
}

// On a sideways window with the keypad open (style.css) the keys leave the table no width beside it, so the stacked
// controls can stand at the top of the table's `box`, right of the drawing, over the written problem, instead of taking
// a strip from the table: true where the strip taken from the box's `unfocused` width would draw the column labels
// under 14px, and the two buttons one above the other and their rings fit there inside the window's `width` and the box
// and stay 6px clear of every rect in `keep` that has a size. `right` is the drawing's right edge in the box without the
// strip, so focus never changes the answer.
export function overWritten(box, right, unfocused, keep, width) {
  const s = Math.min((unfocused - (10 + KEY)) / TALL.W, (box.bottom - box.top) / TALL.H);
  if (labelSize(s) * s >= MIN_PX - 1e-9) return false;
  const ring = { left: right + 10 - 6, right: right + 10 + KEY + 6, top: box.top, bottom: box.top + 6 + SPAN + 6 };
  if (ring.right > width || ring.bottom > box.bottom) return false;
  return keep.every((r) => r.right <= r.left || r.bottom <= r.top || ring.right + 6 <= r.left || r.right + 6 <= ring.left
    || ring.bottom + 6 <= r.top || r.bottom + 6 <= ring.top);
}

// In taking away every disk in a column is the same disk, so where a drawn disk is too small for a finger (44px), a press
// anywhere in a column that still holds disks counts as a press on one of them. Once the table is `ready` (taking away
// done, keypad open) the box beside the drawing is no longer part of the outer columns.
export function pressedColumn(x, scale, cols, drawn = TALL, ready = false) {
  if (2 * R * scale >= 44) return null;
  if (ready && (x < 0 || x > drawn.W)) return null;
  const col = drawn.colAt(x);
  return cols[col] === 0 ? null : col;
}

const MIN_PX = 14;
const LABEL = 30;
const LABEL_INSET = 4;
const LABEL_EMS = 2.6;

// A drawn text's size in drawing units: `units`, its size on a large screen, raised to 14px where the drawing is small.
const raised = (units, scale) => Math.max(units, MIN_PX / scale);

// The column labels' size in drawing units: as drawn on a large screen, raised to 14px where the drawing is small.
export function labelSize(scale, drawn = TALL) {
  // A bold "100s" is about 2.44em wide; capped at 2.6em for wider device fonts, it stays inside its column.
  const widest = (drawn.CW - 2 * LABEL_INSET) / LABEL_EMS;
  return Math.min(raised(LABEL, scale), widest);
}

const TALLY = 22;
// Each column's panel ends this far below BOTTOM; the counts have the band from there to the drawing's bottom.
const PANEL_BELOW = 12;
// A bold "took 6 of 6" is about 5.03em wide and "6 of 6" about 2.71em; the extra leaves room for wider device fonts.
const LONG_EM = 5.1;
const SHORT_EM = 2.8;
// The count's text box is about 1.19em tall.
const TALLY_BOX_EM = 1.2;

// The "took N of M" counts' size in drawing units and their words: "took N of M" ('long') where it fits its column,
// else "N of M" ('short'), else no count (null), never drawn under 14px or past the band under the columns.
export function tallyFit(scale, drawn = TALL) {
  const size = raised(TALLY, scale);
  const band = drawn.H - drawn.BOTTOM - PANEL_BELOW;
  let words = null;
  if (TALLY_BOX_EM * size <= band) {
    if (LONG_EM * size <= drawn.CW) words = 'long';
    else if (SHORT_EM * size <= drawn.CW) words = 'short';
  }
  return { size, words };
}

const DISK_NUMBER = 18;
// A bold "100" is about 1.79em wide and its digits about 0.72em tall; the extra leaves room for wider device fonts.
const DISK_NUMBER_EM = 2.0;
const DISK_NUMBER_HEIGHT_EM = 0.75;

// The disks' number size in drawing units, raised to 14px where the drawing is small, or none (null) where a "100" that
// size would cross the inside of a disk's ring. One size for every disk, so a table never numbers only some of them.
export function diskNumberSize(scale) {
  const size = raised(DISK_NUMBER, scale);
  return (Math.hypot(DISK_NUMBER_EM, DISK_NUMBER_HEIGHT_EM) / 2) * size <= R - 1 ? size : null;
}

// Zeros in front of a number are not written: 47 is "47", not "047".
const leading = (ds, col) => col > 0 && ds.slice(col).every((d) => d === 0);

function writtenHtml(w) {
  const row = (cls, sign, cell) => `<span class="${cls}">${sign}</span>`
    + w.places.map((c) => `<span class="${cls}">${cell(c)}</span>`).join('');
  const parts = [row('wf-head', '', (c) => HEADS[c])];
  if (w.op === '-') parts.push(row('wf-small', '', (c) => w.renamed[c] ?? ''));
  parts.push(
    row('wf-num', '', (c) => {
      if (leading(w.top, c)) return '';
      return w.renamed[c] === null ? w.top[c] : `<s>${w.top[c]}</s>`;
    }),
    row('wf-num', SIGNS[w.op], (c) => (leading(w.bottom, c) ? '' : w.bottom[c])),
    '<span class="wf-bar"></span>',
  );
  if (w.op === '+') parts.push(row('wf-small', '', (c) => w.newGroups[c] || ''));
  parts.push(row('wf-num wf-answer', '', (c) => (w.answer === null || leading(w.answer, c) ? '' : w.answer[c])));
  return parts.join('');
}

function button(label, onClick) {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = label;
  b.addEventListener('click', onClick);
  return b;
}

export function mountDiskTable(el, problem, { onSolved, onStep }) {
  const adding = problem.op === '+';
  const want = digits(problem.b);

  let table = newTable(problem);
  let firstTry = true;
  let message = '';
  let counting = false;
  let picked = null;
  let gesture = null;
  let fresh = null;
  let fading = null;
  let aloud = null;
  let drawn = TALL;
  // On a short upright phone the keypad's rows beside or under the prompt leave the table too little height to bundle,
  // so Count it keeps the keypad closed until the table is ready.
  const short = matchMedia('(orientation: portrait) and (min-width: 320px) and (max-width: 500px) and (min-height: 450px) and (max-height: 600px)');
  const waiting = () => counting && table.phase === 'work' && short.matches && countBlocker(table) !== null;

  const apply = (result) => {
    if (!result.ok) {
      firstTry = false;
      message = say(result);
      return false;
    }
    table = result.table;
    message = '';
    return true;
  };

  const disks = () => {
    const list = [];
    const row = (counts, kind, frame0) => counts.forEach((n, col) => {
      for (let i = 0; i < n; i++) list.push({ col, i, kind, ...drawn.spot(col, i, n, frame0) });
    });
    if (table.phase === 'build-a') row(table.rowA, 'edit', 0);
    else if (table.phase === 'build-b') {
      row(table.rowA, 'locked', 0);
      row(table.rowB, 'edit', 1);
    } else row(table.cols, 'work', 0);
    return list;
  };

  const root = document.createElement('div');
  root.className = 'dk';
  const holder = document.createElement('div');
  holder.className = 'dk-table';
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', `0 0 ${drawn.W} ${drawn.H}`);
  svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  svg.setAttribute('role', 'img');
  // The keyboard and switch controls, one group for each column; style.css keeps them out of sight until one has focus.
  const keys = document.createElement('div');
  keys.className = 'dk-keys';
  holder.append(svg, keys);
  const written = document.createElement('div');
  written.className = 'wf';
  written.setAttribute('role', 'group');
  written.setAttribute('aria-label', 'Written problem');
  const panel = document.createElement('div');
  panel.className = 'dk-panel';
  const keypad = createKeypad({ onSubmit: count });
  root.append(holder, written, panel);
  el.append(root);

  // The drawing keeps its shape inside its box, so the controls' layer is fitted to the drawing rather than to the box.
  // On a short upright phone (`short`) the table's box is wide and low, so where it draws larger disks the table takes
  // the wide drawing, and goes back to the tall one as the box changes; the box never depends on the drawing.
  // Shown controls must not hide the disks he is placing. Where a column of the tall drawing fits two side by side, they
  // sit in the label band above the disks. Narrower, a full column of 19 leaves no gap inside the drawing that holds one,
  // so only the focused column's controls show, stacked beside the drawing, and style.css outlines that column instead.
  // A drawing shorter than the stack (568×320) takes them side by side there instead, so they stay clear of the bar and
  // prompt. The wide drawing's label band is too low for a button, so its controls always stand beside it: stacked in
  // the strip style.css keeps for them while the box holds the stack, else side by side, and where that row has no room
  // right of the drawing a table that shows controls keeps the tall drawing. The drawing is chosen for the box without
  // that strip, so a keyboard or switch player reaching the controls, or leaving them, never sees every disk rearranged.
  // Where the written problem stands beside the table, stacked controls that `besidePlace` finds room for stand at the
  // top of the box over the free space above it instead, and style.css takes no strip for them there. On a sideways
  // window with the keypad open, where the strip would draw the column labels under 14px (`overWritten`), the stack
  // stands at the top of the box over the written problem and takes no strip either.
  // From the box's exact size: its whole-pixel client size can make a 14px floor draw at 13.98px.
  const scale = () => {
    const box = holder.getBoundingClientRect();
    return Math.min(box.width / drawn.W, box.height / drawn.H);
  };
  const roomBeside = (w, h) => {
    const right = holder.getBoundingClientRect().left + (w + WIDE.W * Math.min(w / WIDE.W, h / WIDE.H)) / 2;
    return innerWidth - right >= 2 * KEY + KEY_GAP + 10 + 6;
  };
  const fit = () => {
    const w = holder.clientWidth;
    const h = holder.clientHeight;
    // On a short upright phone the table's only right margin is the strip focus gives the stacked controls.
    const unfocused = w + parseFloat(getComputedStyle(holder).marginRight);
    const next = tableDrawing(unfocused, h, short.matches, diskControls(table).length > 0, roomBeside(unfocused, h));
    if (next !== drawn) {
      drawn = next;
      svg.setAttribute('viewBox', `0 0 ${drawn.W} ${drawn.H}`);
      // A gesture's points are in the old drawing's units.
      if (gesture) abandon();
      else renderTable();
    }
    const { W, H, CW, colX } = drawn;
    const s = scale();
    svg.style.setProperty('--dk-label-size', `${labelSize(s, drawn)}px`);
    // On the drawing, which renderTable keeps, so the counts follow a resize without redrawing the disks a drag moves.
    const tally = tallyFit(s, drawn);
    svg.style.setProperty('--dk-tally-size', `${tally.size}px`);
    svg.classList.toggle('dk-tally-short', tally.words === 'short');
    svg.classList.toggle('dk-tally-none', tally.words === null);
    const number = diskNumberSize(s);
    svg.style.setProperty('--dk-disk-size', number === null ? '' : `${number}px`);
    svg.classList.toggle('dk-disk-bare', number === null);
    keys.style.width = `${W * s}px`;
    keys.style.height = `${H * s}px`;
    keys.style.left = `${(w - W * s) / 2}px`;
    keys.style.top = `${(h - H * s) / 2}px`;
    const row = drawn === TALL && CW * s >= 2 * KEY + KEY_GAP + (keys.classList.contains('dk-keys-stack') ? BACK : 0);
    keys.classList.toggle('dk-keys-stack', !row);
    keys.classList.toggle('dk-keys-short', !row && (drawn === WIDE ? h : H * s) < STACK);
    let place = null;
    let over = false;
    if (!row) {
      const box = holder.getBoundingClientRect();
      const right = box.left + (unfocused + W * Math.min(unfocused / W, h / H)) / 2;
      place = besidePlace(box, right, written.getBoundingClientRect(), innerWidth);
      const keep = [...panel.querySelectorAll('.keypad-keys, .keypad-display, .dk-actions, .dk-prompt, .message-line')]
        .map((e) => e.getBoundingClientRect());
      over = drawn === TALL && !keypad.hidden && overWritten(box, right, unfocused, keep, innerWidth);
      // Puts a group's buttons 6px below the box's top, so their rings stop at it, clear of the lesson row above. Taken
      // from the layer's top as laid out: layout rounds (h - H * s) / 2 to a 64th of a pixel, and the rings crossed by that.
      keys.style.setProperty('--dk-top', `${6 - (keys.getBoundingClientRect().top - box.top)}px`);
    }
    keys.classList.toggle('dk-keys-top', place !== null);
    keys.classList.toggle('dk-keys-top-row', place === 'row');
    keys.classList.toggle('dk-keys-over', over);
    const ofHeight = (y) => `${(y / H) * 100}%`;
    for (const group of keys.children) {
      const col = Number(group.dataset.col);
      group.style.left = row ? `${(colX(col) / W) * 100}%` : '';
      group.style.width = row ? `${(CW / W) * 100}%` : '';
      group.style.top = row ? ofHeight(4) : '';
      group.style.height = row ? ofHeight(TOP - 4) : '';
    }
  };
  const resized = new ResizeObserver(fit);
  resized.observe(holder);

  // The page's live region stays put and only its text changes. Emptied first, so the same words twice are still heard.
  const announcer = document.getElementById('announcer');
  let announce = null;
  const tell = (text) => {
    clearTimeout(announce);
    announcer.textContent = '';
    announce = setTimeout(() => {
      announcer.textContent = text;
    }, 100);
  };

  const at = (e) => new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());

  function count(n) {
    if (apply(submitTotal(table, n))) {
      counting = false;
      render();
      onSolved({ firstTry });
      return;
    }
    render();
  }

  function tap(g) {
    const building = table.phase === 'build-a' || table.phase === 'build-b';
    if (building && g.kind === 'edit') apply(removeDisk(table, g.col));
    else if (building && (g.kind === 'column' || g.kind === 'locked')) apply(addDisk(table, g.col));
    else if (g.kind === 'disk') {
      const n = table.cols[g.col];
      if (apply(takeDisk(table, g.col))) fading = { col: g.col, ...drawn.spot(g.col, n - 1, n) };
    }
  }

  function circled(path) {
    const hits = enclosed(disks().map((d) => ({ id: `${d.col}:${d.i}`, x: d.x, y: d.y })), path);
    picked = null;
    if (hits.length === 0) return;
    const cols = hits.map((id) => Number(id.split(':')[0]));
    if (cols.length !== 10 || cols.some((c) => c !== cols[0])) {
      // Nothing has been dropped yet; bundle refuses mixed columns and not-ten before it looks at the drop column.
      apply(bundle(table, cols, cols[0]));
      return;
    }
    picked = { col: cols[0], idx: new Set(hits.map((id) => Number(id.split(':')[1]))) };
  }

  function dropGroup(dropCol) {
    if (dropCol === picked.col) return;
    const cols = [...picked.idx].map(() => picked.col);
    picked = null;
    if (apply(bundle(table, cols, dropCol))) fresh = { col: dropCol, from: table.cols[dropCol] - 1 };
  }

  function dropDisk(col, dropCol) {
    // A ones disk can never be unbundled, so dragging one anywhere just snaps it back.
    if (dropCol === col || col === 0) return;
    if (apply(unbundle(table, col, dropCol))) fresh = { col: dropCol, from: table.cols[dropCol] - 10 };
  }

  function press({ move, col }) {
    picked = null;
    const n = table.cols[col];
    const accepted = apply(moveDisk(table, move, col));
    if (accepted && move === 'take') fading = { col, ...drawn.spot(col, n - 1, n) };
    else if (accepted && move === 'bundle') fresh = { col: col + 1, from: table.cols[col + 1] - 1 };
    else if (accepted && move === 'unbundle') fresh = { col: col - 1, from: table.cols[col - 1] - 10 };
    render();
    tell(accepted ? countsLine(table) : message);
  }

  function finish(g, p) {
    if (!g.moved) tap(g);
    else if (g.kind === 'loop') circled(g.path);
    else if (g.kind === 'group') dropGroup(drawn.colAt(p.x));
    else if (g.kind === 'disk') dropDisk(g.col, drawn.colAt(p.x));
    render();
  }

  function abandon() {
    if (svg.hasPointerCapture(gesture.id)) svg.releasePointerCapture(gesture.id);
    gesture = null;
    // Only the table: rebuilding the panel would swallow the click of a second finger landing on a button.
    renderTable();
  }

  root.addEventListener('pointerdown', (e) => {
    if (gesture) {
      abandon();
      return;
    }
    if (!svg.contains(e.target) || e.button !== 0 || table.phase === 'done') return;
    const target = e.target.closest('[data-col]');
    const col = target ? Number(target.dataset.col) : null;
    const isDisk = target?.hasAttribute('data-i');
    const i = isDisk ? Number(target.dataset.i) : null;
    const start = at(e);
    const g = { id: e.pointerId, x: e.clientX, y: e.clientY, start, col, moved: false };

    if (table.phase === 'build-a' || table.phase === 'build-b') {
      if (target === null) return;
      g.kind = isDisk ? (target.classList.contains('dk-locked') ? 'locked' : 'edit') : 'column';
    } else if (!adding) {
      g.kind = 'disk';
      if (isDisk) g.nodes = [target];
      else {
        g.col = pressedColumn(start.x, scale(), table.cols, drawn, counting && countBlocker(table) === null);
        if (g.col === null) return;
        // The column's last disk, the one a tap fades, is carried from its centre so it sits under the finger.
        const n = table.cols[g.col];
        g.nodes = [svg.querySelector(`[data-col="${g.col}"][data-i="${n - 1}"]`)];
        g.start = drawn.spot(g.col, n - 1, n);
      }
    } else if (isDisk && picked?.col === col && picked.idx.has(i)) {
      g.kind = 'group';
      g.nodes = [...svg.querySelectorAll('.dk-picked')];
    } else {
      g.kind = 'loop';
      g.path = [{ x: start.x, y: start.y }];
      g.line = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
      g.line.setAttribute('class', 'dk-loop');
      svg.append(g.line);
    }
    gesture = g;
    svg.setPointerCapture(e.pointerId);
  });

  svg.addEventListener('pointermove', (e) => {
    const g = gesture;
    if (!g || e.pointerId !== g.id) return;
    if (!g.moved && Math.hypot(e.clientX - g.x, e.clientY - g.y) < TAP) return;
    g.moved = true;
    const p = at(e);
    if (g.kind === 'loop') {
      g.path.push({ x: p.x, y: p.y });
      g.line.setAttribute('points', g.path.map((q) => `${q.x},${q.y}`).join(' '));
    } else if (g.nodes) {
      for (const node of g.nodes) {
        node.setAttribute('transform', `translate(${p.x - g.start.x} ${p.y - g.start.y})`);
        node.classList.add('dk-dragging');
        // The pop animates `transform`, and while it runs it overrides the drag's transform attribute.
        node.classList.remove('dk-new');
      }
    }
  });

  svg.addEventListener('pointerup', (e) => {
    const g = gesture;
    if (!g || e.pointerId !== g.id) return;
    gesture = null;
    finish(g, at(e));
  });

  svg.addEventListener('pointercancel', (e) => {
    if (gesture && e.pointerId === gesture.id) abandon();
  });

  const diskSvg = (d) => {
    let cls = `dk-disk dk-v${d.col}`;
    if (d.kind === 'locked') cls += ' dk-locked';
    if (d.kind === 'edit' && table.phase === 'build-b') cls += ' dk-second';
    if (picked?.col === d.col && picked.idx.has(d.i)) cls += ' dk-picked';
    if (fresh?.col === d.col && d.i >= fresh.from) cls += ' dk-new';
    return `<g class="${cls}" data-col="${d.col}" data-i="${d.i}">`
      + `<circle cx="${d.x}" cy="${d.y}" r="${R}"/><text x="${d.x}" y="${d.y}" dy="0.35em">${VALUES[d.col]}</text></g>`;
  };

  function drawing() {
    const parts = [];
    const { CW, FRAME, BOTTOM, H, colX } = drawn;
    const mid = TOP + FRAME + FG / 2;
    // A label the shown controls stand in for; style.css hides only these, so a column with no controls keeps its heading.
    const keyed = new Set(diskControls(table).map((c) => c.col));
    for (const col of [2, 1, 0]) {
      const x = colX(col);
      parts.push(`<rect class="dk-col" data-col="${col}" x="${x}" y="4" width="${CW}" height="${BOTTOM + 8}" rx="18"/>`,
        `<text class="dk-label${keyed.has(col) ? ' dk-keyed' : ''}" x="${x + CW / 2}" y="44">${PLACES[col]}</text>`,
        `<line class="dk-split${table.phase === 'build-b' ? ' dk-split-on' : ''}" x1="${x + 8}" y1="${mid}" x2="${x + CW - 8}" y2="${mid}"/>`);
      if (!adding && table.phase !== 'build-a' && want[col] > 0) {
        const done = table.taken[col] === want[col];
        // Centred in its band, so a count raised past 22 units grows up and down alike.
        parts.push(`<text class="dk-tally${done ? ' dk-tally-done' : ''}" x="${x + CW / 2}" y="${(BOTTOM + PANEL_BELOW + H) / 2}" dy="0.35em">`
          + `<tspan class="dk-took">took </tspan>${table.taken[col]} of ${want[col]}</text>`);
      }
    }
    parts.push(...disks().map(diskSvg));
    if (fading) {
      parts.push(`<g class="dk-disk dk-v${fading.col} dk-fade"><circle cx="${fading.x}" cy="${fading.y}" r="${R}"/>`
        + `<text x="${fading.x}" y="${fading.y}" dy="0.35em">${VALUES[fading.col]}</text></g>`);
    }
    return parts.join('');
  }

  function prompt() {
    if (table.phase === 'build-a') return `Build ${problem.a}.`;
    if (table.phase === 'build-b') return `Now build ${problem.b} under it.`;
    if (table.phase === 'done') return 'You got it!';
    if (counting) return adding ? 'How many in all?' : 'How many are left?';
    if (!adding) return `Take away ${problem.b}. Tap a disk to take it.`;
    return table.cols.some((n) => n >= 10) ? 'Bundle 10: circle them and drag them left. Then count.' : 'Count the disks.';
  }

  function renderTable() {
    svg.setAttribute('aria-label', countsLine(table));
    svg.innerHTML = drawing();
    fresh = null;
    fading = null;
  }

  function render() {
    renderTable();
    const w = writtenForm(table);
    written.style.gridTemplateColumns = `repeat(${w.places.length + 1}, auto)`;
    written.innerHTML = writtenHtml(w);

    const lead = document.createElement('p');
    lead.className = 'dk-prompt';
    lead.textContent = prompt();
    aloud?.stop();
    const msg = document.createElement('p');
    msg.className = 'message';
    msg.setAttribute('role', 'status');
    const shown = message || (waiting() ? say(countBlocker(table)) : '');
    msg.textContent = shown;
    aloud = speakerLine(msg);
    aloud.update(shown);
    const actions = document.createElement('div');
    actions.className = 'dk-actions';
    if (table.phase === 'build-a' || table.phase === 'build-b') {
      actions.append(button('Built it', () => {
        apply(confirmBuild(table));
        render();
      }));
    } else if (table.phase === 'work') {
      const b = button('Count it', () => {
        counting = !counting;
        render();
      });
      b.setAttribute('aria-pressed', String(counting));
      actions.append(b);
    }
    const info = document.createElement('div');
    info.className = 'dk-info';
    info.append(lead, aloud.line, actions);
    // Redrawing the panel drops focus, so a keyboard user stays on the keypad's 1, or on the action button it replaced.
    const onKeypad = keypad.contains(document.activeElement);
    const onAction = panel.querySelector('.dk-actions')?.contains(document.activeElement) ?? false;
    keypad.hidden = !(counting && table.phase === 'work') || waiting();
    panel.replaceChildren(info, keypad);
    if ((onKeypad || onAction) && !keypad.hidden) keypad.querySelector('.key-digit').focus({ preventScroll: true });
    else if (onAction || onKeypad) actions.querySelector('button')?.focus({ preventScroll: true });
    renderKeys();
    onStep?.({ table, counting });
  }

  function renderKeys() {
    const groups = new Map();
    for (const control of diskControls(table)) {
      if (!groups.has(control.col)) {
        const group = document.createElement('div');
        group.dataset.col = control.col;
        groups.set(control.col, group);
      }
      const b = button(GLYPHS[control.move], () => press(control));
      b.setAttribute('aria-label', control.label);
      groups.get(control.col).append(b);
    }
    const pressed = keys.contains(document.activeElement) ? document.activeElement.getAttribute('aria-label') : null;
    keys.replaceChildren(...groups.values());
    // Redrawing drops focus, so a keyboard or switch user stays on the control they pressed.
    if (pressed !== null) {
      const again = [...keys.querySelectorAll('button')].find((b) => b.getAttribute('aria-label') === pressed);
      again?.focus({ preventScroll: true });
    }
    // Fitted only once focus is back: on a narrow phone focus sizes the table's box (style.css), and a fit in between
    // would size the controls for the box without focus, which ends the same size, so nothing would refit it.
    fit();
  }

  short.addEventListener('change', render);
  render();
  return () => {
    short.removeEventListener('change', render);
    resized.disconnect();
    clearTimeout(announce);
    announcer.textContent = '';
    aloud.stop();
    root.remove();
  };
}
