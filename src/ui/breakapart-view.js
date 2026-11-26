import { newTree, tryFill, isDone } from '../breakapart.js';
import { countRegroups } from '../problems.js';
import { say } from '../messages.js';
import { createKeypad } from './keypad.js';
import { speakerLine } from './speaker-view.js';

// Each layout's sizes, in the drawing's own units, keyed by the number of places where they differ. style.css shows the
// compact one where a short sideways phone leaves the tree too little room for the wide one's numbers. Its bigger
// numbers need bigger bubbles, sized for three digits because no sum the game deals goes past 999, and on three places
// each place's sum breaks after its sign onto two lines, lineGap above and below its bubble's middle, because one line
// leaves no room for the bubble beside it. Each place's branch meets the total's bubble on its edge, turned from its
// top toward the place by up to meet radians: the compact rows sit so close that a branch to the top would run almost
// flat, along the bottom of the place bubbles it passes.
const WIDE = {
  name: 'ba-wide', W: 1000, H: 580, R: 46, TOP: 70, stem: 20, PARTS: 200, PLACES: 370, TOTAL: 520, totalX: 630, gap: 12,
  spread: { 2: [-100, 100], 3: [-150, 0, 150] }, placeAt: { 2: 80, 3: 80 }, twoLines: { 2: false, 3: false },
  meet: 0,
};
const COMPACT = {
  name: 'ba-compact', W: 1000, H: 430, R: 56, TOP: 31, stem: 22, PARTS: 126, PLACES: 248, TOTAL: 370, totalX: 620,
  gap: 12, spread: { 2: [-100, 100], 3: [-130, 0, 130] }, placeAt: { 2: 125, 3: 60 }, twoLines: { 2: false, 3: true },
  lineGap: 28, meet: Math.PI / 4,
};
const PLACE_NAMES = ['ones', 'tens', 'hundreds'];
const sign = (op) => (op === '+' ? '+' : '−');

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

  // Where each step's bubble sits, in step order: a's parts, b's parts, place results, total.
  const spotsIn = (L) => steps.map((step, i) => {
    const j = i % k;
    if (step.kind === 'split-a') return { x: 250 + L.spread[k][j], y: L.PARTS };
    if (step.kind === 'split-b') return { x: 750 + L.spread[k][j], y: L.PARTS };
    if (step.kind === 'place') return { x: (L.W * (j + 0.5)) / k + L.placeAt[k], y: L.PLACES };
    return { x: L.totalX, y: L.TOTAL };
  });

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
    const { R, TOP } = L;
    const spots = spotsIn(L);
    const now = tree.filled.length;
    const parts = [
      `<text class="ba-whole" x="250" y="${TOP}">${problem.a}</text>`,
      `<text class="ba-whole" x="500" y="${TOP}">${sign(problem.op)}</text>`,
      `<text class="ba-whole" x="750" y="${TOP}">${problem.b}</text>`,
    ];
    steps.forEach((step, i) => {
      const { x, y } = spots[i];
      if (step.kind === 'split-a' || step.kind === 'split-b') {
        const from = step.kind === 'split-a' ? 250 : 750;
        parts.push(`<line class="ba-branch" x1="${from}" y1="${TOP + L.stem}" x2="${x}" y2="${y - R}"/>`);
      }
      if (step.kind === 'place') {
        const total = spots[totalAt];
        const turn = Math.max(-L.meet, Math.min(L.meet, Math.atan2(x - total.x, total.y - y - R)));
        const endX = total.x + R * Math.sin(turn);
        const endY = total.y - R * Math.cos(turn);
        parts.push(`<line class="ba-branch" x1="${x}" y1="${y + R}" x2="${endX}" y2="${endY}"/>`);
        if (now > k + (i % k)) {
          const at = x - R - L.gap;
          parts.push(L.twoLines[k]
            ? `<text class="ba-eq"><tspan x="${at}" y="${y - L.lineGap}">${step.x} ${sign(problem.op)}</tspan>`
              + `<tspan x="${at}" y="${y + L.lineGap}">${step.y} =</tspan></text>`
            : `<text class="ba-eq" x="${at}" y="${y}">${step.x} ${sign(problem.op)} ${step.y} =</text>`);
        }
      }
      if (step.kind === 'total' && now >= totalAt) {
        parts.push(`<text class="ba-eq" x="${x - R - L.gap}" y="${y}">${placeResults().join(' + ')} =</text>`);
      }
    });
    spots.forEach(({ x, y }, i) => {
      const state = i < now ? 'ba-filled' : i === now ? 'ba-now' : 'ba-empty';
      parts.push(`<g class="ba-bubble ${state}"><circle cx="${x}" cy="${y}" r="${R}"/>`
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
