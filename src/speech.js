// One speaker serves every button on the page, so two lines never speak at once.
export function makeSpeaker(env) {
  const { speechSynthesis: synth, SpeechSynthesisUtterance: Utterance } = env;
  if (!synth || !Utterance) return null;
  let speaking = null;
  const starts = [];

  // Forgets the speaking line before cancelling: browsers differ in whether cancel() fires the cancelled utterance's
  // end or error, and when, so that event must find nothing to reset.
  function stop() {
    const was = speaking;
    speaking = null;
    synth.cancel();
    if (was) was.onChange(false);
  }

  // text may be a function, read at each tap that starts speech, for a line whose words change while it is on screen.
  function line(text, onChange) {
    return function tap() {
      const wasMe = speaking?.tap === tap;
      stop();
      if (wasMe) return;
      const utterance = new Utterance(typeof text === 'function' ? text() : text);
      const ended = () => {
        if (speaking?.utterance !== utterance) return;
        speaking = null;
        onChange(false);
      };
      utterance.onend = ended;
      utterance.onerror = ended;
      // Marked as speaking before speak(), so an error fired at once still resets this line.
      speaking = { tap, utterance, onChange };
      onChange(true);
      for (const listener of starts) listener();
      synth.speak(utterance);
    };
  }

  const isSpeaking = () => speaking !== null;
  const onStart = (listener) => void starts.push(listener);

  return { line, stop, isSpeaking, onStart };
}

// A button's name is its line's first words, so buttons side by side never sound alike, and short, so the line itself
// is not heard twice in full. A blank line, such as a lesson's before its first step, gets the plain name.
export function speakerLabel(shown) {
  if (typeof shown !== 'string') {
    const got = typeof shown === 'function' ? 'a function' : JSON.stringify(shown) ?? String(shown);
    throw new Error(`A speaker button is named from its line, but got ${got}: pass the line's shown text as a string.`);
  }
  const words = shown.trim().split(/\s+/).slice(0, 4).join(' ');
  return words === '' ? 'Read aloud' : `Read aloud: ${words}`;
}
