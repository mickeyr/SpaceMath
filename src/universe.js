import { PLACES, SHIPS, START_PLACE, PLACE_DATA, SHIP_DATA } from './world.js';

function shipData(shipId) {
  if (!Object.hasOwn(SHIP_DATA, shipId)) throw new Error(`Ship "${shipId}" has no data: add it to SHIP_DATA in src/world.js or pass a ship that has data.`);
  return SHIP_DATA[shipId];
}

export const canAfford = (progress, shipId) =>
  Object.entries(shipData(shipId).cost).every(([kind, n]) => n <= progress.ore[kind]);

export function buildShip(progress, shipId) {
  const { cost } = shipData(shipId);
  if (progress.ships.includes(shipId)) return { ok: false, reason: 'already-built' };
  if (!canAfford(progress, shipId)) return { ok: false, reason: 'cannot-afford' };
  const ore = { ...progress.ore };
  for (const [kind, n] of Object.entries(cost)) ore[kind] -= n;
  return { ok: true, progress: { ...progress, ore, ships: [...progress.ships, shipId] } };
}

// Built from the ships he owns, not from where he has been: ships are never lost, so he can always fly home.
// A saved ship with no data yet (say, the hauler) reaches nothing rather than breaking the save.
export function reachable(progress) {
  const places = new Set([START_PLACE]);
  for (const shipId of progress.ships) {
    if (Object.hasOwn(SHIP_DATA, shipId)) SHIP_DATA[shipId].reaches.forEach((p) => places.add(p));
  }
  return PLACES.filter((p) => places.has(p));
}

export const shipFor = (placeId) =>
  SHIPS.find((id) => Object.hasOwn(SHIP_DATA, id) && SHIP_DATA[id].reaches.includes(placeId)) ?? null;

export function fly(progress, placeId) {
  if (!reachable(progress).includes(placeId)) return { ok: false, reason: 'out-of-reach' };
  const reached = progress.reached.includes(placeId) ? progress.reached : [...progress.reached, placeId];
  return { ok: true, progress: { ...progress, at: placeId, reached } };
}

// A place with no data yet (say, a saved Psyche) pays what the start place pays, so a solve always pays something.
export const oreAt = (placeId) =>
  (Object.hasOwn(PLACE_DATA, placeId) ? PLACE_DATA[placeId] : PLACE_DATA[START_PLACE]).ore;
