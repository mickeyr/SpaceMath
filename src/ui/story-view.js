import { GROUND } from './base-view.js';
import { drawExplorer } from './explorer-view.js';
import { drawHelper } from './helper-view.js';
import { PLACE_LOOKS, drawPlace, drawShip } from './map-view.js';
import { drawSpace } from './space-view.js';
import { tripLabel } from '../tutorial.js';

// Earth's night sky has stars and the mystery signal. The space backdrop's made-up ringed planet is nothing anyone sees
// from Earth, so this panel draws its own sky. Each star is [x%, y%, radius, twinkle], as in the space backdrop.
const EARTH_STARS = [
  [8, 12, 2, 1], [21, 30, 1.5, 0], [33, 9, 2.5, 2], [47, 24, 1.5, 0], [58, 8, 2, 1], [70, 33, 1.5, 2], [84, 26, 2.5, 0],
  [93, 38, 1.5, 1], [12, 50, 1.5, 2], [39, 46, 2, 0], [64, 54, 1.5, 1], [88, 60, 2, 0],
];

const EARTH_GROUND = '#2f6b45';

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

// A bright point high in the sky with waves widening down towards Earth. The waves are drawn whole, so with no motion
// the signal is still all there.
const signal = () => svg('story-signal', '0 0 60 60', '<g class="story-signal-waves">'
  + '<path d="M21.3 35 A10 10 0 0 0 38.7 35"/><path d="M15.3 38.5 A17 17 0 0 0 44.7 38.5"/>'
  + '<path d="M9.2 42 A24 24 0 0 0 50.8 42"/></g><circle class="story-signal-point" cx="30" cy="30" r="5"/>');

// Stretched to the picture's width. Its top edge is flat and is the top of its row, so everything standing on it, which
// ends at the bottom of the row above, touches it at any width.
const ground = (colour, bumps) => svg('story-ground', '0 0 100 20',
  `<path fill="${colour}" d="M0 0 H100 V20 H0 Z"/>${bumps}`, 'none');

const moonGround = () => ground(GROUND.moon,
  '<ellipse class="story-crater" cx="18" cy="11" rx="7" ry="2.5"/><ellipse class="story-crater" cx="78" cy="14" rx="9" ry="3"/>');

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

// Earth seen from space, blue with green land, where the trip starts. The Moon's drawing comes from the map.
const earth = () => svg('story-earth', '0 0 100 100', '<circle class="story-earth-sea" cx="50" cy="50" r="46"/>'
  + '<path class="story-earth-land" d="M22 30 C30 18 46 18 50 28 C54 38 42 44 44 54 C46 64 34 70 26 62 C18 54 14 40 22 30 Z'
  + ' M60 58 C68 50 82 54 84 64 C86 74 74 84 64 80 C56 76 54 64 60 58 Z"/>');

// Earth, the rocket and the Moon in one row. The rocket rides a track between them and sits at how far it has come,
// starting from where it was so it can glide on from there.
function tripRow(at, from) {
  const track = document.createElement('div');
  track.className = 'story-trip-track';
  track.style.setProperty('--trip-at', String(at));
  track.style.setProperty('--trip-from', String(from));
  track.append(drawShip());
  const row = document.createElement('div');
  row.className = 'story-trip';
  row.append(earth(), track, drawPlace('moon'));
  return row;
}

const DRAW = {
  earth: (suitId) => [earthSky(), signal(), ground(EARTH_GROUND, ''), explorer(suitId)],
  trip: () => [drawSpace(), tripRow(0.5, 0.5)],
  moon: () => [drawSpace(), drawPlace('moon'), drawShip()],
  mine: (suitId) => [drawSpace(), moonGround(), explorer(suitId), ore()],
  base: (suitId) => [drawSpace(), moonGround(), base(), explorer(suitId)],
  ships: () => [drawSpace(), drawShip(), drawShip(), drawShip()],
  found: () => [drawSpace(), signalHere(), drawShip()],
  song: () => [drawSpace(), dreamGround(), helper('zib'), helper('tumble'), helper('puff'), notes()],
  friends: (suitId) => [drawSpace(), dreamGround(), helper('zib'), explorer(suitId), helper('tumble')],
  more: () => [drawSpace(), dreamGround(), drawShip(), helper('zib'), helper('puff')],
};

export const STORY_PICTURES = Object.keys(DRAW);

export function drawStoryPanel(id, suitId) {
  if (!Object.hasOwn(DRAW, id)) throw new Error(`Story panel "${id}" has no picture: add one to DRAW in src/ui/story-view.js.`);
  const picture = document.createElement('div');
  picture.className = `story-picture story-panel-${id}`;
  picture.setAttribute('aria-hidden', 'true');
  picture.append(...DRAW[id](suitId));
  return picture;
}

// The tutorial's method screen shows how far the trip has come. Unlike a story panel it has no words beside it saying
// so, so the picture is one image with its own label, and the drawings in it stay hidden.
export function drawTrip(step, total) {
  const picture = document.createElement('div');
  picture.className = 'trip-picture';
  picture.setAttribute('role', 'img');
  picture.setAttribute('aria-label', tripLabel(step));
  picture.append(drawSpace(), tripRow(step / total, Math.max(step - 1, 0) / total));
  return picture;
}
