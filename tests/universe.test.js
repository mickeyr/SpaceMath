import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  canAfford, buildShip, reachable, shipFor, fly, oreAt, placeName, oreHeld, oreHere, shipyard, spaceMap, factCard,
  buildModule, baseAt, baseFinished, basesFor, finishBases, buySuit, wearSuit, wardrobe, buyHelper, helperList,
  imaginedParts,
} from '../src/universe.js';
import { PLACES, PLACE_DATA, ORE_DATA, SHIP_DATA, MODULE_DATA, HELPERS, HELPER_DATA } from '../src/world.js';
import { FRESH, recordSolve } from '../src/progress.js';
import { seeded } from './rng.js';

const withIron = (iron) => ({ ...FRESH, ore: { iron, ice: 5, methane: 2 } });
const withScout = { ...withIron(30), ships: ['scout'] };
const withOre = (iron, ice, ships = []) => ({ ...FRESH, ore: { iron, ice, methane: 2 }, ships });
const rich = (ships) => withOre(5000, 5000, ships);
const ALL = ['pad', 'dome', 'mine'];
const finished = (progress, ...places) =>
  ({ ...progress, bases: { ...progress.bases, ...Object.fromEntries(places.map((p) => [p, ALL])) } });

test('canAfford at exactly the cost, one below it, and from a fresh game', () => {
  assert.equal(canAfford(withIron(200), 'scout'), true);
  assert.equal(canAfford(withIron(199), 'scout'), false);
  assert.equal(canAfford(FRESH, 'scout'), false);
});

test('buildShip with the Moon base finished spends exactly the cost, adds the ship and leaves the bases', () => {
  const r = buildShip(finished(withIron(200), 'moon'), 'scout');
  assert.deepEqual(r,
    { ok: true, progress: { ...FRESH, ore: { iron: 0, ice: 5, methane: 2 }, ships: ['scout'], bases: { moon: ALL } } });
});

test('buildShip refuses a ship he has or cannot afford, and changes nothing', () => {
  const cases = [
    [{ ...withIron(500), ships: ['scout'] }, 'already-built'],
    [finished(withIron(199), 'moon'), 'cannot-afford'],
    [withScout, 'already-built'],
  ];
  for (const [progress, reason] of cases) {
    const before = structuredClone(progress);
    assert.deepEqual(buildShip(progress, 'scout'), { ok: false, reason });
    assert.deepEqual(progress, before);
  }
});

test('buildShip refuses a ship whose earlier ship is not built, even when he can afford it, and changes nothing', () => {
  for (const [progress, id] of [[rich([]), 'hauler'], [rich(['scout']), 'cruiser'], [rich([]), 'cruiser']]) {
    assert.ok(canAfford(progress, id), id);
    const before = structuredClone(progress);
    assert.deepEqual(buildShip(progress, id), { ok: false, reason: 'needs-earlier-ship' }, id);
    assert.deepEqual(progress, before, id);
  }
});

test('buildShip with the earlier ship and its bases built spends exactly the cost and adds the ship', () => {
  assert.deepEqual(buildShip(finished(withOre(300, 150, ['scout']), 'mars'), 'hauler'),
    { ok: true, progress: finished(withOre(0, 0, ['scout', 'hauler']), 'mars') });
  assert.deepEqual(buildShip(finished(withOre(520, 310, ['scout', 'hauler']), 'psyche', 'europa'), 'cruiser'),
    { ok: true, progress: finished(withOre(20, 10, ['scout', 'hauler', 'cruiser']), 'psyche', 'europa') });
});

test('buildShip checks already built first, then the earlier ship, then the bases, then the ore', () => {
  const cases = [
    [rich(['scout', 'hauler']), 'hauler', 'already-built'],
    [rich(['hauler']), 'hauler', 'already-built'],
    [rich(['scout', 'hauler', 'cruiser']), 'cruiser', 'already-built'],
    [withIron(0), 'scout', 'needs-base'],
    [withOre(0, 0), 'hauler', 'needs-earlier-ship'],
    [withOre(0, 0, ['scout']), 'hauler', 'needs-base'],
    [withOre(0, 0, ['scout', 'hauler']), 'cruiser', 'needs-base'],
    [finished(withIron(0), 'moon'), 'scout', 'cannot-afford'],
    [finished(withOre(299, 150, ['scout']), 'mars'), 'hauler', 'cannot-afford'],
    [finished(withOre(300, 149, ['scout']), 'mars'), 'hauler', 'cannot-afford'],
    [finished(withOre(500, 299, ['scout', 'hauler']), 'psyche', 'europa'), 'cruiser', 'cannot-afford'],
  ];
  for (const [progress, id, reason] of cases) {
    const before = structuredClone(progress);
    assert.deepEqual(buildShip(progress, id), { ok: false, reason }, `${id} ${JSON.stringify(progress.ships)}`);
    assert.deepEqual(progress, before);
  }
});

test('basesFor names the places the ship before it opened, the Moon for the Scout', () => {
  assert.deepEqual(basesFor('scout'), ['moon']);
  assert.deepEqual(basesFor('hauler'), ['mars']);
  assert.deepEqual(basesFor('cruiser'), ['psyche', 'europa']);
  assert.deepEqual(basesFor('starship'), ['titan', 'pluto']);
  assert.deepEqual(basesFor('megaship'), ['proxima-b', 'trappist-1e']);
  for (const id of Object.keys(SHIP_DATA)) {
    for (const place of basesFor(id)) assert.ok(Object.hasOwn(PLACE_DATA, place), `${id} ${place}`);
  }
  assert.throws(() => basesFor('warpship'), (e) => e instanceof Error
    && e.message.includes('"warpship"') && e.message.includes('SHIP_DATA in src/world.js'));
});

test('buildShip refuses a ship whose bases are missing or partly built, even with the ore, and changes nothing', () => {
  const cases = [
    [rich([]), 'scout'],
    [finished(rich([]), 'mars'), 'scout'],
    [{ ...rich([]), bases: { moon: ['pad'] } }, 'scout'],
    [{ ...rich([]), bases: { moon: ['pad', 'dome'] } }, 'scout'],
    [finished(rich(['scout']), 'moon'), 'hauler'],
    [{ ...rich(['scout']), bases: { mars: ['pad', 'dome'] } }, 'hauler'],
    [rich(['scout', 'hauler']), 'cruiser'],
    [finished(rich(['scout', 'hauler']), 'psyche'), 'cruiser'],
    [finished(rich(['scout', 'hauler']), 'europa'), 'cruiser'],
    [{ ...finished(rich(['scout', 'hauler']), 'psyche'), bases: { psyche: ALL, europa: ['pad', 'dome'] } }, 'cruiser'],
  ];
  for (const [progress, id] of cases) {
    assert.ok(canAfford(progress, id), id);
    const before = structuredClone(progress);
    assert.deepEqual(buildShip(progress, id), { ok: false, reason: 'needs-base' }, `${id} ${JSON.stringify(progress.bases)}`);
    assert.deepEqual(progress, before);
  }
});

test('the Hauler needs the Mars base: refused without it, built with it', () => {
  const progress = withOre(5000, 5000, ['scout']);
  assert.deepEqual(buildShip(progress, 'hauler'), { ok: false, reason: 'needs-base' });
  const r = buildShip({ ...progress, bases: { mars: ['pad', 'dome', 'mine'] } }, 'hauler');
  assert.equal(r.ok, true);
  assert.deepEqual(r.progress.ships, ['scout', 'hauler']);
});

test('from a fresh game the Scout needs the Moon base, and 400 iron buys the base and then the Scout', () => {
  assert.deepEqual(buildShip({ ...FRESH, ore: { ...FRESH.ore, iron: 200 } }, 'scout'), { ok: false, reason: 'needs-base' });
  let progress = { ...FRESH, ore: { ...FRESH.ore, iron: 400 } };
  for (let i = 0; i < 3; i++) progress = buildModule(progress, 'moon').progress;
  const r = buildShip(progress, 'scout');
  assert.equal(r.ok, true);
  assert.deepEqual(r.progress, { ...FRESH, ore: { iron: 0, ice: 0, methane: 0 }, ships: ['scout'], bases: { moon: ALL } });
});

test('a save holding the Scout and no bases keeps the Scout, flies to Mars, and the Hauler asks for Mars only', () => {
  const progress = { ...FRESH, ships: ['scout'] };
  const rows = shipyard(progress);
  assert.deepEqual(rows[0], { id: 'scout', name: 'Scout', built: true, canBuild: false, needs: null, bases: [],
    cost: [{ kind: 'iron', name: 'Iron', amount: 200, held: 0, short: 200 }] });
  assert.ok(reachable(progress).includes('mars'));
  assert.equal(fly(progress, 'mars').ok, true);
  assert.deepEqual(rows[1].bases, ['Mars']);
  const built = buildShip(finished(rich(['scout']), 'mars'), 'hauler');
  assert.equal(built.ok, true);
  assert.deepEqual(built.progress.ships, ['scout', 'hauler']);
});

test('a save holding the Scout and the Hauler and no bases still reaches Psyche and Europa, and the Cruiser asks for them only', () => {
  const progress = rich(['scout', 'hauler']);
  assert.ok(reachable(progress).includes('psyche'));
  assert.ok(reachable(progress).includes('europa'));
  const rows = shipyard(progress);
  assert.deepEqual(rows.map((s) => s.bases), [[], [], ['Psyche', 'Europa'], ['Titan', 'Pluto'], ['Proxima Centauri b', 'TRAPPIST-1e']]);
  assert.equal(buildShip(finished(progress, 'psyche', 'europa'), 'cruiser').ok, true);
});

test('finishBases words the Shipyard line for one, two and three places', () => {
  assert.equal(finishBases(['Mars']), 'Finish your base on Mars first');
  assert.equal(finishBases(['Psyche', 'Europa']), 'Finish your bases on Psyche and Europa first');
  assert.equal(finishBases(['Psyche', 'Europa', 'Titan']), 'Finish your bases on Psyche, Europa and Titan first');
});

