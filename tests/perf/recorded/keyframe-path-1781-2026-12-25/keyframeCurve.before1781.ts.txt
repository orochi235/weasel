import { resolveKeyEasing, type EasingFn, type Keyframe } from '@weasel-js/animator';
import { curve } from '@msb235/blits';
import { clamp, lerp } from '@weasel-js/geom';
import { hitTestAnchor, hitTestCurve } from './hitTest';
import type { LayerCtx, LayerHit, PlotPoint } from './layerTypes';
import { activeBezier, type Bezier, type KeyframeLayerState } from './keyframeEdits';

const SAMPLES_PER_SEGMENT = 16;

// A live handle drag is previewed straight from its control points: a
// fresh spec per pointermove through `resolveEasing` would leave one
// permanent cache entry per pixel of drag.
function easingInto(drag: KeyframeLayerState['drag'], keys: readonly Keyframe<number>[], seg: number): EasingFn {
  if (drag?.kind === 'handle' && drag.segment === seg) {
    const [x1, y1, x2, y2] = drag.bezier;
    return curve({ bezier: [clamp(x1, 0, 1), y1, clamp(x2, 0, 1), y2] });
  }
  return resolveKeyEasing(keys[seg].easing);
}

/** Each segment of `keys` sampled in plot space through its easing, with a handle drag in flight drawn live. */
export function keyframeSegments(
  drag: KeyframeLayerState['drag'],
  keys: readonly Keyframe<number>[],
  ctx: Pick<LayerCtx, 'toPlot'>,
): PlotPoint[][] {
  const out: PlotPoint[][] = [];
  for (let i = 1; i < keys.length; i++) {
    const a = keys[i - 1];
    const b = keys[i];
    const ease = easingInto(drag, keys, i);
    const pts: PlotPoint[] = [];
    for (let j = 0; j <= SAMPLES_PER_SEGMENT; j++) {
      const u = j / SAMPLES_PER_SEGMENT;
      pts.push(ctx.toPlot({ x: lerp(a.t, b.t, u), y: lerp(a.value, b.value, ease(u)) }));
    }
    out.push(pts);
  }
  return out;
}

export const KEY_HIT_PX = 8;
export const HANDLE_HIT_PX = 8;
export const CURVE_HIT_PX = 6;

/** Whether `x` lies in the plot's span of x, either end included. */
export function shownX(ctx: Pick<LayerCtx, 'modelRange'>, x: number): boolean {
  const { xMin, xMax } = ctx.modelRange;
  return x >= Math.min(xMin, xMax) && x <= Math.max(xMin, xMax);
}

/** Where a press never lands. */
const NOWHERE: PlotPoint = { x: Number.POSITIVE_INFINITY, y: Number.POSITIVE_INFINITY };

/** What a press at `plot` lands on: a handle of the selected segment, else a key, else a segment. With `clip`, no key
 *  or handle off the plot's span of x takes one, and no segment takes a press beside the plot, where it is not drawn. */
export function keyframeHitAt(
  state: KeyframeLayerState, plot: PlotPoint, ctx: Pick<LayerCtx, 'toPlot' | 'kitSettings' | 'modelRange' | 'plotSize'>, clip = false,
): LayerHit | null {
  const reach = (p: PlotPoint): PlotPoint => (clip && !(p.x >= 0 && p.x <= ctx.plotSize.width) ? NOWHERE : p);
  const bezier = activeBezier(state);
  if (bezier) {
    const h = hitTestAnchor(handlePoints(state, bezier, ctx).map(reach), plot, ctx.kitSettings?.get('targets.curveHandleHitPx') ?? HANDLE_HIT_PX);
    if (h) return { kind: 'handle', payload: { handle: h.index } };
  }
  const k = hitTestAnchor(state.keys.map((key) => (clip && !shownX(ctx, key.t) ? NOWHERE : ctx.toPlot({ x: key.t, y: key.value }))), plot, ctx.kitSettings?.get('targets.curveKeyHitPx') ?? KEY_HIT_PX);
  if (k) return { kind: 'key', payload: { index: k.index } };
  // The clip cuts the curve at the plot's sides only; it still draws above and below the plot.
  if (clip && !(plot.x >= 0 && plot.x <= ctx.plotSize.width)) return null;
  const c = hitTestCurve(keyframeSegments(state.drag, state.keys, ctx), plot, ctx.kitSettings?.get('targets.curveHitPx') ?? CURVE_HIT_PX);
  if (c) return { kind: 'segment', payload: { segment: c.segIdx + 1 } };
  return null;
}

/** The plot positions of the selected segment's two bezier handles. */
export function handlePoints(state: KeyframeLayerState, bezier: Bezier, ctx: Pick<LayerCtx, 'toPlot'>): [PlotPoint, PlotPoint] {
  const a = state.keys[state.selectedSegment! - 1];
  const b = state.keys[state.selectedSegment!];
  const at = (xf: number, yf: number) => ctx.toPlot({ x: lerp(a.t, b.t, xf), y: lerp(a.value, b.value, yf) });
  return [at(bezier[0], bezier[1]), at(bezier[2], bezier[3])];
}
