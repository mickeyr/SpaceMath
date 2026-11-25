import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeSpeaker, speakerLabel } from '../src/speech.js';
import { TUTORIAL, tutorialLine } from '../src/tutorial.js';
import { STORY, ENDING, missionLine, storySoFar, tripLine } from '../src/story.js';
import { LESSON_DATA } from '../src/lessons.js';
import { pickMethod } from '../src/mine.js';
import { say } from '../src/messages.js';
import { nextGoal } from '../src/goal.js';
import { FRESH } from '../src/progress.js';
import { PLACES } from '../src/world.js';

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
