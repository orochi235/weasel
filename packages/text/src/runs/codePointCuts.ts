/**
 * Run boundaries never cut a code point: styling snaps a range end off the
 * middle of a surrogate pair, and layout joins a pair that authored runs split
 * anyway. Grapheme clusters are not snapped: a combining mark styles alone.
 */

import type { RunSourceMap } from './textTransform';

const isHigh = (u: number): boolean => u >= 0xd800 && u <= 0xdbff;
const isLow = (u: number): boolean => u >= 0xdc00 && u <= 0xdfff;

/** The UTF-16 unit at offset `at` of the runs' texts joined, or -1 past the end. */
function unitAt(runs: readonly { text: string }[], at: number): number {
  let pos = 0;
  for (const r of runs) {
    if (at < pos + r.text.length) return r.text.charCodeAt(at - pos);
    pos += r.text.length;
  }
  return -1;
}

/** Whether offset `at` of the runs' texts joined falls between a high and a low surrogate. */
export function splitsPairAt(runs: readonly { text: string }[], at: number): boolean {
  return at > 0 && isHigh(unitAt(runs, at - 1)) && isLow(unitAt(runs, at));
}

/** `[lo, hi)` widened so neither end falls inside a surrogate pair. An empty or inverted range is a caret at `lo`,
 *  which moves ahead of a pair it splits and stays empty. */
export function snapToCodePoints(runs: readonly { text: string }[], lo: number, hi: number): [number, number] {
  if (hi <= lo) {
    const at = splitsPairAt(runs, lo) ? lo - 1 : lo;
    return [at, at];
  }
  return [splitsPairAt(runs, lo) ? lo - 1 : lo, splitsPairAt(runs, hi) ? hi + 1 : hi];
}

/** What {@link rejoinSplitPairs} reads and rewrites of a run. */
export interface PairRun { text: string; srcMap?: RunSourceMap; sizeMap?: readonly number[] }

/**
 * `runs` with every surrogate pair a run boundary splits moved whole into the
 * run holding its high surrogate, which styles it. The same array when none is
 * split; otherwise a copy of the same length, each moved run a new object. The
 * moved character's source span takes the low half's and any empty run's
 * between, so source offsets keep their order.
 */
export function rejoinSplitPairs<T extends PairRun>(runs: readonly T[]): readonly T[] {
  let out: T[] | null = null;
  for (let i = 0; i < runs.length; i++) {
    const a = (out ?? runs)[i];
    if (a.text.length === 0 || !isHigh(a.text.charCodeAt(a.text.length - 1))) continue;
    let j = i + 1;
    while (j < runs.length && (out ?? runs)[j].text.length === 0) j++;
    if (j === runs.length) continue;
    const b = (out ?? runs)[j];
    if (!isLow(b.text.charCodeAt(0))) continue;
    const lowSource = leadingSource(b);
    if (lowSource === null) continue;
    out ??= runs.slice();
    let skipped = 0;
    for (let k = i + 1; k < j; k++) {
      skipped += sourceLength(out[k]);
      out[k] = withNoSource(out[k]);
    }
    out[i] = withUnit(a, b.text[0], skipped + lowSource);
    out[j] = withoutFirst(b, lowSource);
  }
  return out ?? runs;
}

const sourceLength = (r: PairRun): number => r.srcMap?.length ?? r.text.length;

/** How many source units `b`'s first drawn unit alone came from, or null when
 *  that span opens late or is shared with the unit after it. */
function leadingSource(b: PairRun): number | null {
  if (!b.srcMap) return 1;
  const { starts, ends } = b.srcMap;
  if (starts[0] !== 0) return null;
  if (b.text.length > 1 && starts[1] < ends[0]) return null;
  return ends[0];
}

/** An empty run whose dropped source moved into the character before it. */
function withNoSource<T extends PairRun>(r: T): T {
  return r.srcMap && r.srcMap.length > 0 ? { ...r, srcMap: { length: 0, starts: [], ends: [] } } : r;
}

/** Unit-per-unit map of `text`, each code point's units sharing its span. */
function identityMap(text: string): RunSourceMap {
  const starts: number[] = [], ends: number[] = [];
  for (let at = 0; at < text.length;) {
    const len = isHigh(text.charCodeAt(at)) && isLow(text.charCodeAt(at + 1)) ? 2 : 1;
    for (let k = 0; k < len; k++) { starts.push(at); ends.push(at + len); }
    at += len;
  }
  return { length: text.length, starts, ends };
}

function withUnit<T extends PairRun>(a: T, low: string, source: number): T {
  const next: T = { ...a, text: a.text + low };
  const last = a.text.length - 1;
  if (a.sizeMap) next.sizeMap = [...a.sizeMap, a.sizeMap[last]];
  const map = a.srcMap ?? (source === 1 ? undefined : identityMap(a.text));
  if (map) {
    const { length, starts, ends } = map;
    const end = length + source;
    next.srcMap = { length: end, starts: [...starts, starts[last]], ends: [...ends.slice(0, last), end, end] };
  }
  return next;
}

function withoutFirst<T extends PairRun>(b: T, source: number): T {
  const next: T = { ...b, text: b.text.slice(1) };
  if (b.sizeMap) next.sizeMap = b.sizeMap.slice(1);
  if (b.srcMap) {
    const { length, starts, ends } = b.srcMap;
    next.srcMap = {
      length: length - source,
      starts: starts.slice(1).map((s) => s - source),
      ends: ends.slice(1).map((e) => e - source),
    };
  }
  return next;
}
