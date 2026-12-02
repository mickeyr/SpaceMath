// Every effect is made here with the Web Audio API, so the game ships no sound files and loads nothing for them.

// Well below full, so an effect sits under the read-aloud voice.
export const VOLUME = 0.15;

// Each note is { at, length } in seconds from the effect's start, its pitch in Hz and its oscillator wave.
export const EFFECTS = {
  // C, E, G, then the high C held: a short run up that sounds like "done!".
  solved: [
    { at: 0, length: 0.12, freq: 523.25, wave: 'triangle' },
    { at: 0.1, length: 0.12, freq: 659.25, wave: 'triangle' },
    { at: 0.2, length: 0.12, freq: 783.99, wave: 'triangle' },
    { at: 0.3, length: 0.45, freq: 1046.5, wave: 'triangle' },
  ],
};

const ATTACK = 0.01;
const SILENT = 0.001;

// One sound player serves the page. Sound is extra, so every audio failure is swallowed: the game plays on silently.
export function makeSounds(env, { isOn, isSpeaking }) {
  const Context = env.AudioContext ?? env.webkitAudioContext;
  if (!Context) return null;
  let context = null;
  let sounding = [];

  // iPad Safari starts or resumes audio only inside a tap or key press, so this runs from those and nowhere else.
  function unlock() {
    if (!isOn()) return;
    try {
      context ??= new Context();
      if (context.state !== 'running') context.resume().catch(() => {});
    } catch {
      // Left as it is, so the next tap or key press tries again.
    }
  }

  function stop() {
    for (const oscillator of sounding) {
      try {
        oscillator.stop();
      } catch {
        // Already stopped.
      }
    }
    sounding = [];
  }

  // A skipped effect is dropped, never queued: a jingle that arrives after its moment is only noise.
  function play(name) {
    const notes = EFFECTS[name];
    if (!notes) throw new Error(`There is no sound effect named "${name}": add it to EFFECTS in src/sound.js first.`);
    if (!isOn() || isSpeaking() || context?.state !== 'running') return;
    stop();
    try {
      const out = context.createGain();
      out.gain.value = VOLUME;
      out.connect(context.destination);
      const now = context.currentTime;
      for (const { at, length, freq, wave } of notes) {
        const start = now + at;
        const end = start + length;
        const oscillator = context.createOscillator();
        oscillator.type = wave;
        oscillator.frequency.value = freq;
        // A fast rise and a fade to near silence, so no note starts or ends with a click.
        const envelope = context.createGain();
        envelope.gain.setValueAtTime(0, start);
        envelope.gain.linearRampToValueAtTime(1, start + ATTACK);
        envelope.gain.exponentialRampToValueAtTime(SILENT, end);
        oscillator.connect(envelope);
        envelope.connect(out);
        oscillator.start(start);
        sounding.push(oscillator);
        oscillator.stop(end);
      }
    } catch {
      // Whatever notes did start still stop with the next stop() or play().
    }
  }

  return { unlock, play, stop };
}
