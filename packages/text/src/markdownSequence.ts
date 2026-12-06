/**
 * The runs `layoutCanvasRuns` sets, as one sequence of code points, and the
 * spans of their texts a line is drawn in.
 */
import { graphemeEnds } from './measure/graphemes';

/** The code points of a layout's runs in one sequence. */
export interface RunSequence {
  cps: number[];
  /** Per code point, its run and its UTF-16 span in that run's text. */
  runOf: number[];
  startOf: number[];
  endOf: number[];
  /** Per run, where its text opens in the runs' texts joined. */
  runBase: number[];
  /** Per UTF-16 offset into the texts joined, how many grapheme clusters close at or before it. */
  closed: Uint32Array;
}

/** A UTF-16 span of one run's text, set on a line; `hyphen` when it closes a
 *  line wrapped at the soft hyphen it ends in, which draws as U+2010. */
export interface Piece { run: number; start: number; end: number; hyphen?: boolean }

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
  for (const end of graphemeEnds(joined)) closed[end] = 1;
  for (let i = 1; i < closed.length; i++) closed[i] += closed[i - 1];
  return { cps, runOf, startOf, endOf, runBase, closed };
}

/** How many grapheme clusters close inside `p`: how many times its run's tracking follows it. */
export function clustersIn(seq: RunSequence, p: Piece): number {
  const base = seq.runBase[p.run];
  return seq.closed[base + p.end] - seq.closed[base + p.start];
}

/** Code points `[from, to)` as spans of their runs' texts, a tab always a span of its own. */
export function piecesOf(seq: RunSequence, from: number, to: number): Piece[] {
  const { cps, runOf, startOf, endOf } = seq;
  const out: Piece[] = [];
  for (let k = from; k < to; k++) {
    const last = out[out.length - 1];
    if (last && last.run === runOf[k] && last.end === startOf[k] && cps[k] !== 9 && cps[k - 1] !== 9) {
      out[out.length - 1] = { ...last, end: endOf[k] };
    } else {
      out.push({ run: runOf[k], start: startOf[k], end: endOf[k] });
    }
  }
  return out;
}
