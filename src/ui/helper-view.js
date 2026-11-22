import { HELPER_DATA } from '../world.js';

const W = 160;
const H = 160;

// The look of each helper stays here, out of HELPER_DATA, which holds only what the rules need. Every helper has its
// own body as well as its own colours, so the helpers can be told apart without seeing colour.
export const HELPER_LOOKS = {
  zib: {
    colours: { body: '#ff9b73', accent: '#ffcc33' },
    body: 'drop', eyes: 'one', top: 'bobble', limbs: 'feet',
  },
  tumble: {
    colours: { body: '#5cc8ff', accent: '#ffcc33' },
    body: 'dome', eyes: 'two', top: 'feelers', limbs: 'legs',
  },
  puff: {
    colours: { body: '#e8f8ff', accent: '#7fe3ff' },
    body: 'cloud', eyes: 'sleepy', top: 'icicles', limbs: 'none',
  },
  glim: {
    colours: { body: '#ffcc33', accent: '#b48cff' },
    body: 'gem', eyes: 'three', top: 'spark', limbs: 'arms',
  },
};

export const FALLBACK_LOOK = {
  colours: { body: '#aab3e6', accent: '#e8ecff' },
  body: 'round', eyes: 'two', top: 'none', limbs: 'none',
};

// Limbs and the parts on top are drawn before the body, so the body covers where they join.
const LIMBS = {
  none: '',
  feet: '<ellipse cx="62" cy="144" rx="15" ry="8"/><ellipse cx="98" cy="144" rx="15" ry="8"/>',
  legs: '<rect x="32" y="112" width="12" height="28" rx="6"/><rect x="56" y="112" width="12" height="28" rx="6"/>'
    + '<rect x="92" y="112" width="12" height="28" rx="6"/><rect x="116" y="112" width="12" height="28" rx="6"/>',
  arms: '<rect x="12" y="78" width="32" height="12" rx="6" transform="rotate(-28 28 84)"/>'
    + '<rect x="116" y="78" width="32" height="12" rx="6" transform="rotate(28 132 84)"/>',
};
const TOPS = {
  none: '',
  bobble: '<rect x="76" y="20" width="8" height="20" rx="4"/><circle cx="80" cy="18" r="9"/>',
  feelers: '<path fill="none" d="M68 56 C62 40 52 32 42 34 M92 56 C98 40 108 32 118 34"/>'
    + '<circle cx="42" cy="34" r="7"/><circle cx="118" cy="34" r="7"/>',
  icicles: '<path d="M56 74 L60 30 L72 62 L80 20 L88 62 L100 30 L104 74 Z"/>',
  spark: '<path d="M80 4 L84 16 L96 20 L84 24 L80 36 L76 24 L64 20 L76 16 Z"/>',
};
const BODIES = {
  round: () => '<circle cx="80" cy="94" r="46"/>',
  drop: () => '<path d="M80 34 C96 58 124 74 124 102 C124 126 104 142 80 142 C56 142 36 126 36 102 C36 74 64 58 80 34 Z"/>',
  dome: (accent) => '<path d="M22 124 C22 76 48 50 80 50 C112 50 138 76 138 124 Z"/>'
    + `<g fill="${accent}"><circle cx="42" cy="104" r="7"/><circle cx="118" cy="104" r="7"/><circle cx="54" cy="72" r="5"/><circle cx="106" cy="72" r="5"/></g>`,
  cloud: () => '<path d="M44 130 A20 20 0 0 1 32 94 A24 24 0 0 1 62 62 A26 26 0 0 1 104 62 A24 24 0 0 1 128 96 A20 20 0 0 1 116 130 Z"/>',
  gem: () => '<path d="M80 40 L128 90 L80 142 L32 90 Z"/>',
};
const EYES = {
  two: '<circle class="helper-eye" cx="66" cy="90" r="10"/><circle class="helper-eye" cx="94" cy="90" r="10"/>'
    + '<circle class="helper-pupil" cx="68" cy="91" r="5"/><circle class="helper-pupil" cx="96" cy="91" r="5"/>',
  one: '<circle class="helper-eye" cx="80" cy="92" r="17"/><circle class="helper-pupil" cx="82" cy="94" r="8"/>',
  sleepy: '<path fill="none" d="M56 94 Q65 84 74 94 M86 94 Q95 84 104 94"/>',
  three: '<circle class="helper-eye" cx="62" cy="88" r="8"/><circle class="helper-eye" cx="80" cy="82" r="8"/>'
    + '<circle class="helper-eye" cx="98" cy="88" r="8"/><circle class="helper-pupil" cx="63" cy="89" r="4"/>'
    + '<circle class="helper-pupil" cx="81" cy="83" r="4"/><circle class="helper-pupil" cx="99" cy="89" r="4"/>',
};
const SMILE = '<path fill="none" d="M68 110 Q80 120 92 110"/>';

export function helperLook(helperId) {
  return Object.hasOwn(HELPER_LOOKS, helperId) ? HELPER_LOOKS[helperId] : FALLBACK_LOOK;
}

export function helperLabel(helperId) {
  return Object.hasOwn(HELPER_DATA, helperId) ? HELPER_DATA[helperId].name : 'A helper';
}

export function drawHelper(helperId) {
  const { colours: { body, accent }, body: bodyShape, eyes, top, limbs } = helperLook(helperId);
  const parts = [
    `<g fill="${accent}">${LIMBS[limbs]}${TOPS[top]}</g>`,
    `<g fill="${body}">${BODIES[bodyShape](accent)}</g>`,
    EYES[eyes],
    SMILE,
  ];
  const wrap = document.createElement('div');
  wrap.innerHTML = `<svg class="helper-drawing" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" role="img">`
    + `<g class="helper-figure">${parts.join('')}</g></svg>`;
  const svg = wrap.firstElementChild;
  svg.setAttribute('aria-label', helperLabel(helperId));
  return svg;
}
