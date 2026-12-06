/**
 * How `markdownToRuns` reads: the input is cut into text and markers once, and
 * the markers to read as text are chosen over that cut in one pass.
 */
import type { RunFlag, RunMarker, StyledRun } from '../runs';
import { longestMarker, maskOf, toggle } from './delimiterRuns';

/** A piece of the input: text as read, or a marker with the flags it toggles and the text it is read as when it is
 *  read as text. */
export interface Piece { text: string; flags?: readonly RunFlag[] }

/** `input` cut into text and markers, each delimiter run scanned once and paid for longest marker first. */
export function markdownPieces(
  input: string, chars: ReadonlySet<string>, byDelimiter: ReadonlyMap<string, readonly RunMarker[]>,
): Piece[] {
  const pieces: Piece[] = [];
  let buf = '';
  let i = 0;
  while (i < input.length) {
    const ch = input[i]!;
    if (ch === '\\' && i + 1 < input.length && chars.has(input[i + 1]!)) {
      buf += input[i + 1];
      i += 2;
      continue;
    }
    const markers = byDelimiter.get(ch);
    if (!markers) {
      buf += ch;
      i++;
      continue;
    }
    let count = 0;
    while (i + count < input.length && input[i + count] === ch) count++;
    i += count;
    for (let m = longestMarker(markers, count); m; m = longestMarker(markers, count)) {
      if (buf.length > 0) pieces.push({ text: buf });
      buf = '';
      pieces.push({ text: ch.repeat(m.repeat), flags: m.flags });
      count -= m.repeat;
    }
    // What is left of the run is shorter than every marker.
    buf += ch.repeat(count);
  }
  if (buf.length > 0) pieces.push({ text: buf });
  return pieces;
}

/**
 * The markers to read as text so that every flag turned on is turned off again: the fewest whose flags toggled
 * together are the flags left on at the end, each the last marker of its kind, later kinds tried first. A marker
 * read as text leaves every other marker reading as it did, so one pass over the markers decides them all.
 */
export function unclosedMarkers(pieces: readonly Piece[]): Set<number> {
  let left = 0;
  /** Per set of flags a marker toggles, the index of the last marker toggling it. */
  const lastOf = new Map<number, number>();
  pieces.forEach((p, n) => {
    if (!p.flags) return;
    const m = maskOf(p.flags);
    left ^= m;
    if (m !== 0) lastOf.set(m, n);
  });
  // Breadth first over the at most 32 sets of flags, so the first path to `left` uses the fewest markers.
  const kinds = [...lastOf].sort((a, b) => b[1] - a[1]);
  const via = new Map<number, number[]>([[0, []]]);
  let layer = [0];
  while (!via.has(left)) {
    const next: number[] = [];
    for (const at of layer) {
      for (const [m, n] of kinds) {
        const to = at ^ m;
        if (via.has(to)) continue;
        via.set(to, [...via.get(at)!, n]);
        next.push(to);
      }
    }
    layer = next;
  }
  return new Set(via.get(left));
}

/** `pieces` read as runs, the markers at the indices in `literal` read as text. */
export function piecesToRuns(pieces: readonly Piece[], literal: ReadonlySet<number>): StyledRun[] {
  const runs: StyledRun[] = [];
  const active = new Set<RunFlag>();
  let buf = '';
  const flush = (): void => {
    if (buf.length === 0) return;
    const run: StyledRun = { text: buf };
    for (const f of active) run[f] = true;
    runs.push(run);
    buf = '';
  };
  pieces.forEach((p, n) => {
    if (!p.flags || literal.has(n)) {
      buf += p.text;
      return;
    }
    flush();
    toggle(active, p.flags);
  });
  flush();
  return runs;
}
