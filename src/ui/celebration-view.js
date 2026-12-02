import { drawExplorer } from './explorer-view.js';
import { drawHelper } from './helper-view.js';

// Where each piece of confetti comes to rest, in percent of the picture's width and height, and how far it turns on
// the way. Fixed rather than random, so every solve's burst is the same and a test can read it.
export const CONFETTI = [
  [6, 62, 220], [14, 88, -160], [22, 54, 300], [30, 80, -240], [38, 66, 180], [46, 92, -320], [54, 58, 260],
  [62, 84, -200], [70, 50, 340], [78, 76, -280], [86, 60, 200], [94, 86, -180], [18, 72, 240], [50, 74, -260],
  [82, 94, 320], [34, 96, -220],
];

// The picture never takes more than this, so it stays a small reward beside the ore line.
const MAX_HEIGHT = 140;
const MAX_WIDTH = 600;
// Room kept between the picture and anything it must not cover.
const GAP = 8;

// The banner's lines already say what was earned, so the picture is hidden from screen readers and holds no line or
// id that Next's description could pick up.
export const celebrationMarkup = (figures) => '<div class="celebration" aria-hidden="true">'
  + figures.map(({ move }) => `<div class="celebrate celebrate-${move}"></div>`).join('')
  + '<div class="confetti">'
  + CONFETTI.map(([x, y, turn]) => `<span class="confetti-piece" style="--x: ${x}; --y: ${y}; --turn: ${turn}deg"></span>`).join('')
  + '</div></div>';

// A figure fills 80% of its slot and is drawn at least 40px tall, so a slot under 50px shows nothing; the whole picture
// is left out then, confetti too.
const SMALLEST_SLOT = 50;

// The largest picture of `count` equal square slots that fits in `area` without meeting any of `blocks` (each kept GAP
// away), placed as near as it can be to `near`, the middle of the banner's lines and Next. All boxes are
// { left, top, right, bottom } in one coordinate space. Returns { left, top, width, height }, or null where the free
// space can't hold a slot of SMALLEST_SLOT.
export function celebrationBox(area, blocks, count, near) {
  const kept = blocks.map((b) => ({ left: b.left - GAP, top: b.top - GAP, right: b.right + GAP, bottom: b.bottom + GAP }));
  const edges = (lo, hi) => [...new Set([area[lo], area[hi], ...kept.flatMap((b) => [b[lo], b[hi]])])]
    .filter((v) => v >= area[lo] && v <= area[hi]).sort((p, q) => p - q);
  const xs = edges('left', 'right');
  const ys = edges('top', 'bottom');
  // The index of the first edge below y.
  const deeper = (y) => {
    let lo = 0;
    let hi = ys.length;
    while (lo < hi) {
      const mid = Math.floor((lo + hi) / 2);
      if (ys[mid] > y) hi = mid;
      else lo = mid + 1;
    }
    return lo;
  };
  let best = null;
  // Only a picture taller than the best so far, less half a pixel, can replace it, so a space that can't hold one that
  // tall is passed over unmeasured, and a space from each top edge is tried only as deep as it is free. A number line
  // counted in ones has dozens of labels, and measuring every space between them held the page for half a second. The
  // spaces left out are only ones that would lose, so the picture lands where it did when every space was measured.
  const mayWin = (height) => !best || height > best.height - 0.5;
  for (const [i, left] of xs.entries()) {
    for (const right of xs.slice(i + 1)) {
      const width = Math.min(right - left, MAX_WIDTH);
      const tallest = Math.min(MAX_HEIGHT, width / count);
      if (!mayWin(tallest)) continue;
      const across = kept.filter((b) => b.left < right && left < b.right);
      for (const top of ys) {
        if (!mayWin(Math.min(ys.at(-1) - top, tallest))) break;
        // A space from `top` across this span is free down to the first block below `top`, and no further.
        let floor = ys.at(-1);
        for (const b of across) if (b.bottom > top && b.top < floor) floor = b.top;
        if (floor <= top) continue;
        // Shallower spaces can't win, so the search starts at the first edge deep enough to.
        for (let k = best ? deeper(top + best.height - 0.5) : 0; k < ys.length && ys[k] <= floor; k++) {
          const bottom = ys[k];
          const height = Math.min(bottom - top, tallest);
          if (bottom <= top || !mayWin(height)) continue;
          const x = Math.min(Math.max(near.x - width / 2, left), right - width);
          const y = Math.min(Math.max(near.y - height / 2, top), bottom - height);
          const away = Math.hypot(x + width / 2 - near.x, y + height / 2 - near.y);
          // Within half a pixel of the largest, the picture nearer the banner's lines wins, then the larger one.
          const closer = height > best?.height - 0.5 && (away < best.away - 0.5 || (away <= best.away + 0.5 && height > best.height));
          if (!best || height > best.height + 0.5 || closer) {
            best = { left: x, top: y, width, height, away };
          }
        }
      }
    }
  }
  if (!best || best.height < SMALLEST_SLOT) return null;
  return { left: best.left, top: best.top, width: best.width, height: best.height };
}

