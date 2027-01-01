/**
 * Built-in function/curve layer for LayeredCurveEditor, drawn by a
 * `FunctionLayer` child. Bundles the curve-render + anchor-render +
 * drag/insert/delete gestures. Several coexist on one editor, e.g. a
 * primary function and a derived (read-only) curve on the same chart.
 */
import type { ReactNode } from 'react';
import { arrowMove } from '@weasel-js/quantity';
import { dlog } from '../../dlog';
import type {
  CurveLayer, LayerCtx, LayerGesture, LayerHit, LayerRenderCtx, ModelPoint, PlotPoint,
  EmptyDownArgs, KeyDownArgs,
} from './layerTypes';
import type {
  ControlPoint, CurveDomain, EndpointMode, AddPointMode, AnchorRenderCtx, CurveSettings, FillSettings, FunctionLayerOptions, FunctionLayerState,
} from './functionLayerTypes';
import { isPrimaryPress } from '@weasel-js/gestures';
import { functionHitAt, interpolationFor } from './functionCurve';
import { anchorLookFor, functionMarks } from './functionMarks';
import {
  type AnchorRules, anchorRulesFor, pressOnCurve, withAnchorMoved, withAnchorNudged, withEmptyInsert, withoutAnchor,
} from './functionAnchorEdits';
import { canAnchorMove } from './anchorRules';
import { keyTargetIn } from './layerMarks';
import { draggedTo, trackGestureTarget } from './gestureTarget';

export type {
  ControlPoint, CurveDomain, EndpointMode, AddPointMode, AnchorRenderCtx, CurveSettings, FillSettings, FunctionLayerOptions, FunctionLayerState,
};

export { ANCHOR_SNAP_PX, CURVE_HIT_PX } from './functionCurve';

/**
 * Builds the built-in curve layer for `LayeredCurveEditor`: it draws the
 * interpolated curve and its anchors, and handles dragging, inserting and
 * deleting them.
 *
 * Several can coexist on one editor — plotting a derived read-only curve
 * beside an editable one is the case it is shaped for, via `interactive: false`.
 */
export function createFunctionLayer(cfg: FunctionLayerOptions = {}): CurveLayer<FunctionLayerState> {
  return buildFunctionLayer(cfg);
}

/**
 * Drag anchor `index` of `pressed`, following the point it last wrote through a consumer's edits to the list, and
 * editing nothing once that point is gone. The anchor moves with the pointer from where `press` caught it.
 */
function dragAnchor(
  index: number, pressed: FunctionLayerState, press: ModelPoint,
  cfg: FunctionLayerOptions, rules: AnchorRules, live: () => FunctionLayerOptions,
): LayerGesture<FunctionLayerState> {
  const start = pressed.points[index];
  const target = trackGestureTarget(pressed.points, index);
  let traveledX = false;
  let traveledY = false;
  return {
    onMove(state, model, _e, ctx) {
      const options = live();
      const i = target.find(state.points);
      if (i === null) return state.activeIndex === null ? state : { ...state, activeIndex: null };
      const range = ctx.modelRange;
      traveledX ||= range.xMin !== range.xMax && model.x !== press.x;
      traveledY ||= range.yMin !== range.yMax && model.y !== press.y;
      const at = draggedTo(start, press, model);
      const next = withAnchorMoved(state, i, { x: traveledX ? at.x : undefined, y: traveledY ? at.y : undefined },
        range, options === cfg ? rules : anchorRulesFor(options));
      target.wrote(next.points[i]);
      return next;
    },
    onCommit(state) { return { ...state, activeIndex: null }; },
  };
}

/** Deletes the anchor a menu names; false where it names none, a hit on the curve, so the menu is no target here. */
function deleteFromMenu(
  state: FunctionLayerState,
  hit: { kind: string; payload?: unknown },
  e: MouseEvent,
  extra: EmptyDownArgs<FunctionLayerState>,
  rules: AnchorRules,
): boolean | void {
  if (hit.kind !== 'anchor') return false;
  e.preventDefault();
  const next = withoutAnchor(state, (hit.payload as { index: number }).index, rules);
  if (next) extra.commit(next);
}

