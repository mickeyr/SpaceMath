import { generateProblem } from './problems.js';
import { recordSolve, setLevel } from './progress.js';
import { load, save } from './store.js';
import { placeName, oreHeld, oreHere, shipyard, buildShip, spaceMap, factCard, fly } from './universe.js';
import { mountNumberLine } from './ui/numberline-view.js';
import { mountDiskTable } from './ui/disks-view.js';
import { mountBreakApart } from './ui/breakapart-view.js';
import { mountBonds } from './ui/bonds-view.js';
import { cantShow, dealProblem } from './mine.js';
import { say } from './messages.js';
import { LESSON_DATA, lessonFor, lessonLine, lessonToStart, finishLesson } from './lessons.js';

const TOOLS = {
  numberline: { label: 'Number line', mount: mountNumberLine },
  disks: { label: 'Disk table', mount: mountDiskTable },
  breakapart: { label: 'Break apart', mount: mountBreakApart },
  bonds: { label: 'Number bonds', mount: mountBonds },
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
const MISSION_BUTTONS = [['Mine', showMine], ['Shipyard', showShipyard], ['Map', showMap], ['Practice', showPractice]];

function showMission() {
  const mission = h('div', 'home');
  mission.append(h('h1', '', 'Space Math'), h('p', 'place', `You are at: ${placeName(progress.at)}`));
  for (const { name, amount } of oreHeld(progress)) mission.append(h('p', 'ore', `${name} ${amount}`));
  if (notice) mission.append(h('p', 'notice', notice));
  for (const [label, screen] of MISSION_BUTTONS) mission.append(button(label, screen, 'start'));
  show(mission);
}

function showMine() {
  const problem = dealProblem(progress.level);
  const mine = h('div', 'home');
  mine.append(button('Home', showMission, 'home-button'), h('p', 'problem', `${problem.a} ${OPS[problem.op]} ${problem.b} = ?`));
  if (notice) mine.append(h('p', 'notice', notice));
  const why = h('p', 'notice');
  why.setAttribute('aria-live', 'polite');
  const methods = h('section', 'choice');
  methods.append(h('h2', '', 'How will you solve it?'));
  const row = h('div', 'choice-row');
  for (const [id, { label }] of Object.entries(TOOLS)) {
    row.append(button(label, () => {
      const refusal = cantShow(id, problem);
      if (refusal) why.textContent = say(refusal);
      else play(id, problem, showMine, { lesson: lessonToStart(progress, id, problem), mine: true });
    }));
  }
  methods.append(row);
  mine.append(methods, why);
  show(mine);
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

function showMap() {
  const map = h('div', 'home');
  map.append(button('Home', showMission, 'home-button'), h('h1', '', 'Map'));
  if (notice) map.append(h('p', 'notice', notice));
  for (const place of spaceMap(progress)) map.append(placeBlock(place));
  show(map);
}

function placeBlock({ id, name, here, canFly, needs }) {
  const block = h('section', 'map-place');
  block.append(h('h2', '', name));
  if (here) block.append(h('p', 'map-here', 'You are here'));
  if (canFly) {
    block.append(button('Fly', () => {
      const result = fly(progress, id);
      if (!result.ok) {
        showMap();
        return;
      }
      progress = result.progress;
      notice = save(storage, progress) ? '' : UNSAVED;
      showFactCard(progress.at);
    }, 'start'));
  }
  if (needs) block.append(h('p', 'map-needs', `Needs the ${needs}`));
  return block;
}

function showFactCard(placeId) {
  const { name, ore, facts } = factCard(placeId);
  const card = h('div', 'home');
  const list = h('ul', 'facts');
  for (const fact of facts) list.append(h('li', '', fact));
  card.append(h('h1', '', name), h('p', 'ore', `Ore: ${ore}`), list);
  if (notice) card.append(h('p', 'notice', notice));
  card.append(button('OK', showMission, 'start'));
  show(card);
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
      practise();
    }, 'start'),
  );
  show(practice);
}

