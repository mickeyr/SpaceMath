import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EFFECTS, VOLUME, makeSounds } from '../src/sound.js';
import { makeSpeaker } from '../src/speech.js';
import { fakeEnv } from './fake-speech.js';

class FakeParam {
  constructor(value) {
    this.value = value;
    this.changes = [];
  }

  setValueAtTime(value, time) {
    this.changes.push(['set', value, time]);
  }

  linearRampToValueAtTime(value, time) {
    this.changes.push(['linear', value, time]);
  }

  exponentialRampToValueAtTime(value, time) {
    this.changes.push(['exponential', value, time]);
  }
}

class FakeNode {
  constructor() {
    this.connected = [];
  }

  connect(to) {
    this.connected.push(to);
  }
}

// A stand-in for the browser's audio that records what the sound module asks of it. state is each new context's
// starting state; resume picks whether resume() resolves, rejects or throws; failConstructor is how many contexts fail
// to be made before one is; failOscillator makes createOscillator throw.
function fakeAudio({ state = 'running', resume = 'resolve', failConstructor = 0, failOscillator = false } = {}) {
  const contexts = [];
  const oscillators = [];
  const log = [];
  let failures = failConstructor;
  class FakeContext {
    constructor() {
      if (failures > 0) {
        failures -= 1;
        throw new Error('audio is not allowed here');
      }
      this.state = state;
      this.currentTime = 2;
      this.destination = new FakeNode();
      this.resumes = 0;
      contexts.push(this);
    }

    resume() {
      this.resumes += 1;
      if (resume === 'throw') throw new Error('resume refused');
      return resume === 'reject' ? Promise.reject(new Error('resume refused')) : Promise.resolve();
    }

    createGain() {
      const gain = new FakeNode();
      gain.gain = new FakeParam(1);
      return gain;
    }

    createOscillator() {
      if (failOscillator) throw new Error('no oscillator');
      const oscillator = new FakeNode();
      oscillator.type = 'sine';
      oscillator.frequency = new FakeParam(440);
      oscillator.started = null;
      oscillator.stops = [];
      oscillator.start = (time) => {
        oscillator.started = time;
        log.push(['start', oscillator]);
      };
      oscillator.stop = (time) => {
        oscillator.stops.push(time);
        log.push(['stop', oscillator, time]);
      };
      oscillators.push(oscillator);
      return oscillator;
    }
  }
  const started = () => oscillators.filter((o) => o.started !== null);
  // stop() with no time is the immediate stop; play() schedules each note's own end with a time.
  const cutOff = (o) => o.stops.includes(undefined);
  return { FakeContext, contexts, oscillators, log, started, cutOff };
}

const always = (value) => () => value;
const soundsOn = (audio, more = {}) =>
  makeSounds({ AudioContext: audio.FakeContext }, { isOn: always(true), isSpeaking: always(false), ...more });

// Replaces console.error and console.warn with recorders and watches for unhandled rejections while run is awaited.
async function quietly(run) {
  const said = [];
  const { error, warn } = console;
  const rejected = [];
  const onRejection = (reason) => rejected.push(reason);
  console.error = (...args) => said.push(['error', ...args]);
  console.warn = (...args) => said.push(['warn', ...args]);
  process.on('unhandledRejection', onRejection);
  try {
    await run();
    await new Promise((resolve) => setTimeout(resolve, 10));
  } finally {
    console.error = error;
    console.warn = warn;
    process.off('unhandledRejection', onRejection);
  }
  assert.deepEqual(said, [], 'nothing is logged');
  assert.deepEqual(rejected, [], 'no promise is left rejected');
}

test('makeSounds gives nothing without Web Audio, and works with only the older webkitAudioContext', () => {
  assert.equal(makeSounds({}, { isOn: always(true), isSpeaking: always(false) }), null);
  const audio = fakeAudio();
  const sounds = makeSounds({ webkitAudioContext: audio.FakeContext }, { isOn: always(true), isSpeaking: always(false) });
  sounds.unlock();
  sounds.play('solved');
  assert.equal(audio.contexts.length, 1);
  assert.equal(audio.started().length, EFFECTS.solved.length);
});

