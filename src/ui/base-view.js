import { MODULE_DATA } from '../world.js';

const W = 600;
const H = 280;
const GROUND_Y = 195;
const LABEL_Y = 250;

// The look of each place's ground stays here, out of PLACE_DATA, which holds only checked space facts.
const GROUND = {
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

export function drawBase(placeId, modules, label) {
  const ground = Object.hasOwn(GROUND, placeId) ? GROUND[placeId] : GROUND.moon;
  const parts = [
    `<path class="base-ground" fill="${ground}" d="M0 ${GROUND_Y} H${W} V${H} H0 Z"/>`,
    '<ellipse class="base-crater" cx="40" cy="272" rx="30" ry="6"/>',
    '<ellipse class="base-crater" cx="400" cy="268" rx="36" ry="7"/>',
    '<ellipse class="base-crater" cx="575" cy="226" rx="22" ry="5"/>',
  ];
  for (const { id, built } of modules) {
    const x = SLOTS[id];
    parts.push(`<g class="base-module base-${id} ${built ? 'base-on' : 'base-off'}">${SHAPES[id](x)}</g>`,
      `<text class="base-label" x="${x}" y="${LABEL_Y}">${MODULE_DATA[id].name}</text>`);
  }
  const wrap = document.createElement('div');
  wrap.innerHTML = `<svg class="base-drawing" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" role="img">${parts.join('')}</svg>`;
  const svg = wrap.firstElementChild;
  svg.setAttribute('aria-label', label);
  return svg;
}
