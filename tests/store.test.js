import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FRESH, setTopic } from '../src/progress.js';
import { KEY, STORY_KEY, load, loadStorySeen, save, saveStorySeen } from '../src/store.js';
import { buildModule, buyHelper, buySuit, wearSuit } from '../src/universe.js';
import { HELPERS, LESSONS } from '../src/world.js';
import { missionDone } from '../src/story.js';

function fake(text) {
  const map = new Map();
  if (text !== undefined) map.set(KEY, text);
  return { getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => void map.set(k, v) };
}

const stored = (progress) => fake(JSON.stringify(progress));
const loaded = (progress) => load(stored({ ...FRESH, ...progress }));

test('nothing saved → new, with the documented fresh game', () => {
  assert.deepEqual(load(fake()), { progress: FRESH, status: 'new' });
  assert.deepEqual(FRESH, {
    version: 2, ore: { iron: 0, ice: 0, methane: 0 }, level: 1, streak: 0, slips: 0,
    ships: [], at: 'moon', reached: ['moon'], bases: {}, suits: ['starter'], wearing: 'starter',
    helpers: [], lessons: [], sound: true, topic: '1', topicSolves: 0,
  });
});

test('a version 1 save upgrades with nothing lost, at Module 2, Topic A', () =>
  assert.deepEqual(load(fake('{"version":1,"ore":87,"level":3,"streak":2,"slips":1}')), {
    progress: {
      ...FRESH, version: 2, ore: { iron: 87, ice: 0, methane: 0 }, level: 3, streak: 2, slips: 1, topic: '2A', topicSolves: 0,
    },
    status: 'loaded',
  }));

// Nothing reads the level any more, but the save keeps it so an older build can still load the same save.
test('a version 1 save and a version 2 save keep their level as saved', () => {
  assert.equal(load(fake('{"version":1,"ore":87,"level":4,"streak":2,"slips":1}')).progress.level, 4);
  const v2 = load(stored({ ...FRESH, level: 4, topic: '2C', topicSolves: 3 }));
  assert.deepEqual([v2.status, v2.progress.level], ['loaded', 4]);
});

test('round trip of a version 2 save with every field set', () => {
  const storage = fake();
  const progress = {
    version: 2,
    ore: { iron: 87, ice: 12, methane: 5 },
    level: 3,
    streak: 2,
    slips: 1,
    ships: ['scout', 'hauler', 'cruiser'],
    at: 'mars',
    reached: ['moon', 'mars', 'psyche'],
    bases: { moon: ['pad', 'dome', 'mine'], mars: ['pad'] },
    suits: ['starter'],
    wearing: 'starter',
    helpers: [],
    lessons: ['numberline:countup', 'disks:+', 'bonds:-'],
    sound: false,
    topic: '2D',
    topicSolves: 4,
  };
  assert.equal(save(storage, progress), true);
  assert.deepEqual(load(storage), { progress, status: 'loaded' });
});

test('a base built with buildModule saves and loads unchanged', () => {
  let progress = { ...FRESH, ore: { iron: 500, ice: 0, methane: 0 } };
  for (let i = 0; i < 3; i += 1) progress = buildModule(progress, 'moon').progress;
  assert.deepEqual(progress.bases, { moon: ['pad', 'dome', 'mine'] });
  const storage = fake();
  assert.equal(save(storage, progress), true);
  assert.deepEqual(load(storage).progress.bases, progress.bases);
});

// Saves as the game wrote them before Titan paid methane load as they are, ore and all.
test('a version 2 save from before Titan loads with its ore unchanged, and one at Titan or Pluto stays there', () => {
  const cruiser = ['scout', 'hauler', 'cruiser'];
  for (const saved of [
    { ...FRESH, ore: { iron: 40, ice: 7, methane: 3 }, ships: ['scout'] },
    { ...FRESH, ore: { iron: 12, ice: 0, methane: 0 }, ships: cruiser, at: 'europa', reached: ['moon', 'europa'] },
    { ...FRESH, ore: { iron: 5, ice: 9, methane: 2 }, ships: cruiser, at: 'titan', reached: ['moon', 'titan'] },
    { ...FRESH, ore: { iron: 5, ice: 9, methane: 2 }, ships: cruiser, at: 'pluto', reached: ['moon', 'titan', 'pluto'] },
  ]) {
    const { progress, status } = load(stored(saved));
    assert.equal(status, 'loaded', saved.at);
    assert.deepEqual(progress, saved, saved.at);
  }
});

