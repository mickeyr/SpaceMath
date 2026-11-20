import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  canAfford, buildShip, reachable, shipFor, fly, oreAt, placeName, oreHeld, oreHere, shipyard, spaceMap, factCard,
} from '../src/universe.js';
import { PLACES, PLACE_DATA } from '../src/world.js';
import { FRESH, recordSolve } from '../src/progress.js';
import { seeded } from './rng.js';

const withIron = (iron) => ({ ...FRESH, ore: { iron, ice: 5, methane: 2 } });
const withScout = { ...withIron(30), ships: ['scout'] };

test('canAfford at exactly the cost, one below it, and from a fresh game', () => {
  assert.equal(canAfford(withIron(200), 'scout'), true);
  assert.equal(canAfford(withIron(199), 'scout'), false);
  assert.equal(canAfford(FRESH, 'scout'), false);
});

test('buildShip spends exactly the cost and adds the ship', () => {
  const r = buildShip(withIron(200), 'scout');
  assert.deepEqual(r, { ok: true, progress: { ...FRESH, ore: { iron: 0, ice: 5, methane: 2 }, ships: ['scout'] } });
});

test('buildShip refuses a ship he has or cannot afford, and changes nothing', () => {
  const cases = [
    [{ ...withIron(500), ships: ['scout'] }, 'already-built'],
    [withIron(199), 'cannot-afford'],
    [withScout, 'already-built'],
  ];
  for (const [progress, reason] of cases) {
    const before = structuredClone(progress);
    assert.deepEqual(buildShip(progress, 'scout'), { ok: false, reason });
    assert.deepEqual(progress, before);
  }
});

test('reachable grows with the ships he owns', () => {
  assert.deepEqual(reachable(FRESH), ['moon']);
  assert.deepEqual(reachable(withScout), ['moon', 'mars']);
  assert.ok(reachable({ ...withScout, at: 'mars', reached: ['moon', 'mars'] }).includes('moon'));
  assert.deepEqual(reachable({ ...FRESH, ships: ['hauler'] }), ['moon']);
});

