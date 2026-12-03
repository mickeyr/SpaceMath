import { test } from 'node:test';
import assert from 'node:assert/strict';
import { METHOD_LABELS, cantShow, dealProblem, pickMethod, practiceProblem } from '../src/mine.js';
import { fits, newBond } from '../src/bonds.js';
import { countRegroups } from '../src/problems.js';
import { say } from '../src/messages.js';
import { FRESH, recordSolve, setTopic } from '../src/progress.js';
import { topicLabel, topicProblem } from '../src/topics.js';
import { PLACES, TOPICS } from '../src/world.js';
import { PREVIEW_FITS } from './previews.js';
import { seeded } from './rng.js';
import { RULES } from './topic-rules.js';

const METHODS = ['numberline', 'disks', 'breakapart', 'bonds'];
const ON_MARS = Object.freeze({ ...FRESH, at: 'mars', reached: Object.freeze(['moon', 'mars']) });
const BACK_ON_MOON = Object.freeze({ ...ON_MARS, at: 'moon' });
const NOT_YET = "Break apart can't split this one yet. Try another way.";

function problems(topic, op, count = 300) {
  const rng = seeded(TOPICS.indexOf(topic) * 11 + (op === '+' ? 3 : 4));
  return Array.from({ length: count }, () => topicProblem(topic, op, rng));
}

const MODULE_TOPICS = { 1: ['1'], 2: ['2A', '2B', '2C', '2D'], 4: ['4A', '4B', '4C', '4D', '4E'] };
const ALL_TOPICS = [...MODULE_TOPICS[1], ...MODULE_TOPICS[2], ...MODULE_TOPICS[4]];
const REVIEW_PLACES = ['europa', 'titan', 'pluto', 'proxima-b', 'trappist-1e', 'andromeda'];
const PLACE_TOPICS = { moon: MODULE_TOPICS[1], mars: MODULE_TOPICS[2], psyche: MODULE_TOPICS[4],
  ...Object.fromEntries(REVIEW_PLACES.map((place) => [place, ALL_TOPICS])) };
const DRAWS = 4000;

// With every topic finished, every place deals review of its stop: every topic Mine can deal there.
const reviewAt = (place) => ({ ...FRESH, at: place, topic: null });

function deals(save, seed, count = DRAWS) {
  const rng = seeded(seed);
  return Array.from({ length: count }, () => dealProblem(save, rng));
}

test('review at every place deals every topic of its module, and only those, all ten at a review place, and both operations', () => {
  assert.deepEqual(Object.keys(PLACE_TOPICS), [...PLACES]);
  for (const [i, place] of PLACES.entries()) {
    const dealt = deals(reviewAt(place), 100 + i);
    assert.deepEqual([...new Set(dealt.map(({ topic }) => topic))].sort(), [...PLACE_TOPICS[place]].sort(), place);
    assert.deepEqual([...new Set(dealt.map(({ problem }) => problem.op))].sort(), ['+', '-'], place);
  }
});

test('every problem dealt at every place can be shown by some method, with and without Mars reached', () => {
  for (const [i, place] of PLACES.entries()) {
    const saves = [{ ...FRESH, at: place, reached: [place] }, { ...FRESH, at: place, reached: [...new Set(['moon', 'mars', place])] }];
    for (const { problem } of deals(reviewAt(place), 200 + i)) {
      for (const progress of saves) {
        assert.ok(METHODS.some((method) => cantShow(method, problem, progress) === null),
          `${place}: ${problem.a} ${problem.op} ${problem.b} reached ${progress.reached}`);
      }
    }
  }
});

// The stop's module, or null at a review place.
const PLACE_MODULE = { moon: 1, mars: 2, psyche: 4, ...Object.fromEntries(REVIEW_PLACES.map((place) => [place, null])) };

