// Distance from point (px, py) to the closest point of the segment from (x1, y1) to (x2, y2).
export function segmentDistance(px, py, { x1, y1, x2, y2 }) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

// Every pair of bubbles whose circles overlap, as [i, j].
export function overlapping(bubbles) {
  const pairs = [];
  bubbles.forEach((a, i) => bubbles.slice(i + 1).forEach((b, d) => {
    if (Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r) pairs.push([i, i + 1 + d]);
  }));
  return pairs;
}

// Every branch that comes closer than clearance to the edge of a bubble it doesn't join, as { branch, bubble, gap }.
export function crowdedBranches({ bubbles, branches }, clearance) {
  const crowded = [];
  branches.forEach((branch, b) => bubbles.forEach(({ x, y, r }, i) => {
    if (branch.joins.includes(i)) return;
    const gap = segmentDistance(x, y, branch) - r;
    if (gap < clearance) crowded.push({ branch: b, bubble: i, gap });
  }));
  return crowded;
}