test('reachable grows with the ships he owns', () => {
  assert.deepEqual(reachable(FRESH), ['moon']);
  assert.deepEqual(reachable(withScout), ['moon', 'mars']);
  assert.ok(reachable({ ...withScout, at: 'mars', reached: ['moon', 'mars'] }).includes('moon'));
  assert.deepEqual(reachable({ ...FRESH, ships: ['warpship'] }), ['moon']);
  assert.deepEqual(reachable({ ...FRESH, ships: ['hauler'] }), ['moon', 'mars', 'psyche', 'europa']);
  assert.deepEqual(reachable({ ...FRESH, ships: ['cruiser'] }), ['moon', 'mars', 'psyche', 'europa', 'titan', 'pluto']);
});

test('shipFor names the ship a place needs', () => {
  assert.equal(shipFor('mars'), 'scout');
  assert.equal(shipFor('psyche'), 'hauler');
  assert.equal(shipFor('europa'), 'hauler');
  assert.equal(shipFor('titan'), 'cruiser');
  assert.equal(shipFor('pluto'), 'cruiser');
  assert.equal(shipFor('proxima-b'), 'starship');
  assert.equal(shipFor('trappist-1e'), 'starship');
  assert.equal(shipFor('andromeda'), 'megaship');
  assert.equal(shipFor('moon'), null);
  assert.equal(shipFor('vulcan'), null);
});

test('fly goes only where his ships reach, and spends nothing', () => {
  assert.deepEqual(fly(FRESH, 'mars'), { ok: false, reason: 'out-of-reach' });
  const there = fly(withScout, 'mars');
  assert.deepEqual(there, { ok: true, progress: { ...withScout, at: 'mars', reached: ['moon', 'mars'] } });
  const again = fly(there.progress, 'mars');
  assert.deepEqual(again.progress.reached, ['moon', 'mars']);
  const home = fly(there.progress, 'moon');
  assert.deepEqual(home, { ok: true, progress: { ...withScout, at: 'moon', reached: ['moon', 'mars'] } });
  for (const r of [there, again, home]) assert.deepEqual(r.progress.ore, withScout.ore);
});

test('fly to Psyche needs the Hauler or the Cruiser, and changes nothing without one', () => {
  for (const progress of [FRESH, withScout]) {
    const before = structuredClone(progress);
    assert.deepEqual(fly(progress, 'psyche'), { ok: false, reason: 'out-of-reach' });
    assert.deepEqual(progress, before);
  }
  for (const ships of [['scout', 'hauler'], ['scout', 'hauler', 'cruiser']]) {
    const progress = withOre(40, 7, ships);
    assert.deepEqual(fly(progress, 'psyche'),
      { ok: true, progress: { ...progress, at: 'psyche', reached: ['moon', 'psyche'] } }, ships.join());
  }
});

test('fly to Europa needs the Hauler or the Cruiser, and changes nothing without one', () => {
  for (const progress of [FRESH, withScout]) {
    const before = structuredClone(progress);
    assert.deepEqual(fly(progress, 'europa'), { ok: false, reason: 'out-of-reach' });
    assert.deepEqual(progress, before);
  }
  for (const ships of [['scout', 'hauler'], ['scout', 'hauler', 'cruiser']]) {
    const progress = withOre(40, 7, ships);
    assert.deepEqual(fly(progress, 'europa'),
      { ok: true, progress: { ...progress, at: 'europa', reached: ['moon', 'europa'] } }, ships.join());
  }
});

test('fly to Titan needs the Cruiser, and changes nothing without it', () => {
  for (const progress of [FRESH, withScout, withOre(40, 7, ['scout', 'hauler'])]) {
    const before = structuredClone(progress);
    assert.deepEqual(fly(progress, 'titan'), { ok: false, reason: 'out-of-reach' }, progress.ships.join());
    assert.deepEqual(progress, before);
  }
  const progress = withOre(40, 7, ['scout', 'hauler', 'cruiser']);
  assert.deepEqual(fly(progress, 'titan'), { ok: true, progress: { ...progress, at: 'titan', reached: ['moon', 'titan'] } });
});

test('fly to Pluto needs the Cruiser, and changes nothing without it', () => {
  for (const progress of [FRESH, withScout, withOre(40, 7, ['scout', 'hauler'])]) {
    const before = structuredClone(progress);
    assert.deepEqual(fly(progress, 'pluto'), { ok: false, reason: 'out-of-reach' }, progress.ships.join());
    assert.deepEqual(progress, before);
  }
  const progress = withOre(40, 7, ['scout', 'hauler', 'cruiser']);
  assert.deepEqual(fly(progress, 'pluto'), { ok: true, progress: { ...progress, at: 'pluto', reached: ['moon', 'pluto'] } });
});

test('oreAt names the ore a place pays, iron where there is no data yet', () => {
  assert.equal(oreAt('moon'), 'iron');
  assert.equal(oreAt('mars'), 'ice');
  assert.equal(oreAt('psyche'), 'iron');
  assert.equal(oreAt('europa'), 'ice');
  assert.equal(oreAt('titan'), 'methane');
  assert.equal(oreAt('pluto'), 'ice');
  assert.equal(oreAt('vulcan'), 'iron');
});

test('placeName names the place, the Moon where there is no data yet', () => {
  assert.equal(placeName('moon'), 'Moon');
  assert.equal(placeName('mars'), 'Mars');
  assert.equal(placeName('psyche'), 'Psyche');
  assert.equal(placeName('europa'), 'Europa');
  assert.equal(placeName('titan'), 'Titan');
  assert.equal(placeName('pluto'), 'Pluto');
  assert.equal(placeName('vulcan'), 'Moon');
});

test('oreHeld lists Iron, Ice and Methane in order, zeros included', () => {
  assert.deepEqual(oreHeld(FRESH), [
    { kind: 'iron', name: 'Iron', amount: 0 },
    { kind: 'ice', name: 'Ice', amount: 0 },
    { kind: 'methane', name: 'Methane', amount: 0 },
  ]);
  assert.deepEqual(oreHeld({ ...FRESH, ore: { iron: 40, ice: 7, methane: 3 } }), [
    { kind: 'iron', name: 'Iron', amount: 40 },
    { kind: 'ice', name: 'Ice', amount: 7 },
    { kind: 'methane', name: 'Methane', amount: 3 },
  ]);
});

test('oreHere is the ore the place he is at pays, iron where there is no data yet', () => {
  const ore = { iron: 40, ice: 7, methane: 3 };
  assert.deepEqual(oreHere({ ...FRESH, ore, at: 'moon' }), { kind: 'iron', name: 'Iron', amount: 40 });
  assert.deepEqual(oreHere({ ...FRESH, ore, at: 'mars' }), { kind: 'ice', name: 'Ice', amount: 7 });
  assert.deepEqual(oreHere({ ...FRESH, ore, at: 'psyche' }), { kind: 'iron', name: 'Iron', amount: 40 });
  assert.deepEqual(oreHere({ ...FRESH, ore, at: 'europa' }), { kind: 'ice', name: 'Ice', amount: 7 });
  assert.deepEqual(oreHere({ ...FRESH, ore, at: 'titan' }), { kind: 'methane', name: 'Methane', amount: 3 });
  assert.deepEqual(oreHere({ ...FRESH, ore, at: 'pluto' }), { kind: 'ice', name: 'Ice', amount: 7 });
  assert.deepEqual(oreHere({ ...FRESH, ore, at: 'vulcan' }), { kind: 'iron', name: 'Iron', amount: 40 });
});

test('shipyard lists the Scout with its cost, what he holds and how much more he needs', () => {
  const scout = (progress) => {
    const list = shipyard(progress);
    assert.deepEqual(list.map((s) => s.id), ['scout', 'hauler', 'cruiser', 'starship', 'megaship']);
    return list[0];
  };
  const iron = (held, short) => [{ kind: 'iron', name: 'Iron', amount: 200, held, short }];
  const cases = [
    [FRESH, false, false, ['Moon'], iron(0, 200)],
    [withIron(500), false, false, ['Moon'], iron(500, 0)],
    [{ ...withIron(500), bases: { moon: ['pad', 'dome'] } }, false, false, ['Moon'], iron(500, 0)],
    [finished(withIron(120), 'moon'), false, false, [], iron(120, 80)],
    [finished(withIron(200), 'moon'), false, true, [], iron(200, 0)],
    [finished(withIron(500), 'moon'), false, true, [], iron(500, 0)],
    [{ ...withIron(500), ships: ['scout'] }, true, false, [], iron(500, 0)],
  ];
  for (const [progress, built, canBuild, bases, cost] of cases) {
    assert.deepEqual(scout(progress), { id: 'scout', name: 'Scout', built, canBuild, needs: null, bases, cost },
      JSON.stringify(progress));
  }
});

test('shipyard says which ship the Hauler and the Cruiser need first, whatever ore he holds', () => {
  const row = (progress, id) => shipyard(progress).find((s) => s.id === id);
  for (const progress of [FRESH, rich([])]) {
    assert.equal(row(progress, 'hauler').needs, 'Scout');
    assert.equal(row(progress, 'hauler').canBuild, false);
    assert.equal(row(progress, 'cruiser').needs, 'Hauler');
    assert.equal(row(progress, 'cruiser').canBuild, false);
  }
  assert.equal(row(rich(['scout']), 'cruiser').needs, 'Hauler');
  assert.equal(row(rich(['scout']), 'cruiser').canBuild, false);
  assert.equal(row(rich(['scout']), 'hauler').needs, null);
});