test('at every place and on every topic, the label names the current topic it deals, or says Review for review', () => {
  for (const [i, place] of PLACES.entries()) {
    for (const current of [...TOPICS, null]) {
      const module = PLACE_MODULE[place];
      const review = current === null || (module !== null && module < Number(current[0]));
      const expected = review ? 'Review' : current === '1' ? 'Module 1' : `Module ${current[0]}, Topic ${current[1]}`;
      for (const dealt of deals({ ...FRESH, at: place, topic: current }, 300 + i, 100)) {
        assert.deepEqual([dealt.review, dealt.label], [review, expected], `${place} on ${current}`);
        if (!review) assert.equal(dealt.topic, current, `${place} on ${current}`);
      }
    }
  }
});

test('the same seed deals the same problems, and the save\'s level plays no part', () => {
  for (const place of PLACES) {
    for (const topic of ['2B', null]) {
      const save = { ...FRESH, at: place, topic };
      assert.deepEqual(deals(save, 42, 200), deals(save, 42, 200), `${place} on ${topic}`);
    }
  }
  for (const level of [1, 2, 3, 4, 5]) {
    for (const topic of ['4C', null]) {
      const save = { ...FRESH, at: 'psyche', topic };
      assert.deepEqual(deals({ ...save, level }, 43, 200), deals(save, 43, 200), `level ${level} on ${topic}`);
    }
  }
});

test('an unknown place is a caller bug and throws, naming it', () =>
  assert.throws(() => dealProblem({ ...FRESH, at: 'venus' }, seeded(1)), /"venus".*moon, mars, psyche/));

test('number bonds refuses exactly the problems it cannot show, and says why, the same before and after Mars', () => {
  let refused = 0;
  for (const op of ['+', '-']) {
    for (const topic of TOPICS) {
      for (const p of problems(topic, op)) {
        const refusal = cantShow('bonds', p, FRESH);
        const label = `topic ${topic}: ${p.a} ${p.op} ${p.b}`;
        assert.equal(refusal === null, fits(p), label);
        assert.deepEqual(cantShow('bonds', p, ON_MARS), refusal, label);
        if (refusal === null) assert.doesNotThrow(() => newBond(p), label);
        else { assert.ok(say(refusal).length > 0, label); refused++; }
      }
    }
  }
  assert.ok(refused > 0, 'no problem was refused, so the refusal path went untested');
});

test('number line and disk table show every problem, before and after Mars', () => {
  for (const op of ['+', '-']) {
    for (const topic of TOPICS) {
      for (const p of problems(topic, op)) {
        for (const method of ['numberline', 'disks']) {
          for (const progress of [FRESH, ON_MARS]) assert.equal(cantShow(method, p, progress), null, `${method} ${p.a} ${p.op} ${p.b}`);
        }
      }
    }
  }
});

test('break apart before Mars refuses exactly the take-aways that regroup, in every topic, and says it cannot split them yet', () => {
  let refused = 0;
  let shown = 0;
  for (const topic of TOPICS) {
    for (const p of problems(topic, '-')) {
      const refusal = cantShow('breakapart', p, FRESH);
      const label = `topic ${topic}: ${p.a} − ${p.b}`;
      if (countRegroups(p) > 0) {
        assert.deepEqual(refusal, { reason: 'breakapart-not-yet' }, label);
        assert.equal(say(refusal), NOT_YET, label);
        refused++;
      } else {
        assert.equal(refusal, null, label);
        shown++;
      }
    }
  }
  assert.ok(refused > 0 && shown > 0, `refused ${refused} and showed ${shown}, so one side went untested`);
});

test('break apart refuses nothing once Mars is reached, and still refuses nothing after flying back to the Moon', () => {
  for (const op of ['+', '-']) {
    for (const topic of TOPICS) {
      for (const p of problems(topic, op)) {
        assert.equal(cantShow('breakapart', p, ON_MARS), null, `on Mars: ${p.a} ${p.op} ${p.b}`);
        assert.equal(cantShow('breakapart', p, BACK_ON_MOON), null, `back on the Moon: ${p.a} ${p.op} ${p.b}`);
      }
    }
  }
});

