import { newTree, tryFill, isDone, unitForm } from '../breakapart.js';
import { placeWord } from '../disks.js';
import { say } from '../messages.js';
import { createKeypad } from './keypad.js';
import { speakerLine } from './speaker-view.js';

// Each layout's sizes, in the drawing's own units, keyed by the number of places where they differ. style.css shows the
// compact one where a window, such as a short sideways phone, an upright phone up to 461px wide, or up to 500px wide and
// 601-838px tall, or an upright window wider than 500px and up to 857px tall, leaves the tree too little room for the
// wide one's numbers. Its bigger numbers need bigger bubbles, sized for three digits because no
// sum the game deals goes past 999, and on three places each place's sum breaks after its sign onto two lines, lineGap
// above and below its bubble's middle, because one line leaves no room for the bubble beside it. Each place's branch
// meets the total's bubble on its edge, turned from its top toward the place by up to meet radians: the compact rows
// sit so close that a branch to the top would run almost flat, along the bottom of the place bubbles it passes. The
// wide three-place row sits further right so a hundreds sum such as "900 − 800 =" fits between the left edge and its
// bubble, while the ones bubble's outline stays inside the right edge.
// When a is renamed in units, each of its parts is a box with rounded corners, w wide by place, its count over its word
// on lines set off its middle by lines, a little low because the text's ink reaches further above its middle than
// below. Each box fits its place's widest count and word ("19 ones", "19 tens", "9 hundreds") at the bubble text's
// size. The boxes sit in a row under a, gap apart; on three places in the compact tree they fill the room left of b's
// first part, and sit a little lower than b's parts to keep the branch to the ones 8 units off the tens.
export const WIDE = {
  name: 'ba-wide', W: 1000, H: 580, R: 46, TOP: 70, stem: 20, PARTS: 200, PLACES: 370, TOTAL: 520, totalX: 630, gap: 12,
  spread: { 2: [-100, 100], 3: [-150, 0, 150] }, placeAt: { 2: 80, 3: 110 }, twoLines: { 2: false, 3: false },
  meet: 0, units: { y: 200, h: 92, r: 20, lines: [-16, 20], w: [106, 98, 185], gap: { 2: 98, 3: 40 } },
};
export const COMPACT = {
  name: 'ba-compact', W: 1000, H: 416, R: 56, TOP: 31, stem: 22, PARTS: 120, PLACES: 242, TOTAL: 356, totalX: 620,
  gap: 12, spread: { 2: [-100, 100], 3: [-130, 0, 130] }, placeAt: { 2: 125, 3: 60 }, twoLines: { 2: false, 3: true },
  lineGap: 28, meet: Math.PI / 4,
  units: { y: 124, h: 100, r: 16, lines: [-20, 26], w: [140, 128, 262], gap: { 2: 66, 3: 11 } },
};
// Half the 8-unit outline style.css draws on the part being filled in, kept inside the drawing.
const OUTLINE = 4;
const PLACE_NAMES = ['ones', 'tens', 'hundreds'];
const sign = (op) => (op === '+' ? '+' : '−');

// Every bubble, branch and sum anchor of problem's tree in layout L once filled answers are in. Bubbles and branches
// come in step order: a's parts, b's parts, place results, total. A bubble is a circle, or for a part in units a box
// w by h with corners of radius r and the two lines its words sit on. A branch joins the bubbles it touches, and sums
// holds only the sums drawn at filled.
export function treeShape(problem, L, filled) {
  const { steps } = newTree(problem);
  const { R } = L;
  const k = steps.filter((s) => s.kind === 'split-a').length;
  const totalAt = steps.length - 1;
  const U = L.units;
  const widths = steps.filter((s) => s.units).map((s) => U.w[s.place]);
  const row = widths.reduce((t, w) => t + w, 0) + U.gap[k] * (widths.length - 1);
  let left = Math.max(OUTLINE, 250 - row / 2);
  const bubbles = steps.map((step, i) => {
    const j = i % k;
    if (step.units) {
      const w = U.w[step.place];
      const x = left + w / 2;
      left += w + U.gap[k];
      return { x, y: U.y, w, h: U.h, r: U.r, lines: U.lines.map((dy) => ({ x, y: U.y + dy })) };
    }
    if (step.kind === 'split-a') return { x: 250 + L.spread[k][j], y: L.PARTS, r: R };
    if (step.kind === 'split-b') return { x: 750 + L.spread[k][j], y: L.PARTS, r: R };
    if (step.kind === 'place') return { x: (L.W * (j + 0.5)) / k + L.placeAt[k], y: L.PLACES, r: R };
    return { x: L.totalX, y: L.TOTAL, r: R };
  });
  const total = bubbles[totalAt];
  const branches = [];
  const sums = [];
  steps.forEach((step, i) => {
    const { x, y } = bubbles[i];
    if (step.kind === 'split-a' || step.kind === 'split-b') {
      const from = step.kind === 'split-a' ? 250 : 750;
      branches.push({ x1: from, y1: L.TOP + L.stem, x2: x, y2: y - (step.units ? U.h / 2 : R), joins: [i] });
    }
    if (step.kind === 'place') {
      const turn = Math.max(-L.meet, Math.min(L.meet, Math.atan2(x - total.x, total.y - y - R)));
      const x2 = total.x + R * Math.sin(turn);
      const y2 = total.y - R * Math.cos(turn);
      branches.push({ x1: x, y1: y + R, x2, y2, joins: [i, totalAt] });
      if (filled > k + (i % k)) {
        const at = x - R - L.gap;
        const lines = L.twoLines[k] ? [{ x: at, y: y - L.lineGap }, { x: at, y: y + L.lineGap }] : [{ x: at, y }];
        sums.push({ step: i, lines });
      }
    }
    if (step.kind === 'total' && filled >= totalAt) sums.push({ step: i, lines: [{ x: x - R - L.gap, y }] });
  });
  return { bubbles, branches, sums };
}