test('shipyard lists the bases each ship still needs, drops a finished one, and cannot build until all are finished', () => {
  const row = (progress, id) => shipyard(progress).find((s) => s.id === id);
  assert.deepEqual(shipyard(rich([])).map((s) => s.bases),
    [['Moon'], ['Mars'], ['Psyche', 'Europa'], ['Titan', 'Pluto'], ['Proxima Centauri b', 'TRAPPIST-1e']]);
  assert.deepEqual(row(rich([]), 'hauler').needs, 'Scout');
  assert.deepEqual(row(rich(['scout']), 'cruiser').needs, 'Hauler');
  const cases = [
    [rich([]), 'scout', ['Moon']],
    [rich(['scout']), 'hauler', ['Mars']],
    [rich(['scout', 'hauler']), 'cruiser', ['Psyche', 'Europa']],
    [finished(rich(['scout', 'hauler']), 'psyche'), 'cruiser', ['Europa']],
    [finished(rich(['scout', 'hauler']), 'europa'), 'cruiser', ['Psyche']],
  ];
  for (const [progress, id, bases] of cases) {
    assert.ok(canAfford(progress, id), id);
    assert.equal(row(progress, id).needs, null, id);
    assert.deepEqual(row(progress, id).bases, bases, id);
    assert.equal(row(progress, id).canBuild, false, id);
  }
  assert.equal(row(finished(rich(['scout', 'hauler']), 'psyche', 'europa'), 'cruiser').canBuild, true);
});

test('shipyard prices the Hauler and the Cruiser in iron and ice once the earlier ship is built', () => {
  const row = (progress, id) => shipyard(progress).find((s) => s.id === id);
  const cost = (iron, ice) => [
    { kind: 'iron', name: 'Iron', amount: iron[0], held: iron[1], short: iron[2] },
    { kind: 'ice', name: 'Ice', amount: ice[0], held: ice[1], short: ice[2] },
  ];
  const cases = [
    [withOre(0, 0, ['scout']), 'hauler', false, false, cost([300, 0, 300], [150, 0, 150])],
    [withOre(120, 150, ['scout']), 'hauler', false, false, cost([300, 120, 180], [150, 150, 0])],
    [withOre(300, 40, ['scout']), 'hauler', false, false, cost([300, 300, 0], [150, 40, 110])],
    [withOre(300, 150, ['scout']), 'hauler', false, true, cost([300, 300, 0], [150, 150, 0])],
    [withOre(900, 900, ['scout', 'hauler']), 'hauler', true, false, cost([300, 900, 0], [150, 900, 0])],
    [withOre(100, 50, ['scout', 'hauler']), 'cruiser', false, false, cost([500, 100, 400], [300, 50, 250])],
    [withOre(500, 299, ['scout', 'hauler']), 'cruiser', false, false, cost([500, 500, 0], [300, 299, 1])],
    [withOre(600, 300, ['scout', 'hauler']), 'cruiser', false, true, cost([500, 600, 0], [300, 300, 0])],
    [withOre(0, 0, ['scout', 'hauler', 'cruiser']), 'cruiser', true, false, cost([500, 0, 500], [300, 0, 300])],
  ];
  for (const [progress, id, built, canBuild, rowCost] of cases) {
    const name = SHIP_DATA[id].name;
    assert.deepEqual(row(finished(progress, 'mars', 'psyche', 'europa'), id),
      { id, name, built, canBuild, needs: null, bases: [], cost: rowCost }, `${id} ${JSON.stringify(progress)}`);
  }
});

test('a built ship needs nothing, even when the save lacks the ship before it', () => {
  const hauler = shipyard(rich(['hauler'])).find((s) => s.id === 'hauler');
  assert.equal(hauler.built, true);
  assert.equal(hauler.needs, null);
  assert.deepEqual(hauler.bases, []);
  assert.equal(hauler.canBuild, false);
});

const CRUISER = ['scout', 'hauler', 'cruiser'];
const STARSHIP = [...CRUISER, 'starship'];
const MEGASHIP = [...STARSHIP, 'megaship'];
const stocked = (iron, ice, methane, ships = []) => ({ ...FRESH, ore: { iron, ice, methane }, ships });
const starshipRow = (progress) => shipyard(progress).find((s) => s.id === 'starship');

test('the Starship needs the Titan and Pluto bases: refused without both, even with the ore, and changes nothing', () => {
  const progress = stocked(5000, 5000, 5000, CRUISER);
  const cases = [
    progress,
    finished(progress, 'titan'),
    finished(progress, 'pluto'),
    { ...progress, bases: { titan: ALL, pluto: ['pad', 'dome'] } },
  ];
  for (const p of cases) {
    assert.ok(canAfford(p, 'starship'));
    const before = structuredClone(p);
    assert.deepEqual(buildShip(p, 'starship'), { ok: false, reason: 'needs-base' }, JSON.stringify(p.bases));
    assert.deepEqual(p, before);
  }
  assert.equal(buildShip(finished(progress, 'titan', 'pluto'), 'starship').ok, true);
});

test('shipyard names the Titan and Pluto bases the Starship still needs', () => {
  const progress = stocked(5000, 5000, 5000, CRUISER);
  const cases = [
    [progress, ['Titan', 'Pluto'], 'Finish your bases on Titan and Pluto first'],
    [finished(progress, 'titan'), ['Pluto'], 'Finish your base on Pluto first'],
    [finished(progress, 'pluto'), ['Titan'], 'Finish your base on Titan first'],
  ];
  for (const [p, bases, line] of cases) {
    const row = starshipRow(p);
    assert.equal(row.needs, null);
    assert.deepEqual(row.bases, bases);
    assert.equal(finishBases(row.bases), line);
    assert.equal(row.canBuild, false);
  }
});

test('shipyard says the Starship needs the Cruiser first, whatever ore he holds', () => {
  for (const progress of [FRESH, rich(['scout', 'hauler']), stocked(5000, 5000, 5000), stocked(5000, 5000, 5000, ['scout', 'hauler'])]) {
    assert.equal(starshipRow(progress).needs, 'Cruiser', progress.ships.join());
    assert.equal(starshipRow(progress).canBuild, false, progress.ships.join());
  }
});

test('shipyard prices the Starship in iron, ice and methane once the Cruiser and its bases are built', () => {
  const cost = (iron, ice, methane) => [
    { kind: 'iron', name: 'Iron', amount: 600, held: iron[0], short: iron[1] },
    { kind: 'ice', name: 'Ice', amount: 400, held: ice[0], short: ice[1] },
    { kind: 'methane', name: 'Methane', amount: 200, held: methane[0], short: methane[1] },
  ];
  const cases = [
    [stocked(0, 0, 0, CRUISER), false, cost([0, 600], [0, 400], [0, 200])],
    [stocked(600, 400, 199, CRUISER), false, cost([600, 0], [400, 0], [199, 1])],
    [stocked(599, 400, 200, CRUISER), false, cost([599, 1], [400, 0], [200, 0])],
    [stocked(600, 120, 200, CRUISER), false, cost([600, 0], [120, 280], [200, 0])],
    [stocked(600, 400, 200, CRUISER), true, cost([600, 0], [400, 0], [200, 0])],
    [stocked(900, 900, 900, CRUISER), true, cost([900, 0], [900, 0], [900, 0])],
  ];
  for (const [progress, canBuild, rowCost] of cases) {
    assert.deepEqual(starshipRow(finished(progress, 'titan', 'pluto')),
      { id: 'starship', name: 'Starship', built: false, canBuild, needs: null, bases: [], cost: rowCost },
      JSON.stringify(progress.ore));
  }
  assert.deepEqual(starshipRow(stocked(0, 0, 0, STARSHIP)),
    { id: 'starship', name: 'Starship', built: true, canBuild: false, needs: null, bases: [], cost: cost([0, 600], [0, 400], [0, 200]) });
});

test('building the Starship spends exactly its iron, ice and methane and adds it after the Cruiser', () => {
  assert.deepEqual(buildShip(finished(stocked(620, 410, 205, CRUISER), 'titan', 'pluto'), 'starship'),
    { ok: true, progress: finished(stocked(20, 10, 5, STARSHIP), 'titan', 'pluto') });
});

const MEGA_BASES = ['proxima-b', 'trappist-1e'];
const megaRow = (progress) => shipyard(progress).find((s) => s.id === 'megaship');

test('the Mega ship needs the Starship first, even with both its bases finished and the ore, and changes nothing', () => {
  for (const ships of [[], CRUISER]) {
    const progress = finished(stocked(5000, 5000, 5000, ships), ...MEGA_BASES);
    assert.ok(canAfford(progress, 'megaship'));
    const before = structuredClone(progress);
    assert.deepEqual(buildShip(progress, 'megaship'), { ok: false, reason: 'needs-earlier-ship' }, ships.join());
    assert.deepEqual(progress, before);
  }
});

test('the Mega ship needs the Proxima Centauri b and TRAPPIST-1e bases: refused without both, even with the ore, and changes nothing', () => {
  const progress = stocked(5000, 5000, 5000, STARSHIP);
  const cases = [
    progress,
    finished(progress, 'proxima-b'),
    finished(progress, 'trappist-1e'),
    { ...progress, bases: { 'proxima-b': ALL, 'trappist-1e': ['pad', 'dome'] } },
    { ...progress, bases: { 'proxima-b': ['pad'], 'trappist-1e': ALL } },
  ];
  for (const p of cases) {
    assert.ok(canAfford(p, 'megaship'));
    const before = structuredClone(p);
    assert.deepEqual(buildShip(p, 'megaship'), { ok: false, reason: 'needs-base' }, JSON.stringify(p.bases));
    assert.deepEqual(p, before);
  }
});

test('the Mega ship is refused one ore short of any kind, with the Starship and both bases, and changes nothing', () => {
  const { cost } = SHIP_DATA.megaship;
  for (const kind of Object.keys(cost)) {
    const progress = finished({ ...FRESH, ore: { ...cost, [kind]: cost[kind] - 1 }, ships: STARSHIP }, ...MEGA_BASES);
    const before = structuredClone(progress);
    assert.deepEqual(buildShip(progress, 'megaship'), { ok: false, reason: 'cannot-afford' }, kind);
    assert.deepEqual(progress, before, kind);
  }
});

