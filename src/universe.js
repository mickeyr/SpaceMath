import {
  PLACES, SHIPS, ORES, MODULES, SUITS, HELPERS, START_PLACE, ORE_DATA, PLACE_DATA, SHIP_DATA, MODULE_DATA, SUIT_DATA,
  HELPER_DATA,
} from './world.js';

function shipData(shipId) {
  if (!Object.hasOwn(SHIP_DATA, shipId)) throw new Error(`Ship "${shipId}" has no data: add it to SHIP_DATA in src/world.js or pass a ship that has data.`);
  return SHIP_DATA[shipId];
}

export const canAfford = (progress, shipId) =>
  Object.entries(shipData(shipId).cost).every(([kind, n]) => n <= progress.ore[kind]);

const waitsOn = (progress, shipId) => {
  const { after } = shipData(shipId);
  return after !== null && !progress.ships.includes(after);
};

// The places the ship before it opened, so each ship asks for the bases he could only reach with that ship. The start
// place is open from the first sitting, so its base comes before the first ship only.
export function basesFor(shipId) {
  const { after } = shipData(shipId);
  if (after === null) return [START_PLACE];
  const earlier = new Set();
  for (let id = shipData(after).after; id !== null; id = shipData(id).after) {
    shipData(id).reaches.forEach((p) => earlier.add(p));
  }
  return PLACES.filter((p) => SHIP_DATA[after].reaches.includes(p) && !earlier.has(p) && p !== START_PLACE
    && Object.hasOwn(PLACE_DATA, p));
}

const missingBases = (progress, shipId) => basesFor(shipId).filter((p) => !baseFinished(progress, p));

export function buildShip(progress, shipId) {
  const { cost } = shipData(shipId);
  if (progress.ships.includes(shipId)) return { ok: false, reason: 'already-built' };
  if (waitsOn(progress, shipId)) return { ok: false, reason: 'needs-earlier-ship' };
  if (missingBases(progress, shipId).length > 0) return { ok: false, reason: 'needs-base' };
  if (!canAfford(progress, shipId)) return { ok: false, reason: 'cannot-afford' };
  const ore = { ...progress.ore };
  for (const [kind, n] of Object.entries(cost)) ore[kind] -= n;
  return { ok: true, progress: { ...progress, ore, ships: [...progress.ships, shipId] } };
}

const costList = (progress, cost) => ORES.filter((kind) => Object.hasOwn(cost, kind)).map((kind) => {
  const held = progress.ore[kind];
  return { kind, name: ORE_DATA[kind].name, amount: cost[kind], held, short: Math.max(0, cost[kind] - held) };
});

// Only ships with data are listed, so a saved ship with none yet (say, the mega ship) stays off the screen. A built
// ship never needs anything, even when an old save lacks the ship before it or the bases it asks for.
export const shipyard = (progress) =>
  SHIPS.filter((id) => Object.hasOwn(SHIP_DATA, id)).map((id) => {
    const { name, after, cost } = SHIP_DATA[id];
    const built = progress.ships.includes(id);
    const needs = !built && waitsOn(progress, id) ? SHIP_DATA[after].name : null;
    const bases = built ? [] : missingBases(progress, id).map((p) => PLACE_DATA[p].name);
    return {
      id,
      name,
      built,
      canBuild: !built && needs === null && bases.length === 0 && canAfford(progress, id),
      needs,
      bases,
      cost: costList(progress, cost),
    };
  });

export function finishBases(names) {
  const list = names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
  return `Finish your ${names.length === 1 ? 'base' : 'bases'} on ${list} first`;
}

// No fallback to the Moon here: a place with no data has no ore to pay for a module with.
function basePlace(placeId) {
  if (!Object.hasOwn(PLACE_DATA, placeId)) throw new Error(`Place "${placeId}" has no data: add it to PLACE_DATA in src/world.js or pass a place that has data.`);
  return PLACE_DATA[placeId];
}

