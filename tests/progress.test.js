import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FRESH, MINE_BONUS, helperBonus, mineBonus, recordSolve, setLevel } from '../src/progress.js';
import { HELPERS, HELPER_DATA } from '../src/world.js';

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
    { progress: { ...FRESH, ore: { iron: 12, ice: 0, methane: 0 }, streak: 1 }, earned: 12, fromMine: 0, fromHelpers: 0 }));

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
    { progress: { ...FRESH, ore: { iron: 10, ice: 0, methane: 0 }, level: 3, slips: 1 }, earned: 10, fromMine: 0, fromHelpers: 0 });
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

const marsWithMine = { ...FRESH, at: 'mars', reached: ['moon', 'mars'], ships: ['scout'], bases: { mars: ['pad', 'dome', 'mine'] } };
const marsWithout = { ...marsWithMine, bases: {} };

test('MINE_BONUS is a whole number under half the smallest solve pay', () => {
  assert.ok(Number.isInteger(MINE_BONUS) && MINE_BONUS > 0);
  assert.ok(2 * MINE_BONUS < 10);
});

test('mineBonus pays only for a mine where he is', () => {
  assert.equal(mineBonus(marsWithMine), MINE_BONUS);
  assert.equal(mineBonus(FRESH), 0);
  assert.equal(mineBonus(marsWithout), 0);
  assert.equal(mineBonus({ ...marsWithMine, bases: { mars: ['pad', 'dome'] } }), 0);
  assert.equal(mineBonus({ ...marsWithMine, at: 'moon' }), 0);
});

test('mineBonus does not mutate its input', () => {
  const before = structuredClone(marsWithMine);
  mineBonus(marsWithMine);
  assert.deepEqual(marsWithMine, before);
});

test('a first-try solve at a mine pays the bonus in the ore where he is', () => {
  const r = recordSolve(marsWithMine, good);
  assert.equal(r.earned, 12 + MINE_BONUS);
  assert.equal(r.earned, recordSolve(marsWithout, good).earned + MINE_BONUS);
  assert.equal(r.fromMine, MINE_BONUS);
  assert.deepEqual(r.progress.ore, { iron: 0, ice: r.earned, methane: 0 });
});

test('a slip at a mine pays the bonus in the ore where he is', () => {
  const r = recordSolve(marsWithMine, slip);
  assert.equal(r.earned, 10 + MINE_BONUS);
  assert.equal(r.earned, recordSolve(marsWithout, slip).earned + MINE_BONUS);
  assert.equal(r.fromMine, MINE_BONUS);
  assert.deepEqual(r.progress.ore, { iron: 0, ice: r.earned, methane: 0 });
});

test('a mine at the Moon pays the bonus in iron', () => {
  const r = recordSolve({ ...FRESH, bases: { moon: ['pad', 'dome', 'mine'] } }, good);
  assert.equal(r.fromMine, MINE_BONUS);
  assert.deepEqual(r.progress.ore, { iron: 12 + MINE_BONUS, ice: 0, methane: 0 });
});

test('a mine only at another place pays nothing extra', () => {
  const elsewhere = { ...marsWithMine, at: 'moon' };
  for (const outcome of [good, slip]) {
    const r = recordSolve(elsewhere, outcome);
    const none = recordSolve({ ...elsewhere, bases: {} }, outcome);
    assert.equal(r.fromMine, 0);
    assert.equal(r.earned, none.earned);
    assert.deepEqual(r.progress, { ...none.progress, bases: elsewhere.bases });
  }
});

test('a mine leaves level, streak and slips as they would be without one', () => {
  for (const start of [{}, { streak: 2 }, { level: 3, slips: 1 }]) {
    for (const outcome of [good, slip]) {
      const { level, streak, slips } = recordSolve({ ...marsWithMine, ...start }, outcome).progress;
      const without = recordSolve({ ...marsWithout, ...start }, outcome).progress;
      assert.deepEqual({ level, streak, slips }, { level: without.level, streak: without.streak, slips: without.slips });
    }
  }
});

