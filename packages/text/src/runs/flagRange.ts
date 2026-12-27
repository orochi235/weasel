/**
 * Turning a run-level flag **off** inside a node that sets it.
 *
 * Run flags are additive over the node's `TextStyle` — a run turns `bold` /
 * `underline` / `strikethrough` / `overline` on, never off (see the contract
 * at the top of `rangeStyle.ts`). This resolves it by rewriting rather than by
 * widening the model: clear the flag on the node, and set it on every run
 * *outside* the range. The rendered result is identical, with `StyledRun`
 * unchanged.
 *
 * `italic` needs no rewrite: a run's `italic: false` sets it upright under
 * italic text, so lowering it writes that over the range alone. `bold`
 * needs no rewrite either: a run carries a numeric `fontWeight`, which overrides
 * the node's outright, so lowering bold writes a regular weight over the
 * range and leaves the node and the rest of the text alone.
 */

import type { StyledRun } from '../runs';
import type { TextStyle } from '../textStyle';
import { isBoldWeight } from './resolveRuns';
import { rejoinSplitPairs } from './codePointCuts';
import { applyPatchesToRange, applyStyleToRange } from './rangeStyle';
import type { RunStylePatch } from './rangeStyle';

/** The boolean run flags; all but `italic` are additive. */
export type FlagKey = 'bold' | 'italic' | 'underline' | 'strikethrough' | 'overline';

/** The result of toggling a style flag over a text range: the rewritten runs
 *  and node style. */
export interface SetFlagResult {
  runs: StyledRun[];
  style: TextStyle;
}

/** Does the style carry this flag? */
export function styleHasFlag(style: TextStyle, key: FlagKey): boolean {
  switch (key) {
    case 'bold': return style.fontWeight !== undefined && isBoldWeight(style.fontWeight);
    case 'italic': return style.fontStyle === 'italic';
    case 'underline': return style.underline === true;
    case 'strikethrough': return style.strikethrough === true;
    case 'overline': return style.overline === true;
  }
}

/** The patch that takes bold off a run: the flag, beside the run's own weight
 *  where that is regular, or else — in a node that is itself bold — a regular
 *  weight to override the node's. Without `run`, it is the patch for text with
 *  no weight of its own. */
export function unboldPatch(style: TextStyle, run: Pick<RunStylePatch, 'fontWeight'> = {}): RunStylePatch {
  const own = run.fontWeight;
  if (own !== undefined && !isBoldWeight(own)) return { bold: false, fontWeight: own };
  return styleHasFlag(style, 'bold') ? { bold: false, fontWeight: 400 } : { bold: false };
}

/**
 * Take bold off `[start, end)` run by run, in one pass, each run taking the
 * {@link unboldPatch} for its own weight. Runs are first rejoined as layout draws them, so a
 * surrogate pair split across runs keeps the weight of the run holding its
 * high half.
 */
export function unboldOverRange(
  runs: readonly StyledRun[],
  style: TextStyle,
  start: number,
  end: number,
): StyledRun[] {
  return applyPatchesToRange(rejoinSplitPairs(runs), start, end, (run) => unboldPatch(style, run));
}

/** The node style with `key` cleared. */
function clearNodeFlag(style: TextStyle, key: Exclude<FlagKey, 'bold' | 'italic'>): TextStyle {
  const next = { ...style };
  switch (key) {
    case 'underline': delete next.underline; break;
    case 'strikethrough': delete next.strikethrough; break;
    case 'overline': delete next.overline; break;
  }
  return next;
}

/**
 * Set `key` to `value` over `[start, end)`.
 *
 * Turning a flag **on**, or off in a node that doesn't set it, is the ordinary
 * additive write and leaves `style` alone. Turning it off in a node that *does*
 * set it takes the rewrite: the node flag is cleared and the flag is written
 * onto the complement of the range. Bold and italic are the exceptions,
 * written over the range alone: bold off as {@link unboldOverRange} takes it,
 * and `italic: false`.
 *
 * `runs` is normalized on every path, so the complement collapses back to one
 * run when the range is empty and the whole array coalesces as usual.
 */
export function setFlagOverRange(
  runs: readonly StyledRun[],
  style: TextStyle,
  start: number,
  end: number,
  key: FlagKey,
  value: boolean,
): SetFlagResult {
  if (key === 'bold' && !value) return { runs: unboldOverRange(runs, style, start, end), style };
  if (value || key === 'bold' || !styleHasFlag(style, key)) {
    return { runs: applyStyleToRange(runs, start, end, { [key]: value }), style };
  }
  if (key === 'italic') return { runs: applyStyleToRange(runs, start, end, { italic: false }), style };

  const total = runs.reduce((n, r) => n + r.text.length, 0);
  const lo = Math.max(0, start);
  const hi = Math.min(total, end);

  // Raise the flag on everything, then lower it over the range. Doing it in
  // that order rather than patching the two complement spans keeps one code
  // path for a range at either edge, where one span is empty.
  let next = applyStyleToRange(runs, 0, total, { [key]: true });
  if (lo < hi) next = applyStyleToRange(next, lo, hi, { [key]: false });

  return { runs: next, style: clearNodeFlag(style, key) };
}

/**
 * Take `script` off `[start, end)` in text whose node sets one. A run has no value for "no script", so this takes the
 * rewrite: the node's script is cleared and set on every run outside the range that carries none of its own.
 */
export function clearScriptOverRange(
  runs: readonly StyledRun[],
  style: TextStyle,
  start: number,
  end: number,
): SetFlagResult {
  const { script, ...rest } = style;
  if (script === undefined) return { runs: applyStyleToRange(runs, start, end, { script: undefined }), style };
  const raised = runs.map((run) => (run.script === undefined ? { ...run, script } : { ...run }));
  return { runs: applyStyleToRange(raised, start, end, { script: undefined }), style: rest };
}
