// Safari settles at or a hair over 1 after a pinch back out, and 1% is far below any zoom a child would be stuck in.
export const ZOOM_TOLERANCE = 0.01;

export function isZoomed(viewport) {
  return viewport != null && viewport.scale > 1 + ZOOM_TOLERANCE;
}

// Pinch stays cancelled at normal size so stray gestures don't zoom the game, but a page that is already zoomed in
// (another screen, or the system's zoom) lets it through, so the child can always pinch back to normal size.
export function guardPinch(doc, win) {
  const viewport = win.visualViewport;
  doc.addEventListener('gesturestart', (event) => {
    if (!isZoomed(win.visualViewport)) event.preventDefault();
  });
  if (!viewport) return;
  const mark = () => doc.documentElement.classList.toggle('zoomed', isZoomed(viewport));
  mark();
  viewport.addEventListener('resize', mark);
}