test('building the Mega ship spends exactly its cost and adds it after the Starship', () => {
  const { cost } = SHIP_DATA.megaship;
  const progress = finished(stocked(cost.iron + 20, cost.ice + 10, cost.methane + 5, STARSHIP), ...MEGA_BASES);
  assert.deepEqual(buildShip(progress, 'megaship'),
    { ok: true, progress: finished(stocked(20, 10, 5, MEGASHIP), ...MEGA_BASES) });
});

test('shipyard says the Mega ship needs the Starship, then the Proxima Centauri b and TRAPPIST-1e bases, then can build', () => {
  for (const progress of [FRESH, rich(CRUISER), finished(stocked(5000, 5000, 5000, CRUISER), ...MEGA_BASES)]) {
    assert.equal(megaRow(progress).needs, 'Starship', progress.ships.join());
    assert.equal(megaRow(progress).canBuild, false, progress.ships.join());
  }
  const progress = stocked(5000, 5000, 5000, STARSHIP);
  const cases = [
    [progress, ['Proxima Centauri b', 'TRAPPIST-1e'], 'Finish your bases on Proxima Centauri b and TRAPPIST-1e first'],
    [finished(progress, 'proxima-b'), ['TRAPPIST-1e'], 'Finish your base on TRAPPIST-1e first'],
    [finished(progress, 'trappist-1e'), ['Proxima Centauri b'], 'Finish your base on Proxima Centauri b first'],
  ];
  for (const [p, bases, line] of cases) {
    const row = megaRow(p);
    assert.equal(row.needs, null);
    assert.deepEqual(row.bases, bases);
    assert.equal(finishBases(row.bases), line);
    assert.equal(row.canBuild, false);
  }
  const ready = megaRow(finished(progress, ...MEGA_BASES));
  assert.deepEqual([ready.name, ready.built, ready.needs, ready.bases, ready.canBuild], ['Mega ship', false, null, [], true]);
  const built = megaRow(stocked(0, 0, 0, MEGASHIP));
  assert.deepEqual([built.built, built.needs, built.bases, built.canBuild], [true, null, [], false]);
});

test('shipyard leaves out a saved ship with no data and changes nothing', () => {
  const progress = { ...withIron(120), ships: ['warpship'] };
  const before = structuredClone(progress);
  assert.deepEqual(shipyard(progress).map((s) => s.id), ['scout', 'hauler', 'cruiser', 'starship', 'megaship']);
  assert.deepEqual(progress, before);
});

const psycheNeedsHauler = { id: 'psyche', name: 'Psyche', imagined: false, here: false, canFly: false, needs: 'Hauler' };
const europaNeedsHauler = { id: 'europa', name: 'Europa', imagined: false, here: false, canFly: false, needs: 'Hauler' };
const titanNeedsCruiser = { id: 'titan', name: 'Titan', imagined: false, here: false, canFly: false, needs: 'Cruiser' };
const plutoNeedsCruiser = { id: 'pluto', name: 'Pluto', imagined: false, here: false, canFly: false, needs: 'Cruiser' };
const proximaNeedsStarship =
  { id: 'proxima-b', name: 'Proxima Centauri b', imagined: false, here: false, canFly: false, needs: 'Starship' };
const trappistNeedsStarship =
  { id: 'trappist-1e', name: 'TRAPPIST-1e', imagined: false, here: false, canFly: false, needs: 'Starship' };
const andromedaNeedsMegaShip =
  { id: 'andromeda', name: PLACE_DATA.andromeda.name, imagined: true, here: false, canFly: false, needs: 'Mega ship' };

test('spaceMap on a fresh game: he is on the Moon, Mars needs the Scout, Psyche and Europa the Hauler, Titan and Pluto the Cruiser', () => {
  assert.deepEqual(spaceMap(FRESH), [
    { id: 'moon', name: 'Moon', imagined: false, here: true, canFly: false, needs: null },
    { id: 'mars', name: 'Mars', imagined: false, here: false, canFly: false, needs: 'Scout' },
    psycheNeedsHauler,
    europaNeedsHauler,
    titanNeedsCruiser,
    plutoNeedsCruiser,
    proximaNeedsStarship,
    trappistNeedsStarship,
    andromedaNeedsMegaShip,
  ]);
});

test('spaceMap with the Scout on the Moon can fly to Mars, Psyche and Europa still need the Hauler, Titan and Pluto the Cruiser', () => {
  assert.deepEqual(spaceMap(withScout), [
    { id: 'moon', name: 'Moon', imagined: false, here: true, canFly: false, needs: null },
    { id: 'mars', name: 'Mars', imagined: false, here: false, canFly: true, needs: null },
    psycheNeedsHauler,
    europaNeedsHauler,
    titanNeedsCruiser,
    plutoNeedsCruiser,
    proximaNeedsStarship,
    trappistNeedsStarship,
    andromedaNeedsMegaShip,
  ]);
});

test('spaceMap with the Scout on Mars can fly back to the Moon', () => {
  assert.deepEqual(spaceMap({ ...withScout, at: 'mars', reached: ['moon', 'mars'] }), [
    { id: 'moon', name: 'Moon', imagined: false, here: false, canFly: true, needs: null },
    { id: 'mars', name: 'Mars', imagined: false, here: true, canFly: false, needs: null },
    psycheNeedsHauler,
    europaNeedsHauler,
    titanNeedsCruiser,
    plutoNeedsCruiser,
    proximaNeedsStarship,
    trappistNeedsStarship,
    andromedaNeedsMegaShip,
  ]);
});

// A bigger ship reaches everything a smaller one does.
test('every ship reaches every place the ships before it reach', () => {
  for (const id of Object.keys(SHIP_DATA)) {
    for (let smaller = SHIP_DATA[id].after; smaller !== null; smaller = SHIP_DATA[smaller].after) {
      const bigger = reachable({ ...FRESH, ships: [id] });
      for (const place of reachable({ ...FRESH, ships: [smaller] })) assert.ok(bigger.includes(place), `${id} ${place}`);
    }
  }
  assert.deepEqual(reachable({ ...FRESH, ships: ['scout'] }), ['moon', 'mars']);
  assert.deepEqual(reachable({ ...FRESH, ships: ['hauler'] }), ['moon', 'mars', 'psyche', 'europa']);
  assert.deepEqual(reachable({ ...FRESH, ships: ['cruiser'] }), ['moon', 'mars', 'psyche', 'europa', 'titan', 'pluto']);
});

test('with the Hauler or the Cruiser built, the map can fly to Psyche and Europa, and marks where he is here', () => {
  for (const ships of [['scout', 'hauler'], ['scout', 'hauler', 'cruiser']]) {
    const progress = withOre(40, 7, ships);
    const titan = ships.includes('cruiser')
      ? { id: 'titan', name: 'Titan', imagined: false, here: false, canFly: true, needs: null }
      : titanNeedsCruiser;
    const pluto = ships.includes('cruiser')
      ? { id: 'pluto', name: 'Pluto', imagined: false, here: false, canFly: true, needs: null }
      : plutoNeedsCruiser;
    assert.deepEqual(spaceMap(progress), [
      { id: 'moon', name: 'Moon', imagined: false, here: true, canFly: false, needs: null },
      { id: 'mars', name: 'Mars', imagined: false, here: false, canFly: true, needs: null },
      { id: 'psyche', name: 'Psyche', imagined: false, here: false, canFly: true, needs: null },
      { id: 'europa', name: 'Europa', imagined: false, here: false, canFly: true, needs: null },
      titan,
      pluto,
      proximaNeedsStarship,
      trappistNeedsStarship,
      andromedaNeedsMegaShip,
    ], ships.join());
    assert.deepEqual(spaceMap({ ...progress, at: 'psyche', reached: ['moon', 'psyche'] }), [
      { id: 'moon', name: 'Moon', imagined: false, here: false, canFly: true, needs: null },
      { id: 'mars', name: 'Mars', imagined: false, here: false, canFly: true, needs: null },
      { id: 'psyche', name: 'Psyche', imagined: false, here: true, canFly: false, needs: null },
      { id: 'europa', name: 'Europa', imagined: false, here: false, canFly: true, needs: null },
      titan,
      pluto,
      proximaNeedsStarship,
      trappistNeedsStarship,
      andromedaNeedsMegaShip,
    ], ships.join());
    assert.deepEqual(spaceMap({ ...progress, at: 'europa', reached: ['moon', 'europa'] }), [
      { id: 'moon', name: 'Moon', imagined: false, here: false, canFly: true, needs: null },
      { id: 'mars', name: 'Mars', imagined: false, here: false, canFly: true, needs: null },
      { id: 'psyche', name: 'Psyche', imagined: false, here: false, canFly: true, needs: null },
      { id: 'europa', name: 'Europa', imagined: false, here: true, canFly: false, needs: null },
      titan,
      pluto,
      proximaNeedsStarship,
      trappistNeedsStarship,
      andromedaNeedsMegaShip,
    ], ships.join());
    assert.deepEqual(oreHere({ ...progress, at: 'mars' }), { kind: 'ice', name: 'Ice', amount: 7 });
    assert.deepEqual(oreHere(progress), { kind: 'iron', name: 'Iron', amount: 40 });
  }
});

test('with the Cruiser built at Titan, the map marks Titan here and can fly everywhere else', () => {
  const progress = { ...withOre(40, 7, ['scout', 'hauler', 'cruiser']), at: 'titan', reached: ['moon', 'titan'] };
  assert.deepEqual(spaceMap(progress), [
    { id: 'moon', name: 'Moon', imagined: false, here: false, canFly: true, needs: null },
    { id: 'mars', name: 'Mars', imagined: false, here: false, canFly: true, needs: null },
    { id: 'psyche', name: 'Psyche', imagined: false, here: false, canFly: true, needs: null },
    { id: 'europa', name: 'Europa', imagined: false, here: false, canFly: true, needs: null },
    { id: 'titan', name: 'Titan', imagined: false, here: true, canFly: false, needs: null },
    { id: 'pluto', name: 'Pluto', imagined: false, here: false, canFly: true, needs: null },
    proximaNeedsStarship,
    trappistNeedsStarship,
    andromedaNeedsMegaShip,
  ]);
});

