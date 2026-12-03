import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  FRESH, MINE_BONUS, SMALLEST_SOLVE, TOPIC_SOLVES, TRICKLE_EVERY_MS, TRICKLE_LIMIT, helperBonus, mineBonus, payTrickle,
  recordSolve, setSound, setTopic,
} from '../src/progress.js';
import { HELPERS, HELPER_DATA, PLACE_DATA, TOPICS } from '../src/world.js';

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

// Levels are retired: the save keeps the number it had, and no run of solves or slips moves it.
test('runs of first tries and of slips leave the saved level as it was, and still count the streak and slips', () => {
  for (const level of [1, 3, 5]) {
    const start = { ...FRESH, level };
    for (const n of [3, 4, 6, 7]) {
      const run = repeat(start, n, good);
      assert.deepEqual([run.level, run.streak, run.slips], [level, n, 0], `${n} first tries from level ${level}`);
    }
    assert.deepEqual([repeat(start, 1, slip).level, repeat(start, 1, slip).slips], [level, 1], `a slip from level ${level}`);
    for (const n of [2, 3, 4]) {
      const run = repeat({ ...start, streak: 4 }, n, slip);
      assert.deepEqual([run.level, run.streak, run.slips], [level, 0, n % 2], `${n} slips from level ${level}`);
    }
  }
});

const counted = (topic) => ({ firstTry: true, topic });
const topicOf = ({ topic, topicSolves }) => ({ topic, topicSolves });

test('a topic is finished by 10 first-try solves of its problems: 9 keep it, the 10th moves to the next at 0', () => {
  assert.equal(TOPIC_SOLVES, 10);
  assert.deepEqual(topicOf(repeat(FRESH, 9, counted('1'))), { topic: '1', topicSolves: 9 });
  assert.deepEqual(topicOf(repeat(FRESH, 10, counted('1'))), { topic: '2A', topicSolves: 0 });
  assert.deepEqual(topicOf(repeat({ ...FRESH, topic: '2C', topicSolves: 3 }, 7, counted('2C'))), { topic: '2D', topicSolves: 0 });
  assert.deepEqual(topicOf(repeat({ ...FRESH, topic: '2D' }, 10, counted('2D'))), { topic: '4A', topicSolves: 0 });
});

test('slips between counted solves neither add to the count nor take from it', () => {
  let p = FRESH;
  for (let i = 0; i < 9; i++) {
    p = recordSolve(p, counted('1')).progress;
    p = repeat(p, 2, { firstTry: false, topic: '1' });
  }
  assert.deepEqual(topicOf(p), { topic: '1', topicSolves: 9 });
  assert.deepEqual(topicOf(recordSolve(p, counted('1')).progress), { topic: '2A', topicSolves: 0 });
});

test('a first-try solve with no topic, or a topic other than the current one, changes neither field', () => {
  const p = { ...FRESH, topic: '2B', topicSolves: 9 };
  for (const outcome of [good, counted(null), counted('2A'), counted('2C'), counted('1')]) {
    assert.deepEqual(topicOf(recordSolve(p, outcome).progress), { topic: '2B', topicSolves: 9 }, JSON.stringify(outcome));
  }
});

test('the 10th solve on 4E finishes every topic, and solves after that change nothing', () => {
  const done = recordSolve({ ...FRESH, topic: '4E', topicSolves: 9 }, counted('4E')).progress;
  assert.deepEqual(topicOf(done), { topic: null, topicSolves: 0 });
  assert.deepEqual(topicOf(repeat(done, 12, counted(null))), { topic: null, topicSolves: 0 });
  assert.deepEqual(topicOf(repeat(done, 12, counted('4E'))), { topic: null, topicSolves: 0 });
});

test('ore, streak, slips and level come out the same whatever topic is passed', () => {
  const start = { ...built, topic: '2A', topicSolves: 5, level: 3 };
  const outcomes = [good, slip, good, good, good, slip, slip, good, good, good, good, good, slip];
  for (const topic of [null, '2A', '2B']) {
    let p = start;
    let q = start;
    for (const outcome of outcomes) {
      const r = recordSolve(p, { ...outcome, topic });
      const s = recordSolve(q, outcome);
      assert.deepEqual([r.earned, r.fromMine, r.fromHelpers], [s.earned, s.fromMine, s.fromHelpers], String(topic));
      p = r.progress;
      q = s.progress;
      assert.deepEqual([p.ore, p.streak, p.slips, p.level], [q.ore, q.streak, q.slips, q.level], String(topic));
    }
  }
});

