import { keypadKey } from '../keys.js';

// Each keypad's typing functions, found from its root, so a keypad that has left the page is simply never found again.
const actions = new WeakMap();
let listening = false;

function key(label, className, onClick) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = `key ${className}`;
  b.textContent = label;
  b.addEventListener('click', onClick);
  return b;
}

// One page-wide listener rather than one per keypad, so a replaced keypad can never answer a key as well.
function onKeydown(event) {
  const keypad = [...document.querySelectorAll('.keypad')].find((k) => k.closest('[hidden], [inert]') === null);
  const active = document.activeElement;
  const onKey = Boolean(keypad?.contains(active) && active.matches('.key-digit, .key-back'));
  const shares = Boolean(active?.matches?.('[data-keypad-enter]'));
  const pressed = keypadKey(event, active, Boolean(keypad), onKey, shares);
  if (pressed === null) return;
  const { typeDigit, deleteLast, enter } = actions.get(keypad);
  if (pressed === 'back') deleteLast();
  else if (pressed === 'enter') {
    // On a focused key an unused Enter is still prevented, or the key would take it as a press. On a control that shares
    // Enter, an unused Enter is left to the control, so with nothing typed it presses it.
    if (!enter() && !onKey) return;
  } else typeDigit(pressed);
  event.preventDefault();
}

// Enter clicks a button on every key-down, and ✓ hands focus to 1, so a held Enter's repeats would type 1s.
export function heldEnter(event) {
  return event.key === 'Enter' && event.repeat === true;
}

// For a control beside the keypad that keeps focus while the child types, such as the number line's Hop button. Enter on
// it checks a typed number as ✓ would, and with nothing typed is left to the control. A held Enter's repeats are
// cancelled, as the control would take each one as a press.
export function shareEnter(control) {
  control.setAttribute('data-keypad-enter', '');
  control.addEventListener('keydown', (event) => {
    if (heldEnter(event)) event.preventDefault();
  });
}

export function createKeypad({ onSubmit, maxDigits = 3 }) {
  if (!listening) {
    document.addEventListener('keydown', onKeydown);
    listening = true;
  }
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
  const typeDigit = (d) => {
    if (value.length < maxDigits) value += d;
    update();
  };
  const deleteLast = () => {
    value = value.slice(0, -1);
    update();
  };
  const enter = () => {
    if (value === '') return false;
    // ✓ disables itself below, and browsers disagree on when a disabled button drops focus, so focus moves to 1 first.
    if (document.activeElement === submit) keys.querySelector('.key-digit').focus();
    const n = Number(value);
    value = '';
    update();
    onSubmit(n);
    return true;
  };
  const digit = (d) => key(d, 'key-digit', () => typeDigit(d));
  const back = key('⌫', 'key-back', deleteLast);
  back.setAttribute('aria-label', 'Delete');
  const submit = key('✓', 'key-submit', enter);
  submit.setAttribute('aria-label', 'Enter');

  const keys = document.createElement('div');
  keys.className = 'keypad-keys';
  keys.append(...'123456789'.split('').map(digit), back, digit('0'), submit);
  root.append(display, keys);
  update();
  actions.set(root, { typeDigit, deleteLast, enter });
  return root;
}
