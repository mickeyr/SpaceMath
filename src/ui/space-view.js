// Each star is [x%, y%, radius, twinkle]. Placed by percentage, so the stars spread over whatever shape the backdrop
// fills and none is cut off; twinkle 1 and 2 fade on two slow, different beats where motion is allowed, and 0 never moves.
const STARS = [
  [6, 10, 2, 1], [18, 27, 1.5, 0], [30, 7, 2.5, 2], [40, 31, 1.5, 0], [52, 13, 2, 1], [62, 5, 1.5, 0], [73, 40, 2, 2],
  [86, 10, 2.5, 0], [95, 29, 1.5, 1], [10, 43, 1.5, 2], [24, 57, 2, 0], [5, 71, 2.5, 1], [18, 89, 1.5, 0], [34, 79, 2, 2],
  [46, 95, 1.5, 0], [58, 65, 1.5, 1], [69, 86, 2.5, 0], [80, 70, 1.5, 2], [91, 53, 2, 0], [96, 83, 1.5, 1], [38, 47, 1.5, 2],
  [82, 95, 2, 0],
];

// A made-up ringed planet with no name, so the backdrop claims nothing about any real place he can visit. It keeps to the
// top fifth and the left two fifths, so a drawing standing in the lower part never covers it. The back of the ring is
// drawn before the planet and the front after, so the ring goes around it.
const PLANET = '<svg x="3%" y="3%" width="40%" height="20%" viewBox="0 0 100 60" preserveAspectRatio="xMinYMin meet">'
  + '<g transform="rotate(-16 50 30)"><path class="space-ring" d="M4 30 A46 10 0 0 1 96 30"/>'
  + '<circle class="space-planet" cx="50" cy="30" r="18"/>'
  + '<path class="space-band" d="M35 25 C43 29 57 29 65 24 M35 36 C44 40 56 40 65 35"/>'
  + '<path class="space-ring" d="M4 30 A46 10 0 0 0 96 30"/></g></svg>';

export function drawSpace() {
  const stars = STARS.map(([x, y, r, twinkle]) =>
    `<circle class="space-star${twinkle ? ` space-twinkle-${twinkle}` : ''}" cx="${x}%" cy="${y}%" r="${r}"/>`).join('');
  const wrap = document.createElement('div');
  wrap.innerHTML = `<svg class="space-drawing"><rect class="space-sky" width="100%" height="100%"/>${stars}${PLANET}</svg>`;
  const svg = wrap.firstElementChild;
  svg.setAttribute('aria-hidden', 'true');
  return svg;
}