const bonusHelpers = HELPERS.filter((id) => Object.hasOwn(HELPER_DATA[id], 'bonus'));
const trickleHelpers = HELPERS.filter((id) => Object.hasOwn(HELPER_DATA[id], 'trickle'));
const owning = (progress, helpers) => ({ ...progress, helpers });

test('all helpers together add at most 4 to a solve, under half the 10 the smallest solve pays', () => {
  const sum = Object.values(HELPER_DATA).reduce((total, helper) => total + (helper.bonus ?? 0), 0);
  assert.ok(sum > 0 && sum <= 4, String(sum));
  assert.ok(2 * sum < 10);
  assert.equal(helperBonus({ ...FRESH, helpers: [...HELPERS] }), sum);
});

test('helperBonus counts each owned bonus helper once and nothing else', () => {
  assert.equal(helperBonus(FRESH), 0);
  assert.equal(helperBonus(owning(FRESH, trickleHelpers)), 0);
  assert.equal(helperBonus(owning(FRESH, ['robot'])), 0);
  for (const id of bonusHelpers) {
    assert.equal(helperBonus(owning(FRESH, [id])), HELPER_DATA[id].bonus, id);
    assert.equal(helperBonus(owning(FRESH, [id, id, 'robot'])), HELPER_DATA[id].bonus, id);
  }
});

test('a solve with no helpers pays what it paid before and nothing from helpers', () => {
  assert.equal(recordSolve(FRESH, good).earned, 12);
  assert.equal(recordSolve(FRESH, good).fromHelpers, 0);
  assert.equal(recordSolve(FRESH, slip).earned, 10);
  assert.equal(recordSolve(FRESH, slip).fromHelpers, 0);
});

test('a bonus helper adds its bonus to a first try and a slip, paid in the ore where he is', () => {
  for (const id of bonusHelpers) {
    const { bonus } = HELPER_DATA[id];
    for (const [start, kind] of [[FRESH, 'iron'], [marsWithout, 'ice']]) {
      for (const outcome of [good, slip]) {
        const before = owning(start, [id]);
        const copy = structuredClone(before);
        const r = recordSolve(before, outcome);
        const none = recordSolve(start, outcome);
        assert.equal(r.fromHelpers, bonus, id);
        assert.equal(r.earned, none.earned + bonus, id);
        assert.equal(r.progress.ore[kind], start.ore[kind] + r.earned, id);
        assert.deepEqual(r.progress, { ...none.progress, ore: r.progress.ore, helpers: [id] }, id);
        assert.deepEqual(before, copy, id);
      }
    }
  }
});

test('at a mine, a solve pays its streak pay, the mine bonus and the helper bonus', () => {
  const helpers = [...HELPERS];
  for (const outcome of [good, slip]) {
    const r = recordSolve(owning(marsWithMine, helpers), outcome);
    const plain = recordSolve(marsWithout, outcome);
    assert.equal(r.fromMine, MINE_BONUS);
    assert.equal(r.fromHelpers, helperBonus(owning(FRESH, helpers)));
    assert.equal(r.earned, plain.earned + MINE_BONUS + r.fromHelpers);
    assert.deepEqual(r.progress.ore, { iron: 0, ice: r.earned, methane: 0 });
  }
});

test('trickle helpers and unknown ids add nothing to a solve', () => {
  for (const helpers of [trickleHelpers, ['robot']]) {
    for (const outcome of [good, slip]) {
      const r = recordSolve(owning(FRESH, helpers), outcome);
      assert.equal(r.fromHelpers, 0, helpers.join());
      assert.equal(r.earned, recordSolve(FRESH, outcome).earned, helpers.join());
    }
  }
});

test('helpers leave level, streak and slips as they would be without them', () => {
  for (const start of [{}, { streak: 2 }, { level: 3, slips: 1 }]) {
    for (const outcome of [good, slip]) {
      const { level, streak, slips } = recordSolve({ ...FRESH, ...start, helpers: [...HELPERS] }, outcome).progress;
      const without = recordSolve({ ...FRESH, ...start }, outcome).progress;
      assert.deepEqual({ level, streak, slips }, { level: without.level, streak: without.streak, slips: without.slips });
    }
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
