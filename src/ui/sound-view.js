// The start screen's sound switch: two joined music notes when on, the same notes struck through when off. Notes, not a
// speaker, because the read-aloud button on the same screen is a speaker and still reads with effects off. The
// switch's name and aria-checked say the state, so the picture is hidden from screen readers.
const NOTES = '<path fill="currentColor" d="M8.5 7.2 20 4.6v11.6a3.2 2.6 0 1 1-2-2.4V8.4l-7.5 1.7v8.1a3.2 2.6 0 1 1-2-2.4z"/>';
// The mask cuts a gap along the stroke, so the stroke reads apart from the notes on any button colour.
const STRUCK = '<mask id="sound-mark-gap"><rect width="24" height="24" fill="#fff"/>'
  + '<path stroke="#000" stroke-width="6" stroke-linecap="round" d="M3 3l18 18"/></mask>'
  + '<g mask="url(#sound-mark-gap)">' + NOTES + '</g>'
  + '<path fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" d="M3 3l18 18"/>';

export function soundMark(on) {
  return '<svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true" focusable="false">'
    + (on ? NOTES : STRUCK) + '</svg>';
}
