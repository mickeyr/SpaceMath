import { newTable, addDisk, removeDisk, confirmBuild, bundle, unbundle, takeDisk, submitTotal } from '../disks.js';
import { digits } from '../problems.js';
import { enclosed } from '../lasso.js';
import { say } from '../messages.js';
import { writtenForm } from '../written.js';
import { createKeypad } from './keypad.js';
import { speakerLine } from './speaker-view.js';

const P = 52;
const R = 23;
const PAD = 13;
const CW = 2 * P + 2 * PAD;
const GAP = 14;
const W = 3 * CW + 2 * GAP;
const TOP = 66;
const FRAME = 5 * P;
const FG = 26;
const BOTTOM = TOP + 2 * FRAME + FG;
const H = BOTTOM + 60;
const TAP = 10;
const LABELS = ['1s', '10s', '100s'];
const VALUES = [1, 10, 100];
const HEADS = ['O', 'T', 'H'];
const SIGNS = { '+': '+', '-': '−' };

// Hundreds sit on the left, as on a paper place-value chart.
const colX = (col) => (2 - col) * (CW + GAP);
const colAt = (x) => 2 - Math.max(0, Math.min(2, Math.floor((x + GAP / 2) / (CW + GAP))));

// Disks fill two side-by-side files in ten-frames of 2 × 5, so 19 fit as one full ten and nine more.
function spot(col, i, n, frame0 = 0) {
  const x = colX(col) + PAD + P / 2 + (i % 2) * P;
  // Unbundling twice into one column can push it past 20; squeeze rather than spill out of the column.
  const y = n > 20
    ? Math.floor(i / 2) * ((2 * FRAME + FG - P) / (Math.ceil(n / 2) - 1))
    : (frame0 + Math.floor(i / 10)) * (FRAME + FG) + Math.floor((i % 10) / 2) * P;
  return { x, y: TOP + P / 2 + y };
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
      for (let i = 0; i < n; i++) list.push({ col, i, kind, ...spot(col, i, n, frame0) });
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
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  svg.setAttribute('role', 'img');
  holder.append(svg);
  const written = document.createElement('div');
  written.className = 'wf';
  written.setAttribute('role', 'group');
  written.setAttribute('aria-label', 'Written problem');
  const panel = document.createElement('div');
  panel.className = 'dk-panel';
  const keypad = createKeypad({ onSubmit: count });
  root.append(holder, written, panel);
  el.append(root);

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
      if (apply(takeDisk(table, g.col))) fading = { col: g.col, ...spot(g.col, n - 1, n) };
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

  function finish(g, p) {
    if (!g.moved) tap(g);
    else if (g.kind === 'loop') circled(g.path);
    else if (g.kind === 'group') dropGroup(colAt(p.x));
    else if (g.kind === 'disk') dropDisk(g.col, colAt(p.x));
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
      if (!isDisk) return;
      g.kind = 'disk';
      g.nodes = [target];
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
    const mid = TOP + FRAME + FG / 2;
    for (const col of [2, 1, 0]) {
      const x = colX(col);
      parts.push(`<rect class="dk-col" data-col="${col}" x="${x}" y="4" width="${CW}" height="${BOTTOM + 8}" rx="18"/>`,
        `<text class="dk-label" x="${x + CW / 2}" y="44">${LABELS[col]}</text>`,
        `<line class="dk-split${table.phase === 'build-b' ? ' dk-split-on' : ''}" x1="${x + 8}" y1="${mid}" x2="${x + CW - 8}" y2="${mid}"/>`);
      if (!adding && table.phase !== 'build-a' && want[col] > 0) {
        const done = table.taken[col] === want[col];
        parts.push(`<text class="dk-tally${done ? ' dk-tally-done' : ''}" x="${x + CW / 2}" y="${BOTTOM + 44}">took ${table.taken[col]} of ${want[col]}</text>`);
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
    const shown = table.phase === 'build-a' ? table.rowA : table.phase === 'build-b' ? table.rowB : table.cols;
    svg.setAttribute('aria-label', [2, 1, 0].map((c) => `${LABELS[c]}: ${shown[c]}`).join(', '));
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
    msg.textContent = message;
    aloud = speakerLine(msg);
    aloud.update(message);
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
    keypad.hidden = !(counting && table.phase === 'work');
    panel.replaceChildren(info, keypad);
    if ((onKeypad || onAction) && !keypad.hidden) keypad.querySelector('.key-digit').focus({ preventScroll: true });
    else if (onAction) actions.querySelector('button')?.focus({ preventScroll: true });
    onStep?.({ table, counting });
  }

  render();
  return () => {
    aloud.stop();
    root.remove();
  };
}