test('a save holding the Starship at Titan with the Titan and Pluto bases saves and loads unchanged', () => {
  const storage = fake();
  const progress = {
    ...FRESH,
    ore: { iron: 30, ice: 20, methane: 10 },
    ships: ['scout', 'hauler', 'cruiser', 'starship'],
    at: 'titan',
    reached: ['moon', 'titan', 'pluto'],
    bases: { titan: ['pad', 'dome', 'mine'], pluto: ['pad', 'dome', 'mine'] },
  };
  assert.equal(save(storage, progress), true);
  assert.deepEqual(load(storage), { progress, status: 'loaded' });
});

test('unknown ids are dropped and the known ones beside them kept', () => {
  for (const [field, saved, kept] of [
    ['ships', ['scout', 'warpdrive', 'cruiser'], ['scout', 'cruiser']],
    ['reached', ['moon', 'vulcan', 'mars'], ['moon', 'mars']],
    ['suits', ['starter', 'jetpack'], ['starter']],
    ['helpers', ['robot'], []],
    ['lessons', ['bonds:+', 'abacus:+', 'disks:-'], ['disks:-', 'bonds:+']],
  ]) {
    const { progress, status } = loaded({ ore: { iron: 40, ice: 3, methane: 1 }, [field]: saved });
    assert.equal(status, 'loaded', field);
    assert.deepEqual(progress[field], kept, field);
    assert.deepEqual(progress.ore, { iron: 40, ice: 3, methane: 1 }, field);
  }
});

test('an unknown bases place is dropped and known places kept', () =>
  assert.deepEqual(loaded({ bases: { vulcan: ['pad'], moon: ['pad', 'dome'] } }),
    { progress: { ...FRESH, bases: { moon: ['pad', 'dome'] } }, status: 'loaded' }));

test('an unknown bases module is dropped and known modules kept', () =>
  assert.deepEqual(loaded({ bases: { moon: ['pad', 'laser'], mars: ['laser'], europa: 'pad' } }),
    { progress: { ...FRESH, bases: { moon: ['pad'] } }, status: 'loaded' }));

test('a repeated id is kept once', () =>
  assert.deepEqual(loaded({ ships: ['scout', 'scout', 'hauler', 'scout'], bases: { moon: ['pad', 'pad'] } }),
    { progress: { ...FRESH, ships: ['scout', 'hauler'], bases: { moon: ['pad'] } }, status: 'loaded' }));

test('an unknown place to be at falls back to the moon', () =>
  assert.deepEqual(loaded({ at: 'vulcan', reached: ['moon', 'mars'] }),
    { progress: { ...FRESH, at: 'moon', reached: ['moon', 'mars'] }, status: 'loaded' }));

test('places reached always include the moon and where he is', () => {
  assert.deepEqual(loaded({ at: 'mars', reached: ['mars'] }).progress.reached, ['moon', 'mars']);
  assert.deepEqual(loaded({ at: 'europa', reached: ['moon', 'titan'] }).progress.reached,
    ['moon', 'europa', 'titan']);
});

test('suits owned always include the free suit', () =>
  assert.deepEqual(loaded({ suits: [] }), { progress: FRESH, status: 'loaded' }));

test('a save holding a bought suit keeps it owned and worn', () =>
  assert.deepEqual(loaded({ suits: ['starter', 'comet'], wearing: 'comet' }),
    { progress: { ...FRESH, suits: ['starter', 'comet'], wearing: 'comet' }, status: 'loaded' }));

test('a suit bought with buySuit and worn with wearSuit saves and loads unchanged', () => {
  const bought = buySuit({ ...FRESH, ore: { iron: 300, ice: 60, methane: 0 } }, 'comet').progress;
  const progress = wearSuit(buySuit(bought, 'rocket').progress, 'comet').progress;
  assert.deepEqual([progress.suits, progress.wearing], [['starter', 'rocket', 'comet'], 'comet']);
  const storage = fake();
  assert.equal(save(storage, progress), true);
  assert.deepEqual(load(storage), { progress, status: 'loaded' });
});

test('a save holding every helper in reverse order loads them all in order', () => {
  const { progress, status } = loaded({ helpers: [...HELPERS].reverse() });
  assert.equal(status, 'loaded');
  assert.deepEqual(progress.helpers, [...HELPERS]);
});

test('a save holding an unknown helper beside a real one keeps only the real one', () =>
  assert.deepEqual(loaded({ helpers: ['robot', HELPERS[0]] }).progress.helpers, [HELPERS[0]]));

