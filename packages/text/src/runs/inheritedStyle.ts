import { resolveTextStyle } from '../textStyle';
import type { TextPaint, TextStyle } from '../textStyle';
import type { ScreenLength } from '@weasel-js/paint';
import type { FontStyle } from '@weasel-js/font';
import type { StyledRun } from '../runs';
import { scaledLength } from '../layout/textFit';
import { numericWeight, resolveRunFace, scriptMetricsFor } from './resolveRuns';

/** The node a run's absent keys inherit from. */
export interface InheritedStyle {
  style?: TextStyle;
  paint?: TextPaint;
}

type Key = Exclude<keyof StyledRun, 'text'>;

/**
 * `run`'s value at `key` as it renders under `node`: its own where it sets
 * one, else the node's, or `undefined` where the key has no node counterpart
 * (the additive flags, `baselineShift`, `fontScale`, `rotate`). An inherited
 * `fontSize` is scaled as the run renders it. An unfilled
 * node's `fill` is `null`, as a run's own no-fill is.
 */
export function inheritedValue(run: StyledRun, key: Key, node: InheritedStyle): unknown {
  const own = run[key];
  if (own !== undefined) return key === 'fontWeight' ? numericWeight(own as number | string) : own;
  const style = node.style ?? {};
  switch (key) {
    case 'italic': return style.fontStyle === 'italic';
    case 'fontWeight': return run.bold === true ? 700 : numericWeight(style.fontWeight ?? 400);
    case 'fontSize': {
      const face = resolveRunFace(run, resolveTextStyle(style));
      return scaledSizeFor(style.fontSize ?? resolveTextStyle().fontSize, run.fontScale, run.script ?? style.script, face);
    }
    case 'fontFamily': case 'letterSpacing': case 'textTransform': case 'fontVariantCaps':
      return style[key] ?? resolveTextStyle()[key];
    case 'script': case 'lang': return style[key];
    case 'fill': return node.paint?.fill ?? null;
    case 'stroke': return node.paint?.stroke ?? undefined;
    default: return undefined;
  }
}

/**
 * The size text inheriting `base` renders at, as `resolveRuns` sets it: scaled
 * by `fontScale`, else by `script`'s preset for `face`, in `base`'s own units.
 */
export function scaledSizeFor(
  base: ScreenLength,
  fontScale: number | undefined,
  script: 'super' | 'sub' | undefined,
  face: { fontFamily: string; fontWeight: number; fontStyle: FontStyle },
): ScreenLength {
  const scale = fontScale ?? (script ? scriptMetricsFor(face.fontFamily, face.fontWeight, face.fontStyle)[script].size : 1);
  return scale === 1 ? base : scaledLength(base, scale);
}
