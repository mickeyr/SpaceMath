import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FRESH, recordSolve, setLevel } from '../src/progress.js';

const good = { firstTry: true };
const slip = { firstTry: false };
const repeat = (p, n, outcome) => {
  for (let i = 0; i < n; i++) p = recordSolve(p, outcome).progress;
  return p;
};
const built = {
  ...FRESH,
  ore: { iron: 40, ice: 7, methane: 3 },
  ships: ['scout'],
  at: 'mars',
  reached: ['moon', 'mars'],
  bases: { moon: ['pad', 'dome'] },
  lessons: ['bonds:+'],
};

test('first-try solve earns 12 and starts a streak', () =>
  assert.deepEqual(recordSolve(FRESH, good),
    { progress: { ...FRESH, ore: { iron: 12, ice: 0, methane: 0 }, streak: 1 }, earned: 12 }));

test('third first-try in a row levels up', () => {
  assert.equal(repeat(FRESH, 2, good).level, 1);
  assert.equal(repeat(FRESH, 3, good).level, 2);
});

test('streak bonus caps at 10', () => {
  const r = recordSolve({ ...FRESH, streak: 7 }, good);
  assert.equal(r.earned, 20);
  assert.equal(r.progress.streak, 8);
});

test('slip earns 10 and breaks the streak', () => {
  const r = recordSolve({ ...FRESH, level: 3, streak: 4 }, slip);
  assert.deepEqual(r,
    { progress: { ...FRESH, ore: { iron: 10, ice: 0, methane: 0 }, level: 3, slips: 1 }, earned: 10 });
});

test('a first-try solve clears earlier slips', () =>
  assert.equal(recordSolve({ ...FRESH, slips: 1 }, good).progress.slips, 0));

test('two slips in a row level down, never below 1', () => {
  const down = repeat({ ...FRESH, level: 3 }, 2, slip);
  assert.equal(down.level, 2);
  assert.equal(down.slips, 0);
  assert.equal(repeat(FRESH, 2, slip).level, 1);
});

test('level never passes 5', () =>
  assert.equal(repeat({ ...FRESH, level: 5 }, 3, good).level, 5));

test('setLevel resets streak and slips', () =>
  assert.deepEqual(setLevel({ ...built, streak: 2, slips: 1 }, 4), { ...built, level: 4, streak: 0, slips: 0 }));

test('recordSolve does not mutate its input', () => {
  const before = { ...FRESH };
  recordSolve(FRESH, good);
  assert.deepEqual(FRESH, before);
});

test('recordSolve pays the ore where he is and leaves the other ores and the new fields as they were', () => {
  const onMoon = { ...built, at: 'moon' };
  for (const outcome of [good, slip]) {
    const moon = recordSolve(onMoon, outcome);
    assert.deepEqual(moon.progress.ore, { iron: 40 + moon.earned, ice: 7, methane: 3 });
    const mars = recordSolve(built, outcome);
    assert.deepEqual(mars.progress.ore, { iron: 40, ice: 7 + mars.earned, methane: 3 });
    for (const [before, { progress }] of [[onMoon, moon], [built, mars]]) {
      const { ore, level, streak, slips } = before;
      assert.deepEqual({ ...progress, ore, level, streak, slips }, before);
    }
  }
  assert.deepEqual(built.ore, { iron: 40, ice: 7, methane: 3 });
});

test('recordSolve at a place with no data yet pays iron', () => {
  for (const outcome of [good, slip]) {
    const { progress, earned } = recordSolve({ ...built, at: 'proxima-b' }, outcome);
    assert.deepEqual(progress.ore, { iron: 40 + earned, ice: 7, methane: 3 });
  }
});

test('recordSolve at Psyche pays iron and leaves ice and methane as they were', () => {
  const atPsyche = { ...built, ships: ['scout', 'hauler'], at: 'psyche', reached: ['moon', 'mars', 'psyche'] };
  for (const outcome of [good, slip]) {
    const { progress, earned } = recordSolve(atPsyche, outcome);
    assert.ok(earned > 0);
    assert.deepEqual(progress.ore, { iron: 40 + earned, ice: 7, methane: 3 });
  }
});

test('recordSolve at Europa pays ice and leaves iron and methane as they were', () => {
  const atEuropa = { ...built, ships: ['scout', 'hauler'], at: 'europa', reached: ['moon', 'mars', 'europa'] };
  for (const outcome of [good, slip]) {
    const { progress, earned } = recordSolve(atEuropa, outcome);
    assert.ok(earned > 0);
    assert.deepEqual(progress.ore, { iron: 40, ice: 7 + earned, methane: 3 });
  }
});

test('recordSolve at Titan pays methane and leaves iron and ice as they were', () => {
  const atTitan = { ...built, ships: ['scout', 'hauler', 'cruiser'], at: 'titan', reached: ['moon', 'mars', 'titan'] };
  for (const outcome of [good, slip]) {
    const { progress, earned } = recordSolve(atTitan, outcome);
    assert.ok(earned > 0);
    assert.deepEqual(progress.ore, { iron: 40, ice: 7, methane: 3 + earned });
  }
});

test('recordSolve at Pluto pays ice and leaves iron and methane as they were', () => {
  const atPluto = { ...built, ships: ['scout', 'hauler', 'cruiser'], at: 'pluto', reached: ['moon', 'mars', 'pluto'] };
  for (const outcome of [good, slip]) {
    const { progress, earned } = recordSolve(atPluto, outcome);
    assert.ok(earned > 0);
    assert.deepEqual(progress.ore, { iron: 40, ice: 7 + earned, methane: 3 });
  }
});

test('FRESH cannot be changed', () => {
  assert.throws(() => FRESH.reached.push('mars'), TypeError);
  assert.throws(() => { FRESH.ore.iron = 99; }, TypeError);
  assert.throws(() => { FRESH.level = 3; }, TypeError);
  assert.deepEqual(FRESH, {
    version: 2, ore: { iron: 0, ice: 0, methane: 0 }, level: 1, streak: 0, slips: 0,
    ships: [], at: 'moon', reached: ['moon'], bases: {}, suits: ['starter'], wearing: 'starter',
    helpers: [], lessons: [],
  });
});
