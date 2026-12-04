import { GROUND } from './base-view.js';
import { drawExplorer } from './explorer-view.js';
import { drawHelper } from './helper-view.js';
import { PLACE_LOOKS, drawPlace, drawShip, shipMarkup } from './map-view.js';
import { drawSpace } from './space-view.js';
import { TRIP_LESSONS, readyLabel } from '../tutorial.js';

// The night sky at home has only stars. The space backdrop's made-up ringed planet is nothing anyone sees from Earth, so
// the pictures there draw their own sky. Each star is [x%, y%, radius, twinkle], as in the space backdrop.
const EARTH_STARS = [
  [8, 12, 2, 1], [21, 30, 1.5, 0], [33, 9, 2.5, 2], [47, 24, 1.5, 0], [58, 8, 2, 1], [70, 33, 1.5, 2], [84, 26, 2.5, 0],
  [93, 38, 1.5, 1], [12, 50, 1.5, 2], [39, 46, 2, 0], [64, 54, 1.5, 1], [88, 60, 2, 0],
];

const EARTH_GROUND = '#2f6b45';
const FLOOR = '#4a3328';

function svg(className, viewBox, inner, aspect = 'xMidYMid meet') {
  const wrap = document.createElement('div');
  wrap.innerHTML = `<svg class="${className}" viewBox="${viewBox}" preserveAspectRatio="${aspect}" aria-hidden="true">${inner}</svg>`;
  return wrap.firstElementChild;
}

function earthSky() {
  const stars = EARTH_STARS.map(([x, y, r, twinkle]) =>
    `<circle class="space-star${twinkle ? ` space-twinkle-${twinkle}` : ''}" cx="${x}%" cy="${y}%" r="${r}"/>`).join('');
  const wrap = document.createElement('div');
  wrap.innerHTML = `<svg class="space-drawing" aria-hidden="true"><rect class="story-night" width="100%" height="100%"/>${stars}</svg>`;
  return wrap.firstElementChild;
}

// A bright point with waves widening down from it, in a 60 by 60 box. The waves are drawn whole, so with no motion the
// signal is still all there. One string, so the signal in the sky and on the computer's screen are the same mark.
const SIGNAL_MARK = '<g class="story-signal-waves">'
  + '<path d="M21.3 35 A10 10 0 0 0 38.7 35"/><path d="M15.3 38.5 A17 17 0 0 0 44.7 38.5"/>'
  + '<path d="M9.2 42 A24 24 0 0 0 50.8 42"/></g><circle class="story-signal-point" cx="30" cy="30" r="5"/>';

const signal = () => svg('story-signal', '0 0 60 60', SIGNAL_MARK);

// Stretched to the picture's width. Its top edge is flat and is the top of its row, so everything standing on it, which
// ends at the bottom of the row above, touches it at any width.
const ground = (colour, bumps) => svg('story-ground', '0 0 100 20',
  `<path fill="${colour}" d="M0 0 H100 V20 H0 Z"/>${bumps}`, 'none');

const moonGround = () => ground(GROUND.moon,
  '<ellipse class="story-crater" cx="18" cy="11" rx="7" ry="2.5"/><ellipse class="story-crater" cx="78" cy="14" rx="9" ry="3"/>');

const marsGround = () => ground(GROUND.mars,
  '<ellipse class="story-crater" cx="34" cy="13" rx="8" ry="2.5"/><ellipse class="story-crater" cx="88" cy="8" rx="6" ry="2"/>');

// The words beside the picture say what it shows, so the explorer's label is dropped, as on the Wardrobe screen.
function explorer(suitId) {
  const drawing = drawExplorer(suitId);
  drawing.removeAttribute('aria-label');
  drawing.setAttribute('aria-hidden', 'true');
  return drawing;
}

