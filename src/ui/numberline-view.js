import { newLine, tryHop, submitTotal, isLanded, isDone } from '../numberline.js';
import { solve } from '../problems.js';
import { say } from '../messages.js';
import { createKeypad } from './keypad.js';
import { speakerLine } from './speaker-view.js';

const W = 1000;
const H = 240;
const BASE = 170;
const LABEL_FONT = 32;
const LABEL_GAP = 70;

const signOf = (d) => (d > 0 ? '+' : '−');

// The no-break space keeps the sign on "hop"'s line when the narrow prompt column wraps.
export const sizePrompt = (dir) => `How big is your ${signOf(dir)}\u00a0hop?`;

export function lineScale(reach) {
  const lo = Math.min(...reach);
  const span = Math.max(...reach) - lo;
  const pad = span * 0.08;
  return (v) => ((v - lo + pad) / (span + 2 * pad)) * W;
}

const arcHeight = (x1, x2) => Math.min(110, 24 + Math.abs(x2 - x1) * 0.6);

// Estimated from the character count, since the labels are only digits and a sign: 0.7em covers a bold digit, and
// with no descenders the text stands about 0.75em above its baseline.
function labelBox(text, x, y) {
  const half = (text.length * 0.7 * LABEL_FONT) / 2;
  return { x, y, left: x - half, right: x + half, top: y - 0.75 * LABEL_FONT, bottom: y };
}

const overlaps = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

// Placed in hop order and never moved for a later hop, so drawing the next hop leaves the older labels where they were.
export function hopLabels(arcs, x) {
  const placed = [];
  for (const { from, to, text } of arcs) {
    const x1 = x(from);
    const x2 = x(to);
    const mid = (x1 + x2) / 2;
    const natural = BASE - arcHeight(x1, x2) - 12;
    const heights = [];
    for (let y = natural; labelBox(text, mid, y).top >= 0; y -= LABEL_FONT) heights.push(y);
    const free = (box) => box.left >= 0 && box.right <= W && box.top >= 0 && box.bottom <= H
      && placed.every((p) => !overlaps(box, p));
    const overArc = (box) => box.left < Math.max(x1, x2) && box.right > Math.min(x1, x2);
    const half = labelBox(text, 0, 0).right;
    const distance = (box) => Math.hypot(box.x - mid, box.y - natural);
    // A wide arc has room above for its natural height only, but room to slide along its own span.
    const sideways = heights
      .flatMap((y) => placed.flatMap((p) => [labelBox(text, p.right + 4 + half, y), labelBox(text, p.left - 4 - half, y)]))
      .filter((box) => free(box) && overArc(box))
      .sort((a, b) => distance(a) - distance(b) || b.y - a.y || a.x - b.x)[0];
    // A long run of tiny hops can't all fit, so only the newest label is kept clear of the one before it.
    const before = placed.at(-1);
    placed.push(heights.map((y) => labelBox(text, mid, y)).find(free)
      ?? sideways
      ?? heights.map((y) => labelBox(text, mid, y)).find((box) => !before || !overlaps(box, before))
      ?? labelBox(text, mid, natural));
  }
  return placed;
}

function button(label, onClick) {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = label;
  b.addEventListener('click', onClick);
  return b;
}

