import { newTree, tryFill, isDone } from '../breakapart.js';
import { countRegroups } from '../problems.js';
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
export const WIDE = {
  name: 'ba-wide', W: 1000, H: 580, R: 46, TOP: 70, stem: 20, PARTS: 200, PLACES: 370, TOTAL: 520, totalX: 630, gap: 12,
  spread: { 2: [-100, 100], 3: [-150, 0, 150] }, placeAt: { 2: 80, 3: 110 }, twoLines: { 2: false, 3: false },
  meet: 0,
};
export const COMPACT = {
  name: 'ba-compact', W: 1000, H: 416, R: 56, TOP: 31, stem: 22, PARTS: 120, PLACES: 242, TOTAL: 356, totalX: 620,
  gap: 12, spread: { 2: [-100, 100], 3: [-130, 0, 130] }, placeAt: { 2: 125, 3: 60 }, twoLines: { 2: false, 3: true },
  lineGap: 28, meet: Math.PI / 4,
};
const PLACE_NAMES = ['ones', 'tens', 'hundreds'];
const sign = (op) => (op === '+' ? '+' : '−');

// Every bubble, branch and sum anchor of problem's tree in layout L once filled answers are in. Bubbles and branches
// come in step order: a's parts, b's parts, place results, total. A branch joins the bubbles it touches, and sums holds
// only the sums drawn at filled.
export function treeShape(problem, L, filled) {
  const { steps } = newTree(problem);
  const { R } = L;
  const k = steps.filter((s) => s.kind === 'split-a').length;
  const totalAt = steps.length - 1;
  const bubbles = steps.map((step, i) => {
    const j = i % k;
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
      branches.push({ x1: from, y1: L.TOP + L.stem, x2: x, y2: y - R, joins: [i] });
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
  const borrows = problem.op === '-' && countRegroups(problem) > 0;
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
    bubbles.forEach(({ x, y, r }, i) => {
      const state = i < now ? 'ba-filled' : i === now ? 'ba-now' : 'ba-empty';
      parts.push(`<g class="ba-bubble ${state}"><circle cx="${x}" cy="${y}" r="${r}"/>`
        + (i < now ? `<text x="${x}" y="${y}">${tree.filled[i]}</text>` : '') + '</g>');
    });

    const wrap = document.createElement('div');
    wrap.className = `ba-tree ${L.name}`;
    wrap.innerHTML = `<svg viewBox="0 0 ${L.W} ${L.H}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Break apart ${problem.a} ${sign(problem.op)} ${problem.b}">${parts.join('')}</svg>`;
    return wrap;
  };
  const drawing = () => [drawn(WIDE), drawn(COMPACT)];

  const ask = () => {
    if (isDone(tree)) return 'All done!';
    const step = steps[tree.filled.length];
    const place = PLACE_NAMES[step.place];
    if (step.kind === 'split-a' && borrows) {
      return `Split ${problem.a} so you can take away ${problem.b}. ${place[0].toUpperCase()}${place.slice(1)} part?`;
    }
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
