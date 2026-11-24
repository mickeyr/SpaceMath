import { PLACE_DATA, ORE_DATA } from './world.js';
import { shipyard, basesFor, baseFinished, baseAt, reachable, spaceMap, oreAt } from './universe.js';

const oreName = (kind) => ORE_DATA[kind].name.toLowerCase();

// The base he stands at comes first, so the goal never sends him away from a base he can work on now.
function baseGoal(progress, places) {
  if (!places.includes(progress.at)) {
    const place = places[0];
    return { text: `Fly to ${PLACE_DATA[place].name}`, screen: 'map', target: place };
  }
  const { modules, next, cost, canBuild } = baseAt(progress, progress.at);
  const module = modules.find((m) => m.id === next).name.toLowerCase();
  if (canBuild) return { text: `Your base is ready for a ${module}`, screen: 'base', target: progress.at };
  return { text: `Mine ${oreName(cost.kind)} to build your ${module}`, screen: 'mine', target: cost.kind };
}

// Ore mined where he is comes first, then the first short ore at the nearest place he can fly to, so he flies as
// little as he can.
function shipGoal(progress, ship) {
  const short = ship.cost.filter((c) => c.short > 0).map((c) => c.kind);
  const here = oreAt(progress.at);
  if (short.includes(here)) return { text: `Mine ${oreName(here)} to build the ${ship.name}`, screen: 'mine', target: here };
  const open = spaceMap(progress).filter((p) => p.canFly);
  for (const kind of short) {
    const place = open.find((p) => PLACE_DATA[p.id].ore === kind);
    if (place) return { text: `Fly to ${place.name} to mine ${oreName(kind)}`, screen: 'map', target: place.id };
  }
  throw new Error(`No place he can reach gives the ore the ${ship.name} needs: each ship in SHIP_DATA in src/world.js must cost only ore found where the ship before it reaches.`);
}

// The next step on the path of bases, ships and places, and the screen where he takes it. target is what the step
// acts on: the ore kind to mine, the place for the base or the map, or the ship to build.
export function nextGoal(progress) {
  const ship = shipyard(progress).find((s) => !s.built);
  if (ship) {
    const owed = basesFor(ship.id).filter((p) => !baseFinished(progress, p));
    if (owed.length > 0) return baseGoal(progress, owed);
    if (ship.canBuild) return { text: `Build the ${ship.name}`, screen: 'shipyard', target: ship.id };
    return shipGoal(progress, ship);
  }
  const owed = reachable(progress).filter((p) => Object.hasOwn(PLACE_DATA, p) && !baseFinished(progress, p));
  if (owed.length > 0) return baseGoal(progress, owed);
  const unseen = spaceMap(progress).find((p) => p.canFly && !progress.reached.includes(p.id));
  if (unseen) return { text: `Fly to ${unseen.name}`, screen: 'map', target: unseen.id };
  return { text: 'You found the signal and built it all!', screen: null, target: null };
}
