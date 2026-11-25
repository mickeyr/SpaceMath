const W = 120;
const H = 120;

// The flight is the same length between any two places, so it never hints at how far apart they really are.
export const FLIGHT_MS = 1500;

// The look of each place stays here, out of PLACE_DATA, which holds only checked space facts. Every place has its own
// shape as well as its own colours, and each shape part is true of the real place: Mars has polar caps, Psyche is
// lumpy, Europa is cracked ice, Titan has a hazy sky, Pluto has its heart, and the two far planets show only what is
// known, the star they go around and, for TRAPPIST-1e, the other planets of its star. Andromeda Dream is imagined.
export const PLACE_LOOKS = {
  moon: {
    colours: { body: '#9a9fae', detail: '#6c7182' },
    outline: 'round', surface: 'craters', around: 'none',
  },
  mars: {
    colours: { body: '#c1502e', detail: '#f4f6ff' },
    outline: 'round', surface: 'none', around: 'caps',
  },
  psyche: {
    colours: { body: '#8a8178', detail: '#5e5750' },
    outline: 'lumpy', surface: 'craters', around: 'none',
  },
  europa: {
    colours: { body: '#e6dcc4', detail: '#a0603c' },
    outline: 'round', surface: 'cracks', around: 'none',
  },
  titan: {
    colours: { body: '#d9973a', detail: '#f2c77a' },
    outline: 'round', surface: 'none', around: 'haze',
  },
  pluto: {
    colours: { body: '#b98d6a', detail: '#f1e3cc' },
    outline: 'round', surface: 'heart', around: 'none',
  },
  'proxima-b': {
    colours: { body: '#a8563f', detail: '#ff7a4d' },
    outline: 'round', surface: 'none', around: 'star',
  },
  'trappist-1e': {
    colours: { body: '#6f8fb0', detail: '#ff9b73' },
    outline: 'round', surface: 'none', around: 'siblings',
  },
  andromeda: {
    colours: { body: '#b48cff', detail: '#7fe3ff' },
    outline: 'round', surface: 'crystals', around: 'glow',
  },
};

export const FALLBACK_PLACE_LOOK = {
  colours: { body: '#aab3e6', detail: '#e8ecff' },
  outline: 'round', surface: 'none', around: 'none',
};

const OUTLINES = {
  round: '<circle cx="60" cy="60" r="36"/>',
  lumpy: '<path d="M30 58 C26 38 44 26 62 28 C82 22 98 40 94 56 C100 74 86 94 64 92 C46 98 24 84 30 58 Z"/>',
};
const SURFACES = {
  none: '',
  craters: '<circle cx="48" cy="48" r="8"/><circle cx="72" cy="66" r="10"/><circle cx="52" cy="76" r="5"/>',
  cracks: '<path fill="none" stroke-width="3" d="M30 50 C48 56 70 42 92 52 M36 74 C54 66 70 80 88 70 M52 26 C56 48 50 70 62 94"/>',
  heart: '<path d="M66 86 C52 76 46 66 50 58 C54 52 62 54 66 60 C70 54 78 52 82 58 C86 66 80 76 66 86 Z"/>',
  crystals: '<path d="M44 56 L50 40 L56 56 Z M64 78 L70 60 L76 78 Z M66 46 L71 34 L76 46 Z"/>',
};
// Drawn after the body, except the haze and the glow, which go round it and are drawn first so the body sits in front.
// The haze is filled up to the body's edge, and the body under it has no dark outline, so it reads as Titan's thick air
// and never as a ring.
const AROUND = {
  none: ['', ''],
  caps: ['', '<ellipse cx="60" cy="30" rx="13" ry="5"/><ellipse cx="60" cy="90" rx="11" ry="4"/>'],
  haze: ['<circle class="place-haze" cx="60" cy="60" r="43"/>', ''],
  star: ['', '<circle cx="16" cy="18" r="9"/>'],
  siblings: ['', '<circle cx="14" cy="16" r="7"/><g class="place-siblings"><circle cx="34" cy="10" r="4"/>'
    + '<circle cx="104" cy="22" r="4"/><circle cx="108" cy="98" r="3"/></g>'],
  glow: ['<circle class="place-glow" cx="60" cy="60" r="48"/>', ''],
};
// Where he is gets a flag, and a place no ship of his reaches gets a padlock and a dashed ring, so neither relies on colour.
const MARKS = {
  here: '<g class="place-flag"><path d="M92 46 V8"/><path class="place-flag-cloth" d="M92 9 L114 16 L92 24 Z"/></g>',
  locked: '<circle class="place-ring" cx="60" cy="60" r="52"/>'
    + '<g class="place-lock"><path fill="none" d="M92 92 V86 A8 8 0 0 1 108 86 V92"/><rect x="88" y="92" width="24" height="20" rx="4"/></g>',
};

