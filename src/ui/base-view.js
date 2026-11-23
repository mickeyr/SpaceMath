import { MODULE_DATA } from '../world.js';

const W = 600;
const H = 280;
const GROUND_Y = 195;
const LABEL_Y = 250;

// The look of each place's ground stays here, out of PLACE_DATA, which holds only checked space facts.
export const GROUND = {
  moon: '#767b8c',
  mars: '#a4472a',
  psyche: '#6b5f58',
  europa: '#5f88a3',
  titan: '#9a6a2e',
  pluto: '#8c6f5e',
};

// Each module has its own slot and outline, so an unbuilt one still shows what it will be and where it goes.
const SHAPES = {
  pad: (x) => `<ellipse class="base-shape" cx="${x}" cy="${GROUND_Y}" rx="80" ry="18"/>`
    + `<ellipse class="base-detail" cx="${x}" cy="${GROUND_Y}" rx="50" ry="10"/>`
    + `<path class="base-detail" d="M${x - 12} ${GROUND_Y - 6} v12 M${x + 12} ${GROUND_Y - 6} v12 M${x - 12} ${GROUND_Y} h24"/>`,
  dome: (x) => `<path class="base-shape" d="M${x - 75} ${GROUND_Y} A75 75 0 0 1 ${x + 75} ${GROUND_Y} Z"/>`
    + `<circle class="base-detail base-window" cx="${x - 28}" cy="${GROUND_Y - 38}" r="13"/>`
    + `<circle class="base-detail base-window" cx="${x + 28}" cy="${GROUND_Y - 38}" r="13"/>`,
  mine: (x) => `<path class="base-shape" d="M${x - 45} ${GROUND_Y} L${x} 62 L${x + 45} ${GROUND_Y} Z"/>`
    + `<path class="base-detail" d="M${x - 30} 150 H${x + 30} M${x - 18} 115 H${x + 18} M${x} 62 V${GROUND_Y}"/>`
    + `<circle class="base-shape" cx="${x}" cy="56" r="18"/>`
    + `<circle class="base-detail" cx="${x}" cy="56" r="6"/>`,
};
const SLOTS = { pad: 100, dome: 300, mine: 500 };
const MARK_Y = 262;

// Each module is an HTML button over its third of the drawing, so Tab follows build order and Enter and Space work in
// iPad Safari, where focus on SVG shapes is unreliable. The drawing itself is hidden: the buttons carry the names. pick
// hears the module tapped once its button and mark show it selected.
export function drawBase(placeId, modules, pick) {
  const ground = Object.hasOwn(GROUND, placeId) ? GROUND[placeId] : GROUND.moon;
  const parts = [
    `<path class="base-ground" fill="${ground}" d="M0 ${GROUND_Y} H${W} V${H} H0 Z"/>`,
    '<ellipse class="base-crater" cx="40" cy="272" rx="30" ry="6"/>',
    '<ellipse class="base-crater" cx="400" cy="268" rx="36" ry="7"/>',
    '<ellipse class="base-crater" cx="575" cy="226" rx="22" ry="5"/>',
  ];
  for (const { id, state } of modules) {
    const x = SLOTS[id];
    parts.push(`<g class="base-module base-${id} ${state === 'built' ? 'base-on' : 'base-off'}">${SHAPES[id](x)}</g>`,
      `<text class="base-label" x="${x}" y="${LABEL_Y}">${MODULE_DATA[id].name}</text>`,
      `<rect class="base-mark" data-module="${id}" x="${x - 70}" y="${MARK_Y}" width="140" height="10" rx="5"/>`);
  }
  const scene = document.createElement('div');
  scene.className = 'base-scene';
  scene.innerHTML = `<svg class="base-drawing" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">${parts.join('')}</svg>`;
  const marks = [...scene.querySelectorAll('.base-mark')];
  const buttons = modules.map(({ id, label }) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'base-slot';
    b.setAttribute('aria-label', label);
    b.addEventListener('click', () => {
      select(id);
      pick(id);
    });
    return b;
  });
  function select(picked) {
    buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(modules[i].id === picked)));
    marks.forEach((m) => m.classList.toggle('base-mark-on', m.getAttribute('data-module') === picked));
  }
  select(modules.find((m) => m.selected).id);
  scene.append(...buttons);
  return scene;
}
