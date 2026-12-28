/** Add `items` to the end of `out`. A text has a run per glyph at most, too many to pass `push` as arguments. */
export function appendAll<T>(out: T[], items: readonly T[]): void {
  for (const item of items) out.push(item);
}

/** Put `items` in place of everything in `out` from `start`. */
export function replaceFrom<T>(out: T[], start: number, items: readonly T[]): void {
  out.length = start;
  appendAll(out, items);
}