// The ore and the base reach the bottom of their drawings, so they rest on the ground rather than above it.
const ore = () => svg('story-ore', '0 0 100 60', '<g class="story-ore-rocks">'
  + '<path d="M8 60 L16 36 L34 30 L44 46 L40 60 Z"/><path d="M36 60 L46 24 L66 16 L80 34 L76 60 Z"/>'
  + '<path d="M70 60 L78 40 L92 42 L96 60 Z"/></g>'
  + '<g class="story-ore-shine"><circle cx="28" cy="42" r="3"/><circle cx="58" cy="32" r="4"/><circle cx="66" cy="46" r="2.5"/>'
  + '<circle cx="86" cy="50" r="2.5"/></g>');

// His own base, drawn here rather than with the Base screen's drawing, whose modules are buttons. The pad is beside the
// dome, away from where the explorer stands, so it never reads as part of his boots.
const base = () => svg('story-base', '0 0 160 90', '<g class="story-base-parts">'
  + '<path class="story-base-dome" d="M4 90 A42 42 0 0 1 88 90 Z"/>'
  + '<circle class="story-base-window" cx="32" cy="70" r="7"/><circle class="story-base-window" cx="60" cy="70" r="7"/>'
  + '<ellipse class="story-base-pad" cx="126" cy="82" rx="30" ry="8"/>'
  + '<ellipse class="story-base-pad-ring" cx="126" cy="82" rx="18" ry="4"/></g>');

// The signal's point sits on the last place's surface, its waves turned to spread up and away from it, so it reads as
// coming from there. Both are sized from the same box, so the point stays on the surface at any shape of picture.
function signalHere() {
  const here = document.createElement('div');
  here.className = 'story-here';
  here.append(drawPlace('andromeda'), signal());
  return here;
}

// The ground of the last place, in the colours and with the crystals of its drawing on the map.
const dreamGround = () => ground(PLACE_LOOKS.andromeda.colours.body,
  `<path fill="${PLACE_LOOKS.andromeda.colours.detail}" d="M10 16 L13 5 L16 16 Z M46 18 L50 7 L54 18 Z`
  + ' M82 15 L85 6 L88 15 Z"/>');

// As with the explorer, the words say who is there, so each helper's name is dropped.
function helper(helperId) {
  const drawing = drawHelper(helperId);
  drawing.removeAttribute('aria-label');
  drawing.setAttribute('aria-hidden', 'true');
  return drawing;
}

// Notes of the song the signal turned out to be. They are shapes only, so the picture holds no words.
const notes = () => svg('story-notes', '0 0 100 50', '<g class="story-notes-shapes">'
  + '<ellipse cx="18" cy="40" rx="9" ry="6.5" transform="rotate(-20 18 40)"/>'
  + '<rect x="24.5" y="6" width="3.5" height="34"/><path d="M28 6 C36 10 40 16 38 26 C36 20 32 16 28 15 Z"/>'
  + '<ellipse cx="64" cy="36" rx="9" ry="6.5" transform="rotate(-20 64 36)"/>'
  + '<ellipse cx="88" cy="30" rx="9" ry="6.5" transform="rotate(-20 88 30)"/>'
  + '<rect x="70.5" y="4" width="3.5" height="32"/><rect x="94.5" y="0" width="3.5" height="30"/>'
  + '<path d="M70.5 4 L98 0 V7 L70.5 11 Z"/></g>');

// The height inside the tank that its cells share. The tank keeps its shape whatever the number of cells, so its
// viewBox stays the 40 by 129 that the .ready-gauge aspect-ratio in style.css gives it.
const TANK_ROOM = 120;