export function mountBreakApart(el, problem, { onSolved, onStep }) {
  let tree = newTree(problem);
  let firstTry = true;
  let message = '';

  const { steps } = tree;
  const k = steps.filter((s) => s.kind === 'split-a').length;
  const totalAt = steps.length - 1;
  const firstPlaceAt = 2 * k;
  const placeResults = () => tree.filled.slice(firstPlaceAt, totalAt);

  const fill = (n) => {
    const result = tryFill(tree, n);
    if (!result.ok) {
      firstTry = false;
      message = say(result);
      render();
      return;
    }
    tree = result.tree;
    message = '';
    render();
    if (isDone(tree)) onSolved({ firstTry });
  };

  const drawn = (L) => {
    const { TOP } = L;
    const now = tree.filled.length;
    const { bubbles, branches, sums } = treeShape(problem, L, now);
    const parts = [
      `<text class="ba-whole" x="250" y="${TOP}">${problem.a}</text>`,
      `<text class="ba-whole" x="500" y="${TOP}">${sign(problem.op)}</text>`,
      `<text class="ba-whole" x="750" y="${TOP}">${problem.b}</text>`,
    ];
    steps.forEach((step, i) => {
      const branch = branches.find(({ joins }) => joins[0] === i);
      if (branch) {
        const { x1, y1, x2, y2 } = branch;
        parts.push(`<line class="ba-branch" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`);
      }
      const sum = sums.find((s) => s.step === i);
      if (!sum) return;
      const [first, second] = sum.lines;
      if (step.kind === 'total') {
        parts.push(`<text class="ba-eq" x="${first.x}" y="${first.y}">${placeResults().join(' + ')} =</text>`);
      } else {
        parts.push(second
          ? `<text class="ba-eq"><tspan x="${first.x}" y="${first.y}">${step.x} ${sign(problem.op)}</tspan>`
            + `<tspan x="${second.x}" y="${second.y}">${step.y} =</tspan></text>`
          : `<text class="ba-eq" x="${first.x}" y="${first.y}">${step.x} ${sign(problem.op)} ${step.y} =</text>`);
      }
    });
    bubbles.forEach(({ x, y, r, w, h, lines }, i) => {
      const state = i < now ? 'ba-filled' : i === now ? 'ba-now' : 'ba-empty';
      const n = tree.filled[i];
      const shape = w
        ? `<rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="${r}"/>`
        : `<circle cx="${x}" cy="${y}" r="${r}"/>`;
      const words = i >= now ? ''
        : w ? `<text><tspan x="${lines[0].x}" y="${lines[0].y}">${n}</tspan>`
          + `<tspan class="ba-unit" x="${lines[1].x}" y="${lines[1].y}">${placeWord(steps[i].place, n)}</tspan></text>`
          : `<text x="${x}" y="${y}">${n}</text>`;
      parts.push(`<g class="ba-bubble ${state}">${shape}${words}</g>`);
    });

    // The rename is said once every part of it is in, so a screen reader hears the whole of a in units.
    const renamed = steps.every((s, i) => !s.units || i < now) && unitForm(tree);
    const label = `Break apart ${problem.a} ${sign(problem.op)} ${problem.b}`
      + (renamed ? `. ${problem.a} renamed as ${renamed}` : '');
    const wrap = document.createElement('div');
    wrap.className = `ba-tree ${L.name}`;
    wrap.innerHTML = `<svg viewBox="0 0 ${L.W} ${L.H}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${label}">${parts.join('')}</svg>`;
    return wrap;
  };
  const drawing = () => [drawn(WIDE), drawn(COMPACT)];

  const ask = () => {
    if (isDone(tree)) return 'All done!';
    const step = steps[tree.filled.length];
    const place = PLACE_NAMES[step.place];
    if (step.units) return `Unbundle ${problem.a} to take away ${problem.b}. How many ${place}?`;
    if (step.kind === 'split-a') return `What is the ${place} part of ${problem.a}?`;
    if (step.kind === 'split-b') return `What is the ${place} part of ${problem.b}?`;
    if (step.kind === 'place') return `${step.x} ${sign(problem.op)} ${step.y} = ?`;
    return `${placeResults().join(' + ')} = ?`;
  };

  const root = document.createElement('div');
  root.className = 'ba';
  el.append(root);
  let aloud = null;
  let keypad = null;

  function render() {
    aloud?.stop();
    const msg = document.createElement('p');
    msg.className = 'message';
    msg.setAttribute('role', 'status');
    msg.textContent = message;
    aloud = speakerLine(msg);
    aloud.update(message);

    const prompt = document.createElement('p');
    prompt.className = 'ba-prompt';
    prompt.textContent = ask();
    // Every redraw builds a new keypad, so a keyboard user who pressed ✓ is put back on its 1 instead of the page.
    const keepFocus = keypad !== null && keypad.contains(document.activeElement);
    keypad = createKeypad({ onSubmit: fill });
    // Hidden rather than dimmed once solved, so the finished tree has room above the reward strip on a phone.
    keypad.hidden = isDone(tree);
    const pad = document.createElement('div');
    pad.className = 'ba-pad';
    pad.append(prompt, keypad);

    root.replaceChildren(...drawing(), aloud.line, pad);
    if (keepFocus && !isDone(tree)) keypad.querySelector('.key-digit').focus({ preventScroll: true });
    onStep?.({ tree });
  }

  render();
  return () => {
    aloud.stop();
    root.remove();
  };
}
