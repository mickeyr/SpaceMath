import { makeSpeaker } from '../speech.js';

const speaker = makeSpeaker(globalThis);

const ICON = '<svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true" focusable="false">'
  + '<path fill="currentColor" d="M3 9h4l5-4v14l-5-4H3z"/>'
  + '<path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>'
  + '</svg>';

// No speech in this browser means no button, so the screen is drawn as it would be without one.
export function speakerButton(text) {
  if (!speaker) return null;
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'speaker';
  b.setAttribute('aria-label', 'Read aloud');
  b.setAttribute('aria-pressed', 'false');
  b.innerHTML = ICON;
  b.addEventListener('click', speaker.line(text, (on) => b.setAttribute('aria-pressed', String(on))));
  return b;
}

export function stopSpeaking() {
  speaker?.stop();
}
