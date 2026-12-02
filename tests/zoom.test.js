import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ZOOM_TOLERANCE, guardPinch, isZoomed } from '../src/ui/zoom.js';

test('a missing viewport is not zoomed', () => {
  assert.equal(isZoomed(undefined), false);
  assert.equal(isZoomed(null), false);
});

test('a scale up to 1 plus the tolerance is not zoomed', () => {
  assert.equal(isZoomed({ scale: 1 }), false);
  assert.equal(isZoomed({ scale: 1 + ZOOM_TOLERANCE }), false);
  assert.equal(isZoomed({ scale: 0.9 }), false);
});

test('a scale above 1 plus the tolerance is zoomed', () => {
  assert.equal(isZoomed({ scale: 1.02 }), true);
  assert.equal(isZoomed({ scale: 2 }), true);
});

// Stand-ins for the document and window: each records its listeners, and the root's class list is a set.
function page(viewport) {
  const listeners = {};
  const classes = new Set();
  const doc = {
    addEventListener: (type, listener) => { listeners[type] = listener; },
    documentElement: { classList: { toggle: (name, on) => (on ? classes.add(name) : classes.delete(name)) } },
  };
  const pinch = () => {
    let cancelled = false;
    listeners.gesturestart({ preventDefault: () => { cancelled = true; } });
    return cancelled;
  };
  guardPinch(doc, { visualViewport: viewport });
  return { zoomed: () => classes.has('zoomed'), pinch };
}

function viewport(scale) {
  const listeners = {};
  return {
    scale,
    addEventListener: (type, listener) => { listeners[type] = listener; },
    resize() { listeners.resize(); },
  };
}

test('pinch is cancelled at normal size, let through while zoomed, and cancelled again once back to normal', () => {
  const view = viewport(1);
  const { zoomed, pinch } = page(view);
  assert.equal(zoomed(), false);
  assert.equal(pinch(), true);

  view.scale = 2;
  view.resize();
  assert.equal(zoomed(), true);
  assert.equal(pinch(), false);

  view.scale = 1;
  view.resize();
  assert.equal(zoomed(), false);
  assert.equal(pinch(), true);
});

test('a page installed already zoomed in is marked zoomed straight away', () => {
  const { zoomed, pinch } = page(viewport(2));
  assert.equal(zoomed(), true);
  assert.equal(pinch(), false);
});

test('without a visual viewport the page is never marked zoomed and pinch is always cancelled', () => {
  const { zoomed, pinch } = page(undefined);
  assert.equal(zoomed(), false);
  assert.equal(pinch(), true);
  assert.equal(pinch(), true);
});