export function buildFunctionLayer(
  cfg: FunctionLayerOptions, live: () => FunctionLayerOptions = () => cfg,
): CurveLayer<FunctionLayerState> {
  const id = cfg.id ?? 'function';
  const rules = anchorRulesFor(cfg);
  const addPointMode = cfg.addPointMode ?? 'click-curve';
  const interpolation = interpolationFor(cfg);
  const interactive = cfg.interactive !== false;
  const look = anchorLookFor(cfg);
  const curveVisible = look.curveVisible;
  const full = (state: FunctionLayerState) => cfg.maxPoints !== undefined && state.points.length >= cfg.maxPoints;

  const curve = { interpolation, fill: cfg.fill || undefined, visible: curveVisible };
  function render(state: FunctionLayerState, ctx: LayerRenderCtx): ReactNode {
    return functionMarks(state, ctx, curve, interactive ? look : null);
  }

  const curveTakesPresses = addPointMode === 'click-curve' && curveVisible;
  /** What a press on the curve at `model` does: adds an anchor or grabs the one it would crowd; null for neither. */
  function curvePress(state: FunctionLayerState, segIdx: number, model: ModelPoint, ctx: LayerCtx) {
    const pressed = pressOnCurve(state, segIdx, model, ctx.modelRange, rules);
    return pressed && full(state) && pressed.next.points.length > state.points.length ? null : pressed;
  }

  function hitTest(state: FunctionLayerState, plot: PlotPoint, ctx: LayerCtx) {
    if (!interactive) return null;
    const model = ctx.toModel(plot);
    return functionHitAt(state.points, plot, ctx, look, curveTakesPresses ? interpolation : null,
      (segment) => curvePress(state, segment, model, ctx) !== null);
  }

  /** Make the anchor at `index` active and drag it. */
  function grab(state: FunctionLayerState, index: number, extra: EmptyDownArgs<FunctionLayerState>): LayerGesture<FunctionLayerState> {
    const next = { ...state, activeIndex: index };
    extra.commit(next);
    return dragAnchor(index, next, extra.model, cfg, rules, live);
  }

  function onPointerDown(
    state: FunctionLayerState,
    hit: { kind: string; payload?: unknown },
    e: PointerEvent,
    ctx: LayerCtx,
    extra: EmptyDownArgs<FunctionLayerState>,
  ): LayerGesture<FunctionLayerState> | void {
    if (!isPrimaryPress(e)) return;
    if (hit.kind === 'anchor') {
      const { index } = hit.payload as { index: number };
      dlog('function-layer', 'anchor-down', { id, index, shift: ctx.modifiers.shift, button: e.button });
      if (!canAnchorMove(state.points, index, rules.endpoints)) return;
      if (ctx.modifiers.shift) {
        const next = withoutAnchor(state, index, rules);
        if (next) extra.commit(next);
        return;
      }
      return grab(state, index, extra);
    }
    if (hit.kind === 'curve') {
      const pressed = curvePress(state, (hit.payload as { segIdx: number }).segIdx, extra.model, ctx);
      if (!pressed) return;
      extra.commit(pressed.next);
      return dragAnchor(pressed.index, pressed.next, extra.model, cfg, rules, live);
    }
  }

  function onEmptyPointerDown(
    state: FunctionLayerState,
    model: ModelPoint,
    e: PointerEvent,
    ctx: LayerCtx,
    extra: EmptyDownArgs<FunctionLayerState>,
  ): LayerGesture<FunctionLayerState> | void {
    if (!interactive || !isPrimaryPress(e)) return;
    // Fewer than two anchors make no curve to press, so a click-curve layer takes the click anywhere until they do.
    if (addPointMode !== 'click-empty' && !(addPointMode === 'click-curve' && state.points.length < 2)) return;
    if (full(state)) return;
    const next = withEmptyInsert(state, model, ctx.modelRange, rules);
    if (next) extra.commit(next);
  }

  /** The anchor `el` is, or sits in. */
  function hitOf(state: FunctionLayerState, el: Element): LayerHit | null {
    const index = interactive ? el.closest('[data-anchor-index]')?.getAttribute('data-anchor-index') : null;
    return index == null || !state.points[Number(index)] ? null : { kind: 'anchor', payload: { index: Number(index) } };
  }

  function onKeyDown(
    state: FunctionLayerState,
    e: KeyboardEvent,
    ctx: LayerCtx,
    extra: KeyDownArgs<FunctionLayerState>,
  ): void {
    const target = keyTargetIn(e, extra.group);
    const hit = target ? hitOf(state, target) : null;
    if (!hit) return;
    const move = arrowMove(e.key, e.shiftKey);
    if (move === null) return;
    e.preventDefault();
    const next = withAnchorNudged(state, (hit.payload as { index: number }).index, move, ctx.modelRange, rules, live().yKeyStep);
    if (next) extra.commit(next);
  }

  return {
    id,
    interactive,
    render,
    hitTest,
    onPointerDown,
    onContextMenu(state, hit, event, _ctx, extra) {
      return interactive ? deleteFromMenu(state, hit, event, extra, rules) : undefined;
    },
    hitOf,
    onEmptyPointerDown,
    onKeyDown,
  };
}

/** Convenience: build a function-layer state from a points array. */
export function functionLayerState(points: readonly ControlPoint[]): FunctionLayerState {
  return { points, activeIndex: null };
}
