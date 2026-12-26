/**
 * Which animated `fill-opacity` and `stroke-opacity` reach a run's own paints. A run that paints a fill or stroke of
 * its own takes its opacity from its own element's cascade, not the text's: a tspan stating a `fill-opacity` is not
 * faded by the text's animated one. The record rides on the run as it is split, spaced, collapsed and joined, and is
 * taken off as the runs are handed out.
 */
import type { StyledRun } from '@weasel-js/text';
import type { SvgAnimatedFrom } from '../types';

const FROM = Symbol('paintOpacitiesFrom');
type Marked = StyledRun & { [FROM]?: SvgAnimatedFrom };

/** `run` carrying `from`, or `run` itself where there is none. */
export const withRunFrom = (run: StyledRun, from: SvgAnimatedFrom | undefined): StyledRun =>
  (from ? ({ ...run, [FROM]: from }) as Marked : run);

/** The record {@link withRunFrom} put on `run`. */
export const runFromOf = (run: StyledRun): SvgAnimatedFrom | undefined => (run as Marked)[FROM];

/** Each of `runs`' records, taken off them in place, or undefined where none has one. */
export function takeRunsFrom(runs: readonly StyledRun[]): (SvgAnimatedFrom | null)[] | undefined {
  const out = runs.map((run) => runFromOf(run) ?? null);
  for (const run of runs) delete (run as Marked)[FROM];
  return out.some((f) => f !== null) ? out : undefined;
}
