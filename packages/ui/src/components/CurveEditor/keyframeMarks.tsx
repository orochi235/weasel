import { useId, type ReactElement, type ReactNode } from 'react';
import type { Keyframe } from '@weasel-js/animator';
import { ARROW_KEYSHORTCUTS } from '../../handles';
import type { MarkHold } from '../Disabled/controlHold';
import { Diamond } from './Diamond';
import s from './CurveEditor.module.css';
import { pathThrough } from './layerMarks';
import type { LayerRenderCtx, PlotPoint } from './layerTypes';
import { activeBezier, applyKeyframeDrag, resolvedDrag, type Bezier, type KeyframeLayerState } from './keyframeEdits';
import { drawnAtX, handlePoints, keyframeSegments, spanDrawn } from './keyframeCurve';

/** How a keyframe layer names and draws its marks, fixed when the layer is built. */
export interface KeyframeLooks {
  readonly label: string;
  readonly formatX: (x: number) => string;
  /** Carried by every mark. */
  readonly mark: MarkHold;
  /** The span of x the curve plays: a key outside it is marked past. */
  readonly played: readonly [number, number] | undefined;
  /** The curve is cut to the plot's width, and a key or handle beyond it is not drawn. */
  readonly clip: boolean;
}

/** Room around what the clip wraps for a stroke drawn along its edge. */
const STROKE_ROOM_PX = 8;

/**
 * Its children cut to the plot's width; above and below they draw as far as they reach, `ys` being every plot y they
 * reach to.
 */