test('helpers bought with buyHelper save and load unchanged', () => {
  let progress = { ...FRESH, ore: { iron: 5000, ice: 5000, methane: 0 } };
  for (const id of [...HELPERS].reverse()) progress = buyHelper(progress, id).progress;
  assert.deepEqual(progress.helpers, [...HELPERS]);
  const storage = fake();
  assert.equal(save(storage, progress), true);
  assert.deepEqual(load(storage), { progress, status: 'loaded' });
});

test('a suit worn that is unknown or not owned falls back to the free suit', () => {
  for (const wearing of ['jetpack', 7, null]) {
    assert.deepEqual(loaded({ wearing }), { progress: FRESH, status: 'loaded' }, String(wearing));
  }
});

test('a missing or wrong-typed new field takes its fresh value and keeps the ore', () => {
  const ore = { iron: 55, ice: 2, methane: 9 };
  for (const [field, value] of [
    ['ships', 'scout'], ['at', 4], ['reached', 'moon'], ['bases', []], ['bases', null], ['bases', 'moon'],
    ['suits', {}], ['wearing', ['starter']], ['helpers', 3], ['lessons', undefined],
  ]) {
    const saved = { ...FRESH, ore, ships: ['scout'], lessons: ['bonds:+'], [field]: value };
    if (value === undefined) delete saved[field];
    const { progress, status } = load(stored(saved));
    assert.equal(status, 'loaded', `${field}: ${JSON.stringify(value)}`);
    assert.deepEqual(progress[field], FRESH[field], `${field}: ${JSON.stringify(value)}`);
    assert.deepEqual(progress.ore, ore, `${field}: ${JSON.stringify(value)}`);
  }
});

test('a version 1 save and a version 2 save from before the sound setting load with sound on and keep their ore', () => {
  const v1 = load(fake('{"version":1,"ore":87,"level":3,"streak":2,"slips":1}')).progress;
  assert.deepEqual([v1.sound, v1.ore], [true, { iron: 87, ice: 0, methane: 0 }]);
  const { sound: _, ...before } = { ...FRESH, ore: { iron: 40, ice: 7, methane: 3 } };
  const v2 = load(stored(before));
  assert.equal(v2.status, 'loaded');
  assert.deepEqual([v2.progress.sound, v2.progress.ore], [true, { iron: 40, ice: 7, methane: 3 }]);
});

test('only a saved false turns sound off; any other saved value loads as on', () => {
  for (const value of ['off', 0, null, 'false', true]) {
    const { progress, status } = loaded({ ore: { iron: 9, ice: 1, methane: 0 }, sound: value });
    assert.equal(status, 'loaded', JSON.stringify(value));
    assert.equal(progress.sound, true, JSON.stringify(value));
    assert.deepEqual(progress.ore, { iron: 9, ice: 1, methane: 0 }, JSON.stringify(value));
  }
  assert.equal(loaded({ sound: false }).progress.sound, false);
});

// Every save made before topics: the design's "Old saves" rows, each with nothing but its topic and count added.
const { topic: _topic, topicSolves: _solves, ...BEFORE_TOPICS } = FRESH;
const CRUISER = ['scout', 'hauler', 'cruiser'];
const OLD_SAVES = [
  ['at the Moon part-way through the old tutorial', {
    ...BEFORE_TOPICS, ore: { iron: 64, ice: 0, methane: 0 }, level: 2, streak: 1, lessons: ['numberline:+', 'disks:+', 'bonds:-'],
  }],
  ['that finished the old tutorial at the Moon', {
    ...BEFORE_TOPICS, ore: { iron: 230, ice: 0, methane: 0 }, level: 3, slips: 1, lessons: [...LESSONS], sound: false,
    bases: { moon: ['pad', 'dome'] }, suits: ['starter', 'rocket'], wearing: 'rocket', helpers: ['zib'],
  }],
  ['that has reached Mars', {
    ...BEFORE_TOPICS, ore: { iron: 12, ice: 40, methane: 0 }, level: 4, ships: ['scout'], at: 'mars',
    reached: ['moon', 'mars'], bases: { moon: ['pad', 'dome', 'mine'] }, lessons: [...LESSONS],
  }],
  ['that has reached Psyche', {
    ...BEFORE_TOPICS, ore: { iron: 90, ice: 3, methane: 0 }, level: 5, streak: 4, ships: ['scout', 'hauler'], at: 'psyche',
    reached: ['moon', 'mars', 'psyche'], lessons: [...LESSONS], helpers: ['zib', 'puff'],
  }],
  ['that has reached a place beyond Psyche', {
    ...BEFORE_TOPICS, ore: { iron: 5, ice: 9, methane: 2 }, ships: CRUISER, at: 'titan',
    reached: ['moon', 'mars', 'psyche', 'europa', 'titan'], lessons: [...LESSONS],
  }],
];

