import { generateProblem } from './problems.js';
import { recordSolve, setLevel } from './progress.js';
import { load, save } from './store.js';
import { placeName, oreHeld, oreHere, shipyard, buildShip } from './universe.js';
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

// The screen being left gets to clean up (the play screen unmounts its tool) before the next one is drawn.
let leave = () => {};

function show(screen, cleanup = () => {}) {
  leave();
  leave = cleanup;
  app.replaceChildren(screen);
}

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
      showPractice();
    });
    b.setAttribute('aria-pressed', String(isOn(value)));
    row.append(b);
  }
  group.append(row);
  return group;
}

// A new screen is one function that draws it through show, plus one entry here.
const MISSION_BUTTONS = [['Shipyard', showShipyard], ['Practice', showPractice]];

function showMission() {
  const mission = h('div', 'home');
  mission.append(h('h1', '', 'Space Math'), h('p', 'place', `You are at: ${placeName(progress.at)}`));
  for (const { name, amount } of oreHeld(progress)) mission.append(h('p', 'ore', `${name} ${amount}`));
  if (notice) mission.append(h('p', 'notice', notice));
  for (const [label, screen] of MISSION_BUTTONS) mission.append(button(label, screen, 'start'));
  show(mission);
}

function showShipyard() {
  const yard = h('div', 'home');
  yard.append(button('Home', showMission, 'home-button'), h('h1', '', 'Shipyard'));
  if (notice) yard.append(h('p', 'notice', notice));
  for (const ship of shipyard(progress)) yard.append(shipBlock(ship));
  show(yard);
}

function shipBlock({ id, name, built, canBuild, cost }) {
  const block = h('section', 'ship');
  block.append(h('h2', '', name));
  for (const { amount, held, name: ore } of cost) {
    block.append(h('p', '', `Costs ${amount} ${ore.toLowerCase()}`), h('p', '', `You have ${held} ${ore.toLowerCase()}`));
  }
  if (built) {
    block.append(h('p', 'ship-built', 'Built'));
  } else if (canBuild) {
    block.append(button('Build', () => {
      const result = buildShip(progress, id);
      if (result.ok) {
        progress = result.progress;
        notice = save(storage, progress) ? '' : UNSAVED;
      }
      showShipyard();
    }, 'start'));
  } else {
    for (const { short, name: ore } of cost) {
      if (short > 0) block.append(h('p', 'ship-short', `You need ${short} more ${ore.toLowerCase()}`));
    }
  }
  return block;
}

function showPractice() {
  const practice = h('div', 'home');
  practice.append(button('Home', showMission, 'home-button'), h('h1', '', 'Space Math'));
  if (notice) practice.append(h('p', 'notice', notice));
  practice.append(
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
  show(practice);
}

function play() {
  const screen = h('div', 'play');
  const bar = h('header', 'bar');
  const problemText = h('p', 'problem');
  const stats = h('p', 'stats');
  bar.append(button('Home', showMission, 'home-button'), problemText, stats);
  const area = h('div', 'tool');
  screen.append(bar);
  if (notice) screen.append(h('p', 'notice', notice));
  screen.append(area);

  let unmount = () => {};
  show(screen, () => unmount());

  function showStats() {
    const here = oreHere(progress);
    stats.textContent = `Level ${progress.level} · ${here.name} ${here.amount}`;
  }

  function next() {
    unmount();
    area.replaceChildren();
    const problem = drawProblem();
    problemText.textContent = `${problem.a} ${OPS[problem.op]} ${problem.b}`;
    showStats();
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
    showStats();
    const banner = h('div', 'banner');
    banner.append(h('p', 'earned', `+${result.earned} ${oreHere(progress).name}!`));
    if (!save(storage, progress)) banner.append(h('p', 'notice', UNSAVED));
    banner.append(button('Next', next, 'start'));
    area.append(banner);
  }

  next();
}

showMission();