function practise() {
  play(tool, drawProblem(), practise);
}

// Practice picks the tool first, so draw until it can show the problem; tests/bonds.test.js shows that never takes long.
function drawProblem() {
  for (let i = 0; i < 500; i++) {
    const problem = generateProblem(progress.level, op);
    if (cantShow(tool, problem) === null) return problem;
  }
  throw new Error(`${TOOLS[tool].label} found no problem it can show in 500 tries at level ${progress.level} for ${op}: every level should have plenty.`);
}

// Mine and Practice share this screen; each says what the banner's Next does. A lesson sets the problem aside and
// teaches on its own one; Skip comes back to the problem set aside, in the lesson's mode. Only a problem from Mine
// (mine: true) starts a lesson by itself.
function play(toolId, problem, next, { lesson = null, mode = 'direct', mine = false } = {}) {
  const shown = lesson ? LESSON_DATA[lesson].problem : problem;
  const screen = h('div', 'play');
  const bar = h('header', 'bar');
  const stats = h('p', 'stats');
  bar.append(button('Home', showMission, 'home-button'), h('p', 'problem', `${shown.a} ${OPS[shown.op]} ${shown.b}`), stats);
  const area = h('div', 'tool');
  screen.append(bar);
  if (notice) screen.append(h('p', 'notice', notice));

  const startMode = lesson ? (LESSON_DATA[lesson].mode ?? 'direct') : mode;
  let onStep;
  let onMode;
  let skip = null;
  screen.append(area);
  // The row sits outside the tool so the solved banner, which covers the tool, leaves the closing line in view.
  if (lesson) {
    // A live region, made once per screen with only its text rewritten, because a screen reader misses one that is re-inserted.
    const instruction = h('p', 'lesson-line');
    instruction.setAttribute('aria-live', 'polite');
    instruction.setAttribute('aria-atomic', 'true');
    skip = button('Skip', () => {
      progress = finishLesson(progress, lesson);
      notice = save(storage, progress) ? '' : UNSAVED;
      play(toolId, problem, next, { mode: startMode, mine });
    });
    const row = h('div', 'lesson');
    row.append(instruction, skip);
    area.before(row);
    onStep = (state) => {
      const text = lessonLine(lesson, state);
      if (instruction.textContent !== text) instruction.textContent = text;
    };
  } else {
    // Which lesson Show me how replays depends on the mode he is in, so the row follows every switch.
    const row = h('div', 'lesson');
    const offer = (current) => {
      const offered = lessonFor(toolId, problem.op, current);
      if (offered === null) {
        row.remove();
        return;
      }
      row.replaceChildren(button('Show me how', () => play(toolId, problem, next, { lesson: offered, mine })));
      area.before(row);
    };
    offer(mode);
    onMode = (chosen) => {
      const start = mine && chosen === 'count-up' ? lessonToStart(progress, toolId, problem, chosen) : null;
      if (start !== null) play(toolId, problem, next, { lesson: start, mine });
      else offer(chosen);
    };
  }

  let unmount = () => {};
  show(screen, () => unmount());

  function showStats() {
    const here = oreHere(progress);
    stats.textContent = `Level ${progress.level} · ${here.name} ${here.amount}`;
  }

  function solved({ firstTry }) {
    const result = recordSolve(progress, { firstTry });
    progress = lesson ? finishLesson(result.progress, lesson) : result.progress;
    // The lesson is over, so there is nothing left to skip.
    skip?.remove();
    showStats();
    const banner = h('div', 'banner');
    banner.append(h('p', 'earned', `+${result.earned} ${oreHere(progress).name}!`));
    if (!save(storage, progress)) banner.append(h('p', 'notice', UNSAVED));
    banner.append(button('Next', next, 'start'));
    area.append(banner);
  }

  showStats();
  // A lesson teaches one method, so the number line may not switch to another during it.
  unmount = TOOLS[toolId].mount(area, shown, {
    onSolved: solved, onStep, mode: startMode, onMode, canChooseMode: lesson === null,
  });
}

showMission();