test('with the Cruiser built at Pluto, the map marks Pluto here and can fly everywhere else', () => {
  const progress = { ...withOre(40, 7, ['scout', 'hauler', 'cruiser']), at: 'pluto', reached: ['moon', 'pluto'] };
  assert.deepEqual(spaceMap(progress), [
    { id: 'moon', name: 'Moon', imagined: false, here: false, canFly: true, needs: null },
    { id: 'mars', name: 'Mars', imagined: false, here: false, canFly: true, needs: null },
    { id: 'psyche', name: 'Psyche', imagined: false, here: false, canFly: true, needs: null },
    { id: 'europa', name: 'Europa', imagined: false, here: false, canFly: true, needs: null },
    { id: 'titan', name: 'Titan', imagined: false, here: false, canFly: true, needs: null },
    { id: 'pluto', name: 'Pluto', imagined: false, here: true, canFly: false, needs: null },
    proximaNeedsStarship,
    trappistNeedsStarship,
    andromedaNeedsMegaShip,
  ]);
});

test('with the Mega ship built he reaches every place with data, the map needs no ship, and Titan and Pluto still open with the Cruiser', () => {
  const progress = stocked(40, 7, 3, MEGASHIP);
  const nine = ['moon', 'mars', 'psyche', 'europa', 'titan', 'pluto', 'proxima-b', 'trappist-1e', 'andromeda'];
  assert.deepEqual(nine, PLACES.filter((id) => Object.hasOwn(PLACE_DATA, id)));
  assert.deepEqual(reachable(progress), nine);
  assert.deepEqual(reachable({ ...FRESH, ships: ['megaship'] }), nine);
  const map = spaceMap(progress);
  assert.deepEqual(map.map((p) => p.id), nine);
  for (const place of map) assert.equal(place.needs, null, place.id);
  assert.deepEqual(reachable(stocked(40, 7, 3, STARSHIP)), nine.slice(0, -1));
  assert.deepEqual(spaceMap(stocked(40, 7, 3, STARSHIP)).map((p) => p.needs), [...nine.slice(0, -1).map(() => null), 'Mega ship']);
  assert.deepEqual(spaceMap(FRESH).slice(4),
    [titanNeedsCruiser, plutoNeedsCruiser, proximaNeedsStarship, trappistNeedsStarship, andromedaNeedsMegaShip]);
  assert.equal(shipFor('titan'), 'cruiser');
  assert.equal(shipFor('pluto'), 'cruiser');
});

test('with the Starship built at Titan, the Mine pays methane', () => {
  const progress = { ...stocked(40, 7, 3, STARSHIP), at: 'titan', reached: ['moon', 'titan'] };
  assert.deepEqual(oreHere(progress), { kind: 'methane', name: 'Methane', amount: 3 });
  assert.deepEqual(recordSolve(progress, { firstTry: false }).progress.ore, { iron: 40, ice: 7, methane: 13 });
});

test('spaceMap lists only places with data', () => {
  const ids = spaceMap(withScout).map((p) => p.id);
  assert.deepEqual(ids, ['moon', 'mars', 'psyche', 'europa', 'titan', 'pluto', 'proxima-b', 'trappist-1e', 'andromeda']);
  assert.deepEqual(ids, PLACES.filter((id) => Object.hasOwn(PLACE_DATA, id)));
  assert.ok(!ids.includes('vulcan'));
});

test('spaceMap at a saved place with no data marks nothing here and can fly to the Moon', () => {
  assert.deepEqual(spaceMap({ ...FRESH, at: 'vulcan', reached: ['moon', 'vulcan'] }), [
    { id: 'moon', name: 'Moon', imagined: false, here: false, canFly: true, needs: null },
    { id: 'mars', name: 'Mars', imagined: false, here: false, canFly: false, needs: 'Scout' },
    psycheNeedsHauler,
    europaNeedsHauler,
    titanNeedsCruiser,
    plutoNeedsCruiser,
    proximaNeedsStarship,
    trappistNeedsStarship,
    andromedaNeedsMegaShip,
  ]);
});

test('spaceMap changes nothing', () => {
  for (const progress of [FRESH, withScout, { ...withScout, at: 'mars', reached: ['moon', 'mars'] }]) {
    const before = structuredClone(progress);
    spaceMap(progress);
    assert.deepEqual(progress, before);
  }
});

// The card of a place with nothing imagined: every fact is read exactly as written, and the ore line is not read.
const realCard = (name, ore, texts) => ({
  name,
  imagined: false,
  ore: { name: ore, imagined: false, aloud: null },
  facts: texts.map((text) => ({ text, imagined: false, aloud: text })),
});

test('factCard gives the name, ore name and every fact text in order', () => {
  const places = [
    ['moon', 'Moon', 'Iron'], ['mars', 'Mars', 'Ice'], ['psyche', 'Psyche', 'Iron'], ['europa', 'Europa', 'Ice'],
    ['titan', 'Titan', 'Methane'], ['pluto', 'Pluto', 'Ice'],
  ];
  for (const [id, name, ore] of places) {
    assert.deepEqual(factCard(id), realCard(name, ore, PLACE_DATA[id].facts.map((f) => f.text)));
  }
  assert.deepEqual(factCard('moon'), realCard('Moon', 'Iron', [
    'The Moon does not shine on its own. It reflects light from the Sun.',
    "The Moon has only about one-sixth of Earth's gravity.",
    'In 1969, Neil Armstrong and Buzz Aldrin were the first people to walk on the Moon.',
  ]));
  assert.deepEqual(factCard('mars').facts.map((f) => f.text), [
    'Mars is red because of rusty iron in the ground.',
    'Like Earth, Mars has ice caps at its poles.',
    'Mars has two moons, named Phobos and Deimos.',
  ]);
  assert.deepEqual(factCard('psyche'), realCard('Psyche', 'Iron', [
    'Psyche is an asteroid. It goes around the Sun between Mars and Jupiter.',
    'Psyche has an odd, bumpy shape, a bit like a potato.',
    'A NASA spacecraft, also named Psyche, is flying there to study its metal.',
  ]));
  assert.deepEqual(factCard('europa'), realCard('Europa', 'Ice', [
    "Europa is one of Jupiter's moons. It is a little smaller than our Moon.",
    'Europa is so cold that the water on its surface is frozen as hard as rock.',
    "Scientists think there is a huge, salty ocean under Europa's ice.",
  ]));
  assert.deepEqual(factCard('titan'), realCard('Titan', 'Methane', [
    "Titan is Saturn's largest moon.",
    'Titan is the only moon in our solar system known to have a thick atmosphere.',
    'Titan has rain, rivers, lakes and seas of liquid methane and ethane.',
  ]));
  assert.deepEqual(factCard('pluto'), realCard('Pluto', 'Ice', [
    'Pluto is a dwarf planet. It is smaller than our Moon.',
    "Pluto's mountains are big blocks of water ice.",
    "Pluto's biggest moon, Charon, is about half the size of Pluto.",
  ]));
});

test('the six places before Proxima Centauri b are not imagined on the map, on the card or in any fact', () => {
  const six = ['moon', 'mars', 'psyche', 'europa', 'titan', 'pluto'];
  for (const place of spaceMap(rich(STARSHIP)).filter((p) => six.includes(p.id))) {
    assert.equal(place.imagined, false, place.id);
  }
  for (const id of six) {
    const card = factCard(id);
    assert.equal(card.imagined, false, id);
    assert.deepEqual([card.ore.imagined, card.ore.aloud], [false, null], id);
    for (const fact of card.facts) assert.deepEqual([fact.imagined, fact.aloud], [false, fact.text], id);
  }
});

test('the Proxima Centauri b card badges and reads aloud only its imagined ore and facts', () => {
  const card = factCard('proxima-b');
  assert.equal(card.name, 'Proxima Centauri b');
  assert.equal(card.imagined, false);
  assert.deepEqual(card.ore, { name: 'Ice', imagined: true, aloud: 'Ore: Ice. Imagined.' });
  assert.deepEqual(card.facts, PLACE_DATA['proxima-b'].facts.map(({ text, imagined }) => (imagined
    ? { text, imagined: true, aloud: `Imagined. ${text}` }
    : { text, imagined: false, aloud: text })));
  assert.deepEqual(card.facts.map((f) => f.aloud), [
    'Proxima Centauri b is a planet that goes around another star.',
    'A year there is only about 11 days long.',
    'Imagined. There could be ice hidden deep under the ground there.',
  ]);
});

test('the TRAPPIST-1e card badges and reads aloud only its imagined ore and facts', () => {
  const card = factCard('trappist-1e');
  const ore = ORE_DATA[PLACE_DATA['trappist-1e'].ore].name;
  assert.equal(card.name, 'TRAPPIST-1e');
  assert.equal(card.imagined, false);
  assert.deepEqual(card.ore, { name: ore, imagined: true, aloud: `Ore: ${ore}. Imagined.` });
  assert.deepEqual(card.facts, PLACE_DATA['trappist-1e'].facts.map(({ text, imagined }) => (imagined
    ? { text, imagined: true, aloud: `Imagined. ${text}` }
    : { text, imagined: false, aloud: text })));
});

test('imaginedParts: no marks is all real, a marked place is all imagined, and a fact or ore mark marks only that', () => {
  const facts = [
    { text: 'It is cold.', source: 'https://science.nasa.gov/cold' },
    { text: 'It is far.', source: 'https://science.nasa.gov/far' },
  ];
  assert.deepEqual(imaginedParts({ name: 'A', ore: 'iron', facts }), { place: false, ore: false, facts: [false, false] });
  assert.deepEqual(imaginedParts({ name: 'B', imagined: true, ore: 'iron', facts }),
    { place: true, ore: true, facts: [true, true] });
  assert.deepEqual(imaginedParts({ name: 'C', ore: 'iron', facts: [facts[0], { text: 'Maybe it snows.', imagined: true }] }),
    { place: false, ore: false, facts: [false, true] });
  assert.deepEqual(imaginedParts({ name: 'D', ore: 'iron', oreImagined: true, facts }),
    { place: false, ore: true, facts: [false, false] });
});