for (const [name, saved] of OLD_SAVES) {
  test(`an old version 2 save ${name} lands at Module 2, Topic A, count 0, with everything else as saved`, () =>
    assert.deepEqual(load(stored(saved)), { progress: { ...saved, topic: '2A', topicSolves: 0 }, status: 'loaded' }));
}

test('a damaged or unknown topic lands at Module 2, Topic A, count 0, with everything else unchanged', () => {
  const saved = { ...FRESH, ore: { iron: 33, ice: 4, methane: 0 }, level: 2, at: 'mars', reached: ['moon', 'mars'] };
  for (const topic of ['3A', 5, 1, '', {}, [], true, '2a']) {
    assert.deepEqual(load(stored({ ...saved, topic, topicSolves: 4 })),
      { progress: { ...saved, topic: '2A', topicSolves: 0 }, status: 'loaded' }, JSON.stringify(topic));
  }
});

test('a valid topic with a damaged count keeps the topic, with a count of 0', () => {
  for (const topicSolves of [-1, 2.5, '3', 10, 11, null, undefined]) {
    const saved = { ...FRESH, ore: { iron: 8, ice: 0, methane: 0 }, topic: '2B', topicSolves };
    if (topicSolves === undefined) delete saved.topicSolves;
    assert.deepEqual(load(stored(saved)), { progress: { ...saved, topicSolves: 0 }, status: 'loaded' },
      JSON.stringify(topicSolves));
  }
});

test('a save that has finished every topic round-trips, and a stray count on it loads as 0', () => {
  const finished = { ...FRESH, ships: CRUISER, at: 'europa', reached: ['moon', 'mars', 'psyche', 'europa'], topic: null };
  assert.deepEqual(load(stored(finished)), { progress: finished, status: 'loaded' });
  assert.deepEqual(load(stored({ ...finished, topicSolves: 3 })), { progress: finished, status: 'loaded' });
});

test('a save at Module 2, Topic C with 7 counted round-trips unchanged', () => {
  const storage = fake();
  const progress = { ...FRESH, at: 'mars', reached: ['moon', 'mars'], topic: '2C', topicSolves: 7 };
  assert.equal(save(storage, progress), true);
  assert.deepEqual(load(storage), { progress, status: 'loaded' });
});

test('a save set back or on by a grown-up\'s topic pick saves and loads unchanged', () => {
  const finished = { ...FRESH, ships: CRUISER, at: 'europa', reached: ['moon', 'mars', 'psyche', 'europa'], topic: null };
  const counting = { ...FRESH, ships: CRUISER, at: 'psyche', reached: ['moon', 'mars', 'psyche'], topic: '4C', topicSolves: 6 };
  for (const from of [finished, counting]) {
    for (const topic of ['1', '2C', '4E']) {
      const storage = fake();
      const progress = setTopic(from, topic);
      assert.equal(save(storage, progress), true);
      assert.deepEqual(load(storage), { progress, status: 'loaded' }, `${from.topic} to ${topic}`);
    }
  }
});

test('unknown top-level fields are not copied', () =>
  assert.deepEqual(loaded({ cheats: true }), { progress: FRESH, status: 'loaded' }));

test('wrong shape → recovered', () => {
  for (const bad of [
    'null',
    '[]',
    '7',
    '{}',
    '{"ore":5,"level":1,"streak":0,"slips":0}',
    '{"version":0,"ore":5,"level":1,"streak":0,"slips":0}',
    '{"version":3,"ore":5,"level":1,"streak":0,"slips":0}',
    '{"version":"1","ore":5,"level":1,"streak":0,"slips":0}',
    '{"version":1,"ore":-5,"level":1,"streak":0,"slips":0}',
    '{"version":1,"ore":1,"level":9,"streak":0,"slips":0}',
    '{"version":1,"ore":1.5,"level":1,"streak":0,"slips":0}',
    '{"version":1,"ore":"7","level":1,"streak":0,"slips":0}',
    '{"version":1,"ore":{"iron":5,"ice":0,"methane":0},"level":1,"streak":0,"slips":0}',
    '{"version":2,"ore":5,"level":1,"streak":0,"slips":0}',
    '{"version":2,"ore":{"iron":5,"ice":-1,"methane":0},"level":1,"streak":0,"slips":0}',
    '{"version":2,"ore":{"iron":5,"ice":0},"level":1,"streak":0,"slips":0}',
    '{"version":2,"ore":{"iron":5,"ice":0,"methane":0.5},"level":1,"streak":0,"slips":0}',
    '{"version":2,"ore":{"iron":5,"ice":0,"methane":0},"level":9,"streak":0,"slips":0}',
    '{"version":2,"ore":{"iron":5,"ice":0,"methane":0},"level":1,"streak":-1,"slips":0}',
    '{"version":2,"ore":{"iron":5,"ice":0,"methane":0},"level":1,"streak":0}',
  ]) assert.deepEqual(load(fake(bad)), { progress: FRESH, status: 'recovered' }, bad);
});

