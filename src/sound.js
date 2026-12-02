// Every effect is made here with the Web Audio API, so the game ships no sound files and loads nothing for them.

// Well below full, so an effect sits under the read-aloud voice.
export const VOLUME = 0.15;

// Each note is { at, length } in seconds from the effect's start, its pitch in Hz and its oscillator wave. A note with
// `to` slides from `freq` to that pitch in Hz by its end.
export const EFFECTS = {
  // C, E, G, then the high C held: a short run up that sounds like "done!".
  solved: [
    { at: 0, length: 0.12, freq: 523.25, wave: 'triangle' },
    { at: 0.1, length: 0.12, freq: 659.25, wave: 'triangle' },
    { at: 0.2, length: 0.12, freq: 783.99, wave: 'triangle' },
    { at: 0.3, length: 0.45, freq: 1046.5, wave: 'triangle' },
  ],
  // Three even beeps, like a computer calling for attention.
  signal: [
    { at: 0, length: 0.1, freq: 880, wave: 'square' },
    { at: 0.18, length: 0.1, freq: 880, wave: 'square' },
    { at: 0.36, length: 0.1, freq: 880, wave: 'square' },
  ],
  // A low buzz climbing under a whoosh that climbs faster: the engines firing and the rocket rising. The whoosh comes
  // in once the buzz has faded, so the two together stay near VOLUME.
  liftoff: [
    { at: 0, length: 0.95, freq: 55, to: 110, wave: 'sawtooth' },
    { at: 0.2, length: 0.75, freq: 300, to: 1200, wave: 'triangle' },
  ],
  // The engines winding down, then a low thump as the legs touch the ground.
  landing: [
    { at: 0, length: 0.4, freq: 600, to: 200, wave: 'triangle' },
    { at: 0.4, length: 0.4, freq: 110, to: 40, wave: 'sawtooth' },
  ],
  // Short blips at uneven pitches and gaps, so they crackle like a radio finding its station.
  radio: [
    { at: 0, length: 0.04, freq: 1800, wave: 'square' },
    { at: 0.06, length: 0.03, freq: 900, wave: 'square' },
    { at: 0.1, length: 0.05, freq: 2400, wave: 'square' },
    { at: 0.19, length: 0.03, freq: 1200, wave: 'square' },
    { at: 0.24, length: 0.06, freq: 3000, wave: 'square' },
    { at: 0.33, length: 0.03, freq: 700, wave: 'square' },
    { at: 0.37, length: 0.05, freq: 2000, wave: 'square' },
    { at: 0.45, length: 0.04, freq: 1500, wave: 'square' },
  ],
  // A, then the E above it held: a bright two-note bell, "ding-ding!", for something new got.
  unlocked: [
    { at: 0, length: 0.15, freq: 880, wave: 'sine' },
    { at: 0.15, length: 0.6, freq: 1318.51, wave: 'sine' },
  ],
};

// The story scenes that sound, each by the effect of its own name. Every other scene, story break and ending panel is
// silent.
const SCENE_SOUNDS = Object.freeze(['signal', 'liftoff', 'landing', 'radio']);

export const sceneSound = (id) => (SCENE_SOUNDS.includes(id) ? id : null);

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
      for (const { at, length, freq, to, wave } of notes) {
        const start = now + at;
        const end = start + length;
        const oscillator = context.createOscillator();
        oscillator.type = wave;
        if (to === undefined) {
          oscillator.frequency.value = freq;
        } else {
          oscillator.frequency.setValueAtTime(freq, start);
          oscillator.frequency.exponentialRampToValueAtTime(to, end);
        }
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
