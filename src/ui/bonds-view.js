import { newBond, tryFill, isDone } from '../bonds.js';
import { say, ROUND_NAMES } from '../messages.js';
import { createKeypad } from './keypad.js';
import { speakerLine } from './speaker-view.js';

const W = 1000;
const H = 580;
const R = 46;
const TOP = 70;
const PARTS = 210;
const EQ_X = 640;
const EQ_Y = [350, 490];
const sign = (op) => (op === '+' ? '+' : '−');

export function mountBonds(el, problem, { onSolved, onStep }) {
  let bond = newBond(problem);
  let firstTry = true;
  let message = '';

  const { steps } = bond;
  const splitX = problem.op === '+' ? 700 : 300;
  const spots = [
    { x: splitX - 110, y: PARTS },
    { x: splitX + 110, y: PARTS },
    { x: EQ_X, y: EQ_Y[0] },
    { x: EQ_X, y: EQ_Y[1] },
  ];

  const fill = (n) => {
    const result = tryFill(bond, n);
    if (!result.ok) {
      firstTry = false;
      message = say(result);
      render();
      return;
    }
    bond = result.bond;
    message = '';
    render();
    if (isDone(bond)) onSolved({ firstTry });
  };

  const drawing = () => {
    const now = bond.filled.length;
    const parts = [
      `<text class="ba-whole" x="300" y="${TOP}">${problem.a}</text>`,
      `<text class="ba-whole" x="500" y="${TOP}">${sign(problem.op)}</text>`,
      `<text class="ba-whole" x="700" y="${TOP}">${problem.b}</text>`,
      `<line class="ba-branch" x1="${splitX}" y1="${TOP + 30}" x2="${spots[0].x}" y2="${PARTS - R}"/>`,
      `<line class="ba-branch" x1="${splitX}" y1="${TOP + 30}" x2="${spots[1].x}" y2="${PARTS - R}"/>`,
    ];
    // Each equation appears once both numbers on its left are known: the first part, then the first equation's answer.
    [[2, 1], [3, 3]].forEach(([i, knownAt]) => {
      const { x, y, op } = steps[i];
      if (now >= knownAt) {
        parts.push(`<text class="ba-eq" x="${EQ_X - R - 14}" y="${spots[i].y}">${x} ${sign(op)} ${y} =</text>`);
      }
    });
    spots.forEach(({ x, y }, i) => {
      const state = i < now ? 'ba-filled' : i === now ? 'ba-now' : 'ba-empty';
      parts.push(`<g class="ba-bubble ${state}"><circle cx="${x}" cy="${y}" r="${R}"/>`
        + (i < now ? `<text x="${x}" y="${y}">${bond.filled[i]}</text>` : '') + '</g>');
    });

    const wrap = document.createElement('div');
    wrap.className = 'ba-tree';
    wrap.innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Number bond for ${problem.a} ${sign(problem.op)} ${problem.b}">${parts.join('')}</svg>`;
    return wrap;
  };

  const ask = () => {
    if (isDone(bond)) return 'All done!';
    const step = steps[bond.filled.length];
    if (step.kind === 'gap') return `How many from ${step.from} to the next ${ROUND_NAMES[step.unit]}?`;
    if (step.kind === 'round') return `Which ${ROUND_NAMES[step.unit]} comes just after ${step.after}?`;
    if (step.kind === 'rest') return `${step.whole} is ${step.part} and what?`;
    return `${step.x} ${sign(step.op)} ${step.y} = ?`;
  };

  const root = document.createElement('div');
  root.className = 'nb';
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
    // Hidden rather than dimmed once solved, so the finished bond has room above the reward strip on a phone.
    keypad.hidden = isDone(bond);
    const pad = document.createElement('div');
    pad.className = 'ba-pad';
    pad.append(prompt, keypad);

    root.replaceChildren(drawing(), aloud.line, pad);
    if (keepFocus && !isDone(bond)) keypad.querySelector('.key-digit').focus({ preventScroll: true });
    onStep?.({ bond });
  }

  render();
  return () => {
    aloud.stop();
    root.remove();
  };
}
