import { resolveTextStyle } from '../textStyle';
import type { TextPaint, TextStyle } from '../textStyle';
import type { StyledRun } from '../runs';
import { isBoldWeight, numericWeight } from './resolveRuns';
import { styleHasFlag } from './flagRange';
import { snapToCodePoints } from './codePointCuts';
import { inheritedValue, scaledSizeFor } from './inheritedStyle';
import { MIXED } from './rangeStyle';
import type { Mixed, RangeStyle } from './rangeStyle';

/** The runs a range style was read from, and the range's `[start, end)` in them. */
export interface RangeRuns {
  runs: readonly StyledRun[];
  start: number;
  end: number;
}

/**
 * Whether every run overlapping `[start, end)` renders at a weight
 * `isBoldWeight` accepts, each resolved as {@link rangeWeight} resolves one
 * run. False for an empty range.
 */
export function rangeRendersBold({ runs, start, end }: RangeRuns, style: TextStyle | undefined): boolean {
  if (!(Math.max(0, start) < end)) return false;
  const [lo, hi] = snapToCodePoints(runs, Math.max(0, start), end);
  let seen = false;
  let pos = 0;
  for (const run of runs) {
    const at = pos;
    pos += run.text.length;
    if (!(Math.max(at, lo) < Math.min(pos, hi))) continue;
    if (!isBoldWeight(inheritedValue(run, 'fontWeight', { style }) as number)) return false;
    seen = true;
  }
  return seen;
}

const FLAGS = ['underline', 'strikethrough', 'overline'] as const;

/**
 * The weight a range renders at, and whether that reads as bold, resolved as
 * `resolveRuns` resolves a run: its own `fontWeight`, else 700 for `bold`,
 * else the node's weight. Given the runs the range was read from, a range
 * whose weights differ reads bold when every one of them does.
 */
export function rangeWeight(
  range: RangeStyle | null,
  style: TextStyle | undefined,
  runs?: RangeRuns,
): { fontWeight: number | Mixed; bold: boolean | Mixed } {
  const node = numericWeight(style?.fontWeight ?? 400);
  const own = range?.fontWeight;
  if (own === MIXED) return { fontWeight: MIXED, bold: runs && rangeRendersBold(runs, style) ? true : MIXED };
  if (own !== undefined) return { fontWeight: own, bold: isBoldWeight(own) };
  const flag = range?.bold;
  if (flag === MIXED) {
    // Flagged runs draw at 700, the rest at the node's weight.
    if (node === 700) return { fontWeight: 700, bold: true };
    return { fontWeight: MIXED, bold: isBoldWeight(node) ? true : MIXED };
  }
  const weight = flag === true ? 700 : node;
  return { fontWeight: weight, bold: isBoldWeight(weight) };
}

/**
 * The size text inheriting the node's renders at across a range, `MIXED`
 * where its scale, or the face its script preset comes from, differs. `out`
 * holds the node's size and the range's resolved weight and slant.
 */
function inheritedSize(range: RangeStyle | null, node: TextStyle, out: RangeStyle): RangeStyle['fontSize'] {
  const fontScale = range?.fontScale;
  const script = range?.script ?? node.script;
  const fontFamily = range?.fontFamily ?? out.fontFamily;
  const { fontWeight, italic } = out;
  if (fontScale === MIXED || out.fontSize === undefined || out.fontSize === MIXED) return MIXED;
  if (fontScale === undefined && script !== undefined) {
    if (script === MIXED || fontFamily === MIXED || fontFamily === undefined) return MIXED;
    if (fontWeight === MIXED || fontWeight === undefined || italic === MIXED) return MIXED;
  }
  const face = {
    fontFamily: fontFamily as string,
    fontWeight: numericWeight(fontWeight as number),
    fontStyle: italic === true ? 'italic' as const : 'normal' as const,
  };
  return scaledSizeFor(out.fontSize, fontScale, script as 'super' | 'sub' | undefined, face);
}

/** Keys a run overrides outright. `baselineShift` and `fontScale` have no
 *  node-level counterpart, so they only ever come from the range. */
const OVERRIDES = [
  'fontFamily', 'fontSize', 'letterSpacing', 'fill', 'stroke', 'script', 'baselineShift', 'fontScale',
  'textTransform', 'fontVariantCaps', 'rotate', 'lang',
] as const;

/**
 * What is actually rendering across a range: `range` (from `styleAtRange`
 * given the same node, or `useTextEdit`'s `rangeStyle`) resolved against the node's own `style`
 * and `paint`, as the canvas resolves runs. `null` reads the node alone.
 *
 * Flags are additive — a run can turn one on, never off — so a node flag
 * makes the flag `true` across the range, `MIXED` runs included. `italic`
 * is the run's where the range sets it, since a run's `false` is upright. Every other
 * key is the run's value where the range sets one, otherwise the node's.
 * The node level is resolved first, so the result has a value for every
 * key but the run-only ones, for `fill` unless the node is unfilled, and
 * for `stroke` when the node or the range has one.
 * Bold is read off the weight that renders (see {@link rangeWeight}), since
 * a run's own `fontWeight` can take a bold node's text back to regular;
 * `runs`, the runs `range` was read from, lets differing bold weights read bold.
 */
export function effectiveRangeStyle(
  range: RangeStyle | null,
  style: TextStyle | undefined,
  paint?: TextPaint,
  runs?: RangeRuns,
): RangeStyle {
  const resolved = resolveTextStyle(style, paint);
  const node = style ?? {};
  const out: RangeStyle = {
    fontFamily: resolved.fontFamily,
    // As authored, so a node's `{ px }` length reads as a run's would.
    fontSize: node.fontSize ?? resolved.fontSize,
    letterSpacing: node.letterSpacing ?? resolved.letterSpacing,
    textTransform: resolved.textTransform,
    fontVariantCaps: resolved.fontVariantCaps,
  };
  if (resolved.fill !== null) out.fill = resolved.fill;
  if (resolved.stroke !== undefined) out.stroke = resolved.stroke;
  if (resolved.lang !== undefined) out.lang = resolved.lang;
  if (resolved.script !== undefined) out.script = resolved.script;
  Object.assign(out, rangeWeight(range, style, runs));
  for (const key of FLAGS) {
    const on = styleHasFlag(node, key);
    const run = range?.[key];
    out[key] = on || run === undefined ? on : run;
  }
  out.italic = range?.italic ?? styleHasFlag(node, 'italic');
  if (range?.fontSize === undefined) out.fontSize = inheritedSize(range, node, out);
  if (range === null) return out;
  for (const key of OVERRIDES) {
    if (range[key] !== undefined) (out as Record<string, unknown>)[key] = range[key];
  }
  return out;
}