const modulesAt = (progress, placeId) => progress.bases[placeId] ?? [];

// The first module in order he lacks, so a save holding modules out of order never gets one twice.
const nextModule = (progress, placeId) => MODULES.find((id) => !modulesAt(progress, placeId).includes(id)) ?? null;

export function buildModule(progress, placeId) {
  const { ore: kind } = basePlace(placeId);
  if (!progress.reached.includes(placeId)) return { ok: false, reason: 'not-reached' };
  const next = nextModule(progress, placeId);
  if (next === null) return { ok: false, reason: 'base-finished' };
  const { cost } = MODULE_DATA[next];
  if (progress.ore[kind] < cost) return { ok: false, reason: 'cannot-afford' };
  const built = [...modulesAt(progress, placeId), next];
  return {
    ok: true,
    progress: {
      ...progress,
      ore: { ...progress.ore, [kind]: progress.ore[kind] - cost },
      bases: { ...progress.bases, [placeId]: MODULES.filter((id) => built.includes(id)) },
    },
  };
}

export function baseAt(progress, placeId) {
  const { ore: kind } = basePlace(placeId);
  const built = modulesAt(progress, placeId);
  const next = nextModule(progress, placeId);
  const held = progress.ore[kind];
  const amount = next === null ? null : MODULE_DATA[next].cost;
  return {
    modules: MODULES.map((id) => ({ id, name: MODULE_DATA[id].name, built: built.includes(id) })),
    next,
    cost: next === null ? null : { kind, name: ORE_DATA[kind].name, amount, held, short: Math.max(0, amount - held) },
    canBuild: buildModule(progress, placeId).ok,
  };
}

export function baseFinished(progress, placeId) {
  basePlace(placeId);
  return nextModule(progress, placeId) === null;
}

// Built from the ships he owns, not from where he has been: ships are never lost, so he can always fly home.
// A saved ship with no data yet (say, the mega ship) reaches nothing rather than breaking the save.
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

// A place marked imagined makes all of it imagined; otherwise only its ore or a single fact can be.
export const imaginedParts = (place) => ({
  place: place.imagined === true,
  ore: place.imagined === true || place.oreImagined === true,
  facts: place.facts.map((fact) => place.imagined === true || fact.imagined === true),
});

// Only places with data are listed, so a place with none yet (say, the Andromeda planet) stays off the map.
export function spaceMap(progress) {
  const open = reachable(progress);
  return PLACES.filter((id) => Object.hasOwn(PLACE_DATA, id)).map((id) => {
    const here = progress.at === id;
    const ship = shipFor(id);
    return {
      id,
      name: PLACE_DATA[id].name,
      imagined: imaginedParts(PLACE_DATA[id]).place,
      here,
      canFly: open.includes(id) && !here,
      needs: open.includes(id) || ship === null ? null : SHIP_DATA[ship].name,
    };
  });
}

// No fallback to the Moon here: showing the Moon's facts under another place's name would be false.
export function factCard(placeId) {
  if (!Object.hasOwn(PLACE_DATA, placeId)) throw new Error(`Place "${placeId}" has no data: add it to PLACE_DATA in src/world.js or pass a place that has data.`);
  const place = PLACE_DATA[placeId];
  const parts = imaginedParts(place);
  const ore = ORE_DATA[place.ore].name;
  return {
    name: place.name,
    imagined: parts.place,
    ore: { name: ore, imagined: parts.ore, aloud: parts.ore ? `Ore: ${ore}. Imagined.` : null },
    facts: place.facts.map(({ text }, i) =>
      ({ text, imagined: parts.facts[i], aloud: parts.facts[i] ? `Imagined. ${text}` : text })),
  };
}

// A place with no data yet (say, a saved Andromeda planet) counts as the start place, so a solve always pays
// something and the screen names the place that pays.
const placeData = (placeId) => (Object.hasOwn(PLACE_DATA, placeId) ? PLACE_DATA[placeId] : PLACE_DATA[START_PLACE]);

