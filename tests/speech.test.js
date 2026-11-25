import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeSpeaker, speakerLabel } from '../src/speech.js';
import { TUTORIAL, tutorialLine } from '../src/tutorial.js';
import { STORY, ENDING, missionLine, storySoFar, tripLine } from '../src/story.js';
import { LESSON_DATA, STEP_READERS, countUpStep, lessonLine } from '../src/lessons.js';
import { pickMethod } from '../src/mine.js';
import { say } from '../src/messages.js';
import { nextGoal } from '../src/goal.js';
import { FRESH } from '../src/progress.js';
import { PLACES } from '../src/world.js';
import { newLine, tryHop, submitTotal as submitHopTotal, isLanded, isDone as isLineDone } from '../src/numberline.js';
import {
  newTable, addDisk, removeDisk, confirmBuild, bundle, unbundle, takeDisk, submitTotal as submitDiskTotal,
} from '../src/disks.js';
import { newTree, tryFill as tryTreeFill, isDone as isTreeDone } from '../src/breakapart.js';
import { newBond, tryFill as tryBondFill, isDone as isBondDone } from '../src/bonds.js';

class FakeUtterance {
  constructor(text) {
    this.text = text;
    this.onend = null;
    this.onerror = null;
  }

  fire(kind) {
    this[`on${kind}`]?.({ type: kind });
  }
}

// A stand-in for the browser's speech that records what the speaker asks of it. cancelFires picks how cancel() treats
// the utterance it cuts off: 'nothing' fires no event, 'end' fires its end at once, as some browsers do.
function fakeEnv({ cancelFires = 'nothing' } = {}) {
  const calls = [];
  const made = [];
  let current = null;
  const speechSynthesis = {
    speak(utterance) {
      calls.push(['speak', utterance.text]);
      current = utterance;
    },
    cancel() {
      calls.push(['cancel']);
      const cut = current;
      current = null;
      if (cut && cancelFires === 'end') cut.fire('end');
    },
  };
  class SpeechSynthesisUtterance extends FakeUtterance {
    constructor(text) {
      super(text);
      made.push(this);
    }
  }
  const spoken = () => calls.filter(([c]) => c === 'speak');
  return { env: { speechSynthesis, SpeechSynthesisUtterance }, calls, made, spoken };
}

function recorder() {
  const seen = [];
  return { seen, onChange: (on) => seen.push(on) };
}

test('makeSpeaker gives no speaker when the browser has no speech', () => {
  const { env } = fakeEnv();
  assert.equal(makeSpeaker({ SpeechSynthesisUtterance: env.SpeechSynthesisUtterance }), null);
  assert.equal(makeSpeaker({ speechSynthesis: env.speechSynthesis }), null);
  assert.equal(makeSpeaker({}), null);
});

test('making lines speaks nothing and reports nothing', () => {
  const { env, calls, made } = fakeEnv();
  const speaker = makeSpeaker(env);
  const a = recorder();
  const b = recorder();
  speaker.line('One', a.onChange);
  speaker.line('Two', b.onChange);
  assert.deepEqual(calls, []);
  assert.deepEqual(made, []);
  assert.deepEqual(a.seen, []);
  assert.deepEqual(b.seen, []);
});

test('a tap speaks exactly the given text and reports true', () => {
  const { env, spoken } = fakeEnv();
  const a = recorder();
  makeSpeaker(env).line('The Moon does not shine on its own.', a.onChange)();
  assert.deepEqual(spoken(), [['speak', 'The Moon does not shine on its own.']]);
  assert.deepEqual(a.seen, [true]);
});

test('a second tap on the speaking line cancels and reports false', () => {
  const { env, calls, spoken } = fakeEnv();
  const a = recorder();
  const tapA = makeSpeaker(env).line('One', a.onChange);
  tapA();
  tapA();
  assert.deepEqual(calls.at(-1), ['cancel']);
  assert.equal(spoken().length, 1);
  assert.deepEqual(a.seen, [true, false]);
});

test('tapping line B while line A speaks stops A and reads B', () => {
  const { env, calls } = fakeEnv();
  const speaker = makeSpeaker(env);
  const a = recorder();
  const b = recorder();
  const tapA = speaker.line('One', a.onChange);
  const tapB = speaker.line('Two', b.onChange);
  tapA();
  tapB();
  assert.deepEqual(calls.slice(-2), [['cancel'], ['speak', 'Two']]);
  assert.deepEqual(a.seen, [true, false]);
  assert.deepEqual(b.seen, [true]);
});

