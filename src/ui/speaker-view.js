import { makeSpeaker, speakerLabel } from '../speech.js';

const speaker = makeSpeaker(globalThis);

const ICON = '<svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true" focusable="false">'
  + '<path fill="currentColor" d="M3 9h4l5-4v14l-5-4H3z"/>'
  + '<path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>'
  + '</svg>';

// No speech in this browser means no button, so the screen is drawn as it would be without one. shown is the words the
// line shows, which name the button; pass them when they differ from the spoken text, or when text is a function.
export function speakerButton(text, shown = text) {
  if (!speaker) return null;
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'speaker';
  nameSpeaker(b, shown);
  b.setAttribute('aria-pressed', 'false');
  b.innerHTML = ICON;
  b.addEventListener('click', speaker.line(text, (on) => b.setAttribute('aria-pressed', String(on))));
  return b;
}

// For a line rewritten in place under the same button, so its name never lags behind the words.
export function nameSpeaker(button, shown) {
  button.setAttribute('aria-label', speakerLabel(shown));
}

export function stopSpeaking() {
  speaker?.stop();
}

export function isSpeaking() {
  return speaker?.isSpeaking() ?? false;
}

export function onSpeechStart(listener) {
  speaker?.onStart(listener);
}

// A message rewritten in place gets a fresh button for each text, beside it rather than inside it, so a screen reader
// never reads the button's label as part of the message. Only this line's own speech is stopped, so a rewrite never cuts
// off another line speaking on the page.
export function speakerLine(message) {
  const line = document.createElement('div');
  line.className = speaker ? 'message-line can-speak' : 'message-line';
  line.append(message);
  let button = null;
  const stop = () => {
    if (button?.getAttribute('aria-pressed') === 'true') stopSpeaking();
    button?.remove();
    button = null;
  };
  const update = (text) => {
    stop();
    button = text ? speakerButton(text) : null;
    if (button) line.prepend(button);
  };
  return { line, update, stop };
}
