import { recordSolve, setSound, setTopic, payTrickle, TRICKLE_EVERY_MS } from './progress.js';
import { load, loadStorySeen, save, saveStorySeen } from './store.js';
import {
  placeName, oreHeld, oreHere, shipyard, buildShip, finishBases, buildModule, spaceMap, factCard, fly, buySuit, wearSuit,
  buyHelper,
} from './universe.js';
import { baseScreen } from './base.js';
import { nextGoal } from './goal.js';
import { wardrobeScreen } from './wardrobe.js';
import { startScreen, UNREADABLE } from './start.js';
import {
  ARRIVAL, ENDING, OPENING, arrivalMoment, endingOnArrival, missionDone, missionLine, nextPanel, storyOnPlay,
  storySoFar,
} from './story.js';
import { helpersScreen } from './helpers.js';
import { celebration } from './celebration.js';
import { mountNumberLine } from './ui/numberline-view.js';
import { mountDiskTable } from './ui/disks-view.js';
import { mountBreakApart } from './ui/breakapart-view.js';
import { mountBonds } from './ui/bonds-view.js';
import { drawBase } from './ui/base-view.js';
import { drawCelebration } from './ui/celebration-view.js';
import { drawExplorer } from './ui/explorer-view.js';
import { drawSpace } from './ui/space-view.js';
import { soundMark } from './ui/sound-view.js';
import { drawHelper } from './ui/helper-view.js';
import { drawReady, drawStoryPanel } from './ui/story-view.js';
import { widestLine } from './ui/focus-text.js';
import { guardDoubleTap } from './ui/double-tap.js';
import { guardPinch } from './ui/zoom.js';
import { wholeWordParts } from './ui/whole-word.js';
import { FLIGHT_MS, drawPlace, drawShip, drawTrail, flightLabel, mapSpots, placeLabel } from './ui/map-view.js';
import {
  isSpeaking, nameSpeaker, onSpeechStart, speakerButton, speakerLine, stopSpeaking,
} from './ui/speaker-view.js';
import { makeSounds, sceneSound } from './sound.js';
import { METHOD_LABELS, dealProblem, pickMethod, practiceProblem } from './mine.js';
import { TOPICS, practicePick, reachedTopics, topicLabel, topicSettingLine } from './topics.js';
import { say } from './messages.js';
import { LESSON_DATA, lessonFor, lessonLine, finishLesson } from './lessons.js';
import { breakOnArrival, grownUpsHome, nextTutorial, storyReplay, tripArrives, tutorialScreen } from './tutorial.js';
import { CURRICULUM, SHEET_NOTE, STANDARDS, curriculumFor, curriculumLinks } from './curriculum.js';

