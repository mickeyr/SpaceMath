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
export function fakeEnv({ cancelFires = 'nothing' } = {}) {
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
