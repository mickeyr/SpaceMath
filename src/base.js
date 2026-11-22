import { PLACE_DATA } from './world.js';
import { baseAt } from './universe.js';

// The words and state of the Base screen for the place he is at. tone says how the last line reads: 'short' when he
// lacks ore, 'finished' when the base is done.
export function baseScreen(progress) {
  // A saved place with no data yet (say, the Andromeda planet) has no ore to build with, so there is nothing to draw.
  if (!Object.hasOwn(PLACE_DATA, progress.at)) {
    return {
      heading: 'Base', modules: null, label: null, next: null, lines: ["You can't build a base here yet."], tone: null, canBuild: false,
    };
  }
  const place = PLACE_DATA[progress.at].name;
  const { modules, next, cost, canBuild } = baseAt(progress, progress.at);
  const built = modules.filter((m) => m.built).map((m) => m.name);
  const label = built.length === 0 ? `${place} base. Nothing built yet.` : `${place} base. Built: ${built.join(', ')}.`;
  const screen = { heading: `${place} base`, modules, label };
  if (next === null) return { ...screen, next: null, lines: ['Your base is finished!'], tone: 'finished', canBuild: false };
  const ore = cost.name.toLowerCase();
  const lines = [`Costs ${cost.amount} ${ore}`, `You have ${cost.held} ${ore}`];
  const short = !canBuild && cost.short > 0;
  if (short) lines.push(`You need ${cost.short} more ${ore}`);
  const name = modules.find((m) => m.id === next).name;
  return { ...screen, next: `Next: ${name}`, lines, tone: short ? 'short' : null, canBuild };
}
