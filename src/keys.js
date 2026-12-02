const TEXT_FIELDS = ['INPUT', 'TEXTAREA', 'SELECT'];

function isControl(active) {
  return active?.tagName === 'BUTTON' || (active?.tagName === 'A' && Boolean(active.href));
}

// onKeypadKey: active is one of the usable keypad's own digit or ⌫ keys. sharesEnter: active is a control beside the
// keypad that hands Enter to it, such as the number line's Hop button, which keeps focus while the child types.
export function keypadKey(event, active, usable, onKeypadKey = false, sharesEnter = false) {
  if (!usable || event.ctrlKey || event.altKey || event.metaKey) return null;
  if (TEXT_FIELDS.includes(active?.tagName) || active?.isContentEditable) return null;
  if (/^[0-9]$/.test(event.key)) return event.key;
  if (event.key === 'Backspace') return 'back';
  // A focused button or link already turns Enter into its own click. A digit or ⌫ key is let off, so a player who
  // tapped a key and then types still checks with Enter, and Space still presses the key.
  if (event.key === 'Enter' && !event.repeat && (onKeypadKey || sharesEnter || !isControl(active))) return 'enter';
  return null;
}