test('break apart never gates adding, even adding that regroups before Mars', () => {
  for (const topic of TOPICS) {
    for (const p of problems(topic, '+')) assert.equal(cantShow('breakapart', p, FRESH), null, `topic ${topic}: ${p.a} + ${p.b}`);
  }
  assert.ok(countRegroups({ a: 47, b: 38, op: '+' }) > 0);
  assert.equal(cantShow('breakapart', { a: 47, b: 38, op: '+' }, FRESH), null);
});

test('practiceProblem in every topic, op and method, before and after Mars, draws only the topic\'s problems the method can show', () => {
  for (const progress of [FRESH, ON_MARS]) {
    for (const [t, topic] of TOPICS.entries()) {
      for (const op of ['+', '-']) {
        for (const method of METHODS) {
          const rng = seeded(t * 101 + METHODS.indexOf(method) * 7 + (op === '+' ? 1 : 2) + progress.reached.length * 1000);
          for (let i = 0; i < 50; i++) {
            const p = practiceProblem(topic, op, method, progress, rng);
            const label = `${method} topic ${topic} ${progress.reached.join('+')}: ${p.a} ${p.op} ${p.b}`;
            assert.equal(p.op, op, label);
            assert.ok(RULES[topic][op](p), `${label} breaks the topic's rule`);
            if (op === '-') assert.ok(p.a > p.b, label);
            assert.equal(cantShow(method, p, progress), null, label);
          }
        }
      }
    }
  }
});

test('practiceProblem for break apart taking away before Mars never draws a take-away that regroups, in any topic', () => {
  for (const [t, topic] of TOPICS.entries()) {
    const rng = seeded(500 + t);
    for (let i = 0; i < 100; i++) {
      const p = practiceProblem(topic, '-', 'breakapart', FRESH, rng);
      assert.equal(countRegroups(p), 0, `topic ${topic}: ${p.a} − ${p.b}`);
    }
  }
});

test('practiceProblem for break apart taking away after Mars, even back on the Moon, draws take-aways that regroup', () => {
  for (const progress of [ON_MARS, BACK_ON_MOON]) {
    const rng = seeded(600);
    const drawn = Array.from({ length: 100 }, () => practiceProblem('2D', '-', 'breakapart', progress, rng));
    assert.ok(drawn.some((p) => countRegroups(p) > 0), progress.at);
  }
});

test('practiceProblem before Mars still draws regrouping for break apart adding and for other tools taking away', () => {
  const rng = seeded(700);
  const adding = Array.from({ length: 100 }, () => practiceProblem('2B', '+', 'breakapart', FRESH, rng));
  assert.ok(adding.some((p) => countRegroups(p) > 0), 'break apart adding');
  const takingAway = Array.from({ length: 100 }, () => practiceProblem('2D', '-', 'numberline', FRESH, rng));
  assert.ok(takingAway.some((p) => countRegroups(p) > 0), 'number line taking away');
});

test('practiceProblem leaves the progress alone, and an unknown topic throws', () => {
  const progress = { ...FRESH, level: 4, reached: ['moon'] };
  const before = structuredClone(progress);
  practiceProblem('2D', '-', 'breakapart', progress, seeded(800));
  assert.deepEqual(progress, before);
  assert.throws(() => practiceProblem(4, '+', 'disks', FRESH), /Unknown topic 4.*1, 2A, 2B/);
});

test('an unknown method is a caller bug and throws', () =>
  assert.throws(() => cantShow('abacus', { a: 47, b: 38, op: '+' }, FRESH), /abacus.*numberline, disks, breakapart, bonds/));

test('picking a method in Mine opens the very problem dealt, or refuses it, and never a lesson, at every place', () => {
  let refused = 0;
  for (const [i, place] of PLACES.entries()) {
    const save = { ...FRESH, at: place, reached: [place] };
    for (const { problem } of deals(reviewAt(place), 900 + i, 200)) {
      for (const method of METHODS) {
        const label = `${method} at ${place}: ${problem.a} ${problem.op} ${problem.b}`;
        const refusal = cantShow(method, problem, save);
        const picked = pickMethod(method, problem, save);
        if (refusal) {
          assert.deepEqual(picked, { refusal }, label);
          refused++;
        } else {
          assert.deepEqual(picked, { tool: method, problem, lesson: null }, label);
          assert.equal(picked.problem, problem, `${label} is the dealt object itself`);
        }
      }
    }
  }
  assert.ok(refused > 0, 'no pick was refused, so the refusal path went untested');
});