for (const kind of ['end', 'error']) {
  test(`the utterance's ${kind} resets the speaking line to false`, () => {
    const { env, made } = fakeEnv();
    const speaker = makeSpeaker(env);
    const a = recorder();
    speaker.line('One', a.onChange)();
    made[0].fire(kind);
    assert.deepEqual(a.seen, [true, false]);
    speaker.stop();
    assert.deepEqual(a.seen, [true, false], 'a line that ended is no longer speaking');
  });
}

for (const cancelFires of ['end', 'nothing']) {
  for (const kind of ['end', 'error']) {
    test(`a late ${kind} from A's replaced utterance does not reset B (cancel fires ${cancelFires})`, () => {
      const { env, made } = fakeEnv({ cancelFires });
      const speaker = makeSpeaker(env);
      const a = recorder();
      const b = recorder();
      speaker.line('One', a.onChange)();
      speaker.line('Two', b.onChange)();
      made[0].fire(kind);
      assert.deepEqual(a.seen, [true, false]);
      assert.deepEqual(b.seen, [true]);
      speaker.stop();
      assert.deepEqual(b.seen, [true, false], 'B was still speaking');
    });
  }
}

test('stop() cancels and reports false to the speaking line', () => {
  const { env, calls } = fakeEnv();
  const speaker = makeSpeaker(env);
  const a = recorder();
  speaker.line('One', a.onChange)();
  speaker.stop();
  assert.deepEqual(calls.at(-1), ['cancel']);
  assert.deepEqual(a.seen, [true, false]);
});

test('stop() with nothing speaking does not throw and reports nothing', () => {
  const { env } = fakeEnv();
  const speaker = makeSpeaker(env);
  const a = recorder();
  speaker.line('One', a.onChange);
  assert.doesNotThrow(() => speaker.stop());
  assert.deepEqual(a.seen, []);
});

test('after a line ends by itself, tapping it again speaks again', () => {
  const { env, made, spoken } = fakeEnv();
  const a = recorder();
  const tapA = makeSpeaker(env).line('One', a.onChange);
  tapA();
  made[0].fire('end');
  tapA();
  assert.deepEqual(spoken(), [['speak', 'One'], ['speak', 'One']]);
  assert.deepEqual(a.seen, [true, false, true]);
});

test('making a line from a function does not call it or speak until it is tapped', () => {
  const { env, calls, made } = fakeEnv();
  const a = recorder();
  let asked = 0;
  const tapA = makeSpeaker(env).line(() => { asked += 1; return 'One'; }, a.onChange);
  assert.equal(asked, 0);
  assert.deepEqual(calls, []);
  assert.deepEqual(made, []);
  assert.deepEqual(a.seen, []);
  tapA();
  assert.equal(asked, 1, 'the tap is what asks for the text');
  assert.deepEqual(calls, [['cancel'], ['speak', 'One']]);
});

test('a tap on a function line speaks what the function returns at that tap', () => {
  const { env, made, spoken } = fakeEnv();
  const a = recorder();
  let current = 'Tap the 4.';
  const tapA = makeSpeaker(env).line(() => current, a.onChange);
  tapA();
  made[0].fire('end');
  current = 'Now count up 3.';
  tapA();
  made[1].fire('end');
  assert.deepEqual(spoken(), [['speak', 'Tap the 4.'], ['speak', 'Now count up 3.']]);
  assert.deepEqual(a.seen, [true, false, true, false]);
});

test('a second tap on a speaking function line stops it without calling the function again', () => {
  const { env, calls, spoken } = fakeEnv();
  const a = recorder();
  let asked = 0;
  const tapA = makeSpeaker(env).line(() => { asked += 1; return 'One'; }, a.onChange);
  tapA();
  tapA();
  assert.equal(asked, 1);
  assert.deepEqual(calls.at(-1), ['cancel']);
  assert.equal(spoken().length, 1);
  assert.deepEqual(a.seen, [true, false]);
});

test('stop() reports false to a speaking function line', () => {
  const { env, calls } = fakeEnv();
  const speaker = makeSpeaker(env);
  const a = recorder();
  speaker.line(() => 'One', a.onChange)();
  speaker.stop();
  assert.deepEqual(calls.slice(-2), [['speak', 'One'], ['cancel']]);
  assert.deepEqual(a.seen, [true, false]);
});

