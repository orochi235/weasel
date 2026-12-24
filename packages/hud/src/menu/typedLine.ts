import { hangs } from '@weasel-js/text';
import type { TextLine } from './textWidth';

/** Where a caret stands: code-point offset `at`, drawn after the character before it, or with `onNext` before the
 *  one after it. The two are apart only where the direction changes at `at`, and there `onNext` is kept. */
export interface CaretPlace { at: number; onNext?: true }

/**
 * A line of typed text set against `right`, in the visual order the renderer
 * lays it out in: with a bidi engine registered, a right-to-left stretch reads
 * from its right end. Offsets are code points into the text.
 */
export interface TypedLine {
  /** Where the line's ink starts. */
  inkLeft: number;
  /** Where the line starts, including hung whitespace. */
  left: number;
  /** Whether the paragraph reads right to left. */
  rtl: boolean;
  /** The caret's x at offset `i`: after the character before it, or before the first; with `onNext`, before the
   *  character after it. */
  xAt(i: number, onNext?: boolean): number;
  /** The spans `[from, to)` covers on screen, left to right, touching ones joined. */
  spans(from: number, to: number): Array<[number, number]>;
  /** The place at one of `stops`, ascending offsets, nearest `x`. Where the direction changes an offset has two
   *  edges, after the character before it and before the one after it, and either counts. */
  nearest(x: number, stops: readonly number[]): CaretPlace;
  /** The place one cluster left (`dir` -1) or right (1) of `from` on screen, crossing the cluster drawn beside it;
   *  `stops` are the cluster boundaries. `from` itself at the line's end. */
  step(stops: readonly number[], from: CaretPlace, dir: -1 | 1): CaretPlace;
}

/** A cluster `[lo, hi)` of a line, the box `[x0, x1]` it is drawn in, and its direction. */
interface Drawn { lo: number; hi: number; x0: number; x1: number; rtl: boolean }

/** `text`, laid out as `line`, with its ink ending at `right`, as the renderer right-aligns it. */
export function typedLine(text: string, right: number, line: TextLine): TypedLine {
  const cells = line.cells;
  const cps = Array.from(text, (c) => c.codePointAt(0)!);
  const n = cells.length;
  // The renderer aligns a line on its ink: its trailing white space hangs past `right`, or, in a right-to-left
  // paragraph, reorders to the left and hangs off that side.
  let hung = 0;
  for (let k = n - 1; k >= 0 && hangs(cps[k]!); k--) hung += cells[k]!.width;
  const origin = right - line.width + (line.rtl ? 0 : hung);
  /** The x of the side of cell `k` logically after it, or before it. */
  const after = (k: number) => origin + cells[k]!.x + (cells[k]!.rtl ? 0 : cells[k]!.width);
  const before = (k: number) => origin + cells[k]!.x + (cells[k]!.rtl ? cells[k]!.width : 0);
  const xAt = (i: number, onNext = false) =>
    (onNext && i >= 0 && i < n ? before(i) : i > 0 && i <= n ? after(i - 1) : n > 0 ? before(0) : right);
  /** `p`, with `onNext` only where it puts the caret somewhere else. */
  const placed = (at: number, onNext = false): CaretPlace =>
    (onNext && at > 0 && at < n && Math.abs(before(at) - after(at - 1)) > 1e-9 ? { at, onNext: true } : { at });
  const same = (a: CaretPlace, b: CaretPlace) => a.at === b.at && a.onNext === b.onNext;
  return {
    left: origin,
    inkLeft: origin + (line.rtl ? hung : 0),
    rtl: line.rtl,
    xAt,
    spans(from, to) {
      const out: Array<[number, number]> = [];
      const boxes = cells.slice(Math.max(0, from), Math.min(n, to)).filter((c) => c.width > 0)
        .map((c) => [origin + c.x, origin + c.x + c.width] as [number, number]).sort((a, b) => a[0] - b[0]);
      for (const b of boxes) {
        const last = out[out.length - 1];
        if (last !== undefined && b[0] - last[1] < 1e-6) last[1] = Math.max(last[1], b[1]);
        else out.push(b);
      }
      return out;
    },
    nearest(x, stops) {
      let best: CaretPlace = { at: stops[0] ?? 0 };
      let gap = Infinity;
      for (const s of stops) {
        for (const p of [placed(s), placed(s, true)]) {
          const d = Math.abs(xAt(p.at, p.onNext) - x);
          if (d < gap) { best = p; gap = d; }
        }
      }
      return best;
    },
    step(stops, from, dir) {
      // The clusters in the order they are drawn, left to right.
      const drawn: Drawn[] = [];
      for (let j = 1; j < stops.length; j++) {
        const lo = stops[j - 1]!, hi = stops[j]!;
        const box = cells.slice(lo, hi);
        drawn.push({
          lo, hi, rtl: box[0]?.rtl ?? false,
          x0: Math.min(...box.map((c) => c.x)), x1: Math.max(...box.map((c) => c.x + c.width)),
        });
      }
      drawn.sort((a, b) => a.x0 + a.x1 - (b.x0 + b.x1) || (a.rtl ? b.lo - a.lo : a.lo - b.lo));
      const leftOf = (c: Drawn) => (c.rtl ? placed(c.hi) : placed(c.lo, true));
      const rightOf = (c: Drawn) => (c.rtl ? placed(c.lo, true) : placed(c.hi));
      // The gaps between drawn clusters the caret can stand in; the one it stands in, from the far side of the
      // direction it moves, so a cluster drawn with no width is crossed too.
      const at = placed(from.at, from.onNext === true);
      const holds = (k: number) => (k > 0 && same(rightOf(drawn[k - 1]!), at)) || (k < drawn.length && same(leftOf(drawn[k]!), at));
      const gaps = Array.from({ length: drawn.length + 1 }, (_, k) => k).filter(holds);
      const k = gaps.length > 0 ? (dir > 0 ? gaps[gaps.length - 1]! : gaps[0]!) : nearestGap(drawn, xAt(at.at, at.onNext) - origin);
      if (dir > 0) return k < drawn.length ? rightOf(drawn[k]!) : at;
      return k > 0 ? leftOf(drawn[k - 1]!) : at;
    },
  };
}

/** The gap between drawn clusters nearest line-local `x`: 0 before the first, `drawn.length` after the last. */
function nearestGap(drawn: readonly Drawn[], x: number): number {
  const edge = (k: number) => (k === 0 ? drawn[0]?.x0 ?? 0 : drawn[k - 1]!.x1);
  let best = 0;
  for (let k = 1; k <= drawn.length; k++) if (Math.abs(edge(k) - x) < Math.abs(edge(best) - x)) best = k;
  return best;
}