// A tank of one cell for each lesson on the trip, filled from the bottom. The empty cells keep their outline, so every
// count from none to full looks different. Only markup, so it is tested without a document.
export function gaugeMarkup(step) {
  const cells = TRIP_LESSONS.length;
  if (!Number.isInteger(step) || step < 0 || step > cells) {
    throw new Error(`Gauge step ${JSON.stringify(step)} does not exist: pass a whole number from 0 to ${cells}.`);
  }
  const pitch = TANK_ROOM / cells;
  const rects = Array.from({ length: cells }, (_, i) => `<rect class="${i < step ? 'ready-cell-full' : 'ready-cell-empty'}"`
    + ` x="7" y="${6 + (cells - 1 - i) * pitch}" width="26" height="${pitch - 3}" rx="2"/>`).join('');
  return `<svg class="ready-gauge" viewBox="0 0 40 ${TANK_ROOM + 9}" aria-hidden="true">`
    + `<rect class="ready-tank" x="2" y="2" width="36" height="${TANK_ROOM + 5}" rx="8"/>${rects}</svg>`;
}

// The countdown at liftoff, on a board standing on its legs. The line beside the picture says the countdown in words, so
// the board holds only the three numbers, in the order they are called. Only markup, so it is tested without a document.
export const countdownMarkup = () => '<div class="story-countdown"><div class="story-countdown-board">'
  + '<span>3</span><span>2</span><span>1</span></div><div class="story-countdown-legs"></div></div>';

const fromMarkup = (markup) => {
  const wrap = document.createElement('div');
  wrap.innerHTML = markup;
  return wrap.firstElementChild;
};

// The rocket stands on its tail on the ground beside its fuel gauge, or beside the countdown board at liftoff.
function rocketRow(beside) {
  const rocket = document.createElement('div');
  rocket.className = 'ready-rocket';
  rocket.append(drawShip());
  const row = document.createElement('div');
  row.className = 'ready-row';
  row.append(rocket, beside);
  return row;
}

// The rocket standing on the ground beside its fuel gauge, with no flame until it lifts off. Only markup, so it is
// tested without a document.
export const readyRowMarkup = (step) => '<div class="ready-row"><div class="ready-rocket ready-grounded">'
  + `${shipMarkup(false)}</div>${gaugeMarkup(step)}</div>`;

const readyRow = (step) => fromMarkup(readyRowMarkup(step));

// The rocket standing on the ground after landing, with no flame and no gauge beside it.
const landedRocket = () => fromMarkup(`<div class="ready-row"><div class="ready-rocket ready-grounded">${shipMarkup(false)}</div></div>`);

const readyScene = (step) => [earthSky(), ground(EARTH_GROUND, ''), readyRow(step)];

// Earth seen from space: a blue globe with made-up green land, so it shows no real coast.
const earthGlobe = () => svg('story-earth', '0 0 100 100', '<circle class="story-earth-sea" cx="50" cy="50" r="46"/>'
  + '<g class="story-earth-land"><path d="M22 30 C30 20 44 18 48 26 C52 34 42 38 44 48 C46 58 34 62 28 54 C22 46 16 40 22 30 Z"/>'
  + '<path d="M58 56 C66 50 78 54 80 64 C82 74 72 84 62 80 C54 76 52 62 58 56 Z"/>'
  + '<path d="M62 20 C68 16 76 20 74 28 C72 34 64 32 62 26 Z"/></g>');

// A made-up radio set, a box with a dial and an antenna, with the waves of the message arriving at the antenna's tip.
// The waves are not gold, so they never read as the mystery signal, and are drawn whole, so with no motion they are all
// there.
const radio = () => svg('story-radio', '0 0 100 120', '<g class="story-radio-waves">'
  + '<path d="M64.9 28.9 A10 10 0 0 1 79.1 28.9"/><path d="M59.2 23.2 A18 18 0 0 1 84.8 23.2"/>'
  + '<path d="M53.6 17.6 A26 26 0 0 1 90.4 17.6"/></g>'
  + '<g class="story-radio-set"><path class="story-radio-antenna" d="M72 72 V40"/>'
  + '<rect class="story-radio-box" x="8" y="70" width="84" height="46" rx="6"/>'
  + '<path class="story-radio-grille" d="M18 82 H46 M18 92 H46 M18 102 H46"/>'
  + '<circle class="story-radio-dial" cx="70" cy="93" r="12"/><path class="story-radio-grille" d="M70 93 L77 86"/></g>'
  + '<circle class="story-radio-light" cx="72" cy="36" r="4"/>');

