// Every line lies inside the span and the lines share one alignment, so the widest line runs from the leftmost rect edge
// to the rightmost one, however many rects a line (text, then a badge) is split into.
export function widestLine(rects) {
  if (rects.length === 0) return 0;
  const left = Math.min(...rects.map((rect) => rect.left));
  const right = Math.max(...rects.map((rect) => rect.right));
  return Math.ceil(right - left);
}
