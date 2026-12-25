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

/** How far, in plot pixels, a sample interval's middle may sit off the chord between its ends before it is split. */
const FLAT_PX = 0.5;

/**
 * The curve from `p` to `q`, at `u0` and `u1`, as points after `p` up to and including `q`: split while the two are
 * more than a plot pixel apart on both axes and the middle sits off their chord, so a jump between samples draws as a
 * riser under a pixel wide, however the easing makes it. A jump always sits half its height off the chord.
 */
function refined(
  at: (u: number) => PlotPoint, u0: number, p: PlotPoint, u1: number, q: PlotPoint, out: PlotPoint[],
): void {
  if (Math.abs(q.x - p.x) > 1 && Math.abs(q.y - p.y) > 1) {
    const um = (u0 + u1) / 2;
    const m = at(um);
    // Off the chord by y at m's x, the chord's run being more than a pixel.
    const chordY = lerp(p.y, q.y, (m.x - p.x) / (q.x - p.x));
    if (Math.abs(m.y - chordY) > FLAT_PX && um > u0 && um < u1) {
      refined(at, u0, p, um, m, out);
      refined(at, um, m, u1, q, out);
      return;
    }
  }
  out.push(q);
}

/**
 * Each segment of `keys` in plot space through its easing, with a handle drag in flight drawn live: the curve that
 * plays. A segment starts and ends on its keys' own points, as the track does at a key's own time, so neighbors share
 * an endpoint; where the easing leaves a key off its value (a jump at the start, or an easing that ends short of 1),
 * a riser at the key's time joins the two.
 */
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
    const at = (u: number): PlotPoint => ctx.toPlot({ x: lerp(a.t, b.t, u), y: lerp(a.value, b.value, ease(u)) });
    const pts: PlotPoint[] = [ctx.toPlot({ x: a.t, y: a.value })];
    let prevU = 0;
    let prev = at(0);
    if (ease(0) !== 0) pts.push(prev);
    for (let j = 1; j <= SAMPLES_PER_SEGMENT; j++) {
      const u = j / SAMPLES_PER_SEGMENT;
      const next = at(u);
      refined(at, prevU, prev, u, next, pts);
      prevU = u;
      prev = next;
    }
    if (ease(1) !== 1) pts.push(ctx.toPlot({ x: b.t, y: b.value }));
    else pts[pts.length - 1] = ctx.toPlot({ x: b.t, y: b.value });
    out.push(pts);
  }
  return out;
}

export const KEY_HIT_PX = 8;
export const HANDLE_HIT_PX = 8;
export const CURVE_HIT_PX = 6;

/** How far past an edge of the plot a mark at that edge may project, through rounding, and still count as on it. */
const EDGE_PX = 1e-6;

/**
 * Whether a mark at plot x is drawn: always without `clip`, and with it, inside the plot's width, either edge
 * included. Every mark's drawing, tab order, and hit test asks this, at the x the plot projects it to, so they agree on
 * a collapsed range too, which projects every x to the middle.
 */
export function drawnAtX(x: number, clip: boolean, ctx: Pick<LayerCtx, 'plotSize'>): boolean {
  return !clip || (x >= -EDGE_PX && x <= ctx.plotSize.width + EDGE_PX);
}

/** Whether any of a polyline spanning plot x from `x0` to `x1` is drawn. */
export function spanDrawn(x0: number, x1: number, clip: boolean, ctx: Pick<LayerCtx, 'plotSize'>): boolean {
  return !clip || (Math.min(x0, x1) <= ctx.plotSize.width + EDGE_PX && Math.max(x0, x1) >= -EDGE_PX);
}

/** The part of `pts`, which runs one way along x, inside plot x 0..`width`, cut where it crosses an edge. */
export function insideWidth(pts: readonly PlotPoint[], width: number): PlotPoint[] {
  const out: PlotPoint[] = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    if (i > 0) {
      const q = pts[i - 1];
      const cuts = [0, width]
        .filter((edge) => (q.x - edge) * (p.x - edge) < 0)
        .map((edge) => (edge - q.x) / (p.x - q.x))
        .sort((a, b) => a - b);
      for (const f of cuts) out.push({ x: lerp(q.x, p.x, f), y: lerp(q.y, p.y, f) });
    }
    if (p.x >= 0 && p.x <= width) out.push(p);
  }
  return out;
}

/** Where a press never lands. */
const NOWHERE: PlotPoint = { x: Number.POSITIVE_INFINITY, y: Number.POSITIVE_INFINITY };

/** What a press at `plot` lands on: a handle of the selected segment, else a key, else a segment. With `clip`, no key
 *  or handle the plot cuts away takes one, and a segment is pressed only on the part of it drawn. */
export function keyframeHitAt(
  state: KeyframeLayerState, plot: PlotPoint, ctx: Pick<LayerCtx, 'toPlot' | 'kitSettings' | 'modelRange' | 'plotSize'>, clip = false,
): LayerHit | null {
  const reach = (p: PlotPoint): PlotPoint => (drawnAtX(p.x, clip, ctx) ? p : NOWHERE);
  const bezier = activeBezier(state);
  if (bezier) {
    const h = hitTestAnchor(handlePoints(state, bezier, ctx).map(reach), plot, ctx.kitSettings?.get('targets.curveHandleHitPx') ?? HANDLE_HIT_PX);
    if (h) return { kind: 'handle', payload: { handle: h.index } };
  }
  const k = hitTestAnchor(state.keys.map((key) => reach(ctx.toPlot({ x: key.t, y: key.value }))), plot, ctx.kitSettings?.get('targets.curveKeyHitPx') ?? KEY_HIT_PX);
  if (k) return { kind: 'key', payload: { index: k.index } };
  const segments = keyframeSegments(state.drag, state.keys, ctx);
  // The clip cuts the curve at the plot's sides only; it still draws above and below the plot.
  const drawn = clip ? segments.map((pts) => insideWidth(pts, ctx.plotSize.width)) : segments;
  const c = hitTestCurve(drawn, plot, ctx.kitSettings?.get('targets.curveHitPx') ?? CURVE_HIT_PX);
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