test('garbage text → recovered', () =>
  assert.deepEqual(load(fake('{nope')), { progress: FRESH, status: 'recovered' }));

test('storage that throws on write → save returns false', () => {
  const storage = { getItem: () => null, setItem: () => { throw new Error('quota'); } };
  assert.equal(save(storage, FRESH), false);
});

test('storage that throws on read → recovered', () => {
  const storage = { getItem: () => { throw new Error('denied'); }, setItem: () => {} };
  assert.deepEqual(load(storage), { progress: FRESH, status: 'recovered' });
});

test('load never writes', () => {
  const storage = { getItem: () => '{"version":1,"ore":87,"level":3,"streak":2,"slips":1}',
    setItem: () => { throw new Error('load wrote'); } };
  assert.equal(load(storage).status, 'loaded');
});

test('the story is not seen in empty storage and is seen once marked', () => {
  const storage = fake();
  assert.equal(loadStorySeen(storage), false);
  assert.equal(saveStorySeen(storage), true);
  assert.equal(loadStorySeen(storage), true);
});

test('storage that throws, or none at all, never counts the story seen or marks it', () => {
  const throwing = { getItem: () => { throw new Error('denied'); }, setItem: () => { throw new Error('quota'); } };
  assert.equal(loadStorySeen(throwing), false);
  assert.equal(saveStorySeen(throwing), false);
  assert.equal(loadStorySeen(null), false);
  assert.equal(saveStorySeen(null), false);
});

test('the story record has its own key beside the save', () => assert.notEqual(STORY_KEY, KEY));

test('marking the story seen leaves a version 1 and a full version 2 save exactly as they were', () => {
  const full = JSON.stringify({
    version: 2, ore: { iron: 87, ice: 12, methane: 5 }, level: 3, streak: 2, slips: 1,
    ships: ['scout', 'hauler'], at: 'mars', reached: ['moon', 'mars'], bases: { moon: ['pad', 'dome'] },
    suits: ['starter', 'rocket'], wearing: 'rocket', helpers: ['zib'], lessons: ['disks:+'],
  });
  for (const text of ['{"version":1,"ore":87,"level":3,"streak":2,"slips":1}', full]) {
    const storage = fake(text);
    const before = load(storage);
    assert.equal(before.status, 'loaded');
    assert.equal(saveStorySeen(storage), true);
    assert.equal(storage.getItem(KEY), text);
    assert.deepEqual(load(storage), before);
  }
});

test('saving progress after marking the story keeps it seen', () => {
  const storage = fake();
  saveStorySeen(storage);
  assert.equal(save(storage, FRESH), true);
  assert.equal(loadStorySeen(storage), true);
});

test('save never writes the story record', () => {
  const keys = [];
  const storage = { getItem: () => null, setItem: (k) => void keys.push(k) };
  assert.equal(save(storage, FRESH), true);
  assert.deepEqual(keys, [KEY]);
});

// The ending stores no record of its own: reaching the last place is the record, so a save that got there before the
// ending existed loads as done and gets the replay and the done lines.
test('a version 2 save that reached the last place loads as a finished mission, with nothing stored for it', () => {
  const text = JSON.stringify({
    version: 2, ore: { iron: 0, ice: 0, methane: 0 }, level: 1, streak: 0, slips: 0,
    ships: ['scout', 'hauler', 'cruiser', 'starship', 'megaship'], at: 'andromeda',
    reached: ['moon', 'mars', 'psyche', 'europa', 'titan', 'pluto', 'proxima-b', 'trappist-1e', 'andromeda'], bases: {},
    suits: ['starter'], wearing: 'starter', helpers: [], lessons: [],
  });
  const storage = fake(text);
  const { progress, status } = load(storage);
  assert.equal(status, 'loaded');
  assert.equal(missionDone(progress), true);
  assert.equal(storage.getItem(KEY), text);
});

test('a version 2 save short of the last place loads as a mission still going', () =>
  assert.equal(missionDone(loaded({ ships: ['scout'], at: 'mars', reached: ['moon', 'mars'] }).progress), false));
