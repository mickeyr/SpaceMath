import { FREE_SUIT, SUIT_DATA } from '../world.js';

const W = 200;
const H = 230;

// The look of each suit stays here, out of SUIT_DATA, which holds only what the rules need. Every suit swaps shapes as
// well as colours, so the suits can be told apart without seeing colour.
export const SUIT_LOOKS = {
  starter: {
    colours: { suit: '#e8ecff', trim: '#ff9b73', visor: '#5cc8ff' },
    helmet: 'round', visor: 'round', pack: 'box', badge: 'panel',
  },
  rocket: {
    colours: { suit: '#e0453a', trim: '#ffcc33', visor: '#2b3680' },
    helmet: 'pointed', visor: 'band', pack: 'fins', badge: 'chevron',
  },
  comet: {
    colours: { suit: '#7fe3ff', trim: '#b48cff', visor: '#ffcc33' },
    helmet: 'square', visor: 'shield', pack: 'tanks', badge: 'star',
  },
};

const PACKS = {
  box: '<rect x="50" y="78" width="100" height="64" rx="12"/>',
  fins: '<path d="M70 112 L28 74 L44 118 Z M130 112 L172 74 L156 118 Z"/>',
  tanks: '<rect x="46" y="64" width="22" height="62" rx="11"/><rect x="132" y="64" width="22" height="62" rx="11"/>',
};
// The square helmet's antenna is drawn before the helmet, so the helmet covers where it joins.
const HELMETS = {
  round: () => '<circle cx="100" cy="58" r="40"/>',
  pointed: () => '<path d="M60 64 C60 40 80 20 100 6 C120 20 140 40 140 64 C140 86 122 98 100 98 C78 98 60 86 60 64 Z"/>',
  square: (trim) => `<rect fill="${trim}" x="126" y="8" width="8" height="24" rx="4"/><circle fill="${trim}" cx="130" cy="9" r="6"/>`
    + '<rect x="62" y="22" width="76" height="74" rx="18"/>',
};
const VISORS = {
  round: '<circle cx="100" cy="60" r="24"/>',
  band: '<rect x="70" y="50" width="60" height="20" rx="10"/>',
  shield: '<path d="M78 44 H122 V60 C122 74 110 82 100 86 C90 82 78 74 78 60 Z"/>',
};
const BADGES = {
  panel: '<rect x="86" y="118" width="28" height="22" rx="5"/>',
  chevron: '<path d="M84 116 L100 130 L116 116 V128 L100 142 L84 128 Z"/>',
  star: '<path d="M100 114 L103.5 123.1 L113.3 123.7 L105.7 129.9 L108.2 139.3 L100 134 L91.8 139.3 L94.3 129.9 L86.7 123.7 L96.5 123.1 Z"/>',
};

export function suitLook(suitId) {
  return SUIT_LOOKS[Object.hasOwn(SUIT_LOOKS, suitId) ? suitId : FREE_SUIT];
}

export function explorerLabel(suitId) {
  const { name } = SUIT_DATA[Object.hasOwn(SUIT_DATA, suitId) ? suitId : FREE_SUIT];
  return `Your explorer, wearing the ${name}`;
}

export function drawExplorer(suitId) {
  const { colours: { suit, trim, visor }, helmet, visor: visorShape, pack, badge } = suitLook(suitId);
  const parts = [
    `<g fill="${trim}">${PACKS[pack]}</g>`,
    `<g fill="${suit}">`
      + '<rect x="46" y="104" width="22" height="58" rx="11" transform="rotate(18 57 108)"/>'
      + '<rect x="132" y="104" width="22" height="58" rx="11" transform="rotate(-18 143 108)"/>'
      + '<rect x="72" y="158" width="24" height="50" rx="10"/><rect x="104" y="158" width="24" height="50" rx="10"/></g>',
    `<g fill="${trim}"><rect x="64" y="200" width="34" height="22" rx="9"/><rect x="102" y="200" width="34" height="22" rx="9"/></g>`,
    `<rect fill="${suit}" x="64" y="98" width="72" height="74" rx="20"/>`,
    `<g fill="${trim}">${BADGES[badge]}<circle cx="40" cy="160" r="12"/><circle cx="160" cy="160" r="12"/>`
      + '<rect x="76" y="90" width="48" height="14" rx="7"/></g>',
    `<g fill="${suit}">${HELMETS[helmet](trim)}</g>`,
    `<g fill="${visor}">${VISORS[visorShape]}</g>`,
    '<ellipse class="explorer-shine" cx="89" cy="55" rx="6" ry="3.5"/>',
  ];
  const wrap = document.createElement('div');
  wrap.innerHTML = `<svg class="explorer-drawing" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" role="img">`
    + `<g class="explorer-figure">${parts.join('')}</g></svg>`;
  const svg = wrap.firstElementChild;
  svg.setAttribute('aria-label', explorerLabel(suitId));
  return svg;
}