test('Proxima Centauri b needs the Starship on the map, and flying there works only with it', () => {
  assert.equal(shipFor('proxima-b'), 'starship');
  for (const progress of [FRESH, rich(CRUISER)]) {
    const before = structuredClone(progress);
    assert.deepEqual(spaceMap(progress).find((p) => p.id === 'proxima-b'), proximaNeedsStarship, progress.ships.join());
    assert.deepEqual(fly(progress, 'proxima-b'), { ok: false, reason: 'out-of-reach' }, progress.ships.join());
    assert.deepEqual(progress, before);
  }
  const progress = rich(STARSHIP);
  assert.deepEqual(spaceMap(progress).find((p) => p.id === 'proxima-b'),
    { id: 'proxima-b', name: 'Proxima Centauri b', imagined: false, here: false, canFly: true, needs: null });
  const there = fly(progress, 'proxima-b');
  assert.deepEqual(there, { ok: true, progress: { ...progress, at: 'proxima-b', reached: ['moon', 'proxima-b'] } });
  assert.deepEqual(spaceMap(there.progress).find((p) => p.id === 'proxima-b'),
    { id: 'proxima-b', name: 'Proxima Centauri b', imagined: false, here: true, canFly: false, needs: null });
});

test('TRAPPIST-1e needs the Starship on the map, and flying there works only with it', () => {
  for (const progress of [FRESH, rich(CRUISER)]) {
    const before = structuredClone(progress);
    assert.deepEqual(spaceMap(progress).find((p) => p.id === 'trappist-1e'), trappistNeedsStarship, progress.ships.join());
    assert.deepEqual(fly(progress, 'trappist-1e'), { ok: false, reason: 'out-of-reach' }, progress.ships.join());
    assert.deepEqual(progress, before);
  }
  const progress = rich(STARSHIP);
  assert.deepEqual(spaceMap(progress).find((p) => p.id === 'trappist-1e'),
    { id: 'trappist-1e', name: 'TRAPPIST-1e', imagined: false, here: false, canFly: true, needs: null });
  const there = fly(progress, 'trappist-1e');
  assert.deepEqual(there, { ok: true, progress: { ...progress, at: 'trappist-1e', reached: ['moon', 'trappist-1e'] } });
  assert.deepEqual(spaceMap(there.progress).find((p) => p.id === 'trappist-1e'),
    { id: 'trappist-1e', name: 'TRAPPIST-1e', imagined: false, here: true, canFly: false, needs: null });
});

test('the Andromeda planet is last on the map, imagined, and needs the Mega ship until it is built', () => {
  for (const progress of [FRESH, rich(STARSHIP)]) {
    assert.deepEqual(spaceMap(progress).at(-1), andromedaNeedsMegaShip, progress.ships.join());
  }
  const progress = rich(MEGASHIP);
  assert.deepEqual(spaceMap(progress).at(-1), { ...andromedaNeedsMegaShip, canFly: true, needs: null });
  const there = fly(progress, 'andromeda');
  assert.deepEqual(spaceMap(there.progress).at(-1), { ...andromedaNeedsMegaShip, here: true, needs: null });
});

test('flying to the Andromeda planet works only with the Mega ship, and changes nothing without it', () => {
  for (const progress of [FRESH, rich(CRUISER), rich(STARSHIP)]) {
    const before = structuredClone(progress);
    assert.deepEqual(fly(progress, 'andromeda'), { ok: false, reason: 'out-of-reach' }, progress.ships.join());
    assert.deepEqual(progress, before);
  }
  const progress = rich(MEGASHIP);
  assert.deepEqual(fly(progress, 'andromeda'),
    { ok: true, progress: { ...progress, at: 'andromeda', reached: ['moon', 'andromeda'] } });
});

test('the Andromeda planet card badges and reads aloud its name, its ore and every fact as imagined', () => {
  const place = PLACE_DATA.andromeda;
  const ore = ORE_DATA[place.ore].name;
  const card = factCard('andromeda');
  assert.deepEqual(card, {
    name: place.name,
    imagined: true,
    ore: { name: ore, imagined: true, aloud: `Ore: ${ore}. Imagined.` },
    facts: place.facts.map(({ text }) => ({ text, imagined: true, aloud: `Imagined. ${text}` })),
  });
  for (const fact of card.facts) assert.ok(fact.aloud.startsWith('Imagined. '), fact.aloud);
});

test('factCard for a place with no data is a mistake', () => {
  assert.throws(() => factCard('vulcan'), (e) => e instanceof Error
    && e.message.includes('"vulcan"') && e.message.includes('PLACE_DATA in src/world.js'));
});

test('a ship with no data is a mistake to build or price', () => {
  for (const call of [() => canAfford(FRESH, 'warpship'), () => buildShip(FRESH, 'warpship')]) {
    assert.throws(call, (e) => e instanceof Error
      && e.message.includes('"warpship"') && e.message.includes('SHIP_DATA in src/world.js') && e.message.includes('has data'));
  }
});

// Any order of solving, building and flying keeps the ore whole and never negative, never loses a ship or a place,
// never duplicates one, never holds a ship without the one before it, never builds a ship before its bases are
// finished, and never changes the progress it was given.
test('a seeded random walk keeps progress sound', () => {
  const rng = seeded(21);
  const pick = (list) => list[Math.floor(rng() * list.length)];
  const steps = [
    (p) => recordSolve(p, { firstTry: true }).progress,
    (p) => recordSolve(p, { firstTry: false }).progress,
    (p) => { const r = buildShip(p, pick(Object.keys(SHIP_DATA))); return r.ok ? r.progress : p; },
    (p) => { const r = fly(p, pick(PLACES)); return r.ok ? r.progress : p; },
    (p) => { const r = buildModule(p, pick(Object.keys(PLACE_DATA))); return r.ok ? r.progress : p; },
  ];
  let progress = FRESH;
  let flown = false;
  for (let i = 0; i < 1500; i++) {
    const before = structuredClone(progress);
    const next = pick(steps)(progress);
    assert.deepEqual(progress, before, `step ${i} changed its input`);
    for (const n of Object.values(next.ore)) assert.ok(Number.isInteger(n) && n >= 0, `step ${i}: ore ${n}`);
    for (const key of ['ships', 'reached']) {
      for (const id of before[key]) assert.ok(next[key].includes(id), `step ${i} lost ${id}`);
      assert.equal(new Set(next[key]).size, next[key].length, `step ${i} duplicated ${key}`);
    }
    for (const id of next.ships) {
      const { after } = SHIP_DATA[id];
      assert.ok(after === null || next.ships.includes(after), `step ${i} built ${id} without ${after}`);
    }
    for (const id of next.ships.filter((s) => !before.ships.includes(s))) {
      for (const place of basesFor(id)) assert.ok(baseFinished(before, place), `step ${i} built ${id} without the ${place} base`);
    }
    flown ||= next.at === 'mars';
    progress = next;
  }
  assert.ok(flown);
  assert.deepEqual([...progress.ships].sort(), Object.keys(SHIP_DATA).sort());
});

const PAD = MODULE_DATA.pad.cost;
const DOME = MODULE_DATA.dome.cost;
const MINE = MODULE_DATA.mine.cost;
const based = (ore, bases = {}, reached = ['moon']) =>
  ({ ...FRESH, ore: { iron: 0, ice: 0, methane: 0, ...ore }, bases, reached });

test('buildModule at the Moon with exactly the pad cost builds the pad and spends all the iron', () => {
  const progress = { ...FRESH, ore: { iron: PAD, ice: 0, methane: 0 } };
  assert.deepEqual(buildModule(progress, 'moon'),
    { ok: true, progress: { ...progress, ore: { iron: 0, ice: 0, methane: 0 }, bases: { moon: ['pad'] } } });
});

test('buildModule three times at the Moon builds the pad, the dome and the mine, each for its own cost', () => {
  let progress = based({ iron: PAD + DOME + MINE + 7, ice: 3, methane: 2 });
  const steps = [[['pad'], DOME + MINE + 7], [['pad', 'dome'], MINE + 7], [ALL, 7]];
  for (const [modules, iron] of steps) {
    const r = buildModule(progress, 'moon');
    assert.equal(r.ok, true, modules.join());
    assert.deepEqual(r.progress, { ...progress, ore: { iron, ice: 3, methane: 2 }, bases: { moon: modules } });
    progress = r.progress;
  }
});

test('buildModule pays in the ore of the place: ice at Mars, methane at Titan', () => {
  const reached = ['moon', 'mars', 'titan'];
  const ore = { iron: 500, ice: 500, methane: 500 };
  assert.deepEqual(buildModule(based(ore, {}, reached), 'mars').progress,
    based({ ...ore, ice: 500 - PAD }, { mars: ['pad'] }, reached));
  assert.deepEqual(buildModule(based(ore, {}, reached), 'titan').progress,
    based({ ...ore, methane: 500 - PAD }, { titan: ['pad'] }, reached));
});

test('buildModule builds at a place he has reached but is not standing on', () => {
  const progress = { ...based({ iron: PAD }, {}, ['moon', 'mars']), at: 'mars' };
  assert.deepEqual(buildModule(progress, 'moon'),
    { ok: true, progress: { ...progress, ore: { iron: 0, ice: 0, methane: 0 }, bases: { moon: ['pad'] } } });
});