test('setSound changes only the sound setting and leaves FRESH as it was', () => {
  const { sound, ...rest } = setSound(FRESH, false);
  assert.equal(sound, false);
  const { sound: _, ...fresh } = FRESH;
  assert.deepEqual(rest, fresh);
  assert.equal(FRESH.sound, true);
});

// Every field away from its fresh value, so a pick that touched any of them would show.
const farAlong = {
  ...FRESH,
  ore: { iron: 87, ice: 12, methane: 5 },
  level: 3,
  streak: 4,
  slips: 1,
  ships: ['scout', 'hauler'],
  at: 'psyche',
  reached: ['moon', 'mars', 'psyche'],
  bases: { moon: ['pad', 'dome'], mars: ['pad'] },
  suits: ['starter', 'rocket'],
  wearing: 'rocket',
  helpers: ['zib'],
  lessons: ['disks:+', 'bonds:-'],
  sound: false,
  topic: '4B',
  topicSolves: 7,
};

test('setTopic makes every topic current at a count of 0 and leaves every other field as it was', () => {
  const { topic: _, topicSolves: __, ...rest } = farAlong;
  for (const topic of TOPICS) {
    const { topic: set, topicSolves, ...others } = setTopic(farAlong, topic);
    assert.deepEqual([set, topicSolves], [topic, 0], topic);
    assert.deepEqual(others, rest, topic);
  }
  assert.equal(farAlong.topic, '4B');
  assert.equal(farAlong.topicSolves, 7);
});

test('setTopic works from every topic finished, back to an earlier topic, and on the same topic, whose count resets', () => {
  assert.deepEqual(setTopic({ ...farAlong, topic: null, topicSolves: 0 }, '2C'), { ...farAlong, topic: '2C', topicSolves: 0 });
  assert.deepEqual(setTopic(farAlong, '1'), { ...farAlong, topic: '1', topicSolves: 0 });
  assert.deepEqual(setTopic(farAlong, '4B'), { ...farAlong, topic: '4B', topicSolves: 0 });
});

test('setTopic refuses anything that is not a topic, naming it and the topics', () => {
  for (const topic of [null, '3A', '2a', 1, '', undefined]) {
    assert.throws(() => setTopic(FRESH, topic), (e) => e instanceof RangeError
      && e.message.includes(`Unknown topic ${topic}`) && e.message.includes(TOPICS.join(', ')), String(topic));
  }
});

test('setTopic leaves FRESH as it was', () => {
  const before = structuredClone(FRESH);
  for (const topic of TOPICS) setTopic(FRESH, topic);
  assert.deepEqual(FRESH, before);
});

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
    const { progress, earned } = recordSolve({ ...built, at: 'vulcan' }, outcome);
    assert.deepEqual(progress.ore, { iron: 40 + earned, ice: 7, methane: 3 });
  }
});

test('recordSolve at Proxima Centauri b pays ice and leaves iron and methane as they were', () => {
  const atProxima = {
    ...built, ships: ['scout', 'hauler', 'cruiser', 'starship'], at: 'proxima-b', reached: ['moon', 'mars', 'proxima-b'],
  };
  for (const outcome of [good, slip]) {
    const { progress, earned } = recordSolve(atProxima, outcome);
    assert.ok(earned > 0);
    assert.deepEqual(progress.ore, { iron: 40, ice: 7 + earned, methane: 3 });
  }
});

test('recordSolve at the Andromeda planet pays its ore and leaves the other two as they were', () => {
  const atAndromeda = {
    ...built,
    ships: ['scout', 'hauler', 'cruiser', 'starship', 'megaship'],
    at: 'andromeda',
    reached: ['moon', 'mars', 'andromeda'],
  };
  const { ore } = PLACE_DATA.andromeda;
  for (const outcome of [good, slip]) {
    const { progress, earned } = recordSolve(atAndromeda, outcome);
    assert.ok(earned > 0);
    assert.deepEqual(progress.ore, { ...built.ore, [ore]: built.ore[ore] + earned });
  }
});

