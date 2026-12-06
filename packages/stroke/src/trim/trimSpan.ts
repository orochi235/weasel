import { type CurveSpan, type Path, curveSpan, pathLengthTable } from '@weasel-js/geom';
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