function PlotWidth({ ctx, ys, children }: { ctx: LayerRenderCtx; ys: readonly number[]; children: ReactNode }): ReactElement {
  const id = useId();
  const { width, height } = ctx.plotSize;
  let top = 0;
  let bottom = height;
  for (const y of ys) {
    if (!Number.isFinite(y)) continue;
    if (y < top) top = y;
    if (y > bottom) bottom = y;
  }
  top -= STROKE_ROOM_PX;
  bottom += STROKE_ROOM_PX;
  return (
    <>
      <clipPath id={id}><rect x={0} y={top} width={width} height={bottom - top} /></clipPath>
      <g clipPath={`url(#${id})`}>{children}</g>
    </>
  );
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

/** One focusable target over each segment, named by the key it runs into; one the clip cuts away whole leaves the tab
 *  order. */
function segmentTargets(
  segments: readonly PlotPoint[][], keys: readonly Keyframe<number>[], seg: number | null, { label, formatX, mark, clip }: KeyframeLooks,
  ctx: LayerRenderCtx,
): ReactNode[] {
  const x = (k: Keyframe<number>): number => ctx.toPlot({ x: k.t, y: k.value }).x;
  return segments.map((pts, i) => (
    <path
      key={`seg-${i + 1}`}
      className={s.segmentTarget}
      d={pathThrough(pts)}
      role="button"
      {...mark}
      tabIndex={spanDrawn(x(keys[i]), x(keys[i + 1]), clip, ctx) ? mark.tabIndex : -1}
      aria-label={`${label} segment into ${formatX(keys[i + 1].t)}`}
      aria-current={seg === i + 1 ? 'true' : undefined}
      data-segment-index={i + 1}
    />
  ));
}

/** A stem to each of the selected segment's two bezier handles from the key it leaves. */
function handleStems(state: KeyframeLayerState, bezier: Bezier, ctx: LayerRenderCtx): ReactNode {
  const [h1, h2] = handlePoints(state, bezier, ctx);
  const from = state.keys[state.selectedSegment! - 1];
  const into = state.keys[state.selectedSegment!];
  const a = ctx.toPlot({ x: from.t, y: from.value });
  const b = ctx.toPlot({ x: into.t, y: into.value });
  return (
    <>
      <line className={s.handleStem} x1={a.x} y1={a.y} x2={h1.x} y2={h1.y} />
      <line className={s.handleStem} x1={b.x} y1={b.y} x2={h2.x} y2={h2.y} />
    </>
  );
}

/** The selected segment's two bezier handles. */
function bezierHandles(state: KeyframeLayerState, bezier: Bezier, ctx: LayerRenderCtx, { label, mark, clip }: KeyframeLooks): ReactNode {
  return (
    <>
      {handlePoints(state, bezier, ctx).map((h, i) => (
        <circle
          key={`handle-${i}`}
          className={s.handle}
          cx={h.x}
          cy={h.y}
          r={ctx.handleHalf('--wzl-handle-dot-size-sm')}
          role="button"
          {...mark}
          {...(drawnAtX(h.x, clip, ctx) ? undefined : UNDRAWN)}
          aria-label={`${label} bezier handle ${i + 1}`}
          aria-keyshortcuts={ARROW_KEYSHORTCUTS}
          data-handle-index={i}
        />
      ))}
    </>
  );
}

/** What a mark the plot cuts away carries: it stays in place, so one that moves there keeps focus. */
const UNDRAWN = { tabIndex: -1, 'data-off-plot': 'true' } as const;

/** One focusable diamond per committed key, the one being dragged marked so, one outside `played` marked past, and one
 *  the clip cuts away out of the tab order. */
function keyMarks(state: KeyframeLayerState, ctx: LayerRenderCtx, { label, formatX, mark, played, clip }: KeyframeLooks): ReactNode[] {
  const dragIndex = state.drag?.kind === 'key' ? state.drag.index : null;
  return state.keys.map((k, i) => {
    const at = ctx.toPlot({ x: k.t, y: k.value });
    return (
      <Diamond
        key={`key-${i}`}
        className={s.keyframe}
        at={at}
        half={ctx.handleHalf('--wzl-handle-size')}
        role="button"
        {...mark}
        {...(drawnAtX(at.x, clip, ctx) ? undefined : UNDRAWN)}
        aria-label={`${label} key at ${formatX(k.t)}`}
        aria-keyshortcuts={ARROW_KEYSHORTCUTS}
        aria-current={state.selectedKey === i ? 'true' : undefined}
        data-keyframe-index={i}
        data-dragging={dragIndex === i ? 'true' : undefined}
        data-past={played && (k.t < played[0] || k.t > played[1]) ? 'true' : undefined}
      />
    );
  });
}

/** Every plot y the curve and the handle stems reach. */
function reached(segments: readonly PlotPoint[][], handles: readonly PlotPoint[]): number[] {
  const ys = handles.map((h) => h.y);
  for (const pts of segments) for (const p of pts) ys.push(p.y);
  return ys;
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
 * segment's band and handles, a target per segment, a diamond per key, and the ghost of a key in flight.
 */
export function keyframeMarks(given: KeyframeLayerState, ctx: LayerRenderCtx, looks: KeyframeLooks): ReactNode {
  // A drag drawn where its key sits now, though the owner moved the keys since the last move placed it.
  const state = resolvedDrag(given);
  const preview = state.drag?.kind === 'key' ? { ...state, ...applyKeyframeDrag(state) } : state;
  const shown = preview.keys;
  const segments = keyframeSegments(state.drag, shown, ctx, looks.clip);
  const curve = segments.flatMap((pts, i) => (i === 0 ? pts : pts.slice(1)));
  const seg = preview.selectedSegment;
  const bezier = activeBezier(preview);
  const handles = bezier ? handlePoints(preview, bezier, ctx) : [];
  const under = (
    <>
      {seg !== null && seg >= 1 && seg < shown.length ? segmentBand(shown, seg, ctx) : null}
      {curve.length > 1 ? <path data-curve-element="curve" className={s.curve} d={pathThrough(curve)} /> : null}
      {segmentTargets(segments, shown, seg, looks, ctx)}
      {bezier ? handleStems(preview, bezier, ctx) : null}
    </>
  );
  return (
    <>
      {looks.clip ? <PlotWidth ctx={ctx} ys={reached(segments, handles)}>{under}</PlotWidth> : under}
      {bezier ? bezierHandles(preview, bezier, ctx, looks) : null}
      {keyMarks(state, ctx, looks)}
      {state.drag?.kind === 'key' && drawnAtX(ctx.toPlot({ x: state.drag.t, y: state.drag.value }).x, looks.clip, ctx)
        ? keyGhost(state.drag, ctx)
        : null}
    </>
  );
}