const TOOLS = {
  numberline: { label: METHOD_LABELS.numberline, mount: mountNumberLine },
  disks: { label: METHOD_LABELS.disks, mount: mountDiskTable },
  breakapart: { label: METHOD_LABELS.breakapart, mount: mountBreakApart },
  bonds: { label: METHOD_LABELS.bonds, mount: mountBonds },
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
let notice = loaded.status === 'recovered' ? UNREADABLE : '';
let op = '+';
let tool = Object.keys(TOOLS)[0];
// Practice's topic, kept for the page load once picked while he has reached it; otherwise Practice offers his current
// topic.
let practiceTopic = null;
const pickedTopic = () => practicePick(practiceTopic, progress.topic);

const app = document.getElementById('app');
const announcer = document.getElementById('announcer');
guardPinch(document, window);
guardDoubleTap(document);

const sounds = makeSounds(globalThis, { isOn: () => progress.sound, isSpeaking });
// An effect never plays over a line being read aloud.
onSpeechStart(() => sounds?.stop());
// Heard before any control acts, so the press that solves a problem finds audio already started.
for (const type of ['pointerdown', 'pointerup', 'keydown']) {
  document.addEventListener(type, () => sounds?.unlock(), { capture: true, passive: true });
}

// The ore the helpers have trickled since the page loaded. It is never saved, so each load is a new sitting.
let sitting = 0;
// The current-topic problems Mine has dealt since the page loaded, so every tenth is a preview. Never saved.
let mineDealt = 0;
let trickle = null;
// The start screen changes nothing, so the helpers only start paying once he has left it.
let paying = false;
// Set as soon as the story is first shown, so a record that can't be written still never shows it twice in one load.
let storySeen = false;

// Saves quietly and draws nothing; the ore shows the next time a screen with ore on it is drawn.
function payHelpers() {
  const result = payTrickle(progress, sitting);
  if (result.sitting === sitting) return;
  progress = result.progress;
  sitting = result.sitting;
  notice = save(storage, progress) ? '' : UNSAVED;
}

// Runs only while the page is seen. Hiding it drops the part of an interval already gone, so time away never pays.
function runTrickle() {
  clearInterval(trickle);
  trickle = paying && document.visibilityState === 'visible' ? setInterval(payHelpers, TRICKLE_EVERY_MS) : null;
}

document.addEventListener('visibilitychange', runTrickle);

// The screen being left gets to clean up (the play screen unmounts its tool) before the next one is drawn.
let leave = () => {};
// The pressed button goes with the old screen, so every later draw moves focus into the new one rather than leaving it
// on the page. The first draw of a load leaves focus where the browser put it.
let drawn = false;

function show(screen, cleanup = () => {}) {
  leave();
  leave = cleanup;
  app.replaceChildren(screen);
  if (!drawn) {
    drawn = true;
    return;
  }
  const target = screen.querySelector('h1') ?? screen.querySelector('p.problem') ?? screen.querySelector('button:enabled');
  if (!target) return;
  if (target.tagName === 'BUTTON') target.focus({ preventScroll: true });
  else focusText(target);
}

// A heading or problem line spans its whole row, so its words go in one span that the focus ring is drawn around.
function focusText(target) {
  target.tabIndex = -1;
  const words = inOneSpan(...target.childNodes);
  words.className = 'focus-text';
  target.replaceChildren(words);
  target.addEventListener('blur', unfitFocusText);
  target.focus({ preventScroll: true });
  fitFocusText(words);
}

// An inline block whose words wrap fills its row, so the ring would stand far off the words. Narrowed to its widest
// line, every line still fits and the word that broke each line still doesn't, so the lines stay where they were.
function fitFocusText(span) {
  span.style.removeProperty('width');
  const range = document.createRange();
  range.selectNodeContents(span);
  const width = widestLine([...range.getClientRects()]);
  if (width <= span.getBoundingClientRect().width - 1) span.style.width = `${width}px`;
}

// The width only fits the lines of the moment, so it goes when the ring does, before a resize can break them again.
function unfitFocusText(event) {
  event.currentTarget.querySelector(':scope > .focus-text')?.style.removeProperty('width');
}

window.addEventListener('resize', () => {
  const span = document.activeElement?.querySelector(':scope > .focus-text');
  if (span) fitFocusText(span);
});

function h(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

// A narrow line would otherwise break a word like "grown-ups" after its hyphen and leave "ups" alone on the next line.
function wholeWords(text) {
  return wholeWordParts(text).map((part) => (part.whole ? h('span', 'whole-word', part.text) : part.text));
}

function button(label, onClick, className = '') {
  const b = h('button', className, label);
  b.type = 'button';
  b.addEventListener('click', onClick);
  return b;
}

// A new tab, so the game screen stays as it was; noopener keeps the linked page from reaching back into the game.
function outLink(href, label) {
  const a = h('a', 'how', label);
  a.href = href;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  return a;
}

// redraw is the screen the row sits on, drawn again after a press so every row shows the new state.
function choice(title, options, isOn, pick, redraw) {
  const group = h('section', 'choice');
  group.append(h('h2', '', title));
  const row = h('div', 'choice-row');
  for (const [value, label] of options) {
    // The groups always draw the same options in the same order, so the pressed one is found again by its place.
    const b = button(label, () => {
      const at = [...app.querySelectorAll('.choice-row button')].indexOf(b);
      pick(value);
      redraw();
      app.querySelectorAll('.choice-row button')[at].focus();
    });
    b.setAttribute('aria-pressed', String(isOn(value)));
    row.append(b);
  }
  group.append(row);
  return group;
}

// A new screen is one function that draws it through show, plus one entry here. These are plain buttons, so the next
// goal's button is the one that stands out; an entry may name a class, such as 'secondary'.
const MISSION_BUTTONS = [
  ['Mine', showMine], ['Shipyard', showShipyard], ['Base', showBase], ['Map', showMap], ['Wardrobe', showWardrobe],
  ['Helpers', showHelpers], ['Practice', showPractice],
  ['For grown-ups', showGrownUps, 'secondary'],
];

// The first screen of every visit. Home during the tutorial draws it again, and so does the grown-ups page's Home while
// a lesson is left; every other Home button goes to the Mission screen. Once the story has been shown it stays seen for
// this load, even when storage could not record it.
function showStart() {
  storySeen = storySeen || loadStorySeen(storage);
  const lines = startScreen(progress, loaded.status);
  const start = h('div', 'home start-screen');
  const info = h('div', 'start-info');
  info.append(h('h1', '', 'Space Math'), missionRow(lines.mission));
  if (lines.place) info.append(h('p', 'place', lines.place));
  if (lines.notice) info.append(h('p', 'notice', lines.notice));
  const scene = h('div', 'start-scene');
  scene.append(drawSpace(), drawExplorer(progress.wearing));
  start.append(info, scene, button('Play', pressPlay, 'start start-play'));
  const watch = h('div', 'start-watch');
  if (!storyOnPlay(loaded.status, storySeen)) watch.append(button('Watch the story', watchStory, 'secondary'));
  if (missionDone(progress)) watch.append(button('Watch the ending', watchEnding, 'secondary'));
  if (watch.childElementCount > 0) start.append(watch);
  const foot = h('div', 'start-foot');
  foot.append(button('For grown-ups', showGrownUps, 'secondary start-grown-ups'), startSoundSwitch());
  start.append(foot);
  show(start, () => {
    paying = true;
    runTrickle();
  });
}

// Recorded when the story is first shown rather than when it ends, so closing the page halfway never brings it back.
// Only the opening scenes are shown here, from bed to the empty rocket: the tutorial problems are the trip, and the rest
// of the story plays when the rocket lands.
function pressPlay() {
  if (storyOnPlay(loaded.status, storySeen)) {
    storySeen = true;
    saveStorySeen(storage);
    showStory(OPENING, 'Next', showMission);
  } else {
    showMission();
  }
}

function watchStory() {
  showStory(storyReplay(progress), 'Start', showMission);
}

function watchEnding() {
  showStory(ENDING, 'OK', showMission);
}

// Plays the opening story, a module's story break or the ending. Each panel replaces only the picture and the words, so
// the buttons stay the same elements and focus stays on Next. Skip and the last panel's button both go to after.
function showStory(panels, lastLabel, after) {
  const story = h('div', 'home story-screen');
  let index = 0;
  let picture = h('div');
  let line = h('div');
  let announce = null;
  const quiet = () => {
    clearTimeout(announce);
    announcer.textContent = '';
    stopSpeaking();
    sounds?.stop();
  };
  const next = button('Next', () => {
    const following = nextPanel(panels, index);
    if (following === null) {
      after();
    } else {
      drawPanel(following);
      playScene();
    }
  }, 'start story-next');
  const buttons = h('div', 'story-buttons');
  buttons.append(button('Skip', after, 'secondary story-skip'), next);
  const words = h('div', 'story-words');
  words.append(line);
  for (const panel of panels) {
    const sizer = h('div', 'speaker-line story-line story-sizer');
    sizer.append(h('p', 'story-text', panel.text));
    words.append(sizer);
  }
  story.append(picture, words, buttons);

  function drawPanel(i) {
    quiet();
    index = i;
    const { id, text } = panels[i];
    const newPicture = drawStoryPanel(id, progress.wearing);
    const newLine = h('div', 'speaker-line story-line');
    const speaker = speakerButton(text);
    if (speaker) newLine.append(speaker);
    newLine.append(h('p', 'story-text', text));
    picture.replaceWith(newPicture);
    line.replaceWith(newLine);
    picture = newPicture;
    line = newLine;
    next.textContent = nextPanel(panels, i) === null ? lastLabel : 'Next';
    // Emptied by quiet and written a moment later, as on the Mission screen, so each panel's words are announced.
    announce = setTimeout(() => {
      announcer.textContent = text;
    }, 100);
  }

  // After quiet has stopped any reading, which makes isSpeaking false at once, so the scene's effect is not skipped.
  function playScene() {
    const effect = sceneSound(panels[index].id);
    if (effect) sounds?.play(effect);
  }

  drawPanel(0);
  show(story, quiet);
  // Only once show has run the last screen's cleanup, which may stop sounds.
  playScene();
  next.focus();
}

// Named Go to, so a screen reader never hears two buttons called Mine.
const GOAL_BUTTONS = {
  mine: ['Go to Mine', showMine], base: ['Go to Base', showBase], shipyard: ['Go to Shipyard', showShipyard],
  map: ['Go to Map', showMap],
};

function goalPanel(goal) {
  const panel = h('section', 'goal');
  const line = h('div', 'speaker-line');
  const speaker = speakerButton(goal.text);
  if (speaker) line.append(speaker);
  const words = h('p', 'goal-text');
  words.append(...wholeWords(goal.text));
  line.append(words);
  panel.append(h('h2', '', 'Next goal'), line);
  if (goal.screen !== null) {
    const [label, screen] = GOAL_BUTTONS[goal.screen];
    panel.append(button(label, screen, 'start'));
  }
  return panel;
}

// The start screen and the Mission screen both draw the mission here, and the Mission screen the story so far under it.
function missionRow({ text }) {
  const line = h('p', 'mission-line', text);
  const speaker = speakerButton(text);
  if (speaker) {
    const words = inOneSpan(...line.childNodes);
    line.classList.add('speaker-line');
    line.append(speaker, words);
  }
  return line;
}

// Every way into the game comes through here, so while a lesson is still open the tutorial is drawn instead.
function showMission() {
  if (nextTutorial(progress) !== null) {
    showTutorial();
    return;
  }
  const goal = nextGoal(progress);
  const mission = h('div', 'home mission');
  const info = h('div', 'mission-info');
  // One block for the mission and the story so far, so their speaker buttons share a column.
  const lines = h('div', 'mission-lines');
  lines.append(missionRow(missionLine(progress)));
  const story = storySoFar(progress);
  if (story !== null) {
    const storyRow = missionRow(story);
    storyRow.classList.add('mission-story');
    lines.append(storyRow);
  }
  info.append(h('h1', '', 'Space Math'), lines, h('p', 'place', `You are at: ${placeName(progress.at)}`));
  for (const { name, amount } of oreHeld(progress)) info.append(h('p', 'ore', `${name} ${amount}`));
  if (notice) info.append(h('p', 'notice', notice));
  const buttons = h('div', 'mission-buttons');
  for (const [label, screen, className = ''] of MISSION_BUTTONS) {
    const b = button(label, screen, className);
    b.replaceChildren(...wholeWords(label));
    buttons.append(b);
  }
  const drawing = h('div', 'mission-drawing');
  drawing.append(drawExplorer(progress.wearing));
  mission.append(info, goalPanel(goal), drawing, buttons);
  // The region stays in the page and only its text changes, because a screen reader misses one that is re-inserted.
  // Emptied first and written a moment later, so coming back to the same goal is still a change it announces.
  announcer.textContent = '';
  const announce = setTimeout(() => {
    announcer.textContent = goal.text;
  }, 100);
  show(mission, () => {
    clearTimeout(announce);
    announcer.textContent = '';
    stopSpeaking();
  });
}

function showMine() {
  const { problem, topic, review, label, dealt } = dealProblem(progress, Math.random, mineDealt);
  mineDealt = dealt;
  const counts = review ? null : topic;
  showMethods(problem, showMission, (picked) => play(picked.tool, picked.problem, showMine, { label, topic: counts }));
}

// One guided problem for the first lesson not done, which Start opens straight into the lesson's tool. Next and Skip
// both go back through showMission, which draws the following one, or the Mission screen once every lesson is done. On
// the trip, finishing its last lesson lands the rocket first.
function showTutorial() {
  const { lesson, tool, problem, text, step } = tutorialScreen(progress);
  const drawn = progress;
  const after = () => (tripArrives(drawn, progress) ? showStory(ARRIVAL, 'Start', showMission) : showMission());
  const screen = h('div', 'home ready-screen');
  screen.append(button('Home', showStart, 'home-button'), h('p', 'problem', `${problem.a} ${OPS[problem.op]} ${problem.b} = ?`));
  if (notice) screen.append(h('p', 'notice', notice));
  if (step !== null) screen.append(drawReady(step));
  const line = h('div', 'speaker-line ready-line');
  const speaker = speakerButton(text);
  if (speaker) line.append(speaker);
  line.append(h('p', 'ready-text', text));
  screen.append(line, button('Start', () => play(tool, problem, after, { lesson, home: showStart, skipTo: after }), 'start'));
  // Emptied first and written a moment later, as on the Mission screen, so each new problem's line is announced.
  announcer.textContent = '';
  const announce = setTimeout(() => {
    announcer.textContent = text;
  }, 100);
  show(screen, () => {
    clearTimeout(announce);
    announcer.textContent = '';
    stopSpeaking();
  });
}

// Mine's screen: the problem dealt and the methods. A method that can't show it is answered on the line under them.
function showMethods(problem, home, open) {
  const screen = h('div', 'home');
  screen.append(button('Home', home, 'home-button'), h('p', 'problem', `${problem.a} ${OPS[problem.op]} ${problem.b} = ?`));
  if (notice) screen.append(h('p', 'notice', notice));
  const why = h('p', 'notice');
  why.setAttribute('aria-live', 'polite');
  const aloud = speakerLine(why);
  const methods = h('section', 'choice');
  methods.append(h('h2', '', 'How will you solve it?'));
  const row = h('div', 'choice-row');
  for (const [id, { label }] of Object.entries(TOOLS)) {
    row.append(button(label, () => {
      const picked = pickMethod(id, problem, progress);
      if (picked.refusal) {
        why.textContent = say(picked.refusal);
        aloud.update(why.textContent);
      } else open(picked);
    }));
  }
  methods.append(row);
  screen.append(methods, aloud.line);
  show(screen, () => {
    announcer.textContent = '';
    stopSpeaking();
  });
}

function showShipyard() {
  const yard = h('div', 'home');
  yard.append(button('Home', showMission, 'home-button'), h('h1', '', 'Shipyard'));
  if (notice) yard.append(h('p', 'notice', notice));
  for (const ship of shipyard(progress)) yard.append(shipBlock(ship));
  show(yard);
}

function shipBlock({ id, name, built, canBuild, needs, bases, cost }) {
  const block = h('section', 'ship');
  block.dataset.ship = id;
  block.append(h('h2', '', name));
  for (const { amount, held, name: ore } of cost) {
    block.append(h('p', '', `Costs ${amount} ${ore.toLowerCase()}`), h('p', '', `You have ${held} ${ore.toLowerCase()}`));
  }
  if (built) {
    block.append(h('p', 'ship-built', 'Built'));
  } else if (needs) {
    block.append(h('p', 'ship-needs', `Build the ${needs} first`));
  } else if (bases.length > 0) {
    block.append(h('p', 'ship-needs', finishBases(bases)));
  } else if (canBuild) {
    block.append(button('Build', () => {
      const result = buildShip(progress, id);
      if (result.ok) {
        progress = result.progress;
        notice = save(storage, progress) ? '' : UNSAVED;
      }
      showShipyard();
      if (result.ok) sounds?.play('unlocked');
      backToBlock(`.ship[data-ship="${id}"]`);
    }, 'start'));
  } else {
    for (const { short, name: ore } of cost) {
      if (short > 0) block.append(h('p', 'ship-short', `You need ${short} more ${ore.toLowerCase()}`));
    }
  }
  return block;
}

const TONES = { short: 'base-short', built: 'base-built' };

function showBase() {
  const screen = baseScreen(progress);
  const base = h('div', 'home');
  base.append(button('Home', showMission, 'home-button'), h('h1', '', screen.heading));
  if (notice) base.append(h('p', 'notice', notice));
  if (screen.modules === null) {
    const panel = h('section', 'base-panel');
    for (const line of screen.lines) panel.append(h('p', '', line));
    base.append(panel);
    show(base);
    return;
  }
  // The panel is a live region, so it is made once here and a tapped module only rewrites what is inside it.
  const panel = h('section', 'base-panel');
  panel.setAttribute('aria-live', 'polite');
  const fill = ({ heading, lines, tone, canBuild }) => {
    panel.replaceChildren(h('h2', '', heading));
    lines.forEach((line, i) => panel.append(h('p', i === lines.length - 1 && tone ? TONES[tone] : '', line)));
    if (canBuild) panel.append(button('Build', buildHere, 'start'));
  };
  fill(screen.detail);
  base.append(drawBase(progress.at, screen.modules, (id) => fill(baseScreen(progress, id).detail)));
  if (screen.finished) base.append(h('p', 'base-built', screen.finished));
  const info = h('section', 'base-info');
  info.append(h('p', '', screen.bonus));
  if (screen.ship) for (const line of screen.ship.lines) info.append(h('p', '', line));
  if (screen.ship?.shipyard) info.append(button('Go to Shipyard', showShipyard));
  info.append(button('Mine here', showMine));
  base.append(panel, info);
  show(base);
}

// The redrawn screen starts at the top with the next module selected, so that module's button is brought back into view
// and focused rather than leaving focus on the page.
function buildHere() {
  const result = buildModule(progress, progress.at);
  if (result.ok) {
    progress = result.progress;
    notice = save(storage, progress) ? '' : UNSAVED;
  }
  showBase();
  if (result.ok) sounds?.play('unlocked');
  const picked = app.querySelector('.base-slot[aria-pressed="true"]');
  picked.scrollIntoView({ block: 'nearest' });
  picked.focus({ preventScroll: true });
}

function showWardrobe() {
  const room = h('div', 'home');
  room.append(button('Home', showMission, 'home-button'), h('h1', '', 'Wardrobe'));
  if (notice) room.append(h('p', 'notice', notice));
  for (const suit of wardrobeScreen(progress)) room.append(suitBlock(suit));
  show(room);
}

const SUIT_RULES = { Buy: buySuit, Wear: wearSuit };

function suitBlock({ id, name, note, button: action, label, enabled, lines, short }) {
  const block = h('section', 'suit');
  block.dataset.suit = id;
  // The h2 names the suit, so the drawing is hidden rather than labelled "wearing" a suit he may not have on.
  const drawing = drawExplorer(id);
  drawing.removeAttribute('aria-label');
  drawing.setAttribute('aria-hidden', 'true');
  block.append(drawing, h('h2', '', name));
  if (note) block.append(h('p', 'suit-worn', note));
  for (const line of lines) block.append(h('p', '', line));
  for (const line of short) block.append(h('p', 'suit-short', line));
  if (action) {
    const b = button(action, () => {
      const result = SUIT_RULES[action](progress, id);
      if (result.ok) {
        progress = result.progress;
        notice = save(storage, progress) ? '' : UNSAVED;
      }
      showWardrobe();
      if (action === 'Buy' && result.ok) sounds?.play('unlocked');
      backToBlock(`.suit[data-suit="${id}"]`);
    }, 'start');
    b.setAttribute('aria-label', label);
    b.disabled = !enabled;
    block.append(b);
  }
  return block;
}

// A redrawn Shipyard, Wardrobe or Helpers screen starts at the top, where a block lower down would change out of sight. So the
// block just used is scrolled back into view and focused: its new button, or its name once there is nothing left to
// press.
function backToBlock(selector) {
  const block = app.querySelector(selector);
  const target = block.querySelector('button:enabled');
  block.scrollIntoView({ block: 'nearest' });
  if (target) target.focus({ preventScroll: true });
  else focusText(block.querySelector('h2'));
}

function showHelpers() {
  const room = h('div', 'home');
  room.append(button('Home', showMission, 'home-button'), h('h1', '', 'Helpers'));
  if (notice) room.append(h('p', 'notice', notice));
  for (const helper of helpersScreen(progress)) room.append(helperBlock(helper));
  show(room);
}

function helperBlock({ id, name, does, note, button: action, label, enabled, lines, short }) {
  const block = h('section', 'helper');
  block.dataset.helper = id;
  // The h2 names the helper, so the drawing is hidden rather than read out twice.
  const drawing = drawHelper(id);
  drawing.removeAttribute('aria-label');
  drawing.setAttribute('aria-hidden', 'true');
  block.append(drawing, h('h2', '', name), h('p', '', does));
  if (note) block.append(h('p', 'helper-owned', note));
  for (const line of lines) block.append(h('p', '', line));
  for (const line of short) block.append(h('p', 'helper-short', line));
  if (action) {
    const b = button(action, () => {
      const result = buyHelper(progress, id);
      if (result.ok) {
        progress = result.progress;
        notice = save(storage, progress) ? '' : UNSAVED;
      }
      showHelpers();
      if (result.ok) sounds?.play('unlocked');
      backToBlock(`.helper[data-helper="${id}"]`);
    }, 'start');
    b.setAttribute('aria-label', label);
    b.disabled = !enabled;
    block.append(b);
  }
  return block;
}

function showMap() {
  const screen = h('div', 'home');
  screen.append(button('Home', showMission, 'home-button'), h('h1', '', 'Map'));
  if (notice) screen.append(h('p', 'notice', notice));
  const places = spaceMap(progress);
  const spots = mapSpots(places);
  const map = h('div', 'map');
  for (const [i, spot] of spots.slice(1).entries()) {
    const trail = drawTrail(spots[i], spot);
    trail.style.gridRow = `${spots[i].row + 1} / span 1`;
    map.append(trail);
  }
  places.forEach((place, i) => map.append(placeStop(place, spots[i])));
  screen.append(map);
  show(screen);
}

// Plain text, not a button, so it is read as part of the line it marks.
const imaginedBadge = () => h('span', 'imagined', 'Imagined');

// Beside a speaker button the words stay in one span, so a badge wraps with them rather than taking a column.
function inOneSpan(...words) {
  const span = h('span');
  span.append(...words);
  return span;
}

// The whole stop, drawing and name, is the button for a place he can fly to. Any other stop is plain text, out of the
// Tab order, read where it stands.
function placeStop(place, spot) {
  const { id, name, imagined, here, canFly, needs } = place;
  const stop = canFly ? button('', () => flyTo(id), 'map-stop map-go') : h('div', 'map-stop');
  if (canFly) stop.setAttribute('aria-label', placeLabel(place));
  stop.style.gridArea = `${spot.row + 1} / ${spot.column + 1} / span 2`;
  const words = h('span', 'map-name', name);
  if (imagined) words.append(' ', imaginedBadge());
  stop.append(drawPlace(id, here ? 'here' : canFly ? null : 'locked'), words);
  if (here) stop.append(h('span', 'map-here', 'You are here'));
  if (needs) stop.append(h('span', 'map-needs', `Needs the ${needs}`));
  return stop;
}

// The flight is saved before it is shown, so leaving mid-flight still lands him there, and leaving during the ending
// or before the story break never plays it again.
function flyTo(id) {
  const from = progress.at;
  const moment = arrivalMoment(progress, id);
  const ending = endingOnArrival(progress, id);
  const storyBreak = breakOnArrival(progress, id);
  const result = fly(progress, id);
  if (!result.ok) {
    showMap();
    return;
  }
  progress = result.progress;
  notice = save(storage, progress) ? '' : UNSAVED;
  const ok = storyBreak === null ? showMission : () => showStory(storyBreak, 'Next', showMission);
  const card = () => showFactCard(progress.at, moment, ok);
  const land = ending ? () => showStory(ENDING, 'OK', card) : card;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) land();
  else showFlight(from, progress.at, land);
}

// Only a new press ends the flight: this screen is drawn while the choosing click is still on its way, so it listens
// for pointerdown and keydown, never click, and a key's own keydown has already passed before its click.
function showFlight(from, to, land) {
  const screen = h('div', 'home flight');
  const heading = h('h1', '', flightLabel(placeName(to)));
  heading.tabIndex = -1;
  const scene = h('div', 'flight-scene');
  const track = h('div', 'flight-track');
  const mover = h('div', 'flight-mover');
  mover.style.animationDuration = `${FLIGHT_MS}ms`;
  mover.append(drawShip());
  track.append(mover);
  for (const id of [from, to]) {
    const place = h('div', 'flight-place');
    place.append(drawPlace(id), h('span', 'map-name', placeName(id)));
    scene.append(place);
  }
  scene.append(track);
  screen.append(heading, scene);
  // The ending focuses its Next as it is drawn, and Enter presses a focused button after its keydown, so the key that
  // lands is cancelled to keep it from also pressing Next.
  const onKey = (event) => {
    if (event.repeat) return;
    event.preventDefault();
    land();
  };
  const timer = setTimeout(land, FLIGHT_MS);
  screen.addEventListener('pointerdown', land);
  // A finger's tap clicks whatever is under it once it lifts, which by then is the fact card, often its OK. The touch
  // still ends on this screen, so cancelling that end stops the click.
  screen.addEventListener('touchend', (event) => event.preventDefault());
  document.addEventListener('keydown', onKey);
  show(screen, () => {
    clearTimeout(timer);
    document.removeEventListener('keydown', onKey);
    sounds?.stop();
  });
  sounds?.play('liftoff');
  heading.focus();
}

function showFactCard(placeId, moment, ok) {
  const { name, imagined, ore, facts } = factCard(placeId);
  const card = h('div', 'home');
  const heading = h('h1', '', name);
  if (imagined) heading.append(' ', imaginedBadge());
  const oreLine = h('p', 'ore', `Ore: ${ore.name}`);
  if (ore.imagined) oreLine.append(' ', imaginedBadge());
  const oreSpeaker = ore.aloud === null ? null : speakerButton(ore.aloud, oreLine.textContent);
  if (oreSpeaker) {
    const words = inOneSpan(...oreLine.childNodes);
    oreLine.classList.add('speaker-line');
    oreLine.append(oreSpeaker, words);
  }
  const list = h('ul', 'facts');
  for (const fact of facts) {
    const speaker = speakerButton(fact.aloud, fact.imagined ? `Imagined ${fact.text}` : fact.text);
    if (!speaker && !fact.imagined) {
      list.append(h('li', '', fact.text));
      continue;
    }
    const line = h('li', speaker ? 'speaker-line' : '');
    if (speaker) line.append(speaker);
    line.append(fact.imagined ? inOneSpan(imaginedBadge(), ' ', fact.text) : fact.text);
    list.append(line);
  }
  card.append(heading);
  if (moment !== null) card.append(storyMoment(moment));
  card.append(oreLine, list);
  if (notice) card.append(h('p', 'notice', notice));
  card.append(button('OK', ok, 'start'));
  show(card, stopSpeaking);
}

// Framed and headed apart from the facts below it, so a story line is never taken for a fact.
function storyMoment({ text }) {
  const section = h('section', 'story-moment');
  const line = h('div', 'speaker-line');
  const speaker = speakerButton(text);
  if (speaker) line.append(speaker);
  line.append(h('p', 'story-moment-text', text));
  section.append(h('h2', '', 'Story'), line);
  return section;
}

// Explains the methods and holds the settings, his current module and topic among them. The design rules out a progress
// report, so nothing about how he is doing is shown here.
function showGrownUps() {
  const page = h('div', 'home');
  const home = () => (grownUpsHome(progress) === 'start' ? showStart() : showMission());
  page.append(button('Home', home, 'home-button'), h('h1', '', 'How each method works'));
  if (notice) page.append(h('p', 'notice', notice));
  page.append(soundSwitch(), topicSetting());
  for (const entry of CURRICULUM) page.append(methodBlock(entry));
  show(page);
}

function topicSetting() {
  const setting = choice('Module and topic', TOPICS.map((t) => [t, t]), (v) => v === progress.topic, (v) => {
    progress = setTopic(progress, v);
    notice = save(storage, progress) ? '' : UNSAVED;
  }, showGrownUps);
  setting.querySelector('h2').after(h('p', '', topicSettingLine(progress.topic)));
  return setting;
}

// Both sound switches flip the one saved setting here, so they always agree.
function flipSound() {
  progress = setSound(progress, !progress.sound);
  notice = save(storage, progress) ? '' : UNSAVED;
  if (!progress.sound) sounds?.stop();
}

// The state is spoken from aria-checked, so its word is hidden from the name, which stays "Sound effects".
function soundSwitch() {
  const state = h('span');
  state.setAttribute('aria-hidden', 'true');
  const toggle = button('Sound effects', () => {
    flipSound();
    draw();
  }, 'sound-switch');
  toggle.setAttribute('role', 'switch');
  toggle.append(state);
  const draw = () => {
    state.textContent = progress.sound ? ': On' : ': Off';
    toggle.setAttribute('aria-checked', String(progress.sound));
  };
  draw();
  return toggle;
}

// The start screen's switch is a picture, so it fits beside "For grown-ups" at 320px without adding a row; it takes the
// grown-ups switch's name, so a screen reader says the same on both screens. Redrawn in place, so it keeps focus.
function startSoundSwitch() {
  const toggle = h('button', 'start-sound');
  toggle.type = 'button';
  toggle.setAttribute('role', 'switch');
  toggle.setAttribute('aria-label', 'Sound effects');
  const draw = () => {
    toggle.innerHTML = soundMark(progress.sound);
    toggle.setAttribute('aria-checked', String(progress.sound));
  };
  toggle.addEventListener('click', () => {
    flipSound();
    draw();
  });
  draw();
  return toggle;
}

// An arrow leaving a box, drawn in the link's own text colour; the link's name already says it opens a new tab.
const NEW_TAB_MARK = '<svg class="new-tab" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" '
  + 'stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">'
  + '<path d="M13 4h7v7M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>';

function methodBlock(entry) {
  const { name, standards, explanation, taught } = entry;
  const block = h('section', 'method');
  block.append(h('h2', '', name));
  for (const code of standards) {
    const line = h('p', 'method-standard');
    line.append(h('strong', '', code), ` ${STANDARDS[code]}`);
    block.append(line);
  }
  block.append(h('p', '', explanation), h('p', '', `${taught} ${SHEET_NOTE}`));
  for (const { href, text, label } of curriculumLinks(entry)) {
    const link = outLink(href, text);
    link.setAttribute('aria-label', label);
    link.replaceChildren(h('span', '', text));
    link.insertAdjacentHTML('beforeend', NEW_TAB_MARK);
    block.append(link);
  }
  return block;
}

function showPractice() {
  const practice = h('div', 'home');
  practice.append(button('Home', showMission, 'home-button'), h('h1', '', 'Space Math'));
  if (notice) practice.append(h('p', 'notice', notice));
  practice.append(
    choice('Add or take away?', Object.entries(OPS), (v) => v === op, (v) => { op = v; }, showPractice),
    choice('Tool', Object.entries(TOOLS).map(([k, t]) => [k, t.label]), (v) => v === tool, (v) => { tool = v; },
      showPractice),
    choice('Topic', reachedTopics(progress.topic).map((t) => [t, t]), (v) => v === pickedTopic(), (v) => {
      practiceTopic = v;
    }, showPractice),
    button('Start', () => {
      notice = save(storage, progress) ? '' : UNSAVED;
      practise();
    }, 'start'),
  );
  show(practice);
}

function practise() {
  const picked = pickedTopic();
  play(tool, practiceProblem(picked, op, tool, progress), practise, { label: topicLabel(picked) });
}

// Mine, Practice and the tutorial share this screen; each says what the banner's Next does and where Home goes. A
// lesson teaches on its own problem. Show me how sets the problem aside for it, and Skip comes back to that problem in
// the lesson's mode; a tutorial lesson's Skip goes to skipTo instead, so it never opens a different problem. A Mine or
// Practice problem's label, where it was dealt from, shows before the ore everywhere but in a lesson. A Mine problem's
// topic, set only for a problem dealt from his current topic, counts a first-try solve toward finishing that topic;
// Show me how and its Skip leave it out, so a problem he was shown how to do never counts.
function play(toolId, problem, next, {
  lesson = null, mode = 'direct', home = showMission, skipTo = null, label = null, topic = null,
} = {}) {
  const shown = lesson ? LESSON_DATA[lesson].problem : problem;
  const { eureka } = curriculumFor(toolId, shown);
  const screen = h('div', 'play');
  const bar = h('header', 'bar');
  const stats = h('p', 'stats');
  bar.append(button('Home', home, 'home-button'), h('p', 'problem', `${shown.a} ${OPS[shown.op]} ${shown.b}`), stats);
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
      if (skipTo) skipTo();
      else play(toolId, problem, next, { mode: startMode, home, label });
    });
    // Beside the live region, not in it, so a screen reader announces only the instruction. It reads the line on screen at the tap.
    const speaker = speakerButton(() => instruction.textContent, instruction.textContent);
    const row = h('div', 'lesson');
    if (speaker) row.append(speaker);
    row.append(instruction, skip);
    area.before(row);
    // The bar has room for a small link beside the stats; the lesson row has none without moving the tool.
    const how = outLink(eureka, '?');
    how.setAttribute('aria-label', 'How does this work?');
    bar.append(how);
    onStep = (state) => {
      const text = lessonLine(lesson, state);
      // A new line stops the old one being read; he taps to hear the new one.
      if (instruction.textContent !== text) {
        stopSpeaking();
        instruction.textContent = text;
        if (speaker) nameSpeaker(speaker, text);
      }
    };
  } else {
    // Which lesson Show me how replays depends on the mode he is in, so the row follows every switch.
    const row = h('div', 'lesson');
    const how = outLink(eureka, 'How does this work?');
    const offer = (current) => {
      const offered = lessonFor(toolId, problem, progress, current);
      const replay = offered === null ? [] : [button('Show me how', () => play(toolId, problem, next, { lesson: offered, home, label }))];
      row.replaceChildren(...replay, how);
    };
    area.before(row);
    offer(mode);
    onMode = offer;
  }

  let unmount = () => {};
  show(screen, () => {
    unmount();
    stopSpeaking();
  });

  function showStats() {
    const here = oreHere(progress);
    // Two parts, so a bar short of room breaks the line between them and never between an ore and its amount.
    const where = lesson ? [] : [h('span', 'mine-label', `${label} ·`), ' '];
    stats.replaceChildren(...where, h('span', '', `${here.name} ${here.amount}`));
  }

  function solved({ firstTry }) {
    const result = recordSolve(progress, { firstTry, topic: lesson ? null : topic });
    progress = lesson ? finishLesson(result.progress, lesson) : result.progress;
    // The lesson is over, so there is nothing left to skip.
    skip?.remove();
    showStats();
    const banner = h('div', 'banner');
    const earned = h('p', 'earned', `+${result.earned} ${oreHere(progress).name}!`);
    earned.id = 'solved-earned';
    banner.append(earned);
    if (result.fromMine > 0) {
      const fromMine = h('p', 'from-mine', `Your mine dug ${result.fromMine} more.`);
      fromMine.id = 'solved-mine';
      banner.append(fromMine);
    }
    if (!save(storage, progress)) {
      const notice = h('p', 'notice', UNSAVED);
      notice.id = 'solved-notice';
      banner.append(notice);
    }
    banner.append(drawCelebration(celebration(progress.wearing, progress.helpers)));
    const onward = button('Next', next, 'start');
    // Spoken with the focus move to Next, which would cut off or race a live region.
    onward.setAttribute('aria-describedby', [...banner.querySelectorAll('p')].map((line) => line.id).join(' '));
    // A held Enter that pressed ✓ repeats on Next once it has focus, and would skip the banner unread.
    onward.addEventListener('keydown', (event) => {
      if (event.repeat) event.preventDefault();
    });
    banner.append(onward);
    area.append(banner);
    sounds?.play('solved');
    // The tool's keypad goes inert or hidden as the problem is solved, which would drop a keyboard user's focus to the page.
    onward.focus({ preventScroll: true });
  }

  showStats();
  // A lesson teaches one method, so the number line may not switch to another during it, and the lesson row already
  // says when the hop goes the wrong way, so the number line's message line doesn't say it again.
  unmount = TOOLS[toolId].mount(area, shown, {
    onSolved: solved, onStep, mode: startMode, onMode, canChooseMode: lesson === null, hintWay: lesson === null,
  });
}

showStart();
