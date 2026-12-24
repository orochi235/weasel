import { type CurveSpan, type LengthTable, type Path, curveSpan, lengthAtCurve, pathLengthTable } from '@weasel-js/geom';
import type { StrokeTrim } from '@weasel-js/paint';
import { resolveTrim } from './resolveTrim';

/**
 * Where `trim` cuts `path`, as curve positions on its corner-resolved
 * outline: resolved once, by exact arc length, so every reader cuts its own
 * flattening at the same points, and a copy carried through a transform
 * command for command takes the positions as they are. Null when it draws
 * nothing; no trim is the whole path.
 */
export function trimSpan(path: Path, trim: StrokeTrim | undefined): CurveSpan | null {
  const table = pathLengthTable(path);
  const span = resolveTrim(table, trim);
  return span && curveSpan(table, span);
}

const EPS = 1e-9;

/**
 * Where a span sits among the runs of the path it was resolved on, answered from that path's length table: the
 * questions a reader would otherwise ask of its own flattening, on which a curve doubling back by less than the
 * tolerance projects its cut to a run's very start or end, and a whole small curve has no length.
 */
export interface SpanReach {
  /** The runs it draws, `[from, to]`, as {@link spanRuns} gives them. */
  runs: [number, number];
  /** Whether run `r` has no length. */
  isDot: (r: number) => boolean;
  /** Whether it starts at the very start of its first run. */
  atStart: boolean;
  /** Whether it ends at the very end of its last run. */
  atEnd: boolean;
}

/** {@link SpanReach} for `span` on the path `table` measures. */
export function spanReach(table: LengthTable, span: CurveSpan): SpanReach {
  const count = table.runs.length;
  const isDot = (r: number) => r >= 0 && r < count && table.runStart[r + 1] - table.runStart[r] <= EPS;
  const first = Math.min(Math.max(span.from.run, 0), count - 1), last = Math.min(Math.max(span.to.run, 0), count - 1);
  const atStart = lengthAtCurve(table, span.from) - table.runStart[first] <= EPS;
  const atEnd = table.runStart[last + 1] - lengthAtCurve(table, span.to) <= EPS;
  return { runs: spanRuns(span.from.run, span.to.run, atStart, atEnd, isDot), isDot, atStart, atEnd };
}

/**
 * The runs a span from run `first` to `last` draws, as `[from, to]`: those, and the runs of no length
 * beside them it reaches when it starts at the very start of `first` (`atStart`) or ends at the very
 * end of `last` (`atEnd`). A curve position never falls in a run of no length, so a dot the window
 * reaches there sits beside the first or last run, not in it; it is drawn whole, as untrimmed.
 */
export function spanRuns(
  first: number, last: number, atStart: boolean, atEnd: boolean, isDot: (r: number) => boolean,
): [number, number] {
  let r0 = first, r1 = last;
  if (first <= last && atStart) while (isDot(r0 - 1)) r0--;
  if (first <= last && atEnd) while (isDot(r1 + 1)) r1++;
  return [r0, r1];
}
