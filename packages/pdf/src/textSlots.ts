/** Glyph slots of a text command, in its frame, and the clip that leaves them out of a replay of it. */
import { PathBuilder, type PolygonPath } from '@weasel-js/geom';

/** Glyphs of one line, side by side: their slots' span, in the command's frame. */
export interface SlotSpan {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** Adds `span` to `list`, widening its last item when that `joins` it on the same line, else opening one. */
export function addSlot<I, T extends I & SlotSpan>(list: I[], span: SlotSpan, joins: (last: I) => last is T, open: () => T): void {
  const last = list.at(-1);
  if (last !== undefined && joins(last) && last.y0 === span.y0 && last.y1 === span.y1) {
    last.x0 = Math.min(last.x0, span.x0);
    last.x1 = Math.max(last.x1, span.x1);
  } else list.push(Object.assign(open(), span));
}

/** How far past the laid-out lines a glyph's ink may reach and still be kept by {@link outsideSlots}'s clip. */
const REACH = 1e4;

/**
 * A clip covering `around`, grown by a reach no glyph's ink passes, less every span of `holes`: what a replay of
 * the command draws when the stream holds all of it but those glyphs. Cut into disjoint rectangles, so holes
 * that overlap (lines set closer than their boxes) still leave nothing of either.
 */
export function outsideSlots(around: SlotSpan, holes: readonly SlotSpan[]): PolygonPath {
  const [left, right] = [around.x0 - REACH, around.x1 + REACH];
  const ys = [...new Set([around.y0 - REACH, around.y1 + REACH, ...holes.flatMap((h) => [h.y0, h.y1])])].sort((a, b) => a - b);
  const b = new PathBuilder();
  const rect = (x0: number, y0: number, x1: number, y1: number) => {
    if (x1 > x0 && y1 > y0) b.moveTo(x0, y0).lineTo(x1, y0).lineTo(x1, y1).lineTo(x0, y1).close();
  };
  for (let i = 0; i + 1 < ys.length; i++) {
    const [y0, y1] = [ys[i]!, ys[i + 1]!];
    const cut = holes.filter((h) => h.y0 <= y0 && h.y1 >= y1).sort((p, q) => p.x0 - q.x0);
    let x = left;
    for (const h of cut) {
      rect(x, y0, h.x0, y1);
      x = Math.max(x, h.x1);
    }
    rect(x, y0, right, y1);
  }
  return b.setFillRule('nonzero').build();
}
