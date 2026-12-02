import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TOPICS, dealLabel, stopTopics, topicProblem } from '../src/topics.js';
import { dealProblem } from '../src/mine.js';
import { countRegroups, placeRegroups, solve } from '../src/problems.js';
import { PLACES } from '../src/world.js';
import { seeded } from './rng.js';

const DRAWS = 2000;
const REVIEW_PLACES = ['europa', 'titan', 'pluto', 'proxima-b', 'trappist-1e', 'andromeda'];
const within = (n, [lo, hi]) => n >= lo && n <= hi;
const show = ({ a, b, op }) => `${a} ${op} ${b}`;

function draws(topic, op, seed) {
  const rng = seeded(seed);
  return Array.from({ length: DRAWS }, () => topicProblem(topic, op, rng));
}

// Adding with one number in each range, either way round.
const oneEach = ({ a, b }, small, big) => (within(a, small) && within(b, big)) || (within(a, big) && within(b, small));

// Each topic's rule as the design's "Topics per stop" tables give it, checked against a problem.
const MOON_ADD = (p) => within(p.a, [10, 99]) && within(p.b, [10, 99]) && solve(p) <= 99 && countRegroups(p) === 0;
const MOON_TAKE = (p) => within(p.a, [10, 99]) && within(p.b, [10, 99]) && countRegroups(p) === 0;
const MARS_ADD = (p) => oneEach(p, [10, 99], [10, 199]) && solve(p) <= 200;
const MARS_TAKE = (p) => within(p.a, [10, 200]) && within(p.b, [10, 200]);
const PSYCHE_ADD = (p) => oneEach(p, [100, 999], [10, 999]) && solve(p) <= 999;
const PSYCHE_TAKE = (p) => within(p.a, [100, 999]) && within(p.b, [10, 999]);
const TENS = (p) => p.a % 10 === 0 && p.b % 10 === 0 && within(p.a, [10, 990]) && within(p.b, [10, 990])
  && (p.op === '-' || solve(p) <= 990) && countRegroups(p) === 0;
const RULES = {
  1: { '+': MOON_ADD, '-': MOON_TAKE },
  '2A': { '+': (p) => oneEach(p, [10, 99], [10, 199]) && solve(p) <= 199 && placeRegroups(p)[1] === 0, '-': MOON_TAKE },
  '2B': { '+': MARS_ADD, '-': MOON_TAKE },
  '2C': { '+': MARS_ADD, '-': (p) => MARS_TAKE(p) && countRegroups(p) <= 1 },
  '2D': { '+': MARS_ADD, '-': MARS_TAKE },
  '4A': { '+': TENS, '-': TENS },
  '4B': { '+': PSYCHE_ADD, '-': MARS_TAKE },
  '4C': { '+': PSYCHE_ADD, '-': PSYCHE_TAKE },
  '4D': { '+': PSYCHE_ADD, '-': PSYCHE_TAKE },
  '4E': { '+': PSYCHE_ADD, '-': PSYCHE_TAKE },
};

test('the ten topics are the design\'s, in its order', () => {
  assert.deepEqual(TOPICS, ['1', '2A', '2B', '2C', '2D', '4A', '4B', '4C', '4D', '4E']);
  assert.deepEqual(Object.keys(RULES), [...TOPICS]);
});

test('every topic deals each operation by its rule, with the first number bigger when taking away and no sum past 999', () => {
  for (const [i, topic] of TOPICS.entries()) {
    for (const op of ['+', '-']) {
      for (const p of draws(topic, op, 10 * i + (op === '+' ? 1 : 2))) {
        const label = `${topic}: ${show(p)}`;
        assert.equal(p.op, op, label);
        assert.ok(RULES[topic][op](p), label);
        if (op === '-') assert.ok(p.a > p.b && solve(p) >= 1, label);
        else assert.ok(solve(p) <= 999, label);
      }
    }
  }
});

