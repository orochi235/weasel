import type { TextStyle } from '../textStyle';
import { resolveTextStyle } from '../textStyle';
import { resolveRuns } from '../runs/resolveRuns';
import { cachedLayoutRuns } from '../layout/caching/layoutCache';
import { scaleRuns, shrinkScale } from '../layout/fitting/textFit';

/** Options for `measureTextBounds`. */
export interface MeasureTextBoundsOptions {
  /** Wrap width; words exceeding it start a new line. Default `Infinity` (no wrap). */
  maxWidth?: number;
  /** Width of the box alignment and justification run across, when the text is drawn in a box
   *  wider or narrower than it wraps at. Default `maxWidth`. */
  alignWidth?: number;
  /** Overrides `style`'s `lineHeight` multiplier for this measurement. */
  lineHeight?: number;
  /** View scale any `{ px }` size in `style` resolves against. Default 1,
   *  which measures a `{ px }` size as that many world units. */
  scale?: number;
  /** Measure the text at the size a node with `fit: 'shrink'` sets it at in
   *  a box this size: scaled down, wrapping at `maxWidth`, until it fits. */
  fitBox?: { width: number; height: number };
}

/**
 * Measure how the GL/MSDF renderer will lay out a single plain-text string,
 * using the registered font atlas metrics. Mirrors `textCommand` exactly, so
 * the returned bounds match what actually gets drawn.
 *
 * Returns `{ width, height }` in the same units as `style.fontSize`. The face
 * must already be registered — `registerFont`, `registerFontOutlines` or
 * `registerCanvasFont` — and loaded; an unregistered family measures as
 * `setFontFallbackPolicy` has it drawn, and warns.
 */
export function measureTextBounds(
  text: string,
  style?: TextStyle,
  opts?: MeasureTextBoundsOptions,
): { width: number; height: number } {
  const resolved = resolveTextStyle(style, undefined, opts?.scale);
  const authored = resolveRuns([{ text }], resolved, opts?.scale);
  const layout = {
    maxWidth: opts?.maxWidth ?? Infinity,
    alignWidth: opts?.alignWidth ?? opts?.maxWidth ?? Infinity,
    lineHeight: opts?.lineHeight ?? resolved.lineHeight,
    align: resolved.align,
    direction: resolved.direction,
    tabSize: resolved.tabSize,
  };
  const box = opts?.fitBox;
  const k = box ? shrinkScale(authored, layout, box.width, box.height) : 1;
  const runs = k === 1 ? authored : scaleRuns(authored, k);
  const { bounds } = cachedLayoutRuns(runs, layout, 'read');
  // Copied: the layout behind it is shared, and handing a caller a mutable
  // reference into a cache entry is how one measurement corrupts the next.
  return { width: bounds.width, height: bounds.height };
}