test("recordSolve at TRAPPIST-1e pays TRAPPIST-1e's ore and leaves the other two as they were", () => {
  const atTrappist = {
    ...built, ships: ['scout', 'hauler', 'cruiser', 'starship'], at: 'trappist-1e', reached: ['moon', 'mars', 'trappist-1e'],
  };
  const { ore } = PLACE_DATA['trappist-1e'];
  for (const outcome of [good, slip]) {
    const { progress, earned } = recordSolve(atTrappist, outcome);
    assert.ok(earned > 0);
    assert.deepEqual(progress.ore, { ...built.ore, [ore]: built.ore[ore] + earned });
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

const trickleOf = (helpers) => helpers.reduce((sum, id) => sum + HELPER_DATA[id].trickle, 0);
const everyHelper = owning(FRESH, [...HELPERS]);

test('each trickle helper pays its trickle, and all of them together pay their sum', () => {
  for (const helpers of [...trickleHelpers.map((id) => [id]), trickleHelpers]) {
    const r = payTrickle(owning(FRESH, helpers), 5);
    const paid = trickleOf(helpers);
    assert.ok(paid > 0, helpers.join());
    assert.deepEqual(r.progress.ore, { iron: paid, ice: 0, methane: 0 }, helpers.join());
    assert.equal(r.sitting, 5 + paid, helpers.join());
  }
});

test('no helper, only bonus helpers or an unknown id pay no trickle', () => {
  for (const helpers of [[], bonusHelpers, ['robot']]) {
    const before = owning(FRESH, helpers);
    const r = payTrickle(before, 7);
    assert.equal(r.progress, before, helpers.join());
    assert.equal(r.sitting, 7, helpers.join());
  }
});

test('a repeated trickle helper pays once', () => {
  for (const id of trickleHelpers) {
    assert.equal(payTrickle(owning(FRESH, [id, id, 'robot']), 0).sitting, HELPER_DATA[id].trickle, id);
  }
});

test('the trickle pays the ore where he is and leaves the other ores as they were', () => {
  const paid = trickleOf(trickleHelpers);
  const atTitan = { ...built, ships: ['scout', 'hauler', 'cruiser'], at: 'titan', reached: ['moon', 'mars', 'titan'] };
  for (const [start, ore] of [
    [{ ...built, at: 'moon' }, { iron: 40 + paid, ice: 7, methane: 3 }],
    [built, { iron: 40, ice: 7 + paid, methane: 3 }],
    [atTitan, { iron: 40, ice: 7, methane: 3 + paid }],
  ]) {
    assert.deepEqual(payTrickle(owning(start, trickleHelpers), 0).progress.ore, ore, start.at);
  }
});

test('the trickle changes only the ore and does not mutate its input', () => {
  const before = owning({ ...built, level: 3, streak: 2, slips: 1 }, [...HELPERS]);
  const copy = structuredClone(before);
  const { progress } = payTrickle(before, 0);
  assert.deepEqual(progress, { ...copy, ore: progress.ore });
  assert.notDeepEqual(progress.ore, copy.ore);
  assert.deepEqual(before, copy);
});

test('near the limit the trickle pays only what is left', () => {
  const r = payTrickle(everyHelper, TRICKLE_LIMIT - 1);
  assert.equal(r.sitting, TRICKLE_LIMIT);
  assert.deepEqual(r.progress.ore, { iron: 1, ice: 0, methane: 0 });
});

test('the trickle stops at three smallest solves a sitting, even with every helper', () => {
  assert.equal(SMALLEST_SOLVE, recordSolve(FRESH, slip).earned);
  assert.equal(TRICKLE_LIMIT, 3 * SMALLEST_SOLVE);
  let state = { progress: everyHelper, sitting: 0 };
  for (let i = 0; i < TRICKLE_LIMIT && state.sitting < TRICKLE_LIMIT; i++) {
    state = payTrickle(state.progress, state.sitting);
    assert.ok(state.sitting <= TRICKLE_LIMIT, String(state.sitting));
  }
  assert.equal(state.sitting, TRICKLE_LIMIT);
  assert.equal(state.progress.ore.iron, TRICKLE_LIMIT);
  const after = payTrickle(state.progress, state.sitting);
  assert.equal(after.progress, state.progress);
  assert.equal(after.sitting, TRICKLE_LIMIT);
});

test('with every helper the trickle takes at least 20 minutes to reach the limit', () => {
  let state = { progress: everyHelper, sitting: 0 };
  let payments = 0;
  while (state.sitting < TRICKLE_LIMIT && payments < TRICKLE_LIMIT) {
    state = payTrickle(state.progress, state.sitting);
    payments++;
  }
  assert.equal(state.sitting, TRICKLE_LIMIT);
  assert.ok(payments * TRICKLE_EVERY_MS >= 20 * 60 * 1000, String(payments));
});

test('FRESH cannot be changed', () => {
  assert.throws(() => FRESH.reached.push('mars'), TypeError);
  assert.throws(() => { FRESH.ore.iron = 99; }, TypeError);
  assert.throws(() => { FRESH.level = 3; }, TypeError);
  assert.deepEqual(FRESH, {
    version: 2, ore: { iron: 0, ice: 0, methane: 0 }, level: 1, streak: 0, slips: 0,
    ships: [], at: 'moon', reached: ['moon'], bases: {}, suits: ['starter'], wearing: 'starter',
    helpers: [], lessons: [], sound: true, topic: '1', topicSolves: 0,
  });
});
