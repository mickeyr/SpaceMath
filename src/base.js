import { MODULES, ORE_DATA, PLACE_DATA, SHIPS, SHIP_DATA } from './world.js';
import { baseAt, basesFor } from './universe.js';
import { MINE_BONUS } from './progress.js';

// Only the mine changes what he earns, so the pad and the dome say what they are and nothing about ore or ships.
const DOES = {
  pad: () => 'Where ships land. The first part of your base.',
  dome: () => 'Where you live and work. The second part of your base.',
  mine: (built, ore) => `${built ? 'Digs' : 'Will dig'} ${MINE_BONUS} more ${ore} for every problem you solve here. The last part of your base.`,
};

const LABELS = { built: 'built', next: 'next to build', later: 'not built yet' };

const listed = (names) => (names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);

function detailFor(module, modules, cost, canBuild, ore) {
  const does = DOES[module.id](module.state === 'built', ore);
  if (module.state === 'built') return { heading: module.name, lines: [does, 'Built'], tone: 'built', canBuild: false };
  if (module.state === 'later') {
    const before = modules[modules.indexOf(module) - 1].name;
    return { heading: module.name, lines: [does, `Build the ${before} first`], tone: 'short', canBuild: false };
  }
  const lines = [does, `Costs ${cost.amount} ${ore}`, `You have ${cost.held} ${ore}`];
  const short = cost.short > 0;
  if (short) lines.push(`You need ${cost.short} more ${ore}`);
  return { heading: `Next: ${module.name}`, lines, tone: short ? 'short' : null, canBuild };
}

// Each base is needed by one ship at most, so the first ship that asks for it is the one to name.
function shipFor(progress, at, finished) {
  const id = SHIPS.filter((s) => Object.hasOwn(SHIP_DATA, s)).find((s) => basesFor(s).includes(at));
  if (id === undefined) return null;
  const { name } = SHIP_DATA[id];
  const built = progress.ships.includes(id);
  const others = basesFor(id).filter((p) => p !== at).map((p) => PLACE_DATA[p].name);
  const also = others.length === 0 ? '' : ` and your ${others.length === 1 ? 'base' : 'bases'} on ${listed(others)}`;
  return {
    lines: [
      `The ${name} ${built ? 'needed' : 'needs'} this base${also}`,
      built ? `You built the ${name}!` : `The ${name} is not built yet`,
    ],
    shipyard: finished && !built,
  };
}

// The words and state of the Base screen for the place he is at. selected is the module whose details show; left out,
// it is the next one to build, or the mine once the base is finished.
export function baseScreen(progress, selected) {
  if (selected !== undefined && !MODULES.includes(selected)) {
    throw new Error(`Module "${selected}" is not a base module: pass a module id from MODULES in src/world.js.`);
  }
  // A saved place with no data has no ore to build with, so there is nothing to draw.
  if (!Object.hasOwn(PLACE_DATA, progress.at)) {
    return {
      heading: 'Base', finished: null, modules: null, detail: null, bonus: null, ship: null, lines: ["You can't build a base here yet."],
    };
  }
  const { name: place, ore: kind } = PLACE_DATA[progress.at];
  const ore = ORE_DATA[kind].name.toLowerCase();
  const base = baseAt(progress, progress.at);
  const finished = base.next === null;
  const picked = selected ?? base.next ?? MODULES.at(-1);
  const modules = base.modules.map(({ id, name, built }) => {
    const state = built ? 'built' : id === base.next ? 'next' : 'later';
    return { id, name, state, label: `${name}, ${LABELS[state]}`, selected: id === picked };
  });
  const mine = modules.find((m) => m.id === 'mine').state === 'built';
  return {
    heading: `${place} base`,
    finished: finished ? 'Your base is finished!' : null,
    modules,
    detail: detailFor(modules.find((m) => m.selected), modules, base.cost, base.canBuild, ore),
    bonus: mine
      ? `Your mine digs ${MINE_BONUS} more ${ore} for every problem you solve here`
      : `Build the mine and it will dig ${MINE_BONUS} more ${ore} for every problem you solve here`,
    ship: shipFor(progress, progress.at, finished),
  };
}