export const oreAt = (placeId) => placeData(placeId).ore;

export const placeName = (placeId) => placeData(placeId).name;

const oreEntry = (progress, kind) => ({ kind, name: ORE_DATA[kind].name, amount: progress.ore[kind] });

// Only ores with data are shown, so a kind listed in ORES before it has data stays off the screen.
export const oreHeld = (progress) =>
  ORES.filter((kind) => Object.hasOwn(ORE_DATA, kind)).map((kind) => oreEntry(progress, kind));

export const oreHere = (progress) => oreEntry(progress, oreAt(progress.at));

function suitData(suitId) {
  if (!Object.hasOwn(SUIT_DATA, suitId)) throw new Error(`Suit "${suitId}" has no data: add it to SUIT_DATA in src/world.js or pass a suit that has data.`);
  return SUIT_DATA[suitId];
}

// Kept in SUITS order, as the save loader keeps them, so a bought suit saves and loads unchanged.
export function buySuit(progress, suitId) {
  const { cost } = suitData(suitId);
  if (progress.suits.includes(suitId)) return { ok: false, reason: 'already-owned' };
  if (Object.entries(cost).some(([kind, n]) => n > progress.ore[kind])) return { ok: false, reason: 'cannot-afford' };
  const ore = { ...progress.ore };
  for (const [kind, n] of Object.entries(cost)) ore[kind] -= n;
  const owned = [...progress.suits, suitId];
  return { ok: true, progress: { ...progress, ore, suits: SUITS.filter((id) => owned.includes(id)) } };
}

export function wearSuit(progress, suitId) {
  suitData(suitId);
  if (!progress.suits.includes(suitId)) return { ok: false, reason: 'not-owned' };
  return { ok: true, progress: { ...progress, wearing: suitId } };
}

export const wardrobe = (progress) =>
  SUITS.filter((id) => Object.hasOwn(SUIT_DATA, id)).map((id) => ({
    id,
    name: SUIT_DATA[id].name,
    owned: progress.suits.includes(id),
    worn: progress.wearing === id,
    canBuy: buySuit(progress, id).ok,
    cost: costList(progress, SUIT_DATA[id].cost),
  }));

function helperData(helperId) {
  if (!Object.hasOwn(HELPER_DATA, helperId)) throw new Error(`Helper "${helperId}" has no data: add it to HELPER_DATA in src/world.js or pass a helper that has data.`);
  return HELPER_DATA[helperId];
}

// Kept in HELPERS order, as the save loader keeps them, so a bought helper saves and loads unchanged.
export function buyHelper(progress, helperId) {
  const { cost } = helperData(helperId);
  if (progress.helpers.includes(helperId)) return { ok: false, reason: 'already-owned' };
  if (Object.entries(cost).some(([kind, n]) => n > progress.ore[kind])) return { ok: false, reason: 'cannot-afford' };
  const ore = { ...progress.ore };
  for (const [kind, n] of Object.entries(cost)) ore[kind] -= n;
  const owned = [...progress.helpers, helperId];
  return { ok: true, progress: { ...progress, ore, helpers: HELPERS.filter((id) => owned.includes(id)) } };
}

const helperDoes = (helper) => (Object.hasOwn(helper, 'bonus')
  ? `Adds ${helper.bonus} ore to every solved problem`
  : `Finds ${helper.trickle} ore every two minutes the game is open`);

export const helperList = (progress) =>
  HELPERS.filter((id) => Object.hasOwn(HELPER_DATA, id)).map((id) => ({
    id,
    name: HELPER_DATA[id].name,
    does: helperDoes(HELPER_DATA[id]),
    owned: progress.helpers.includes(id),
    canBuy: buyHelper(progress, id).ok,
    cost: costList(progress, HELPER_DATA[id].cost),
  }));
