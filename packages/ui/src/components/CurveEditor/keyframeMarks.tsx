import type { ReactNode } from 'react';
import type { Keyframe } from '@weasel-js/animator';
import { ARROW_KEYSHORTCUTS } from '../../handles';
import type { MarkHold } from '../Disabled/controlHold';
import { Diamond } from './Diamond';
import s from './CurveEditor.module.css';
import { pathThrough } from './layerMarks';
import type { LayerRenderCtx, PlotPoint } from './layerTypes';
import { activeBezier, applyKeyframeDrag, type Bezier, type KeyframeLayerState } from './keyframeEdits';
import { handlePoints, keyframeSegments } from './keyframeCurve';

/** How a keyframe layer names its marks, fixed when the layer is built. */
export interface KeyframeNames {
  readonly label: string;
  readonly formatX: (x: number) => string;
}

/** The band behind the selected segment, spanning the plot's height. */
function segmentBand(keys: readonly Keyframe<number>[], seg: number, ctx: LayerRenderCtx): ReactNode {
  const x0 = ctx.toPlot({ x: keys[seg - 1].t, y: 0 }).x;
  const x1 = ctx.toPlot({ x: keys[seg].t, y: 0 }).x;
  return (
    <rect
      className={s.segmentBand}
      x={Math.min(x0, x1)}
      y={0}
      width={Math.abs(x1 - x0)}
      height={ctx.plotSize.height}
    />
  );
}

/** Whether `x` lies in the plot's span of x, either end included. */
function shownX(ctx: LayerRenderCtx, x: number): boolean {
  const { xMin, xMax } = ctx.modelRange;
  return x >= Math.min(xMin, xMax) && x <= Math.max(xMin, xMax);
}

/** One focusable target over each segment, named by the key it runs into; one wholly off the plot leaves the tab order. */
function segmentTargets(
  segments: readonly PlotPoint[][], keys: readonly Keyframe<number>[], seg: number | null, names: KeyframeNames, mark: MarkHold,
  ctx: LayerRenderCtx,
): ReactNode[] {
  const { xMin, xMax } = ctx.modelRange;
  const [lo, hi] = [Math.min(xMin, xMax), Math.max(xMin, xMax)];
  return segments.map((pts, i) => (
    <path
      key={`seg-${i + 1}`}
      className={s.segmentTarget}
      d={pathThrough(pts)}
      role="button"
      {...mark}
      tabIndex={Math.max(keys[i].t, keys[i + 1].t) < lo || Math.min(keys[i].t, keys[i + 1].t) > hi ? -1 : mark.tabIndex}
      aria-label={`${names.label} segment into ${names.formatX(keys[i + 1].t)}`}
      aria-current={seg === i + 1 ? 'true' : undefined}
      data-segment-index={i + 1}
    />
  ));
}

/** The selected segment's two bezier handles, each on a stem from the key it leaves. */
function bezierHandles(state: KeyframeLayerState, bezier: Bezier, ctx: LayerRenderCtx, names: KeyframeNames, mark: MarkHold): ReactNode {
  const [h1, h2] = handlePoints(state, bezier, ctx);
  const from = state.keys[state.selectedSegment! - 1];
  const into = state.keys[state.selectedSegment!];
  const a = ctx.toPlot({ x: from.t, y: from.value });
  const b = ctx.toPlot({ x: into.t, y: into.value });
  return (
    <>
      <line className={s.handleStem} x1={a.x} y1={a.y} x2={h1.x} y2={h1.y} />
      <line className={s.handleStem} x1={b.x} y1={b.y} x2={h2.x} y2={h2.y} />
      {[h1, h2].map((h, i) => (
        <circle
          key={`handle-${i}`}
          className={s.handle}
          cx={h.x}
          cy={h.y}
          r={ctx.handleHalf('--wzl-handle-dot-size-sm')}
          role="button"
          {...mark}
          aria-label={`${names.label} bezier handle ${i + 1}`}
          aria-keyshortcuts={ARROW_KEYSHORTCUTS}
          data-handle-index={i}
        />
      ))}
    </>
  );
}

/** One focusable diamond per committed key, the one being dragged marked so, one outside `played` marked past, and one
 *  off the plot out of the tab order. */
function keyMarks(
  state: KeyframeLayerState, ctx: LayerRenderCtx, names: KeyframeNames, mark: MarkHold, played: readonly [number, number] | undefined,
): ReactNode[] {
  const dragIndex = state.drag?.kind === 'key' ? state.drag.index : null;
  return state.keys.map((k, i) => (
    <Diamond
      key={`key-${i}`}
      className={s.keyframe}
      at={ctx.toPlot({ x: k.t, y: k.value })}
      half={ctx.handleHalf('--wzl-handle-size')}
      role="button"
      {...mark}
      tabIndex={shownX(ctx, k.t) ? mark.tabIndex : -1}
      aria-label={`${names.label} key at ${names.formatX(k.t)}`}
      aria-keyshortcuts={ARROW_KEYSHORTCUTS}
      aria-current={state.selectedKey === i ? 'true' : undefined}
      data-keyframe-index={i}
      data-dragging={dragIndex === i ? 'true' : undefined}
      data-past={played && (k.t < played[0] || k.t > played[1]) ? 'true' : undefined}
    />
  ));
}

/** Where a key drag in flight would drop its key. */
function keyGhost(drag: { t: number; value: number }, ctx: LayerRenderCtx): ReactNode {
  return (
    <Diamond
      aria-hidden="true"
      className={s.keyframeGhost}
      at={ctx.toPlot({ x: drag.t, y: drag.value })}
      half={ctx.handleHalf('--wzl-handle-size')}
      data-keyframe-ghost=""
    />
  );
}

/**
 * Everything a keyframe layer draws: the curve through the keys as a key drag would leave them, the selected
 * segment's band and handles, a target per segment, a diamond per key, and the ghost of a key in flight. A key
 * outside `played`, the span of x the curve plays, is marked past.
 */
export function keyframeMarks(
  state: KeyframeLayerState, ctx: LayerRenderCtx, names: KeyframeNames, mark: MarkHold, played?: readonly [number, number],
): ReactNode {
  const preview = state.drag?.kind === 'key' ? { ...state, ...applyKeyframeDrag(state) } : state;
  const shown = preview.keys;
  const segments = keyframeSegments(state.drag, shown, ctx);
  const curve = segments.flatMap((pts, i) => (i === 0 ? pts : pts.slice(1)));
  const seg = preview.selectedSegment;
  const bezier = activeBezier(preview);
  return (
    <>
      {seg !== null && seg >= 1 && seg < shown.length ? segmentBand(shown, seg, ctx) : null}
      {curve.length > 1 ? <path data-curve-element="curve" className={s.curve} d={pathThrough(curve)} /> : null}
      {segmentTargets(segments, shown, seg, names, mark, ctx)}
      {bezier ? bezierHandles(preview, bezier, ctx, names, mark) : null}
      {keyMarks(state, ctx, names, mark, played)}
      {state.drag?.kind === 'key' ? keyGhost(state.drag, ctx) : null}
    </>
  );
}