test('making the sounds creates no audio context', () => {
  const audio = fakeAudio();
  soundsOn(audio);
  assert.equal(audio.contexts.length, 0);
});

test('with sound off, unlock and play create no context and start nothing', () => {
  const audio = fakeAudio();
  const sounds = soundsOn(audio, { isOn: always(false) });
  sounds.unlock();
  sounds.play('solved');
  assert.equal(audio.contexts.length, 0);
  assert.equal(audio.oscillators.length, 0);
});

test('play before any unlock creates no context and starts nothing', () => {
  const audio = fakeAudio();
  soundsOn(audio).play('solved');
  assert.equal(audio.contexts.length, 0);
  assert.equal(audio.oscillators.length, 0);
});

test('unlock makes one context, resumes it while suspended, and a second unlock makes no second context', async () => {
  const audio = fakeAudio({ state: 'suspended' });
  const sounds = soundsOn(audio);
  sounds.unlock();
  assert.equal(audio.contexts.length, 1);
  assert.equal(audio.contexts[0].resumes, 1);
  sounds.unlock();
  assert.equal(audio.contexts.length, 1);
  assert.equal(audio.contexts[0].resumes, 2, 'still suspended, so it is asked again');
  audio.contexts[0].state = 'running';
  sounds.unlock();
  assert.equal(audio.contexts[0].resumes, 2, 'a running context is left alone');
});

test('a running context plays every note through its envelope into one gain at VOLUME into the speakers', () => {
  const audio = fakeAudio();
  const sounds = soundsOn(audio);
  sounds.unlock();
  sounds.play('solved');
  const [context] = audio.contexts;
  const started = audio.started();
  assert.equal(started.length, EFFECTS.solved.length);
  const outs = new Set();
  started.forEach((oscillator, i) => {
    const note = EFFECTS.solved[i];
    assert.equal(oscillator.type, note.wave);
    assert.equal(oscillator.frequency.value, note.freq);
    assert.equal(oscillator.started, context.currentTime + note.at);
    assert.equal(oscillator.connected.length, 1);
    const [envelope] = oscillator.connected;
    assert.equal(envelope.connected.length, 1);
    outs.add(envelope.connected[0]);
    assert.equal(oscillator.stops.length, 1);
    assert.ok(oscillator.stops[0] <= context.currentTime + 1, `note ${i} stops by a second after it starts`);
  });
  assert.equal(outs.size, 1, 'one gain sets the volume of every note');
  const [out] = outs;
  assert.equal(out.gain.value, VOLUME);
  assert.deepEqual(out.connected, [context.destination]);
});

for (const state of ['suspended', 'interrupted', 'closed']) {
  test(`a ${state} context plays nothing, and the skipped effect never plays once it runs`, () => {
    const audio = fakeAudio({ state });
    const sounds = soundsOn(audio);
    sounds.unlock();
    sounds.play('solved');
    assert.equal(audio.oscillators.length, 0);
    audio.contexts[0].state = 'running';
    sounds.unlock();
    assert.equal(audio.oscillators.length, 0);
  });
}

test('while a line is being read aloud, play starts nothing', () => {
  const audio = fakeAudio();
  const sounds = soundsOn(audio, { isSpeaking: always(true) });
  sounds.unlock();
  sounds.play('solved');
  assert.equal(audio.oscillators.length, 0);
});

test('turning sound off after audio started stops later effects from playing', () => {
  const audio = fakeAudio();
  let on = true;
  const sounds = soundsOn(audio, { isOn: () => on });
  sounds.unlock();
  on = false;
  sounds.play('solved');
  assert.equal(audio.oscillators.length, 0);
});

test('stop cuts off every note of the sounding effect, and stop with nothing sounding does nothing', () => {
  const audio = fakeAudio();
  const sounds = soundsOn(audio);
  sounds.stop();
  sounds.unlock();
  sounds.play('solved');
  assert.ok(audio.oscillators.every((o) => !audio.cutOff(o)));
  sounds.stop();
  assert.ok(audio.oscillators.every(audio.cutOff));
  const stopsBefore = audio.log.length;
  sounds.stop();
  assert.equal(audio.log.length, stopsBefore, 'a stopped effect is forgotten');
});

