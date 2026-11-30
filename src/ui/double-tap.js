// iPad Safari zooms on a quick second tap even where touch-action and the cancelled pinch say not to, so the play
// screen cancels that second lift instead. Safari's double-tap window is shorter than this, so every zoom is caught.
export const DOUBLE_TAP_MS = 500;

export function cancelsTap(lastLift, { time, down, lifted, inPlay }) {
  return inPlay && down === 0 && lifted === 1 && lastLift !== null && time - lastLift < DOUBLE_TAP_MS;
}

export function liftsInside(rect, point) {
  return point.x >= rect.left && point.x <= rect.right && point.y >= rect.top && point.y <= rect.bottom;
}

export function guardDoubleTap(doc) {
  let lastLift = null;
  const inPlay = new WeakMap();
  const onLift = (event) => {
    const lift = {
      time: event.timeStamp,
      down: event.touches.length,
      lifted: event.changedTouches.length,
      inPlay: inPlay.get(event.target) === true,
    };
    const cancels = cancelsTap(lastLift, lift);
    if (lift.down === 0 && lift.lifted === 1) lastLift = lift.time;
    if (!cancels) return;
    event.preventDefault();
    // Cancelling the lift also cancels the click it would have made, so the tapped control is pressed here, and only
    // where a native tap would have pressed it: the finger lifted on the control it went down on.
    const control = event.target.closest('button, a');
    const touch = event.changedTouches[0];
    if (control?.isConnected && liftsInside(control.getBoundingClientRect(), { x: touch.clientX, y: touch.clientY })) {
      control.click();
    }
  };
  // A touch's end goes to the element it started on even when that element has left the page, and the disk table
  // redraws the touched column on pointerup, before touchend, so the lift is heard on the element itself, and whether
  // it is on the play screen is read while it still is.
  doc.addEventListener('touchstart', (event) => {
    inPlay.set(event.target, event.target.closest('.play') !== null);
    event.target.addEventListener('touchend', onLift, { passive: false });
  });
}
