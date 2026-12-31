import { resolveTextStyle } from '../textStyle';
import type { TextPaint, TextStyle } from '../textStyle';
import type { FontStyle } from '@weasel-js/font';
import { resolveFill, resolveStroke } from '@weasel-js/paint';
import type { StyledRun } from '../runs';
import { scaledLength } from '../layout/fitting/textFit';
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
 * `fontSize` is scaled as the run renders it. A fill or stroke, the run's own
 * or the node's, reads as `resolveFill` / `resolveStroke` resolve it, so one
 * that paints nothing (`null`, or a record with no `paint`) is `null` for a
 * fill and `undefined` for a stroke, wherever it came from.
 */
export function inheritedValue(run: StyledRun, key: Key, node: InheritedStyle): unknown {
  const own = run[key];
  if (key === 'fill') return resolveFill(own === undefined ? node.paint?.fill : run.fill);
  if (key === 'stroke') return resolveStroke(own === undefined ? node.paint?.stroke : run.stroke) ?? undefined;
  if (own !== undefined) return key === 'fontWeight' ? numericWeight(own as number | string) : own;
  const style = node.style ?? {};
  switch (key) {
    case 'italic': return style.fontStyle === 'italic';
    case 'fontWeight': return run.bold === true ? 700 : numericWeight(style.fontWeight ?? 400);
    case 'fontSize': {
      const base = style.fontSize ?? resolveTextStyle().fontSize;
      const scale = run.fontScale ?? scriptScaleFor(run.script ?? style.script, resolveRunFace(run, resolveTextStyle(style)));
      return scale === 1 ? base : scaledLength(base, scale);
    }
    case 'fontFamily': case 'letterSpacing': case 'textTransform': case 'fontVariantCaps':
      return style[key] ?? resolveTextStyle()[key];
    case 'script': case 'lang': return style[key];
    default: return undefined;
  }
}

/** What `script` scales the inherited font size by in `face`, as `resolveRuns` reads it; 1 for no script. */
export function scriptScaleFor(
  script: 'super' | 'sub' | undefined,
  face: { fontFamily: string; fontWeight: number; fontStyle: FontStyle },
): number {
  return script ? scriptMetricsFor(face.fontFamily, face.fontWeight, face.fontStyle)[script].size : 1;
}
