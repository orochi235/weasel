import { hangs, registeredBidi } from '@weasel-js/text';

/** One stretch of a typed line that reads one way: code points `[lo, hi)`, starting at `x`. */
interface Run { lo: number; hi: number; rtl: boolean; x: number; width: number }

/**
 * A line of typed text set against `right`, in the visual order the renderer
 * lays it out in: with a bidi engine registered, a right-to-left stretch reads
 * from its right end. Offsets are code points into the text.
 */
export interface TypedLine {
  /** Where the line's ink starts. */
  left: number;
  /** The caret's x at offset `i`: after the character before it, or before the first. */
  xAt(i: number): number;
  /** The spans `[from, to)` covers on screen, one per stretch it crosses, left to right. */
  spans(from: number, to: number): Array<[number, number]>;
  /** Which of `stops`, ascending offsets, has an edge nearest `x`. Where the direction changes an offset has two
   *  edges, after the character before it and before the one after it, and either counts. */
  nearest(x: number, stops: readonly number[]): number;
}

/** Stretches of `order` (visual positions) that are logically contiguous at one level, reading across positions
 *  absent from `order`: characters the engine dropped, such as a soft hyphen, which still sit between their
 *  neighbors when measured. */
function runsOf(order: readonly number[], levels: ArrayLike<number>): Array<Omit<Run, 'x' | 'width'>> {
  const shown = new Set(order);
  const gapless = (a: number, b: number) => {
    for (let c = Math.min(a, b) + 1; c < Math.max(a, b); c++) if (shown.has(c)) return false;
    return true;
  };
  const out: Array<Omit<Run, 'x' | 'width'>> = [];
  let prev = -2;
  for (const p of order) {
    const rtl = levels[p]! % 2 === 1;
    const last = out[out.length - 1];
    if (last !== undefined && last.rtl === rtl && (rtl ? p < prev : p > prev) && gapless(prev, p)) {
      if (rtl) last.lo = p; else last.hi = p + 1;
    } else {
      out.push({ lo: p, hi: p + 1, rtl });
    }
    prev = p;
  }
  return out;
}

/** The binary search for the last of `stops[lo..hi]` whose `at` is at most `x`, `at` rising with the index; lo - 1
 *  when none is. */
function lastAtMost(stops: readonly number[], lo: number, hi: number, x: number, at: (stop: number) => number): number {
  let a = lo, b = hi;
  while (a <= b) {
    const mid = (a + b) >> 1;
    if (at(stops[mid]!) <= x) a = mid + 1; else b = mid - 1;
  }
  return b;
}

/** `text` laid out with its ink ending at `right`, as the renderer right-aligns it, each stretch `measure`d as a whole. */
export function typedLine(text: string, right: number, measure: (text: string) => number): TypedLine {
  const chars = Array.from(text);
  const engine = registeredBidi();
  const slice = (lo: number, hi: number) => chars.slice(lo, hi).join('');
  let visual: Array<Omit<Run, 'x' | 'width'>>;
  let ltr = true;
  if (engine === null || chars.length === 0) {
    visual = [{ lo: 0, hi: chars.length, rtl: false }];
  } else {
    const { order, levels } = engine.reorder(engine.analyze(chars.map((c) => c.codePointAt(0)!), 'auto'), 0, chars.length);
    visual = runsOf(order, levels);
    ltr = levels[chars.length - 1]! % 2 === 0;
  }
  const widths = visual.map((r) => measure(slice(r.lo, r.hi)));
  // The renderer aligns a line on its ink: in a left-to-right paragraph its trailing white space hangs past `right`.
  let tail = chars.length;
  while (ltr && tail > 0 && hangs(chars[tail - 1]!.codePointAt(0)!)) tail--;
  const hung = tail < chars.length ? measure(slice(tail, chars.length)) : 0;
  const left = right - widths.reduce((a, b) => a + b, 0) + hung;
  const runs: Run[] = [];
  let x = left;
  visual.forEach((r, i) => { runs.push({ ...r, x, width: widths[i]! }); x += widths[i]!; });
  /** The x of the edge of `r` that `i` code points into it, logically, leave behind. Inside the run it is where the
   *  character at `i` starts, after the kerning that pulls it toward the one before. */
  const edge = (r: Run, i: number) => {
    const into = i <= r.lo ? 0 : i >= r.hi ? r.width : measure(slice(r.lo, i + 1)) - measure(chars[i]!);
    return r.rtl ? r.x + r.width - into : r.x + into;
  };
  const holding = (c: number) => runs.find((r) => c >= r.lo && c < r.hi);
  const xAt = (i: number) => {
    // A character the engine dropped (a formatting control) has no place; the caret takes the one before it.
    for (let c = i - 1; c >= 0; c--) {
      const r = holding(c);
      if (r !== undefined) return edge(r, c + 1);
    }
    for (let c = i; c < chars.length; c++) {
      const r = holding(c);
      if (r !== undefined) return edge(r, c);
    }
    return right;
  };
  return {
    left,
    xAt,
    spans(from, to) {
      const out: Array<[number, number]> = [];
      for (const r of runs) {
        const lo = Math.max(from, r.lo);
        const hi = Math.min(to, r.hi);
        if (lo >= hi) continue;
        const a = edge(r, lo);
        const b = edge(r, hi);
        out.push([Math.min(a, b), Math.max(a, b)]);
      }
      return out;
    },
    nearest(x, stops) {
      let best = stops[0] ?? 0;
      let gap = Infinity;
      const consider = (stop: number, at: number) => {
        const d = Math.abs(at - x);
        if (d < gap || (d === gap && stop < best)) { best = stop; gap = d; }
      };
      // Within a run an edge moves one way as the offset grows, so each run's nearest is found by halving.
      for (const r of runs) {
        let lo = 0;
        while (lo < stops.length && stops[lo]! < r.lo) lo++;
        let hi = lo - 1;
        while (hi + 1 < stops.length && stops[hi + 1]! <= r.hi) hi++;
        if (hi < lo) continue;
        const at = (s: number) => (r.rtl ? -edge(r, s) : edge(r, s));
        const k = lastAtMost(stops, lo, hi, r.rtl ? -x : x, at);
        for (const j of [k, k + 1]) if (j >= lo && j <= hi) consider(stops[j]!, edge(r, stops[j]!));
      }
      // An offset no run reaches, past characters the engine dropped at either end, sits where xAt puts it.
      for (const s of stops) if (!runs.some((r) => s >= r.lo && s <= r.hi)) consider(s, xAt(s));
      return best;
    },
  };
}