test('number bonds refuses a take-away not close to its next ten or hundred, and opens one 90 to 99 past a hundred', () => {
  const refused = pickMethod('bonds', { a: 52, b: 14, op: '-' }, FRESH);
  assert.deepEqual(refused, { refusal: { reason: 'bond-not-close', b: 14 } });
  assert.equal(say(refused.refusal), '14 is not close to the next ten or hundred. Try another way.');
  const problem = { a: 145, b: 94, op: '-' };
  assert.deepEqual(pickMethod('bonds', problem, FRESH), { tool: 'bonds', problem, lesson: null });
});

// The removed reason is built from its parts, so a search for it finds nothing left anywhere in the repo.
test('the tutorial no longer refuses a method, so it has no message for that', () => {
  const reason = ['tutorial', 'pick'].join('-');
  assert.throws(() => say({ reason, label: 'Open number line' }), new RegExp(`No message for refusal reason "${reason}"`));
});

test('the method labels name every method, and cannot be changed', () => {
  assert.deepEqual(Object.keys(METHOD_LABELS), METHODS);
  assert.ok(Object.isFrozen(METHOD_LABELS));
});

test('the method labels are the Eureka Math² names of the tools', () => {
  assert.deepEqual(METHOD_LABELS, {
    numberline: 'Open number line',
    disks: 'Place value disks',
    breakapart: 'Break apart',
    bonds: 'Number bond',
  });
});

test('picking an unknown method is a caller bug and throws', () =>
  assert.throws(() => pickMethod('abacus', { a: 47, b: 38, op: '+' }, FRESH), /abacus/));

test('after a grown-up sets Mars at 4B back to 2B, Mine deals 2B and ten first-try solves of it move on to 2C', () => {
  let progress = setTopic({ ...FRESH, at: 'mars', reached: ['moon', 'mars'], topic: '4B', topicSolves: 5 }, '2B');
  const deal = dealProblem(progress, seeded(1400));
  assert.deepEqual([deal.topic, deal.label, deal.review], ['2B', 'Module 2, Topic B', false]);
  for (let i = 0; i < 10; i++) progress = recordSolve(progress, { firstTry: true, topic: '2B' }).progress;
  assert.deepEqual([progress.topic, progress.topicSolves], ['2C', 0]);
});

// Deals one save after another from one generator, threading the count through as showMine does, and keeps the count
// each deal was given.
function sittingOf(saves, seed, dealt = 0) {
  const rng = seeded(seed);
  return saves.map((save) => {
    const before = dealt;
    const deal = dealProblem(save, rng, before);
    dealt = deal.dealt;
    return { ...deal, before, save };
  });
}

const show = ({ a, b, op }) => `${a} ${op} ${b}`;

test('across a sitting on the current topic, exactly every tenth deal is a preview of the next module', () => {
  for (const [place, topic, module] of [['moon', '1', 1], ['mars', '2B', 2]]) {
    const save = { ...FRESH, at: place, topic };
    const sitting = sittingOf(Array(120).fill(save), 1000 + module);
    for (const [i, deal] of sitting.entries()) {
      const n = i + 1;
      const label = `${place} on ${topic}, deal ${n}: ${show(deal.problem)}`;
      assert.equal(deal.dealt, n, label);
      if (n % 10 === 0) {
        assert.deepEqual([deal.label, deal.topic, deal.review], ['Preview', null, false], label);
        assert.ok(PREVIEW_FITS[module](deal.problem), label);
      } else {
        const ordinary = module === 1 ? 'Module 1' : 'Module 2, Topic B';
        assert.deepEqual([deal.label, deal.topic, deal.review], [ordinary, topic, false], label);
        if (module === 1) assert.ok(deal.problem.a <= 99 && deal.problem.b <= 99, label);
      }
    }
    assert.equal(sitting.filter((deal) => deal.label === 'Preview').length, 12, `${place} on ${topic}`);
  }
});

