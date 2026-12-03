// Distance from point (px, py) to the closest point of the segment from (x1, y1) to (x2, y2).
export function segmentDistance(px, py, { x1, y1, x2, y2 }) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

// A bubble is a circle { x, y, r }, or a box { x, y, w, h, r } with corners of radius r. Either is every point within r
// of its core, a rectangle hw and hh either side of its middle, which for a circle is just its middle.
const core = ({ x, y, r, w, h }) => ({ x, y, hw: w ? w / 2 - r : 0, hh: h ? h / 2 - r : 0 });

const coreDistance = (px, py, { x, y, hw, hh }) =>
  Math.hypot(Math.max(0, Math.abs(px - x) - hw), Math.max(0, Math.abs(py - y) - hh));

// Whether the segment passes through the core, clipped against its sides one axis at a time.
function crosses({ x1, y1, x2, y2 }, { x, y, hw, hh }) {
  let lo = 0;
  let hi = 1;
  for (const [from, d, min, max] of [[x1, x2 - x1, x - hw, x + hw], [y1, y2 - y1, y - hh, y + hh]]) {
    if (d === 0) {
      if (from < min || from > max) return false;
    } else {
      const [t1, t2] = [(min - from) / d, (max - from) / d].sort((m, n) => m - n);
      lo = Math.max(lo, t1);
      hi = Math.min(hi, t2);
    }
  }
  return lo <= hi;
}

// A segment that misses the core comes closest to it at one of its own ends or at one of the core's corners.
function segmentCoreDistance(segment, c) {
  if (crosses(segment, c)) return 0;
  const corners = [-1, 1].flatMap((sx) => [-1, 1].map((sy) => [c.x + sx * c.hw, c.y + sy * c.hh]));
  return Math.min(coreDistance(segment.x1, segment.y1, c), coreDistance(segment.x2, segment.y2, c),
    ...corners.map(([px, py]) => segmentDistance(px, py, segment)));
}

// Every pair of bubbles whose shapes overlap, as [i, j].
export function overlapping(bubbles) {
  const pairs = [];
  bubbles.forEach((a, i) => bubbles.slice(i + 1).forEach((b, d) => {
    const [p, q] = [core(a), core(b)];
    const apart = Math.hypot(Math.max(0, Math.abs(p.x - q.x) - p.hw - q.hw), Math.max(0, Math.abs(p.y - q.y) - p.hh - q.hh));
    if (apart < a.r + b.r) pairs.push([i, i + 1 + d]);
  }));
  return pairs;
}

// Every branch that comes closer than clearance to the edge of a bubble it doesn't join, as { branch, bubble, gap }.
export function crowdedBranches({ bubbles, branches }, clearance) {
  const crowded = [];
  branches.forEach((branch, b) => bubbles.forEach((bubble, i) => {
    if (branch.joins.includes(i)) return;
    const gap = segmentCoreDistance(branch, core(bubble)) - bubble.r;
    if (gap < clearance) crowded.push({ branch: b, bubble: i, gap });
  }));
  return crowded;
}

// Whether the box w by h centred on (x, y) lies inside the bubble.
export function holds(bubble, { x, y, w, h }) {
  const c = core(bubble);
  return [-1, 1].every((sx) => [-1, 1].every((sy) => coreDistance(x + (sx * w) / 2, y + (sy * h) / 2, c) <= bubble.r));
}