test('buildModule refuses a place not reached, a finished base and a module he cannot afford, and changes nothing', () => {
  const plenty = { iron: 5000, ice: 5000, methane: 5000 };
  const notReached = { ...based(plenty), ships: ['scout', 'hauler', 'cruiser'] };
  assert.ok(reachable(notReached).includes('titan'));
  const cases = [
    [notReached, 'titan', 'not-reached'],
    [based(plenty, {}, ['moon']), 'mars', 'not-reached'],
    [based(plenty, { moon: ALL }), 'moon', 'base-finished'],
    [based({ iron: PAD - 1 }), 'moon', 'cannot-afford'],
    [based({ iron: DOME - 1 }, { moon: ['pad'] }), 'moon', 'cannot-afford'],
    [based({ iron: 0, ice: 5000, methane: 5000 }), 'moon', 'cannot-afford'],
    [based({ iron: 5000, ice: 0, methane: 5000 }, {}, ['moon', 'mars']), 'mars', 'cannot-afford'],
  ];
  for (const [progress, place, reason] of cases) {
    const before = structuredClone(progress);
    assert.deepEqual(buildModule(progress, place), { ok: false, reason }, `${place} ${reason}`);
    assert.deepEqual(progress, before);
  }
});

test('buildModule checks reached first, then a finished base, then the ore', () => {
  assert.deepEqual(buildModule(based({ ice: 5000 }, { mars: ALL }, ['moon']), 'mars'), { ok: false, reason: 'not-reached' });
  assert.deepEqual(buildModule(based({}, { moon: ALL }), 'moon'), { ok: false, reason: 'base-finished' });
});

test('a save holding the dome alone builds the pad next, then the mine, and never the dome again', () => {
  const first = buildModule(based({ iron: PAD + MINE }, { moon: ['dome'] }), 'moon');
  assert.deepEqual(first.progress.bases, { moon: ['pad', 'dome'] });
  assert.equal(first.progress.ore.iron, MINE);
  const second = buildModule(first.progress, 'moon');
  assert.deepEqual(second.progress.bases, { moon: ALL });
  assert.equal(second.progress.ore.iron, 0);
  assert.deepEqual(buildModule(second.progress, 'moon'), { ok: false, reason: 'base-finished' });
});

test('buildModule at one place leaves the base at another place as it was', () => {
  const r = buildModule(based({ iron: PAD }, { mars: ['pad', 'dome'] }, ['moon', 'mars']), 'moon');
  assert.deepEqual(r.progress.bases, { mars: ['pad', 'dome'], moon: ['pad'] });
});

test('baseAt describes the base from empty to finished', () => {
  const modules = (built) => [
    { id: 'pad', name: 'Landing pad', built: built.includes('pad') },
    { id: 'dome', name: 'Habitat dome', built: built.includes('dome') },
    { id: 'mine', name: 'Mine', built: built.includes('mine') },
  ];
  const iron = (amount, held) => ({ kind: 'iron', name: 'Iron', amount, held, short: Math.max(0, amount - held) });
  const cases = [
    [based({ iron: 0 }), { modules: modules([]), next: 'pad', cost: iron(PAD, 0), canBuild: false }],
    [based({ iron: PAD + 5 }), { modules: modules([]), next: 'pad', cost: iron(PAD, PAD + 5), canBuild: true }],
    [based({ iron: 10 }, { moon: ['pad'] }), { modules: modules(['pad']), next: 'dome', cost: iron(DOME, 10), canBuild: false }],
    [based({ iron: DOME }, { moon: ['pad'] }), { modules: modules(['pad']), next: 'dome', cost: iron(DOME, DOME), canBuild: true }],
    [based({ iron: 20 }, { moon: ['pad', 'dome'] }),
      { modules: modules(['pad', 'dome']), next: 'mine', cost: iron(MINE, 20), canBuild: false }],
    [based({ iron: 900 }, { moon: ALL }), { modules: modules(ALL), next: null, cost: null, canBuild: false }],
  ];
  for (const [progress, expected] of cases) {
    const before = structuredClone(progress);
    assert.deepEqual(baseAt(progress, 'moon'), expected, JSON.stringify(progress.bases));
    assert.deepEqual(progress, before);
  }
  assert.equal(baseAt(based({ iron: PAD + 5 }), 'moon').cost.short, 0);
  assert.equal(baseAt(based({ iron: 10 }, { moon: ['pad'] }), 'moon').cost.short, DOME - 10);
});

test('baseAt prices a module at Titan in methane', () =>
  assert.deepEqual(baseAt(based({ iron: 900, methane: 15 }, {}, ['moon', 'titan']), 'titan').cost,
    { kind: 'methane', name: 'Methane', amount: PAD, held: 15, short: PAD - 15 }));

test('baseAt says he can build exactly when buildModule would build', () => {
  const cases = [
    [based({ ice: 5000 }), 'mars'],
    [based({ ice: PAD - 1 }, {}, ['moon', 'mars']), 'mars'],
    [based({ ice: PAD }, {}, ['moon', 'mars']), 'mars'],
    [based({ iron: DOME - 1 }, { moon: ['pad'] }), 'moon'],
    [based({ iron: MINE }, { moon: ['pad', 'dome'] }), 'moon'],
    [based({ iron: 5000 }, { moon: ALL }), 'moon'],
  ];
  for (const [progress, place] of cases) {
    assert.equal(baseAt(progress, place).canBuild, buildModule(progress, place).ok, `${place} ${JSON.stringify(progress)}`);
  }
  assert.deepEqual(cases.map(([progress, place]) => baseAt(progress, place).canBuild), [false, false, true, false, true, false]);
});

test('baseFinished is true only with all three modules built, in any saved order', () => {
  assert.equal(baseFinished(based({}), 'moon'), false);
  assert.equal(baseFinished(based({}, { moon: ['pad'] }), 'moon'), false);
  assert.equal(baseFinished(based({}, { moon: ['pad', 'dome'] }), 'moon'), false);
  assert.equal(baseFinished(based({}, { moon: ALL }), 'moon'), true);
  assert.equal(baseFinished(based({}, { moon: ['mine', 'pad', 'dome'] }), 'moon'), true);
  assert.equal(baseFinished(based({}, { mars: ALL }), 'moon'), false);
});

test('the base rules throw for a place with no data instead of using the Moon', () => {
  const progress = based({ iron: 5000 }, { moon: ['pad'] }, ['moon', 'vulcan']);
  for (const place of ['vulcan', 'krypton']) {
    for (const rule of [buildModule, baseAt, baseFinished]) {
      assert.throws(() => rule(progress, place), (e) => e instanceof Error && e.message.includes('PLACE_DATA') && e.message.includes(place),
        `${rule.name} ${place}`);
    }
  }
});

const suited = (ore, suits = ['starter'], wearing = 'starter') =>
  ({ ...FRESH, ore: { iron: 0, ice: 0, methane: 0, ...ore }, suits, wearing });

test('buySuit at exactly the cost spends it all, adds the suit and keeps the suit he wears', () => {
  const cases = [
    [suited({ iron: 80 }), 'rocket', { iron: 0, ice: 0, methane: 0 }, ['starter', 'rocket'], 'starter'],
    [suited({ iron: 100, ice: 60, methane: 3 }), 'comet', { iron: 0, ice: 0, methane: 3 }, ['starter', 'comet'], 'starter'],
    [suited({ iron: 100, ice: 60 }, ['starter', 'rocket'], 'rocket'), 'comet', { iron: 0, ice: 0, methane: 0 },
      ['starter', 'rocket', 'comet'], 'rocket'],
  ];
  for (const [progress, id, ore, suits, wearing] of cases) {
    const before = structuredClone(progress);
    assert.deepEqual(buySuit(progress, id), { ok: true, progress: { ...progress, ore, suits, wearing } }, id);
    assert.deepEqual(progress, before, id);
  }
});

test('buySuit keeps the suits in order when he buys them in reverse order', () => {
  const start = suited({ iron: 500, ice: 500 });
  const before = structuredClone(start);
  const first = buySuit(start, 'comet').progress;
  const second = buySuit(first, 'rocket').progress;
  assert.deepEqual(second, suited({ iron: 320, ice: 440 }, ['starter', 'rocket', 'comet']));
  assert.deepEqual(first.suits, ['starter', 'comet']);
  assert.deepEqual(start, before);
});

test('buySuit refuses a suit he owns or cannot afford, and changes nothing', () => {
  const cases = [
    [suited({ iron: 500 }), 'starter', 'already-owned'],
    [suited({ iron: 500 }, ['starter', 'rocket']), 'rocket', 'already-owned'],
    [FRESH, 'rocket', 'cannot-afford'],
    [suited({ iron: 79, ice: 500 }), 'rocket', 'cannot-afford'],
    [suited({ iron: 99, ice: 500 }), 'comet', 'cannot-afford'],
    [suited({ iron: 500, ice: 59 }), 'comet', 'cannot-afford'],
  ];
  for (const [progress, id, reason] of cases) {
    const before = structuredClone(progress);
    assert.deepEqual(buySuit(progress, id), { ok: false, reason }, `${id} ${JSON.stringify(progress)}`);
    assert.deepEqual(progress, before);
  }
});

test('buySuit checks already owned before the ore', () => {
  const progress = suited({}, ['starter', 'comet'], 'comet');
  const before = structuredClone(progress);
  assert.deepEqual(buySuit(progress, 'comet'), { ok: false, reason: 'already-owned' });
  assert.deepEqual(progress, before);
});

test('wearSuit puts on a suit he owns, even the one he already wears, and changes nothing else', () => {
  const owner = suited({ iron: 7 }, ['starter', 'rocket']);
  const cases = [
    [owner, 'rocket'],
    [owner, 'starter'],
    [suited({}, ['starter', 'rocket', 'comet'], 'comet'), 'comet'],
    [FRESH, 'starter'],
  ];
  for (const [progress, id] of cases) {
    const before = structuredClone(progress);
    assert.deepEqual(wearSuit(progress, id), { ok: true, progress: { ...progress, wearing: id } }, id);
    assert.deepEqual(progress, before, id);
  }
});

test('wearSuit refuses a suit he does not own, and changes nothing', () => {
  for (const [progress, id] of [[FRESH, 'rocket'], [suited({ iron: 500, ice: 500 }, ['starter', 'rocket']), 'comet']]) {
    const before = structuredClone(progress);
    assert.deepEqual(wearSuit(progress, id), { ok: false, reason: 'not-owned' }, id);
    assert.deepEqual(progress, before, id);
  }
});