test('review deals in a sitting neither advance the count nor become previews, and previews keep to every tenth current one', () => {
  const current = { ...FRESH, at: 'mars', topic: '2B' };
  const review = { ...FRESH, at: 'moon', topic: '2B' };
  const saves = Array.from({ length: 150 }, (_, i) => (i % 3 === 0 ? review : current));
  let currents = 0;
  for (const deal of sittingOf(saves, 1100)) {
    const label = `${deal.save.at}, given ${deal.before}: ${show(deal.problem)}`;
    if (deal.save === review) {
      assert.deepEqual([deal.label, deal.topic, deal.review, deal.dealt], ['Review', '1', true, deal.before], label);
      continue;
    }
    currents++;
    assert.equal(deal.dealt, currents, label);
    assert.equal(deal.label === 'Preview', currents % 10 === 0, label);
  }
  assert.equal(currents, 100);
});

test('no deal is ever a preview on a Module 4 topic, or at any place once every topic is finished', () => {
  const module4 = [...['4A', '4B', '4C', '4D', '4E'].map((t) => ['psyche', t]), ['europa', '4C'], ['andromeda', '4E']];
  for (const [place, topic] of module4) {
    const sitting = sittingOf(Array(100).fill({ ...FRESH, at: place, topic }), 1200);
    for (const [i, deal] of sitting.entries()) {
      assert.deepEqual([deal.label, deal.topic, deal.review, deal.dealt], [topicLabel(topic), topic, false, i + 1],
        `${place} on ${topic}`);
    }
  }
  for (const place of PLACES) {
    for (const given of [0, 9, 19]) {
      for (const deal of sittingOf(Array(30).fill(reviewAt(place)), 1300, given)) {
        assert.deepEqual([deal.label, deal.review, deal.dealt], ['Review', true, given], `${place} given ${given}`);
      }
    }
  }
});

test('the current topic\'s module picks the preview, not the place', () => {
  const cases = [['moon', '1', 1], ['mars', '1', 1], ['psyche', '1', 1], ['europa', '1', 1], ['andromeda', '1', 1],
    ['mars', '2A', 2], ['psyche', '2D', 2], ['titan', '2B', 2], ['pluto', '2B', 2]];
  for (const [i, [place, topic, module]] of cases.entries()) {
    const rng = seeded(1400 + i);
    for (let n = 0; n < 200; n++) {
      const deal = dealProblem({ ...FRESH, at: place, topic }, rng, 9);
      const label = `${place} on ${topic}: ${show(deal.problem)}`;
      assert.deepEqual([deal.label, deal.topic, deal.review, deal.dealt], ['Preview', null, false, 10], label);
      assert.ok(PREVIEW_FITS[module](deal.problem), label);
    }
  }
});

test('the count comes back one up for a current-topic deal or a preview, and unchanged for review, at every place', () => {
  for (const [i, place] of PLACES.entries()) {
    for (const topic of [...TOPICS, null]) {
      for (const given of [0, 8, 9, 10, 29, 37]) {
        const deal = dealProblem({ ...FRESH, at: place, topic }, seeded(1500 + i), given);
        assert.equal(deal.dealt, deal.review ? given : given + 1, `${place} on ${topic} given ${given}`);
      }
    }
  }
});

test('every preview can be shown by some method, before and after Mars is reached', () => {
  const saves = [{ ...FRESH, reached: ['moon'] }, ON_MARS];
  for (const [place, topic] of [['moon', '1'], ['mars', '2C']]) {
    const rng = seeded(1600);
    for (let n = 0; n < 500; n++) {
      const { problem, label } = dealProblem({ ...FRESH, at: place, topic }, rng, 19);
      assert.equal(label, 'Preview');
      for (const progress of saves) {
        assert.ok(METHODS.some((method) => cantShow(method, problem, progress) === null),
          `${show(problem)} reached ${progress.reached}`);
      }
    }
  }
});

