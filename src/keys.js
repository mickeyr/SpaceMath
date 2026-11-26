const TEXT_FIELDS = ['INPUT', 'TEXTAREA', 'SELECT'];

function isControl(active) {
  return active?.tagName === 'BUTTON' || (active?.tagName === 'A' && Boolean(active.href));
}

export function keypadKey(event, active, usable) {
  if (!usable || event.ctrlKey || event.altKey || event.metaKey) return null;
  if (TEXT_FIELDS.includes(active?.tagName) || active?.isContentEditable) return null;
  if (/^[0-9]$/.test(event.key)) return event.key;
  if (event.key === 'Backspace') return 'back';
  // A focused button or link already turns Enter into its own click.
  if (event.key === 'Enter' && !event.repeat && !isControl(active)) return 'enter';
  return null;
}