const box = (rect) => ({ left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom });

// The part of an svg's box its drawing fills: the drawings here keep their shape, centred in the box.
function drawn(svg) {
  const rect = svg.getBoundingClientRect();
  const view = svg.viewBox.baseVal;
  if (!view || !view.width || !view.height) return box(rect);
  const scale = Math.min(rect.width / view.width, rect.height / view.height);
  const width = view.width * scale;
  const height = view.height * scale;
  const left = rect.left + (rect.width - width) / 2;
  const top = rect.top + (rect.height - height) / 2;
  return { left, top, right: left + width, bottom: top + height };
}

// What the picture must leave in sight: the banner's lines and Next, and the child's work. On the number line the
// banner already covers the tool, so only the line's numbers and hop sizes count there. Under the other tools that is
// every drawing, the written problem and every word in the tool.
function keepClear(tool, banner) {
  const kept = [...banner.querySelectorAll('p, .start')].map((el) => box(el.getBoundingClientRect()));
  const line = tool.querySelector('.nl-line');
  if (line) return [...kept, ...[...line.querySelectorAll('text')].map((t) => box(t.getBoundingClientRect()))];
  const outside = (node) => !banner.contains(node);
  kept.push(...[...tool.querySelectorAll('svg')].filter(outside).map(drawn));
  kept.push(...[...tool.querySelectorAll('.wf')].map((el) => box(el.getBoundingClientRect())));
  const words = document.createTreeWalker(tool, NodeFilter.SHOW_TEXT, {
    acceptNode: (node) => (outside(node) && !node.parentElement.closest('svg') && node.textContent.trim()
      ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT),
  });
  const range = document.createRange();
  for (let node = words.nextNode(); node; node = words.nextNode()) {
    range.selectNodeContents(node);
    kept.push(...[...range.getClientRects()].map(box));
  }
  return kept.filter((b) => b.right > b.left && b.bottom > b.top);
}

// Puts the picture in the largest free space over the tool. It is placed again whenever the tool or its drawings
// change size, so the first placing starts watching them; watching one again would report it again, without end.
function place(picture, watch, first) {
  const banner = picture.parentElement;
  const tool = banner?.closest('.tool');
  if (!tool || !picture.isConnected) {
    watch.disconnect();
    return;
  }
  const lines = [...banner.querySelectorAll('p, .start')].map((el) => el.getBoundingClientRect());
  const near = {
    x: (Math.min(...lines.map((r) => r.left)) + Math.max(...lines.map((r) => r.right))) / 2,
    y: (Math.min(...lines.map((r) => r.top)) + Math.max(...lines.map((r) => r.bottom))) / 2,
  };
  // On the number line the banner covers the tool; under the other tools it is a strip below it, and the picture
  // stays above the strip.
  const area = box(tool.getBoundingClientRect());
  if (!tool.querySelector('.nl-line')) area.bottom = banner.getBoundingClientRect().top;
  const found = celebrationBox(area, keepClear(tool, banner), picture.querySelectorAll('.celebrate').length, near);
  const origin = picture.offsetParent.getBoundingClientRect();
  const spot = found ?? { left: origin.left, top: origin.top, width: 0, height: 0 };
  picture.style.left = `${spot.left - origin.left}px`;
  picture.style.top = `${spot.top - origin.top}px`;
  picture.style.width = `${spot.width}px`;
  picture.style.height = `${spot.height}px`;
  if (first) for (const el of [tool, ...tool.querySelectorAll('svg, .wf')]) if (!banner.contains(el)) watch.observe(el);
}

export function drawCelebration(figures) {
  const wrap = document.createElement('div');
  wrap.innerHTML = celebrationMarkup(figures);
  const picture = wrap.firstElementChild;
  picture.querySelectorAll('.celebrate').forEach((slot, i) => {
    const { kind, id } = figures[i];
    const drawing = kind === 'explorer' ? drawExplorer(id) : drawHelper(id);
    // Each figure stands on the bottom of its slot, so it has room above it to hop.
    drawing.setAttribute('preserveAspectRatio', 'xMidYMax meet');
    slot.append(drawing);
  });
  // The tool's layout is only known once the banner is on the page, and it changes with the window.
  let first = true;
  const watch = new ResizeObserver(() => {
    place(picture, watch, first);
    first = false;
  });
  watch.observe(picture);
  return picture;
}