// Each star in the bedroom window is [x, y, radius, twinkle], in the room's own units.
const WINDOW_STARS = [
  [60, 46, 2.5, 1], [90, 66, 1.8, 0], [100, 40, 1.4, 2], [136, 44, 2.2, 2], [166, 70, 1.6, 1], [62, 112, 1.8, 2],
  [92, 132, 1.5, 0], [140, 106, 2.4, 0], [170, 132, 1.6, 2],
];

// His bedroom at night, in a 400 by 360 box whose bottom edge is the floor. The wall reaches far past the box, so it
// fills the picture whatever its shape. Only the lit computer shows the signal, and it shows it with no motion too, so
// the screen and the words agree on a device that asks for none. Only markup, so it is tested without a document.
export function roomMarkup(lit) {
  if (lit !== true && lit !== false) {
    throw new Error(`Room light ${JSON.stringify(lit) ?? String(lit)} is not a choice: pass true for a lit computer or false for a dark one.`);
  }
  const stars = WINDOW_STARS.map(([x, y, r, twinkle]) =>
    `<circle class="space-star${twinkle ? ` space-twinkle-${twinkle}` : ''}" cx="${x}" cy="${y}" r="${r}"/>`).join('');
  return '<svg class="story-room" viewBox="0 0 400 360" aria-hidden="true">'
    + '<rect class="story-wall" x="-2000" y="-2000" width="4400" height="2360"/>'
    + '<rect class="story-window-frame" x="40" y="24" width="150" height="128" rx="6"/>'
    + `<rect class="story-window-sky" x="47" y="31" width="136" height="114"/>${stars}`
    + '<path class="story-window-bars" d="M115 31 V145 M47 88 H183"/>'
    + '<g class="story-bed"><rect x="14" y="216" width="18" height="144" rx="5"/><rect x="262" y="268" width="16" height="92" rx="5"/>'
    + '<rect x="22" y="306" width="250" height="20" rx="4"/></g>'
    + '<rect class="story-sheet" x="28" y="278" width="240" height="32" rx="10"/>'
    + '<ellipse class="story-pillow" cx="74" cy="270" rx="42" ry="15"/>'
    + '<g class="story-desk"><rect x="288" y="268" width="108" height="12" rx="3"/><rect x="296" y="280" width="10" height="80"/>'
    + '<rect x="378" y="280" width="10" height="80"/></g>'
    + (lit ? '<ellipse class="story-screen-glow" cx="342" cy="221" rx="56" ry="66"/>' : '')
    + '<g class="story-computer"><rect x="298" y="186" width="88" height="70" rx="6"/><rect x="336" y="256" width="12" height="8"/>'
    + '<rect x="322" y="262" width="40" height="6" rx="3"/></g>'
    + `<rect class="story-computer-${lit ? 'lit' : 'off'}" x="305" y="193" width="74" height="56" rx="3"/>`
    + (lit ? `<g transform="translate(312 181)">${SIGNAL_MARK}</g>` : '')
    + '</svg>';
}

// Drawn over him in the room's units, each with the sheet turned down along its top: asleep it covers him to his chin,
// sitting up only his legs.
const BLANKETS = {
  asleep: ['M98 334 C94 300 94 262 102 240 C110 216 132 206 160 206 C196 206 232 236 262 256 C274 264 280 270 280 280'
    + ' L280 336 C220 344 156 344 98 334 Z', 'M102 240 C94 262 94 300 98 334'],
  up: ['M30 334 L30 268 C60 256 120 252 170 256 C214 260 250 258 280 266 L280 334 C200 342 110 342 30 334 Z',
    'M30 268 C60 256 120 252 170 256 C214 260 250 258 280 266'],
};