test('a second play cuts off the first effect before starting its own notes', () => {
  const audio = fakeAudio();
  const sounds = soundsOn(audio);
  sounds.unlock();
  sounds.play('solved');
  const first = [...audio.oscillators];
  sounds.play('solved');
  const second = audio.oscillators.slice(first.length);
  assert.equal(second.length, EFFECTS.solved.length);
  const firstSecondStart = audio.log.findIndex(([kind, o]) => kind === 'start' && second.includes(o));
  for (const oscillator of first) {
    const cut = audio.log.findIndex(([kind, o, time]) => kind === 'stop' && o === oscillator && time === undefined);
    assert.ok(cut !== -1 && cut < firstSecondStart);
  }
  assert.ok(second.every((o) => !audio.cutOff(o)));
});

test('a line starting to be read cuts off a sounding effect, and the line is still read in full', () => {
  const speech = fakeEnv();
  const speaker = makeSpeaker(speech.env);
  const audio = fakeAudio();
  const sounds = soundsOn(audio, { isSpeaking: speaker.isSpeaking });
  speaker.onStart(() => sounds.stop());
  sounds.unlock();
  sounds.play('solved');
  assert.equal(audio.started().length, EFFECTS.solved.length);
  speaker.line('Count up from 38.', () => {})();
  assert.ok(audio.oscillators.every(audio.cutOff));
  assert.deepEqual(speech.calls, [['cancel'], ['speak', 'Count up from 38.']], 'only the tap itself cancels');
  sounds.play('solved');
  assert.equal(audio.oscillators.length, EFFECTS.solved.length, 'no effect starts over the line');
  assert.deepEqual(speech.calls.at(-1), ['speak', 'Count up from 38.']);
});

test('a constructor that throws is caught, logs nothing, and the next unlock tries again', () =>
  quietly(() => {
    const audio = fakeAudio({ failConstructor: 1 });
    const sounds = soundsOn(audio);
    sounds.unlock();
    sounds.play('solved');
    assert.equal(audio.contexts.length, 0);
    sounds.unlock();
    assert.equal(audio.contexts.length, 1);
  }));

for (const resume of ['reject', 'throw']) {
  test(`a resume that ${resume}s is caught, logs nothing, and the next unlock tries again`, () =>
    quietly(() => {
      const audio = fakeAudio({ state: 'suspended', resume });
      const sounds = soundsOn(audio);
      sounds.unlock();
      sounds.play('solved');
      sounds.unlock();
      assert.equal(audio.contexts.length, 1);
      assert.equal(audio.contexts[0].resumes, 2);
      assert.equal(audio.oscillators.length, 0);
    }));
}

test('a createOscillator that throws is caught and logs nothing', () =>
  quietly(() => {
    const sounds = soundsOn(fakeAudio({ failOscillator: true }));
    sounds.unlock();
    sounds.play('solved');
    sounds.stop();
  }));

test('an effect that is not in EFFECTS throws, naming it and where to add it', () => {
  const sounds = soundsOn(fakeAudio());
  assert.throws(() => sounds.play('nope'), (error) => error instanceof Error
    && error.message.includes('nope') && error.message.includes('EFFECTS'));
});

test('every effect is quiet, short and made of well-formed notes, and the solve jingle rises', () => {
  assert.ok(VOLUME > 0 && VOLUME <= 0.25);
  for (const [name, notes] of Object.entries(EFFECTS)) {
    assert.ok(notes.length > 0, name);
    for (const { at, length, freq, wave } of notes) {
      assert.ok(at >= 0 && length > 0 && at + length <= 1, `${name} ends by a second`);
      assert.ok(freq > 0, name);
      assert.ok(['sine', 'square', 'sawtooth', 'triangle'].includes(wave), name);
    }
  }
  const pitches = EFFECTS.solved.map((note) => note.freq);
  assert.deepEqual(pitches, [...pitches].sort((a, b) => a - b));
});