// "Any regrouping" includes none, and a topic that allows a regroup deals it.
test('each topic deals the regrouping its rule allows, and each kind it allows turns up', () => {
  const seen = (topic, op, seed) => new Set(draws(topic, op, seed).map((p) => placeRegroups(p).slice(0, 2).join('')));
  // Per place, ones then tens: 10 regroups a ten only, 01 a hundred only, 11 both.
  const kinds = {
    '1': { '+': ['00'], '-': ['00'] },
    '2A': { '+': ['00', '10'], '-': ['00'] },
    '2B': { '+': ['00', '01', '10', '11'], '-': ['00'] },
    '2C': { '+': ['00', '01', '10', '11'], '-': ['00', '01', '10'] },
    '2D': { '+': ['00', '01', '10', '11'], '-': ['00', '01', '10', '11'] },
    '4A': { '+': ['00'], '-': ['00'] },
    '4B': { '+': ['00', '01', '10', '11'], '-': ['00', '01', '10', '11'] },
    '4C': { '+': ['00', '01', '10', '11'], '-': ['00', '01', '10', '11'] },
    '4D': { '+': ['00', '01', '10', '11'], '-': ['00', '01', '10', '11'] },
    '4E': { '+': ['00', '01', '10', '11'], '-': ['00', '01', '10', '11'] },
  };
  for (const [i, topic] of TOPICS.entries()) {
    for (const op of ['+', '-']) {
      assert.deepEqual([...seen(topic, op, 500 + 10 * i + (op === '+' ? 1 : 2))].sort(), kinds[topic][op], `${topic} ${op}`);
    }
  }
});

test('2A, 2B and 4B put the smaller range first or second', () => {
  for (const [topic, small] of [['2A', 99], ['2B', 99], ['4B', 99]]) {
    const adds = draws(topic, '+', 70);
    assert.ok(adds.some((p) => p.a <= small && p.b > small), `${topic} never puts the smaller range first`);
    assert.ok(adds.some((p) => p.b <= small && p.a > small), `${topic} never puts it second`);
  }
});

function dealtAt(place, seed) {
  const rng = seeded(seed);
  return Array.from({ length: DRAWS }, () => dealProblem(place, rng));
}

test('each stop keeps to its module\'s limits, and every take-away\'s answer is at least 1', () => {
  for (const [i, place] of PLACES.entries()) {
    for (const { problem: p, topic } of dealtAt(place, 1000 + i)) {
      const label = `${place} ${topic}: ${show(p)}`;
      const biggest = Math.max(p.a, p.b, p.op === '+' ? solve(p) : 0);
      if (p.op === '-') assert.ok(solve(p) >= 1, label);
      assert.ok(biggest <= 999, label);
      if (place === 'moon') {
        assert.ok(biggest <= 99, label);
        assert.equal(countRegroups(p), 0, label);
      }
      if (place === 'mars') assert.ok(biggest <= 200, label);
    }
  }
});

test('2A never composes a hundred, 2C never decomposes both a ten and a hundred, and 4A deals only plain tens', () => {
  for (const { problem: p, topic } of dealtAt('mars', 2000)) {
    if (topic === '2A' && p.op === '+') assert.equal(placeRegroups(p)[1], 0, show(p));
    if (topic === '2C' && p.op === '-') assert.ok(countRegroups(p) <= 1, show(p));
  }
  for (const { problem: p, topic } of dealtAt('psyche', 2001)) {
    if (topic !== '4A') continue;
    assert.ok(p.a % 10 === 0 && p.b % 10 === 0, show(p));
    assert.equal(countRegroups(p), 0, show(p));
  }
});

test('every place has a stop, and its topics are its module\'s', () => {
  assert.deepEqual(stopTopics('moon'), ['1']);
  assert.deepEqual(stopTopics('mars'), ['2A', '2B', '2C', '2D']);
  assert.deepEqual(stopTopics('psyche'), ['4A', '4B', '4C', '4D', '4E']);
  for (const place of REVIEW_PLACES) assert.deepEqual(stopTopics(place), TOPICS, place);
  assert.deepEqual([...PLACES], ['moon', 'mars', 'psyche', ...REVIEW_PLACES]);
});

test('the label is the module at the Moon, the module and topic on Mars and Psyche, and Review at a review place', () => {
  assert.equal(dealLabel('moon', '1'), 'Module 1');
  for (const letter of 'ABCD') assert.equal(dealLabel('mars', `2${letter}`), `Module 2, Topic ${letter}`);
  for (const letter of 'ABCDE') assert.equal(dealLabel('psyche', `4${letter}`), `Module 4, Topic ${letter}`);
  for (const place of REVIEW_PLACES) for (const topic of TOPICS) assert.equal(dealLabel(place, topic), 'Review');
});

test('an unknown place, topic or operation, or a topic not dealt at the place, is a caller bug and throws', () => {
  assert.throws(() => stopTopics('venus'), /"venus".*moon, mars, psyche, europa/);
  assert.throws(() => topicProblem('3A', '+'), /Unknown topic 3A.*1, 2A, 2B, 2C, 2D, 4A, 4B, 4C, 4D, 4E/);
  assert.throws(() => topicProblem('2A', '*'), /Unknown operation \*.*'\+' or '-'/);
  assert.throws(() => dealLabel('venus', '1'), /"venus"/);
  assert.throws(() => dealLabel('moon', '2A'), /2A is not dealt at "moon"/);
});