const iron = (amount, held) => ({ kind: 'iron', name: 'Iron', amount, held, short: Math.max(0, amount - held) });
const ice = (amount, held) => ({ kind: 'ice', name: 'Ice', amount, held, short: Math.max(0, amount - held) });
const starterEntry = (worn) => ({ id: 'starter', name: 'Starter suit', owned: true, worn, canBuy: false, cost: [] });

test('wardrobe on a fresh game wears the starter suit and prices the others', () => {
  const before = structuredClone(FRESH);
  assert.deepEqual(wardrobe(FRESH), [
    starterEntry(true),
    { id: 'rocket', name: 'Rocket suit', owned: false, worn: false, canBuy: false, cost: [iron(80, 0)] },
    { id: 'comet', name: 'Comet suit', owned: false, worn: false, canBuy: false, cost: [iron(100, 0), ice(60, 0)] },
  ]);
  assert.deepEqual(FRESH, before);
});

test('wardrobe can buy each suit he holds enough ore for, and says how much more he needs for the rest', () => {
  assert.deepEqual(wardrobe(suited({ iron: 150, ice: 60 })), [
    starterEntry(true),
    { id: 'rocket', name: 'Rocket suit', owned: false, worn: false, canBuy: true, cost: [iron(80, 150)] },
    { id: 'comet', name: 'Comet suit', owned: false, worn: false, canBuy: true, cost: [iron(100, 150), ice(60, 60)] },
  ]);
  assert.deepEqual(wardrobe(suited({ iron: 90, ice: 10 })), [
    starterEntry(true),
    { id: 'rocket', name: 'Rocket suit', owned: false, worn: false, canBuy: true, cost: [iron(80, 90)] },
    { id: 'comet', name: 'Comet suit', owned: false, worn: false, canBuy: false, cost: [iron(100, 90), ice(60, 10)] },
  ]);
});

test('wardrobe after buying and wearing a suit marks it owned and worn, and the starter suit owned only', () => {
  const progress = wearSuit(buySuit(suited({ iron: 200 }), 'rocket').progress, 'rocket').progress;
  const before = structuredClone(progress);
  assert.deepEqual(wardrobe(progress), [
    starterEntry(false),
    { id: 'rocket', name: 'Rocket suit', owned: true, worn: true, canBuy: false, cost: [iron(80, 120)] },
    { id: 'comet', name: 'Comet suit', owned: false, worn: false, canBuy: false, cost: [iron(100, 120), ice(60, 0)] },
  ]);
  assert.deepEqual(progress, before);
});

test('wardrobe says he can buy a suit exactly when buySuit would buy it', () => {
  const seen = new Set();
  for (const ironHeld of [0, 79, 80, 99, 100, 500]) {
    for (const iceHeld of [0, 59, 60, 500]) {
      for (const suits of [['starter'], ['starter', 'rocket'], ['starter', 'comet'], ['starter', 'rocket', 'comet']]) {
        const progress = suited({ iron: ironHeld, ice: iceHeld }, suits);
        for (const { id, canBuy } of wardrobe(progress)) {
          assert.equal(canBuy, buySuit(progress, id).ok, `${id} ${JSON.stringify(progress)}`);
          seen.add(canBuy);
        }
      }
    }
  }
  assert.deepEqual([...seen].sort(), [false, true]);
});

test('a suit with no data is a mistake to buy or wear', () => {
  for (const call of [() => buySuit(FRESH, 'jetpack'), () => wearSuit(FRESH, 'jetpack'), () => buySuit({}, 'jetpack'),
    () => wearSuit({}, 'jetpack')]) {
    assert.throws(call, (e) => e instanceof Error
      && e.message.includes('Suit "jetpack" has no data') && e.message.includes('SUIT_DATA in src/world.js')
      && e.message.includes('has data'));
  }
});

const helped = (ore, helpers = []) => ({ ...FRESH, ore: { iron: 0, ice: 0, methane: 0, ...ore }, helpers });

test('buyHelper at exactly the cost spends it all, adds the helper and leaves the other ores', () => {
  for (const id of HELPERS) {
    const { cost } = HELPER_DATA[id];
    const progress = helped({ ice: 5, methane: 7, ...cost });
    const before = structuredClone(progress);
    const ore = { ...progress.ore };
    for (const kind of Object.keys(cost)) ore[kind] = 0;
    assert.deepEqual(buyHelper(progress, id), { ok: true, progress: { ...progress, ore, helpers: [id] } }, id);
    assert.deepEqual(progress, before, id);
  }
});

test('buyHelper keeps the helpers in order when he buys them in reverse order', () => {
  const start = helped({ iron: 5000, ice: 5000 });
  const before = structuredClone(start);
  const first = buyHelper(start, HELPERS.at(-1)).progress;
  const second = buyHelper(first, HELPERS[0]).progress;
  assert.deepEqual(first.helpers, [HELPERS.at(-1)]);
  assert.deepEqual(second.helpers, [HELPERS[0], HELPERS.at(-1)]);
  let all = start;
  for (const id of [...HELPERS].reverse()) all = buyHelper(all, id).progress;
  assert.deepEqual(all.helpers, [...HELPERS]);
  assert.deepEqual(start, before);
});

test('buyHelper changes only the ore and the helpers', () => {
  const progress = { ...withOre(5000, 5000, ['scout']), at: 'mars', reached: ['moon', 'mars'], level: 3, streak: 2 };
  for (const id of HELPERS) {
    const before = structuredClone(progress);
    const { progress: after } = buyHelper(progress, id);
    assert.deepEqual({ ...after, ore: progress.ore, helpers: progress.helpers }, progress, id);
    assert.notDeepEqual(after.ore, progress.ore, id);
    assert.deepEqual(progress, before, id);
  }
});

test('buyHelper refuses a helper he owns, even with no ore, and changes nothing', () => {
  for (const id of HELPERS) {
    for (const progress of [helped({}, [id]), helped({ iron: 5000, ice: 5000 }, [...HELPERS])]) {
      const before = structuredClone(progress);
      assert.deepEqual(buyHelper(progress, id), { ok: false, reason: 'already-owned' }, id);
      assert.deepEqual(progress, before, id);
    }
  }
});

test('buyHelper refuses a helper one ore short of any kind it costs, and changes nothing', () => {
  for (const id of HELPERS) {
    const { cost } = HELPER_DATA[id];
    for (const kind of Object.keys(cost)) {
      const progress = helped({ ...cost, [kind]: cost[kind] - 1 });
      const before = structuredClone(progress);
      assert.deepEqual(buyHelper(progress, id), { ok: false, reason: 'cannot-afford' }, `${id} ${kind}`);
      assert.deepEqual(progress, before, `${id} ${kind}`);
    }
  }
});

test('a helper with no data is a mistake to buy', () => {
  for (const call of [() => buyHelper(FRESH, 'robot'), () => buyHelper({}, 'robot')]) {
    assert.throws(call, (e) => e instanceof Error
      && e.message.includes('Helper "robot" has no data') && e.message.includes('HELPER_DATA in src/world.js')
      && e.message.includes('has data'));
  }
});

test('helperList on a fresh game lists every helper, none owned or affordable', () => {
  const before = structuredClone(FRESH);
  assert.deepEqual(helperList(FRESH), [
    { id: 'zib', name: 'Zib', does: 'Adds 1 ore to every solved problem', owned: false, canBuy: false, cost: [iron(60, 0)] },
    { id: 'tumble', name: 'Tumble Bug', does: 'Finds 1 ore every two minutes the game is open', owned: false,
      canBuy: false, cost: [iron(90, 0)] },
    { id: 'puff', name: 'Frost Puff', does: 'Finds 2 ore every two minutes the game is open', owned: false,
      canBuy: false, cost: [iron(60, 0), ice(100, 0)] },
    { id: 'glim', name: 'Glim', does: 'Adds 2 ore to every solved problem', owned: false, canBuy: false,
      cost: [iron(120, 0), ice(60, 0)] },
  ]);
  assert.deepEqual(helperList(FRESH).map((h) => h.id), [...HELPERS]);
  assert.deepEqual(FRESH, before);
});

test('helperList says what each helper does with the amount from its data', () => {
  for (const { id, does } of helperList(FRESH)) {
    const helper = HELPER_DATA[id];
    assert.equal(does, Object.hasOwn(helper, 'bonus')
      ? `Adds ${helper.bonus} ore to every solved problem`
      : `Finds ${helper.trickle} ore every two minutes the game is open`, id);
  }
});

test('helperList after buying a helper marks it owned and no longer for sale', () => {
  for (const id of HELPERS) {
    const progress = buyHelper(helped({ iron: 5000, ice: 5000 }), id).progress;
    const before = structuredClone(progress);
    const entry = helperList(progress).find((h) => h.id === id);
    assert.equal(entry.owned, true, id);
    assert.equal(entry.canBuy, false, id);
    assert.ok(helperList(progress).filter((h) => h.id !== id).every((h) => !h.owned && h.canBuy), id);
    assert.deepEqual(progress, before, id);
  }
});

test('helperList says he can buy a helper exactly when buyHelper would buy it', () => {
  const seen = new Set();
  for (const ironHeld of [0, 59, 60, 89, 90, 119, 120, 500]) {
    for (const iceHeld of [0, 59, 60, 99, 100, 500]) {
      for (const helpers of [[], [HELPERS[0]], [HELPERS.at(-1)], HELPERS.slice(1), [...HELPERS]]) {
        const progress = helped({ iron: ironHeld, ice: iceHeld }, helpers);
        const before = structuredClone(progress);
        for (const { id, canBuy } of helperList(progress)) {
          assert.equal(canBuy, buyHelper(progress, id).ok, `${id} ${JSON.stringify(progress)}`);
          seen.add(canBuy);
        }
        assert.deepEqual(progress, before);
      }
    }
  }
  assert.deepEqual([...seen].sort(), [false, true]);
});
