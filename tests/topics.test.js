import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  TOPICS, fitsTopic, nextTopic, practicePick, previewProblem, reachedTopics, stopTopics, topicLabel, topicModule,
  topicProblem, topicSettingLine,
} from '../src/topics.js';
import { dealProblem } from '../src/mine.js';
import { countRegroups, placeRegroups, solve } from '../src/problems.js';
import { FRESH } from '../src/progress.js';
import { PLACES, TOPICS as WORLD_TOPICS } from '../src/world.js';
import { PREVIEW_FITS } from './previews.js';
import { seeded } from './rng.js';
import { RULES, within } from './topic-rules.js';

const DRAWS = 2000;
const REVIEW_PLACES = ['europa', 'titan', 'pluto', 'proxima-b', 'trappist-1e', 'andromeda'];
const show = ({ a, b, op }) => `${a} ${op} ${b}`;

function draws(topic, op, seed) {
  const rng = seeded(seed);
  return Array.from({ length: DRAWS }, () => topicProblem(topic, op, rng));
}

test('the ten topics are the design\'s, in its order, the one list in src/world.js', () => {
  assert.deepEqual(TOPICS, ['1', '2A', '2B', '2C', '2D', '4A', '4B', '4C', '4D', '4E']);
  assert.equal(TOPICS, WORLD_TOPICS);
  assert.ok(Object.isFrozen(WORLD_TOPICS));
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

// Show me how reads the same rule as dealing, so every problem a topic deals is one its lesson is offered for.
test('every problem a topic deals fits that topic by fitsTopic, and fitsTopic agrees with the design\'s rule', () => {
  for (const [i, topic] of TOPICS.entries()) {
    for (const op of ['+', '-']) {
      for (const p of draws(topic, op, 300 + 10 * i + (op === '+' ? 1 : 2))) assert.ok(fitsTopic(topic, p), `${topic}: ${show(p)}`);
    }
  }
  const rng = seeded(582);
  for (let i = 0; i < 2000; i++) {
    const p = topicProblem(TOPICS[i % TOPICS.length], i % 2 === 0 ? '+' : '-', rng);
    for (const topic of TOPICS) assert.equal(fitsTopic(topic, p), RULES[topic][p.op](p), `${topic}: ${show(p)}`);
  }
});

test('4A fits plain tens and hundreds that never compose or decompose a hundred, the bigger first when taking away', () => {
  for (const [a, op, b] of [[440, '+', 240], [400, '+', 200], [40, '+', 40], [760, '-', 230]]) {
    assert.equal(fitsTopic('4A', { a, b, op }), true, `${a} ${op} ${b}`);
  }
  // 70 + 50 composes a hundred, 530 − 260 decomposes one, 445 has ones, 500 + 500 is over 990, 34 + 25 has ones, and
  // 230 − 760 takes the bigger away.
  for (const [a, op, b] of [[70, '+', 50], [530, '-', 260], [445, '+', 240], [500, '+', 500], [34, '+', 25], [230, '-', 760]]) {
    assert.equal(fitsTopic('4A', { a, b, op }), false, `${a} ${op} ${b}`);
  }
});

test('2A, 2B and 4B put the smaller range first or second', () => {
  for (const [topic, small] of [['2A', 99], ['2B', 99], ['4B', 99]]) {
    const adds = draws(topic, '+', 70);
    assert.ok(adds.some((p) => p.a <= small && p.b > small), `${topic} never puts the smaller range first`);
    assert.ok(adds.some((p) => p.b <= small && p.a > small), `${topic} never puts it second`);
  }
});

function dealtAt(place, topic, seed) {
  const rng = seeded(seed);
  return Array.from({ length: DRAWS }, () => dealProblem({ ...FRESH, at: place, topic }, rng));
}

// Review, once every topic is finished, deals every topic of a place's stop.
test('each stop keeps to its module\'s limits, and every take-away\'s answer is at least 1', () => {
  for (const [i, place] of PLACES.entries()) {
    for (const { problem: p, topic } of dealtAt(place, null, 1000 + i)) {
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
  for (const { problem: p, topic } of dealtAt('mars', null, 2000)) {
    if (topic === '2A' && p.op === '+') assert.equal(placeRegroups(p)[1], 0, show(p));
    if (topic === '2C' && p.op === '-') assert.ok(countRegroups(p) <= 1, show(p));
  }
  for (const { problem: p, topic } of dealtAt('psyche', null, 2001)) {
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

test('each topic\'s module, the topic after it, and its label: the module, with the topic after Module 1', () => {
  assert.deepEqual(TOPICS.map(topicModule), [1, 2, 2, 2, 2, 4, 4, 4, 4, 4]);
  assert.deepEqual(TOPICS.map(nextTopic), ['2A', '2B', '2C', '2D', '4A', '4B', '4C', '4D', '4E', null]);
  assert.equal(topicLabel('1'), 'Module 1');
  for (const letter of 'ABCD') assert.equal(topicLabel(`2${letter}`), `Module 2, Topic ${letter}`);
  for (const letter of 'ABCDE') assert.equal(topicLabel(`4${letter}`), `Module 4, Topic ${letter}`);
});

test('the topics he has reached run in order up to his current one, and are all ten once every topic is finished', () => {
  assert.deepEqual(reachedTopics('1'), ['1']);
  // An old save starts on 2A with nothing finished in it, and still reaches Module 1.
  assert.deepEqual(reachedTopics('2A'), ['1', '2A']);
  assert.deepEqual(reachedTopics('4A'), ['1', '2A', '2B', '2C', '2D', '4A']);
  assert.deepEqual(reachedTopics(null), ['1', '2A', '2B', '2C', '2D', '4A', '4B', '4C', '4D', '4E']);
  for (const topic of ['3A', 1, '', undefined, '2a']) {
    assert.throws(() => reachedTopics(topic), (e) => e instanceof RangeError
      && /Unknown topic .*: use one of 1, 2A, 2B, 2C, 2D, 4A, 4B, 4C, 4D, 4E/.test(e.message), String(topic));
  }
});

test('the grown-ups setting\'s line names the current topic in words, or says every topic is finished', () => {
  assert.equal(topicSettingLine('1'), 'Now: Module 1');
  assert.equal(topicSettingLine('2A'), 'Now: Module 2, Topic A');
  assert.equal(topicSettingLine('4E'), 'Now: Module 4, Topic E');
  assert.equal(topicSettingLine(null), 'Every topic is finished');
  for (const topic of ['3A', '2a', 1, '', undefined]) {
    assert.throws(() => topicSettingLine(topic), (e) => e instanceof RangeError
      && /Unknown topic .*: use one of 1, 2A, 2B, 2C, 2D, 4A, 4B, 4C, 4D, 4E/.test(e.message), String(topic));
  }
});

test('Practice keeps a pick he has reached, and falls back to his current topic for one he no longer has or none', () => {
  assert.equal(practicePick('2A', '2D'), '2A');
  assert.equal(practicePick('2D', '2D'), '2D');
  assert.equal(practicePick('2D', '2B'), '2B');
  assert.equal(practicePick('4E', '1'), '1');
  assert.equal(practicePick(null, '2C'), '2C');
  assert.equal(practicePick(null, null), '4E');
  for (const topic of TOPICS) assert.equal(practicePick(topic, null), topic);
});

// Each row of the design's "Where he is / Mine deals" table: who is where, on which topic, and the topics it may deal.
const current = (place, topic) => ({ place, topic, review: false, label: topicLabel(topic), topics: [topic] });
const review = (place, topic, topics) => ({ place, topic, review: true, label: 'Review', topics });
const DEAL_ROWS = [
  ['at the stop of his current topic\'s module, the current topic', [
    current('moon', '1'), ...['2A', '2B', '2C', '2D'].map((t) => current('mars', t)),
    ...['4A', '4B', '4C', '4D', '4E'].map((t) => current('psyche', t)),
  ]],
  ['at the stop of a later module, the current topic', [
    current('mars', '1'), current('psyche', '1'), current('psyche', '2A'), current('psyche', '2D'),
  ]],
  ['at a review place before every topic is finished, the current topic', [
    ...REVIEW_PLACES.map((place, i) => current(place, TOPICS[i])), current('europa', '4E'), current('andromeda', '1'),
  ]],
  ['at the stop of a module he has finished, review of that module', [
    review('moon', '2A', ['1']), review('moon', '4E', ['1']), review('mars', '4A', ['2A', '2B', '2C', '2D']),
    review('mars', '4E', ['2A', '2B', '2C', '2D']),
  ]],
  ['at any module stop once every topic is finished, review of that module', [
    review('moon', null, ['1']), review('mars', null, ['2A', '2B', '2C', '2D']),
    review('psyche', null, ['4A', '4B', '4C', '4D', '4E']),
  ]],
  ['at a review place once every topic is finished, mixed review of all ten', REVIEW_PLACES.map((place) => review(place, null, TOPICS))],
];

for (const [row, cases] of DEAL_ROWS) {
  test(`Mine deals ${row}`, () => {
    for (const [i, { place, topic, review: isReview, label, topics }] of cases.entries()) {
      const name = `${place} on ${topic}`;
      const dealt = dealtAt(place, topic, 3000 + 10 * i);
      for (const d of dealt) {
        assert.deepEqual([d.review, d.label], [isReview, label], name);
        assert.ok(RULES[d.topic][d.problem.op](d.problem), `${name}: ${d.topic} ${show(d.problem)}`);
      }
      assert.deepEqual([...new Set(dealt.map((d) => d.topic))].sort(), [...topics].sort(), name);
      assert.deepEqual([...new Set(dealt.map((d) => d.problem.op))].sort(), ['+', '-'], name);
    }
  });
}

test('review of a module and mixed review deal each of their topics about equally often', () => {
  for (const [place, topics] of [['mars', stopTopics('mars')], ['psyche', stopTopics('psyche')], ['europa', TOPICS]]) {
    const even = DRAWS / topics.length;
    const counts = Object.fromEntries(topics.map((t) => [t, 0]));
    for (const { topic } of dealtAt(place, null, 4000)) counts[topic]++;
    for (const t of topics) assert.ok(Math.abs(counts[t] - even) <= 0.2 * even, `${place} ${t}: ${counts[t]} of ${DRAWS}`);
  }
  const fromMars = Object.fromEntries(stopTopics('mars').map((t) => [t, 0]));
  for (const { topic } of dealtAt('mars', '4B', 4001)) fromMars[topic]++;
  for (const t of stopTopics('mars')) assert.ok(Math.abs(fromMars[t] - DRAWS / 4) <= 0.2 * DRAWS / 4, `mars on 4B ${t}`);
});

test('an unknown place, topic or operation is a caller bug and throws, naming the valid ones', () => {
  assert.throws(() => stopTopics('venus'), /"venus".*moon, mars, psyche, europa/);
  assert.throws(() => dealProblem({ ...FRESH, at: 'venus' }), /"venus".*moon, mars, psyche, europa/);
  assert.throws(() => topicProblem('3A', '+'), /Unknown topic 3A.*1, 2A, 2B, 2C, 2D, 4A, 4B, 4C, 4D, 4E/);
  assert.throws(() => topicProblem('2A', '*'), /Unknown operation \*.*'\+' or '-'/);
  assert.throws(() => fitsTopic('3A', { a: 40, b: 40, op: '+' }), (e) => e instanceof RangeError
    && /Unknown topic 3A.*1, 2A, 2B, 2C, 2D, 4A, 4B, 4C, 4D, 4E/.test(e.message));
  assert.throws(() => fitsTopic('4A', { a: 40, b: 40, op: '*' }), /Unknown operation \*.*'\+' or '-'/);
  for (const topic of ['3A', 1, '', null, undefined, '2a']) {
    for (const helper of [topicModule, nextTopic, topicLabel]) {
      assert.throws(() => helper(topic), (e) => e instanceof RangeError
        && /Unknown topic .*: use one of 1, 2A, 2B, 2C, 2D, 4A, 4B, 4C, 4D, 4E/.test(e.message), `${helper.name}(${topic})`);
    }
  }
});

function previews(module, seed, count = 4000) {
  const rng = seeded(seed);
  return Array.from({ length: count }, () => previewProblem(module, rng));
}

test('a Module 1 preview is 2A\'s easy adding: 100-199 plus 10-99, a sum at most 199, and no regrouping', () => {
  const dealt = previews(1, 5000);
  for (const p of dealt) {
    assert.equal(p.op, '+', show(p));
    assert.ok(within(p.a, [100, 199]) && within(p.b, [10, 99]) && solve(p) <= 199, show(p));
    assert.equal(countRegroups(p), 0, show(p));
    assert.ok(PREVIEW_FITS[1](p), show(p));
  }
  assert.ok(dealt.some((p) => p.a === 100) && dealt.some((p) => solve(p) === 199), 'the range\'s ends never turn up');
});

test('a Module 2 preview adds or takes away two hundreds, a sum at most 400, the bigger first, never regrouping', () => {
  const hundreds = [100, 200, 300, 400];
  const dealt = previews(2, 5001);
  for (const p of dealt) {
    assert.ok(hundreds.includes(p.a) && hundreds.includes(p.b), show(p));
    if (p.op === '+') assert.ok(solve(p) <= 400, show(p));
    else assert.ok(p.op === '-' && p.a > p.b, show(p));
    assert.equal(countRegroups(p), 0, show(p));
    assert.ok(PREVIEW_FITS[2](p), show(p));
  }
  const adds = dealt.filter((p) => p.op === '+').length;
  assert.ok(Math.abs(adds - dealt.length / 2) <= 0.05 * dealt.length, `${adds} of ${dealt.length} add`);
  // Six of each fit: 100 + 100 up to 300 + 100, and 200 − 100 up to 400 − 300.
  assert.equal(new Set(dealt.map(show)).size, 12);
});

test('Module 4 has no preview, and an unknown module is a caller bug that throws, naming the valid ones', () => {
  assert.equal(previewProblem(4, seeded(1)), null);
  for (const module of [3, 0, 5, '', null, undefined, '2A']) {
    assert.throws(() => previewProblem(module, seeded(1)), (e) => e instanceof RangeError
      && /Unknown module .*: use one of 1, 2, 4\./.test(e.message), `previewProblem(${module})`);
  }
});