// He wears his suit in bed too, because the suit is how the player knows him: asleep he lies on his side with his helmet
// on the pillow, and woken he sits up, turned to the computer.
function room(lit, suitId) {
  const scene = document.createElement('div');
  scene.className = 'story-bedroom';
  const [cover, fold] = BLANKETS[lit ? 'up' : 'asleep'];
  const blanket = svg('story-blanket', '0 0 400 360',
    `<g class="story-blanket-cover"><path d="${cover}"/><path class="story-blanket-fold" d="${fold}"/></g>`);
  const wrap = document.createElement('div');
  wrap.innerHTML = roomMarkup(lit);
  scene.append(wrap.firstElementChild, explorer(suitId), blanket);
  return scene;
}

// The open door of home, lit from inside. The house reaches past the left edge, so the door is set in it at any width.
const door = () => svg('story-door', '0 0 70 120', '<path class="story-roof" d="M-400 6 H58 L68 22 H-400 Z"/>'
  + '<rect class="story-house" x="-400" y="22" width="462" height="98"/>'
  + '<rect class="story-doorway" x="20" y="46" width="30" height="74"/>'
  + '<path class="story-door-leaf" d="M20 46 L8 52 V120 H20 Z"/>', 'xMinYMax meet');

const flight = () => [drawSpace(), earthGlobe(), drawPlace('moon'), drawShip()];

export const DRAW = Object.freeze({
  bed: (suitId) => [room(false, suitId), ground(FLOOR, '')],
  signal: (suitId) => [room(true, suitId), ground(FLOOR, '')],
  yard: (suitId) => [earthSky(), ground(EARTH_GROUND, ''), door(), explorer(suitId), readyRow(0)],
  ready: () => readyScene(TRIP_LESSONS.length),
  liftoff: () => [earthSky(), ground(EARTH_GROUND, ''), rocketRow(fromMarkup(countdownMarkup()))],
  flight,
  landing: () => [drawSpace(), moonGround(), rocketRow(fromMarkup(gaugeMarkup(0)))],
  radio: (suitId) => [drawSpace(), moonGround(), earthGlobe(), explorer(suitId), radio()],
  orders: () => [drawSpace(), moonGround(), signal(), base(), ore(), drawShip()],
  touchdown: (suitId) => [drawSpace(), marsGround(), explorer(suitId), landedRocket()],
  cargo: () => [drawSpace(), marsGround(), landedRocket(), ore()],
  'new-ways': (suitId) => [drawSpace(), marsGround(), base(), explorer(suitId), signal()],
  'even-bigger': flight,
  found: () => [drawSpace(), signalHere(), drawShip()],
  song: () => [drawSpace(), dreamGround(), helper('zib'), helper('tumble'), helper('puff'), notes()],
  friends: (suitId) => [drawSpace(), dreamGround(), helper('zib'), explorer(suitId), helper('tumble')],
  more: () => [drawSpace(), dreamGround(), drawShip(), helper('zib'), helper('puff')],
});

export const STORY_PICTURES = Object.keys(DRAW);

export function drawStoryPanel(id, suitId) {
  if (!Object.hasOwn(DRAW, id)) throw new Error(`Story panel "${id}" has no picture: add one to DRAW in src/ui/story-view.js.`);
  const picture = document.createElement('div');
  picture.className = `story-picture story-panel-${id}`;
  picture.setAttribute('aria-hidden', 'true');
  picture.append(...DRAW[id](suitId));
  return picture;
}

// The ready screen before each tutorial problem shows how ready the rocket is. Unlike a story panel it has no words
// beside it saying so, so the picture is one image with its own label, and the drawings in it stay hidden.
export function drawReady(step) {
  const picture = document.createElement('div');
  picture.className = 'ready-picture';
  picture.setAttribute('role', 'img');
  picture.setAttribute('aria-label', readyLabel(step));
  picture.append(...readyScene(step));
  return picture;
}
