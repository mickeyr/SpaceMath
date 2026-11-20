import { generateProblem } from './problems.js';
import { recordSolve, setLevel } from './progress.js';
import { load, save } from './store.js';
import { mountNumberLine } from './ui/numberline-view.js';
import { mountDiskTable } from './ui/disks-view.js';
import { mountBreakApart } from './ui/breakapart-view.js';
import { mountBonds } from './ui/bonds-view.js';
import { fits } from './bonds.js';

const TOOLS = {
  numberline: { label: 'Number line', mount: mountNumberLine },
  disks: { label: 'Disk table', mount: mountDiskTable },
  breakapart: { label: 'Break apart', mount: mountBreakApart },
  bonds: { label: 'Number bonds', mount: mountBonds, fits },
};

const OPS = { '+': '+', '-': '−' };
const UNSAVED = "Progress can't be saved on this device right now.";

let storage;
try {
  storage = window.localStorage;
} catch {
  // load and save already treat a storage that throws as unreadable and unwritable
  storage = null;
}

const loaded = load(storage);
let progress = loaded.progress;
let notice = loaded.status === 'recovered' ? "Couldn't read your saved game. Starting fresh." : '';
let op = '+';
let tool = Object.keys(TOOLS)[0];

const app = document.getElementById('app');
document.addEventListener('gesturestart', (e) => e.preventDefault());

function h(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function button(label, onClick, className = '') {
  const b = h('button', className, label);
  b.type = 'button';
  b.addEventListener('click', onClick);
  return b;
}

function choice(title, options, isOn, pick) {
  const group = h('section', 'choice');
  group.append(h('h2', '', title));
  const row = h('div', 'choice-row');
  for (const [value, label] of options) {
    const b = button(label, () => {
      pick(value);
      showHome();
    });
    b.setAttribute('aria-pressed', String(isOn(value)));
    row.append(b);
  }
  group.append(row);
  return group;
}

function showHome() {
  const home = h('div', 'home');
  home.append(h('h1', '', 'Space Math'), h('p', 'ore', `Ore: ${progress.ore.iron}`));
  if (notice) home.append(h('p', 'notice', notice));
  home.append(
    choice('Add or take away?', Object.entries(OPS), (v) => v === op, (v) => { op = v; }),
    choice('Tool', Object.entries(TOOLS).map(([k, t]) => [k, t.label]), (v) => v === tool, (v) => { tool = v; }),
    choice('Level', [1, 2, 3, 4, 5].map((n) => [n, String(n)]), (v) => v === progress.level, (v) => {
      if (v !== progress.level) progress = setLevel(progress, v);
    }),
    button('Start', () => {
      notice = save(storage, progress) ? '' : UNSAVED;
      play();
    }, 'start'),
  );
  app.replaceChildren(home);
}

function play() {
  const screen = h('div', 'play');
  const bar = h('header', 'bar');
  const problemText = h('p', 'problem');
  const stats = h('p', 'stats');
  bar.append(button('Home', goHome, 'home-button'), problemText, stats);
  const area = h('div', 'tool');
  screen.append(bar);
  if (notice) screen.append(h('p', 'notice', notice));
  screen.append(area);
  app.replaceChildren(screen);

  let unmount = () => {};

  function goHome() {
    unmount();
    showHome();
  }

  function next() {
    unmount();
    area.replaceChildren();
    const problem = drawProblem();
    problemText.textContent = `${problem.a} ${OPS[problem.op]} ${problem.b}`;
    stats.textContent = `Level ${progress.level} · Ore ${progress.ore.iron}`;
    unmount = TOOLS[tool].mount(area, problem, { onSolved: solved });
  }

  // Some tools only work on some problems, so draw until one fits; tests/bonds.test.js shows that never takes long.
  function drawProblem() {
    const { fits = () => true, label } = TOOLS[tool];
    for (let i = 0; i < 500; i++) {
      const problem = generateProblem(progress.level, op);
      if (fits(problem)) return problem;
    }
    throw new Error(`${label} found no problem it can show in 500 tries at level ${progress.level} for ${op}: every level should have plenty.`);
  }

  function solved({ firstTry }) {
    const result = recordSolve(progress, { firstTry });
    progress = result.progress;
    stats.textContent = `Level ${progress.level} · Ore ${progress.ore.iron}`;
    const banner = h('div', 'banner');
    banner.append(h('p', 'earned', `+${result.earned} ore!`));
    if (!save(storage, progress)) banner.append(h('p', 'notice', UNSAVED));
    banner.append(button('Next', next, 'start'));
    area.append(banner);
  }

  next();
}

showHome();
