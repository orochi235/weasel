import { resolveTextStyle } from '../textStyle';
import type { TextPaint, TextStyle } from '../textStyle';
import type { StyledRun } from '../runs';
import { isBoldWeight, numericWeight } from './resolveRuns';
import { styleHasFlag } from './flagRange';
import { deepEqual } from '@weasel-js/registry';
import { rejoinSplitPairs, snapToCodePoints } from './codePointCuts';
import { inheritedValue, scriptScaleFor, type InheritedStyle } from './inheritedStyle';
import { scaledLength } from '../layout/fitting/textFit';
import { MIXED, styleAtRange } from './rangeStyle';
import type { Mixed, RangeStyle } from './rangeStyle';

/** The runs a range style was read from, and the range's `[start, end)` in them. */
export interface RangeRuns {
  runs: readonly StyledRun[];
  start: number;
  end: number;
}

/**
 * What each run overlapping `[start, end)` renders at `key` under `node`, one
 * entry per run, read as layout reads them: a surrogate pair split across runs
 * is styled whole by the run holding its high half. Empty for an empty range.
 */
function shownValues(
  { runs, start, end }: RangeRuns,
  key: 'fontWeight' | 'fontSize',
  node: InheritedStyle,
): unknown[] {
  if (!(Math.max(0, start) < end)) return [];
  const joined = rejoinSplitPairs(runs);
  const [lo, hi] = snapToCodePoints(joined, Math.max(0, start), end);
  const out: unknown[] = [];
  let pos = 0;
  for (const run of joined) {
    const at = pos;
    pos += run.text.length;
    if (Math.max(at, lo) < Math.min(pos, hi)) out.push(inheritedValue(run, key, node));
  }
  return out;
}

/** The value every entry shares, compared structurally (a size may be `{ px }`), else `MIXED`. */
function shared<T>(values: readonly unknown[]): T | Mixed {
  const first = values[0];
  return values.every((v) => deepEqual(v, first)) ? (first as T) : MIXED;
}

/** `true` when every weight is bold, `false` when none is, else `MIXED`. */
function boldOf(weights: readonly unknown[]): boolean | Mixed {
  let bold = 0;
  for (const w of weights) if (isBoldWeight(w as number)) bold++;
  return bold === weights.length ? true : bold === 0 ? false : MIXED;
}

/**
 * Whether every run overlapping `[start, end)` renders at a weight
 * `isBoldWeight` accepts, each resolved as {@link rangeWeight} resolves one
 * run. False for an empty range.
 */
export function rangeRendersBold(runs: RangeRuns, style: TextStyle | undefined): boolean {
  const weights = shownValues(runs, 'fontWeight', { style });
  return weights.length > 0 && boldOf(weights) === true;
}

const FLAGS = ['underline', 'strikethrough', 'overline'] as const;

/**
 * The weight a range renders at, and whether that reads as bold, resolved as
 * `resolveRuns` resolves a run: its own `fontWeight`, else 700 for `bold`,
 * else the node's weight. Given the runs the range was read from, each run is
 * resolved first and then compared: the weight is the one they share, else
 * `MIXED`, and bold is `true` when every one renders bold, `false` when none
 * does. Without them the aggregate `range` is all there is to read.
 */
export function rangeWeight(
  range: RangeStyle | null,
  style: TextStyle | undefined,
  runs?: RangeRuns,
): { fontWeight: number | Mixed; bold: boolean | Mixed } {
  if (runs !== undefined) {
    const weights = shownValues(runs, 'fontWeight', { style });
    if (weights.length > 0) return { fontWeight: shared<number>(weights), bold: boldOf(weights) };
  }
  const node = numericWeight(style?.fontWeight ?? 400);
  const own = range?.fontWeight;
  if (own === MIXED) return { fontWeight: MIXED, bold: MIXED };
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
  const size = out.fontSize;
  let scale = range?.fontScale;
  if (scale === MIXED || size === undefined || size === MIXED) return MIXED;
  if (scale === undefined) {
    const script = range?.script ?? node.script;
    if (script === undefined) return size;
    const fontFamily = range?.fontFamily ?? out.fontFamily;
    const { fontWeight, italic } = out;
    if (script === MIXED || fontFamily === MIXED || fontFamily === undefined) return MIXED;
    if (fontWeight === MIXED || fontWeight === undefined || italic === MIXED) return MIXED;
    scale = scriptScaleFor(script, { fontFamily, fontWeight: numericWeight(fontWeight), fontStyle: italic ? 'italic' : 'normal' });
  }
  return scale === 1 ? size : scaledLength(size, scale);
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
 * a run's own `fontWeight` can take a bold node's text back to regular.
 *
 * Given `runs`, the runs `range` was read from, the range is read again from
 * them against this node, and weight, bold and size are resolved run by run
 * before they are compared, as the canvas draws them: runs at 300 and 400 are
 * not bold, a `bold` run and a `fontWeight: 700` one are both 700, and a
 * redundant `fontScale: 1` or a weight that leaves the script scale alone does
 * not make a uniform size read as mixed. Without `runs` (a caret with styling
 * armed, say) the aggregate `range` is all there is.
 */
export function effectiveRangeStyle(
  range: RangeStyle | null,
  style: TextStyle | undefined,
  paint?: TextPaint,
  runs?: RangeRuns,
): RangeStyle {
  const resolved = resolveTextStyle(style, paint);
  const node = style ?? {};
  const source = runs !== undefined && Math.max(0, runs.start) < runs.end ? runs : undefined;
  const read = source ? styleAtRange(source.runs, source.start, source.end, { style, paint }) : range;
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
  Object.assign(out, rangeWeight(read, style, runs));
  for (const key of FLAGS) {
    const on = styleHasFlag(node, key);
    const run = read?.[key];
    out[key] = on || run === undefined ? on : run;
  }
  out.italic = read?.italic ?? styleHasFlag(node, 'italic');
  if (read?.fontSize === undefined) out.fontSize = inheritedSize(read, node, out);
  if (read === null) return out;
  for (const key of OVERRIDES) {
    if (read[key] !== undefined) (out as Record<string, unknown>)[key] = read[key];
  }
  if (source) {
    const sizes = shownValues(source, 'fontSize', { style, paint });
    if (sizes.length > 0) out.fontSize = shared<NonNullable<StyledRun['fontSize']>>(sizes);
  }
  return out;
}
