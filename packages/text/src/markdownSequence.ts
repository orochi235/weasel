/**
 * The runs `layoutCanvasRuns` sets, as one sequence of code points, and the
 * spans of their texts a line is drawn in.
 */
import { graphemeEnds, trackedEnd } from './measure/graphemes';
import type { LineOrder } from './layout/bidi/bidiLines';
import type { RunCluster } from './markdownText';

/** The code points of a layout's runs in one sequence. */
export interface RunSequence {
  cps: number[];
  /** Per code point, its run and its UTF-16 span in that run's text. */
  runOf: number[];
  startOf: number[];
  endOf: number[];
  /** Per run, where its text opens in the runs' texts joined. */
  runBase: number[];
  /** Per UTF-16 offset into the texts joined, how many tracked grapheme clusters close at or before it. */
  closed: Uint32Array;
  /** Per UTF-16 offset into the texts joined, whether a grapheme cluster closes there: 0 none, 1 an untracked one, 2 a tracked one. */
  ends: Uint8Array;
}

/** A UTF-16 span of one run's text, set on a line; `hyphen` when it closes a
 *  line wrapped at the soft hyphen it ends in, which draws as U+2010, and
 *  `direction` where a bidi engine ordered its line: the way its level reads. */
export interface Piece { run: number; start: number; end: number; hyphen?: boolean; direction?: 'ltr' | 'rtl' }

/** `runs` as one sequence. Clusters are found across the texts joined, since
 *  a run boundary can fall inside one, as `measureRuns` finds them on the GL tier. */
export function sequenceOf(runs: readonly { text: string }[]): RunSequence {
  const cps: number[] = [];
  const runOf: number[] = [];
  const startOf: number[] = [];
  const endOf: number[] = [];
  const runBase: number[] = [];
  let joined = '';
  runs.forEach((r, ri) => {
    runBase.push(joined.length);
    joined += r.text;
    let at = 0;
    for (const ch of r.text) {
      cps.push(ch.codePointAt(0)!);
      runOf.push(ri);
      startOf.push(at);
      at += ch.length;
      endOf.push(at);
    }
  });
  const closed = new Uint32Array(joined.length + 1);
  const ends = new Uint8Array(joined.length + 1);
  let start = 0;
  for (const end of graphemeEnds(joined)) {
    const tracked = trackedEnd(joined, start, end);
    ends[end] = tracked ? 2 : 1;
    if (tracked) closed[end] = 1;
    start = end;
  }
  for (let i = 1; i < closed.length; i++) closed[i] += closed[i - 1];
  return { cps, runOf, startOf, endOf, runBase, closed, ends };
}

/** The grapheme clusters closing in `p`, as offsets into its text, the last at its end: a cluster
 *  the next run continues ends there untracked. A hyphen it closes on is tracked. */
export function clustersOf(seq: RunSequence, p: Piece): RunCluster[] {
  const base = seq.runBase[p.run] + p.start;
  const length = p.end - p.start;
  const out: RunCluster[] = [];
  for (let o = 1; o <= length; o++) {
    const at = seq.ends[base + o];
    if (at !== 0) out.push({ end: o, tracked: at === 2 });
  }
  if (out.length === 0 || out[out.length - 1].end !== length) out.push({ end: length, tracked: false });
  if (p.hyphen) out[out.length - 1].tracked = true;
  return out;
}

/** How many tracked grapheme clusters close inside `p`: how many times its run's
 *  tracking follows it, the hyphen it closes on included. */
export function clustersIn(seq: RunSequence, p: Piece): number {
  const base = seq.runBase[p.run];
  return seq.closed[base + p.end] - seq.closed[base + p.start] + (p.hyphen ? 1 : 0);
}

/** Whether code point `k` continues the span code point `k - 1` is set in: the same run, side by side in
 *  its text, and neither a tab, which is always a span of its own. */
export function continuesPiece(seq: RunSequence, k: number): boolean {
  const { cps, runOf, startOf, endOf } = seq;
  return k > 0 && runOf[k - 1] === runOf[k] && endOf[k - 1] === startOf[k] && cps[k] !== 9 && cps[k - 1] !== 9;
}

/** Code points `[from, to)` as spans of their runs' texts, a tab always a span of its own. */
export function piecesOf(seq: RunSequence, from: number, to: number): Piece[] {
  const { runOf, startOf, endOf } = seq;
  const out: Piece[] = [];
  for (let k = from; k < to; k++) {
    if (k > from && continuesPiece(seq, k)) {
      const last = out[out.length - 1];
      out[out.length - 1] = { ...last, end: endOf[k] };
    } else {
      out.push({ run: runOf[k], start: startOf[k], end: endOf[k] });
    }
  }
  return out;
}

/**
 * The line of code points opening at `from` that `order` orders, as spans of
 * their runs' texts in visual order, left to right. A span holds code points
 * of one run at one level that stand side by side in its text, so the canvas
 * orders each one itself, read in the direction its level reads; a tab is a
 * span of its own.
 */
export function visualPiecesOf(seq: RunSequence, from: number, order: LineOrder): Piece[] {
  const { cps, runOf, startOf, endOf } = seq;
  const out: Piece[] = [];
  let prev = -1;
  for (const pos of order.visual) {
    const k = from + pos;
    const direction = order.levels[pos] % 2 === 1 ? 'rtl' : 'ltr';
    const last = out[out.length - 1];
    const joins = last !== undefined && last.run === runOf[k] && last.direction === direction
      && cps[k] !== 9 && cps[prev] !== 9
      && (direction === 'rtl' ? endOf[k] === last.start : last.end === startOf[k]);
    if (!joins) out.push({ run: runOf[k], start: startOf[k], end: endOf[k], direction });
    else if (direction === 'rtl') last.start = startOf[k];
    else last.end = endOf[k];
    prev = k;
  }
  return out;
}