export function mountNumberLine(el, problem, { onSolved, onStep, mode = 'direct', onMode, canChooseMode = true }) {
  const answer = solve(problem);
  let x;

  let dir = problem.op === '+' || mode === 'count-up' ? 1 : -1;

  let line = newLine(problem, mode);
  let firstTry = true;
  let message = '';
  let pending = null;

  const refuse = (refusal) => {
    firstTry = false;
    message = say(refusal);
  };

  const countingUp = () => line.mode === 'count-up';

  // He has switched and sees the new line before onMode runs, so the caller may replace the whole screen.
  const chooseMode = (chosen) => {
    line = newLine(problem, chosen);
    dir = chosen === 'count-up' ? 1 : -1;
    pending = null;
    message = '';
    render();
    onMode?.(chosen);
  };

  const giveTotal = (n) => {
    const result = submitTotal(line, n);
    if (!result.ok) {
      refuse(result);
      render();
      return;
    }
    line = result.line;
    message = '';
    render();
    onSolved({ firstTry });
  };

  const chooseSize = (size) => {
    // An impossible landing makes tryHop check the size alone, so a bad hop is refused before the child is asked where it lands.
    const probe = tryHop(line, dir * size, NaN);
    if (probe.reason === 'wrong-landing') {
      pending = size;
      message = '';
    } else {
      refuse(probe);
    }
    render();
  };

  const land = (landing) => {
    const result = tryHop(line, dir * pending, landing);
    if (!result.ok) {
      refuse(result);
      render();
      return;
    }
    line = result.line;
    pending = null;
    message = '';
    render();
    if (isDone(line)) onSolved({ firstTry });
  };

  const arc = ({ from, to, text, className }, label) => {
    const x1 = x(from);
    const x2 = x(to);
    const h = arcHeight(x1, x2);
    const mid = (x1 + x2) / 2;
    return `<path class="${className}" d="M ${x1} ${BASE} Q ${mid} ${BASE - 2 * h} ${x2} ${BASE}"/>`
      + `<text class="${className}-label" x="${label.x}" y="${label.y}">${text}</text>`;
  };

  const drawing = () => {
    // In count back the answer's own spot is never marked, though the line stretches to hold it or a hop past it.
    // In count up the spot to reach is a, given in the problem, so it is marked and labelled.
    const start = countingUp() ? problem.b : problem.a;
    const goal = countingUp() ? problem.a : null;
    const reach = [start, countingUp() ? goal : answer, line.at, ...line.hops.map((hop) => hop.to)];
    if (pending !== null) reach.push(line.at + dir * pending);
    x = lineScale(reach);

    const parts = [`<line class="nl-axis" x1="0" y1="${BASE}" x2="${W}" y2="${BASE}"/>`];
    if (goal !== null) {
      parts.push(`<circle class="nl-ring" cx="${x(goal)}" cy="${BASE}" r="22"/>`);
    }
    const arcs = line.hops.map((hop) => ({ from: hop.from, to: hop.to, text: `${signOf(hop.to - hop.from)}${hop.size}`, className: 'nl-hop' }));
    if (pending !== null) arcs.push({ from: line.at, to: line.at + dir * pending, text: `${signOf(dir)}${pending}`, className: 'nl-pending' });
    const labels = hopLabels(arcs, x);
    arcs.forEach((a, i) => parts.push(arc(a, labels[i])));

    // Newest first, so the current spot (and the goal) is always labelled and older crowded labels are the ones dropped.
    const labelled = [line.at];
    if (goal !== null && goal !== line.at) labelled.push(goal);
    for (const v of line.hops.map((hop) => hop.from).reverse()) {
      if (labelled.every((u) => Math.abs(x(u) - x(v)) >= LABEL_GAP)) labelled.push(v);
    }
    for (const v of new Set([start, ...line.hops.map((hop) => hop.to)])) {
      parts.push(`<line class="nl-tick" x1="${x(v)}" y1="${BASE - 14}" x2="${x(v)}" y2="${BASE + 14}"/>`);
    }
    const place = new Map(labelled.map((v) => [v, { x: x(v), anchor: 'middle' }]));
    // The goal and the current spot must both stay readable when they are close, so they are pushed apart from their midpoint.
    if (labelled[1] === goal && Math.abs(x(goal) - x(line.at)) < LABEL_GAP) {
      const mid = (x(goal) + x(line.at)) / 2;
      const goalLeft = x(goal) < x(line.at);
      place.set(goal, { x: mid + (goalLeft ? -4 : 4), anchor: goalLeft ? 'end' : 'start' });
      place.set(line.at, { x: mid + (goalLeft ? 4 : -4), anchor: goalLeft ? 'start' : 'end' });
    }
    for (const [v, p] of place) {
      const cls = v === line.at ? ' nl-now' : v === goal ? ' nl-goal' : '';
      parts.push(`<text class="nl-num${cls}" x="${p.x}" y="${BASE + 52}" text-anchor="${p.anchor}">${v}</text>`);
    }
    parts.push(`<g class="nl-ship" transform="translate(${x(line.at)} ${BASE})"><circle r="13"/><path d="M -9 -10 L 0 -34 L 9 -10 Z"/></g>`);

    const wrap = document.createElement('div');
    wrap.className = 'nl-line';
    wrap.innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Number line at ${line.at}">${parts.join('')}</svg>`;
    return wrap;
  };

  const root = document.createElement('div');
  root.className = 'nl';
  const modes = document.createElement('div');
  modes.className = 'nl-modes';
  // The message and the prompt are live regions, and a screen reader misses a live region that is inserted or re-inserted, so they are made once and render() only rewrites their text.
  const msg = document.createElement('p');
  msg.className = 'message';
  msg.setAttribute('role', 'status');
  const aloud = speakerLine(msg);
  const hops = document.createElement('div');
  hops.className = 'nl-hops';
  const prompt = document.createElement('p');
  prompt.className = 'nl-prompt';
  prompt.setAttribute('aria-live', 'polite');
  prompt.setAttribute('aria-atomic', 'true');
  const pad = document.createElement('div');
  pad.className = 'nl-pad';
  pad.append(prompt);
  if (problem.op === '-' && canChooseMode) root.append(modes);
  root.append(aloud.line, hops, pad);
  el.append(root);
  let picture = null;
  let keypad = null;

  function render() {
    const done = isDone(line);
    const askingTotal = isLanded(line) && !done;

    picture?.remove();
    picture = drawing();
    root.prepend(picture);

    // The message holds text only right after a refusal, so a repeated refusal is written again and read again, and an empty message is written only to clear one.
    if (message || msg.textContent) {
      msg.textContent = message;
      aloud.update(message);
    }

    const flip = button('Flip ⇄', () => {
      dir = -dir;
      pending = null;
      message = '';
      render();
    });
    flip.disabled = done || askingTotal;
    hops.replaceChildren(flip);

    // The method is his to pick only until the first hop; the picked one stays lit so he can see which he is doing.
    modes.replaceChildren();
    for (const [choice, label] of [['direct', `Count back from ${problem.a}`], ['count-up', `Count up from ${problem.b}`]]) {
      const b = button(label, () => chooseMode(choice));
      b.setAttribute('aria-pressed', String((line.mode ?? 'direct') === choice));
      b.disabled = line.hops.length > 0 || done;
      modes.append(b);
    }

    const text = done ? (countingUp() ? `You hopped ${line.total} in all!` : 'Landed!')
      : askingTotal ? 'How far did you hop in all?'
        : pending !== null ? `Hop ${signOf(dir)}${pending}. Where do you land?`
          : sizePrompt(dir);
    if (prompt.textContent !== text) prompt.textContent = text;
    // Every redraw builds a new keypad, so a keyboard user who pressed ✓ is put back on its 1 instead of the page.
    const keepFocus = keypad !== null && keypad.contains(document.activeElement);
    keypad?.remove();
    keypad = createKeypad({ onSubmit: (n) => (askingTotal ? giveTotal(n) : pending !== null ? land(n) : chooseSize(n)) });
    keypad.inert = done;
    pad.append(keypad);
    if (keepFocus && !done) keypad.querySelector('.key-digit').focus();
    onStep?.({ line, dir, pending });
  }

  render();
  return () => {
    aloud.stop();
    root.remove();
  };
}
