/**
 * How `markdownToRuns` reads: the input is cut into text and markers once, and
 * the markers to read as text are chosen over that cut, so neither step goes
 * over the input again.
 */
import type { RunFlag, RunMarker, StyledRun } from '../runs';
import { longestMarker, toggle } from './delimiterRuns';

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

/** `pieces` read as runs, the markers at the indices in `literal` read as text. `open` is the index of the last
 *  marker that turned on a flag still on at the end, or null when every flag was turned off again. */
export function piecesToRuns(pieces: readonly Piece[], literal: ReadonlySet<number>): { runs: StyledRun[]; open: number | null } {
  const runs: StyledRun[] = [];
  const active = new Set<RunFlag>();
  /** Per flag, the index of the marker that last toggled it. */
  const lastToggle = new Map<RunFlag, number>();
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
    for (const f of p.flags) lastToggle.set(f, n);
  });
  flush();
  let open: number | null = null;
  for (const f of active) open = Math.max(open ?? -1, lastToggle.get(f)!);
  return { runs, open };
}
