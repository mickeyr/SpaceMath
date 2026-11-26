function key(label, className, onClick) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = `key ${className}`;
  b.textContent = label;
  b.addEventListener('click', onClick);
  return b;
}

// Enter clicks a button on every key-down, and ✓ hands focus to 1, so a held Enter's repeats would type 1s.
export function heldEnter(event) {
  return event.key === 'Enter' && event.repeat === true;
}

export function createKeypad({ onSubmit, maxDigits = 3 }) {
  let value = '';
  const root = document.createElement('div');
  root.className = 'keypad';
  root.addEventListener('keydown', (event) => {
    if (heldEnter(event)) event.preventDefault();
  });
  const display = document.createElement('output');
  display.className = 'keypad-display';

  const update = () => {
    display.textContent = value;
    submit.disabled = value === '';
  };
  const digit = (d) => key(d, 'key-digit', () => {
    if (value.length < maxDigits) value += d;
    update();
  });
  const back = key('⌫', 'key-back', () => {
    value = value.slice(0, -1);
    update();
  });
  back.setAttribute('aria-label', 'Delete');
  const submit = key('✓', 'key-submit', () => {
    if (value === '') return;
    // ✓ disables itself below, and browsers disagree on when a disabled button drops focus, so focus moves to 1 first.
    if (document.activeElement === submit) keys.querySelector('.key-digit').focus();
    const n = Number(value);
    value = '';
    update();
    onSubmit(n);
  });
  submit.setAttribute('aria-label', 'Enter');

  const keys = document.createElement('div');
  keys.className = 'keypad-keys';
  keys.append(...'123456789'.split('').map(digit), back, digit('0'), submit);
  root.append(display, keys);
  update();
  return root;
}