test('shipFor names the ship a place needs', () => {
  assert.equal(shipFor('mars'), 'scout');
  assert.equal(shipFor('psyche'), null);
  assert.equal(shipFor('moon'), null);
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

test('oreAt names the ore a place pays, iron where there is no data yet', () => {
  assert.equal(oreAt('moon'), 'iron');
  assert.equal(oreAt('mars'), 'ice');
  assert.equal(oreAt('psyche'), 'iron');
});

test('placeName names the place, the Moon where there is no data yet', () => {
  assert.equal(placeName('moon'), 'Moon');
  assert.equal(placeName('mars'), 'Mars');
  assert.equal(placeName('psyche'), 'Moon');
});

test('oreHeld lists every ore with data in order, zeros included, and nothing without data', () => {
  assert.deepEqual(oreHeld(FRESH), [{ kind: 'iron', name: 'Iron', amount: 0 }, { kind: 'ice', name: 'Ice', amount: 0 }]);
  assert.deepEqual(oreHeld({ ...FRESH, ore: { iron: 40, ice: 7, methane: 3 } }),
    [{ kind: 'iron', name: 'Iron', amount: 40 }, { kind: 'ice', name: 'Ice', amount: 7 }]);
});

test('oreHere is the ore the place he is at pays, iron where there is no data yet', () => {
  const ore = { iron: 40, ice: 7, methane: 3 };
  assert.deepEqual(oreHere({ ...FRESH, ore, at: 'moon' }), { kind: 'iron', name: 'Iron', amount: 40 });
  assert.deepEqual(oreHere({ ...FRESH, ore, at: 'mars' }), { kind: 'ice', name: 'Ice', amount: 7 });
  assert.deepEqual(oreHere({ ...FRESH, ore, at: 'psyche' }), { kind: 'iron', name: 'Iron', amount: 40 });
});

test('shipyard lists the Scout with its cost, what he holds and how much more he needs', () => {
  const scout = (progress) => {
    const list = shipyard(progress);
    assert.equal(list.length, 1);
    return list[0];
  };
  const iron = (held, short) => [{ kind: 'iron', name: 'Iron', amount: 200, held, short }];
  const cases = [
    [FRESH, false, false, iron(0, 200)],
    [withIron(120), false, false, iron(120, 80)],
    [withIron(200), false, true, iron(200, 0)],
    [withIron(500), false, true, iron(500, 0)],
    [{ ...withIron(500), ships: ['scout'] }, true, false, iron(500, 0)],
  ];
  for (const [progress, built, canBuild, cost] of cases) {
    assert.deepEqual(scout(progress), { id: 'scout', name: 'Scout', built, canBuild, cost }, JSON.stringify(progress.ore));
  }
});

test('shipyard leaves out a saved ship with no data and changes nothing', () => {
  const progress = { ...withIron(120), ships: ['hauler'] };
  const before = structuredClone(progress);
  assert.deepEqual(shipyard(progress).map((s) => s.id), ['scout']);
  assert.deepEqual(progress, before);
});

test('spaceMap on a fresh game: he is on the Moon and Mars needs the Scout', () => {
  assert.deepEqual(spaceMap(FRESH), [
    { id: 'moon', name: 'Moon', here: true, canFly: false, needs: null },
    { id: 'mars', name: 'Mars', here: false, canFly: false, needs: 'Scout' },
  ]);
});

test('spaceMap with the Scout on the Moon can fly to Mars', () => {
  assert.deepEqual(spaceMap(withScout), [
    { id: 'moon', name: 'Moon', here: true, canFly: false, needs: null },
    { id: 'mars', name: 'Mars', here: false, canFly: true, needs: null },
  ]);
});

test('spaceMap with the Scout on Mars can fly back to the Moon', () => {
  assert.deepEqual(spaceMap({ ...withScout, at: 'mars', reached: ['moon', 'mars'] }), [
    { id: 'moon', name: 'Moon', here: false, canFly: true, needs: null },
    { id: 'mars', name: 'Mars', here: true, canFly: false, needs: null },
  ]);
});

test('spaceMap lists only places with data', () => {
  const ids = spaceMap(withScout).map((p) => p.id);
  assert.deepEqual(ids, ['moon', 'mars']);
  assert.ok(!ids.includes('psyche'));
});

test('spaceMap at a saved place with no data marks nothing here and can fly to the Moon', () => {
  assert.deepEqual(spaceMap({ ...FRESH, at: 'psyche', reached: ['moon', 'psyche'] }), [
    { id: 'moon', name: 'Moon', here: false, canFly: true, needs: null },
    { id: 'mars', name: 'Mars', here: false, canFly: false, needs: 'Scout' },
  ]);
});

test('spaceMap changes nothing', () => {
  for (const progress of [FRESH, withScout, { ...withScout, at: 'mars', reached: ['moon', 'mars'] }]) {
    const before = structuredClone(progress);
    spaceMap(progress);
    assert.deepEqual(progress, before);
  }
});

test('factCard gives the name, ore name and every fact text in order', () => {
  for (const [id, name, ore] of [['moon', 'Moon', 'Iron'], ['mars', 'Mars', 'Ice']]) {
    assert.deepEqual(factCard(id), { name, ore, facts: PLACE_DATA[id].facts.map((f) => f.text) });
  }
  assert.deepEqual(factCard('mars').facts, [
    'Mars is red because of rusty iron in the ground.',
    'Like Earth, Mars has ice caps at its poles.',
    'Mars has two moons, named Phobos and Deimos.',
  ]);
});

test('factCard for a place with no data is a mistake', () => {
  assert.throws(() => factCard('psyche'), (e) => e instanceof Error
    && e.message.includes('"psyche"') && e.message.includes('PLACE_DATA in src/world.js'));
});

test('a ship with no data is a mistake to build or price', () => {
  for (const call of [() => canAfford(FRESH, 'hauler'), () => buildShip(FRESH, 'hauler')]) {
    assert.throws(call, (e) => e instanceof Error
      && e.message.includes('"hauler"') && e.message.includes('SHIP_DATA in src/world.js') && e.message.includes('has data'));
  }
});

// Any order of solving, building and flying keeps the ore whole and never negative, never loses a ship or a place,
// never duplicates one, and never changes the progress it was given.
test('a seeded random walk keeps progress sound', () => {
  const rng = seeded(21);
  const pick = (list) => list[Math.floor(rng() * list.length)];
  const steps = [
    (p) => recordSolve(p, { firstTry: true }).progress,
    (p) => recordSolve(p, { firstTry: false }).progress,
    (p) => { const r = buildShip(p, 'scout'); return r.ok ? r.progress : p; },
    (p) => { const r = fly(p, pick(PLACES)); return r.ok ? r.progress : p; },
  ];
  let progress = FRESH;
  const seen = { built: false, flown: false };
  for (let i = 0; i < 1000; i++) {
    const before = structuredClone(progress);
    const next = pick(steps)(progress);
    assert.deepEqual(progress, before, `step ${i} changed its input`);
    for (const n of Object.values(next.ore)) assert.ok(Number.isInteger(n) && n >= 0, `step ${i}: ore ${n}`);
    for (const key of ['ships', 'reached']) {
      for (const id of before[key]) assert.ok(next[key].includes(id), `step ${i} lost ${id}`);
      assert.equal(new Set(next[key]).size, next[key].length, `step ${i} duplicated ${key}`);
    }
    seen.built ||= next.ships.includes('scout');
    seen.flown ||= next.at === 'mars';
    progress = next;
  }
  assert.deepEqual(seen, { built: true, flown: true });
});
