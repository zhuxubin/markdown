/**
 * Helpers for dragging a row of the Document List: where the row lands and
 * how fast the list scrolls when the pointer nears its edges. Kept free of
 * DOM events so they run under jsdom.
 */

/** The vertical extent of a row, as `getBoundingClientRect` gives it. */
export interface RowRect {
  top: number;
  bottom: number;
}

/**
 * The slot among the rows `others` where a dragged row drops at vertical
 * position `y`: the number of other rows whose middle is above `y`. A slot of
 * 0 puts it before the first row; one equal to `others.length` puts it after
 * the last.
 */
export function dropSlot(others: readonly RowRect[], y: number): number {
  let slot = 0;
  for (const row of others) {
    if (y <= (row.top + row.bottom) / 2) break;
    slot++;
  }
  return slot;
}

/**
 * How far to scroll the list this frame while a drag's pointer is at
 * `pointerY`: negative near the top edge, positive near the bottom, 0 in
 * between.
 */
export function autoScrollDelta(
  pointerY: number,
  top: number,
  bottom: number,
  zone = 24,
  speed = 12,
): number {
  if (pointerY < top + zone) return -speed;
  if (pointerY > bottom - zone) return speed;
  return 0;
}