test('speakerLabel names a button after the first four words of its line', () => {
  assert.equal(speakerLabel('Tap Number line to solve this one.'), 'Read aloud: Tap Number line to');
  assert.equal(speakerLabel('Liftoff!'), 'Read aloud: Liftoff!');
  assert.equal(speakerLabel('Now hop 10.'), 'Read aloud: Now hop 10.');
  assert.equal(speakerLabel('One two three four'), 'Read aloud: One two three four');
  assert.equal(speakerLabel('  Ore:\n Iron   Imagined\t now '), 'Read aloud: Ore: Iron Imagined now');
});

test('speakerLabel gives the plain name for a blank line', () => {
  assert.equal(speakerLabel(''), 'Read aloud');
  assert.equal(speakerLabel('   '), 'Read aloud');
});

test('speakerLabel throws for anything but the shown text', () => {
  assert.throws(() => speakerLabel(undefined), /got undefined: pass the line's shown text/);
  assert.throws(() => speakerLabel(() => 'One'), /got a function: pass the line's shown text/);
});

const assertDistinct = (texts, where) => {
  const labels = texts.map(speakerLabel);
  assert.equal(new Set(labels).size, labels.length, `${where}: ${JSON.stringify(labels)}`);
};

test('on each trip method screen the trip, tutorial and wrong-method buttons all sound different', () => {
  TUTORIAL.forEach((id, i) => {
    const refusals = ['numberline', 'disks', 'breakapart', 'bonds']
      .map((method) => pickMethod(method, LESSON_DATA[id].problem, FRESH, id).refusal)
      .filter(Boolean)
      .map(say);
    assert.ok(refusals.length > 0, id);
    const trip = speakerLabel(tripLine(i).text);
    const tutorial = speakerLabel(tutorialLine(id));
    assert.notEqual(trip, tutorial, id);
    for (const refusal of refusals.map(speakerLabel)) {
      assert.notEqual(trip, refusal, id);
      assert.notEqual(tutorial, refusal, id);
    }
  });
});

const reachedUpTo = (at) => ({ ...FRESH, at, reached: PLACES.slice(0, PLACES.indexOf(at) + 1) });

test('on the Mission screen the mission, story so far and next goal buttons all sound different', () => {
  for (const progress of [FRESH, ...PLACES.map(reachedUpTo)]) {
    const story = storySoFar(progress);
    const texts = [missionLine(progress).text, nextGoal(progress).text];
    if (story !== null) texts.push(story.text);
    assertDistinct(texts, progress.at);
  }
});

test('each story panel button sounds different from the others in its story', () => {
  assertDistinct(STORY.map(({ text }) => text), 'STORY');
  assertDistinct(ENDING.map(({ text }) => text), 'ENDING');
});

const KEYPAD = Array.from({ length: 1000 }, (_, n) => n);
const COLS = [0, 1, 2];
const after = (result, next) => (result.ok ? { state: next(result) } : { refusal: result });

// Each tool opens a lesson the way its view does and lists the moves its view offers in each phase, so say() never
// gets 'wrong-phase'. Every column is tried in each phase, so a refusal the rules word for an empty column is heard too.
// A refused move leaves the state as it was, so its message sits beside that state's line.
const TOOLS = {
  numberline: {
    open: ({ problem, mode = 'direct' }) => ({
      line: newLine(problem, mode), dir: problem.op === '+' || mode === 'count-up' ? 1 : -1, pending: null,
    }),
    moves: (s) => {
      if (isLineDone(s.line)) return [];
      if (isLanded(s.line)) return KEYPAD.map((n) => after(submitHopTotal(s.line, n), ({ line }) => ({ ...s, line })));
      const flip = { state: { ...s, dir: -s.dir, pending: null } };
      if (s.pending === null) {
        return [flip, ...KEYPAD.map((size) => {
          const probe = tryHop(s.line, s.dir * size, NaN);
          return probe.reason === 'wrong-landing' ? { state: { ...s, pending: size } } : { refusal: probe };
        })];
      }
      const target = s.line.at + s.dir * s.pending;
      return [flip, ...[target + 1, target].map((landing) => after(
        tryHop(s.line, s.dir * s.pending, landing), ({ line }) => ({ ...s, line, pending: null })))];
    },
    reasons: ({ mode }) => ['bad-size', 'mixed-places', 'off-line', 'wrong-landing',
      ...(mode === 'count-up' ? ['wrong-hop-total'] : [])],
  },
  disks: {
    open: ({ problem }) => ({ table: newTable(problem), counting: false }),
    moves: ({ table, counting }) => {
      const keep = (result) => after(result, (r) => ({ table: r.table, counting }));
      if (table.phase === 'build-a' || table.phase === 'build-b') {
        return [...COLS.flatMap((col) => [addDisk(table, col), removeDisk(table, col)]), confirmBuild(table)].map(keep);
      }
      if (table.phase !== 'work') return [];
      const tries = table.problem.op === '-'
        ? COLS.flatMap((col) => [takeDisk(table, col), ...COLS.filter((d) => d !== col).map((d) => unbundle(table, col, d))])
        : COLS.flatMap((col) => [
          ...Array.from({ length: table.cols[col] }, (_, i) => Array(i + 1).fill(col)).flatMap((circle) =>
            // Only a circle of exactly 10 can be dragged; any other is refused where it was drawn.
            (circle.length === 10 ? COLS.filter((d) => d !== col) : [col]).map((d) => bundle(table, circle, d))),
          ...(col < 2 && table.cols[col] > 0 && table.cols[col + 1] > 0 ? [bundle(table, [col, col + 1], col)] : []),
        ]);
      const totals = counting
        ? KEYPAD.map((n) => after(submitDiskTotal(table, n), (r) => ({ table: r.table, counting: false })))
        : [];
      return [{ state: { table, counting: !counting } }, ...tries.map(keep), ...totals];
    },
    reasons: ({ problem }) => (problem.op === '+'
      ? ['column-full', 'nothing-there', 'wrong-build', 'mixed-columns', 'not-ten', 'wrong-column', 'regroup-first',
        'wrong-total']
      : ['nothing-there', 'wrong-build', 'wrong-column', 'took-enough', 'take-first', 'not-needed', 'wrong-total']),
  },
  breakapart: {
    open: ({ problem }) => ({ tree: newTree(problem) }),
    moves: ({ tree }) => (isTreeDone(tree) ? [] : KEYPAD.map((n) => after(tryTreeFill(tree, n), (r) => ({ tree: r.tree })))),
    reasons: ({ regroups }) => ['wrong-part', 'wrong-place', 'wrong-combine',
      ...(regroups ? ['needs-regroup', 'needs-give'] : [])],
  },
  bonds: {
    open: ({ problem }) => ({ bond: newBond(problem) }),
    moves: ({ bond }) => (isBondDone(bond) ? [] : KEYPAD.map((n) => after(tryBondFill(bond, n), (r) => ({ bond: r.bond })))),
    reasons: ({ problem }) => [problem.op === '+' ? 'wrong-gap' : 'wrong-round', 'wrong-rest', 'wrong-place'],
  },
};

// A line's past hops matter to its words only in whether there are any, so states that differ only there are one state.
const stateKey = (state) => JSON.stringify(state, (key, value) => (key === 'hops' ? value.length > 0 : value));

// Every state the lesson's moves reach from its opening, each visited once: the line shown there, with its step, and
// every refusal a move from there gets, with its reason.
function explore(id) {
  const lesson = LESSON_DATA[id];
  const { open, moves } = TOOLS[lesson.tool];
  const read = lesson.mode === 'count-up' ? countUpStep : STEP_READERS[lesson.tool];
  const lines = new Map();
  const messages = new Map();
  const seen = new Set();
  const queue = [open(lesson)];
  while (queue.length > 0) {
    const state = queue.pop();
    const key = stateKey(state);
    if (seen.has(key)) continue;
    seen.add(key);
    lines.set(lessonLine(id, state), read(lesson.problem, state).step);
    for (const { state: next, refusal } of moves(state)) {
      if (refusal) messages.set(say(refusal), refusal.reason);
      else queue.push(next);
    }
  }
  return { lines, messages };
}

test('during each lesson the lesson line and tool message buttons all sound different', () => {
  for (const [id, lesson] of Object.entries(LESSON_DATA)) {
    const { lines, messages } = explore(id);
    const steps = new Set(lines.values());
    const reasons = new Set(messages.values());
    assert.deepEqual(Object.keys(lesson.lines).filter((step) => !steps.has(step)), [], `${id}: steps never reached`);
    assert.deepEqual(TOOLS[lesson.tool].reasons(lesson).filter((reason) => !reasons.has(reason)), [],
      `${id}: refusals never met`);
    // Every line meets every message by name, not one pair at a time: the walk reaches thousands of each.
    const named = new Map([...messages].map(([message, reason]) => [speakerLabel(message), { message, reason }]));
    for (const [line, step] of lines) {
      const clash = named.get(speakerLabel(line));
      if (clash) {
        assert.fail(`${id}: the ${step} line "${line}" and the ${clash.reason} message "${clash.message}" `
          + 'get the same button name');
      }
    }
  }
});
