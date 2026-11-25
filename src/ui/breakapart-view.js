import { newTree, tryFill, isDone } from '../breakapart.js';
import { countRegroups } from '../problems.js';
import { say } from '../messages.js';
import { createKeypad } from './keypad.js';
import { speakerLine } from './speaker-view.js';

const W = 1000;
const H = 580;
const R = 46;
const TOP = 70;
const PARTS = 200;
const PLACES = 370;
const TOTAL = 520;
const PLACE_NAMES = ['ones', 'tens', 'hundreds'];
const sign = (op) => (op === '+' ? '+' : '−');

export function mountBreakApart(el, problem, { onSolved, onStep }) {
  const borrows = problem.op === '-' && countRegroups(problem) > 0;
  let tree = newTree(problem);
  let firstTry = true;
  let message = '';

  const { steps } = tree;
  const k = steps.filter((s) => s.kind === 'split-a').length;
  const spread = k === 3 ? [-150, 0, 150] : [-100, 100];
  const slot = (j) => (W * (j + 0.5)) / k;
  const totalAt = steps.length - 1;
  const firstPlaceAt = 2 * k;
  const placeResults = () => tree.filled.slice(firstPlaceAt, totalAt);

  // Where each step's bubble sits, in step order: a's parts, b's parts, place results, total.
  const spots = steps.map((step, i) => {
    const j = i % k;
    if (step.kind === 'split-a') return { x: 250 + spread[j], y: PARTS };
    if (step.kind === 'split-b') return { x: 750 + spread[j], y: PARTS };
    if (step.kind === 'place') return { x: slot(j) + 80, y: PLACES };
    return { x: W / 2 + 130, y: TOTAL };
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

  const drawing = () => {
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
        parts.push(`<line class="ba-branch" x1="${from}" y1="${TOP + 20}" x2="${x}" y2="${y - R}"/>`);
      }
      if (step.kind === 'place') {
        parts.push(`<line class="ba-branch" x1="${x}" y1="${y + R}" x2="${spots[totalAt].x}" y2="${TOTAL - R}"/>`);
        if (now > k + (i % k)) {
          parts.push(`<text class="ba-eq" x="${x - R - 12}" y="${y}">${step.x} ${sign(problem.op)} ${step.y} =</text>`);
        }
      }
      if (step.kind === 'total' && now >= totalAt) {
        parts.push(`<text class="ba-eq" x="${x - R - 12}" y="${y}">${placeResults().join(' + ')} =</text>`);
      }
    });
    spots.forEach(({ x, y }, i) => {
      const state = i < now ? 'ba-filled' : i === now ? 'ba-now' : 'ba-empty';
      parts.push(`<g class="ba-bubble ${state}"><circle cx="${x}" cy="${y}" r="${R}"/>`
        + (i < now ? `<text x="${x}" y="${y}">${tree.filled[i]}</text>` : '') + '</g>');
    });

    const wrap = document.createElement('div');
    wrap.className = 'ba-tree';
    wrap.innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Break apart ${problem.a} ${sign(problem.op)} ${problem.b}">${parts.join('')}</svg>`;
    return wrap;
  };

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

    root.replaceChildren(drawing(), aloud.line, pad);
    if (keepFocus && !isDone(tree)) keypad.querySelector('.key-digit').focus({ preventScroll: true });
    onStep?.({ tree });
  }

  render();
  return () => {
    aloud.stop();
    root.remove();
  };
}