export function placeLook(placeId) {
  return Object.hasOwn(PLACE_LOOKS, placeId) ? PLACE_LOOKS[placeId] : FALLBACK_PLACE_LOOK;
}

// The places go down the map in order, from one side to the other, one row at a time. Every step is the same size, so
// the map shows only which place comes next, never how far it is.
export function mapSpots(places) {
  return places.map(({ id }, i) => ({ id, row: i, column: i % 2 }));
}

export function placeLabel({ name, imagined, here, canFly, needs }) {
  let label = name;
  if (canFly) label = `Fly to ${name}`;
  else if (here) label = `${name}, you are here`;
  else if (needs) label = `${name}, needs the ${needs}`;
  return imagined ? `${label}, Imagined` : label;
}

export const flightLabel = (name) => `Flying to ${name}`;

const svgMarkup = (className, viewBox, inner, aspect = 'xMidYMid meet') =>
  `<svg class="${className}" viewBox="${viewBox}" preserveAspectRatio="${aspect}" aria-hidden="true">${inner}</svg>`;

function fromMarkup(markup) {
  const wrap = document.createElement('div');
  wrap.innerHTML = markup;
  return wrap.firstElementChild;
}

const svg = (...args) => fromMarkup(svgMarkup(...args));

// mark is 'here', 'locked' or null. The words beside the drawing say the same, so the drawing is hidden from a screen reader.
export function drawPlace(placeId, mark = null) {
  const { colours: { body, detail }, outline, surface, around } = placeLook(placeId);
  const [behind, after] = AROUND[around];
  const parts = [
    `<g fill="${detail}" stroke="${detail}">${behind}</g>`,
    `<g class="place-figure"><g fill="${body}"${around === 'haze' ? ' stroke="none"' : ''}>${OUTLINES[outline]}</g><g fill="${detail}" stroke="${detail}">${SURFACES[surface]}${after}</g></g>`,
    // A shade in the shape of the body and the air round it dims a locked place as one piece, so Titan's haze never
    // stands out as a bright ring. It stays solid, so the trail never shows through.
    mark === 'locked' ? `<g class="place-shade">${behind}${OUTLINES[outline]}</g>` : '',
    mark ? MARKS[mark] : '',
  ];
  return svg(`place-drawing${mark ? ` place-${mark}` : ''}`, `0 0 ${W} ${H}`, parts.join(''));
}

// One ship for every flight, pointing the way it flies. A ship standing on the ground has no flame, so it can be drawn
// without one. Only markup, so it is tested without a document.
export function shipMarkup(flame = true) {
  return svgMarkup('flight-ship', '0 0 80 40', '<g class="ship-figure">'
    + (flame ? '<path class="ship-flame" d="M14 14 L0 20 L14 26 Z"/>' : '')
    + '<path class="ship-fin" d="M22 10 L12 0 L32 10 Z M22 30 L12 40 L32 30 Z"/>'
    + '<path class="ship-body" d="M12 12 H56 C66 12 74 16 78 20 C74 24 66 28 56 28 H12 Z"/>'
    + '<circle class="ship-window" cx="52" cy="20" r="5"/></g>');
}

export const drawShip = () => fromMarkup(shipMarkup());

// A dotted trail from one place's drawing down to the next, which is a column over and a row down.
export function drawTrail(from, to) {
  const [x1, x2] = to.column > from.column ? [0, 100] : [100, 0];
  return svg('map-trail', '0 0 100 100',
    `<path d="M${x1} 0 L${x2} 100" vector-effect="non-scaling-stroke"/>`, 'none');
}
