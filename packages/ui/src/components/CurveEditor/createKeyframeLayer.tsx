/**
 * Keyframe layer for LayeredCurveEditor: a value-over-time curve whose shape
 * between two keys is the easing on the later one, with draggable keys and
 * draggable cubic-bezier handles on the selected segment.
 *
 * Distinct from `createFunctionLayer`, which interpolates a spline through
 * its anchors. Here the keys are exact and the easing approximates between
 * them, so the two do not share curve maths.
 */
import { useLayoutEffect, type ReactNode } from 'react';
import { isPrimaryPress } from '@weasel-js/gestures';
import { arrowMove } from '@weasel-js/quantity';
import { snapRadiusPx as kitSnapRadiusPx } from '../../snap';
import type { MarkHold } from '../Disabled/controlHold';
import type { CurveLayer, EmptyDownArgs, KeyDownArgs, LayerCtx, LayerGesture, LayerHit, LayerRenderCtx, ModelPoint } from './layerTypes';
import {
  activeBezier, applyKeyframeDrag, bezierOf, clampTo, keyframeLayerState, lostDrag, nudgedBezier, nudgedKey, snappedTime, withHandleAt,
  type KeyframeDrag, type KeyframeDragResult, type KeyframeDragTarget, type KeyframeLayerState,
} from './keyframeEdits';
import { keyframeHitAt } from './keyframeCurve';
import { keyframeMarks, type KeyframeLooks } from './keyframeMarks';
import { formatCoord, keyTargetIn } from './layerMarks';
import { draggedTo, trackGestureTarget } from './gestureTarget';

export {
  applyKeyframeDrag, keyframeLayerState, type KeyframeDrag, type KeyframeDragResult, type KeyframeDragTarget, type KeyframeLayerState,
};

/** Options for {@link createKeyframeLayer}. */
export interface KeyframeLayerOptions {
  /** Layer id; default `'keyframes'`. */
  id?: string;
  /** Names the curve in each mark's accessible name. Default `'Curve'`. */
  label?: string;
  /** Formats a key time for accessible names. Default: the number, to three decimal places. */
  formatX?: (x: number) => string;
  /** Times a dragged key snaps to. Holding alt defeats the snap. */
  snapX?: readonly number[];
  /** Snap reach, in plot pixels. Default: the `targets.snapRadiusPx` kit setting, else 6. */
  snapRadiusPx?: number;
  /** Bounds for a key's time. Default: unbounded. */
  xClamp?: readonly [number, number];
  /** Bounds for a key's value. Default: unbounded. */
  yClamp?: readonly [number, number];
  /** One arrow-key step in model units; shift takes ten. Default: 1% of the
   *  plot's range on that axis. */
  step?: { x?: number; y?: number };
  /** Carried by every key, segment, and handle: a hold's tab index and focus attributes. Default: in the tab order,
   *  nothing held. */
  markHold?: MarkHold;
  /** The span of time the curve plays, as a nested timeline cut short plays its keys: a key outside it is drawn
   *  dimmed and marked `data-past`. Default: every key plays. */
  played?: readonly [number, number];
  /** Cut the curve to the plot's width, and draw no key or handle beyond it, for a plot that shows a window of the
   *  curve beside something else. A key at either edge still draws whole. Default false: what runs past the plot is
   *  drawn past it. */
  clip?: boolean;
}

const FREE_MARK: MarkHold = { tabIndex: 0 };

export { CURVE_HIT_PX, HANDLE_HIT_PX, KEY_HIT_PX } from './keyframeCurve';

/**
 * A gesture ends by applying its drag to the key it follows, or nothing once that key is gone; a cancel returns to the
 * state the press began from, selection and all.
 */
function settleDrag(state: KeyframeLayerState, at: number | null): KeyframeLayerState {
  const d = state.drag;
  if (!d || at === null) return lostDrag(state);
  const target = { pressed: state.keys[at], count: state.keys.length };
  const drag = d.kind === 'key' ? { ...d, ...target, index: at } : { ...d, ...target, segment: at };
  return { ...state, ...applyKeyframeDrag({ ...state, drag }), drag: null };
}

/** An arrow key's move in model terms, or null for any other key: the screen's y runs down, and an inverted axis runs
 *  its model value the other way. */
function modelMove(e: KeyboardEvent, ctx: LayerCtx): { dx: number; dy: number } | null {
  const arrow = arrowMove(e.key, e.shiftKey);
  if (!arrow || (arrow.dx === 0 && arrow.dy === 0)) return null;
  const { xMin, xMax, yMin, yMax } = ctx.modelRange;
  return { dx: arrow.dx * (xMax < xMin ? -1 : 1), dy: -arrow.dy * (yMax < yMin ? -1 : 1) };
}

const keyPoint = (k: { t: number; value: number }) => ({ x: k.t, y: k.value });

/** Where focus goes once a nudge re-sorts a key: from `keyEl` to the mark at `index`, where the plot draws the key at
 *  `at` as proposed; `drawn` is how the layer's keys were drawn at the nudge. */
interface FocusTarget {
  keyEl: Element;
  index: number;
  at: { x: number; y: number };
  drawn: string;
}

/** Where the key marks beside `keyEl` are drawn, in order, as one string to compare. */
function marksDrawn(keyEl: Element): string {
  const marks = keyEl.parentNode?.querySelectorAll('[data-keyframe-index]') ?? [];
  return [...marks].map((el) => `${el.getAttribute('x')},${el.getAttribute('y')}`).join(' ');
}

/**
 * Settles `target` against the marks as drawn now, reporting whether it is done with, and only while the old mark
 * still has focus. Focus moves to the mark at its index once the owner has taken the edit: the keys are drawn otherwise
 * than at the nudge and that mark is the selected one, though the owner rounded or clamped where it landed; or, for an
 * owner that keeps its own selection, the mark sits where the nudge put the key. Marks are keyed by index, so an owner
 * that declines the edit draws the keys as they were and focus stays.
 */
function settleFocus({ keyEl, index, at, drawn }: FocusTarget): boolean {
  if (keyEl.ownerDocument.activeElement !== keyEl) return true;
  const el = keyEl.parentNode?.querySelector<SVGElement>(`[data-keyframe-index="${index}"]`);
  if (!el) return false;
  const taken = el.getAttribute('aria-current') === 'true' && marksDrawn(keyEl) !== drawn;
  const cx = Number(el.getAttribute('x')) + Number(el.getAttribute('width')) / 2;
  const cy = Number(el.getAttribute('y')) + Number(el.getAttribute('height')) / 2;
  const placed = Math.abs(cx - at.x) < 1e-6 && Math.abs(cy - at.y) < 1e-6;
  if (!taken && !placed) return false;
  el.focus();
  return true;
}

/**
 * Where focus goes once the move a nudge committed is drawn. One slot serves every layer: only one mark has focus, and
 * a layer rebuilt by that commit, given a fresh `step` object say, must still settle it.
 */
let pendingFocus: FocusTarget | null = null;

/** Settles {@link pendingFocus} in the commit that draws a keyframe layer's marks, before any later event can reach the
 *  old mark; drops it once settled or once focus has left. */
function FocusFollow(): null {
  useLayoutEffect(() => {
    if (pendingFocus && settleFocus(pendingFocus)) pendingFocus = null;
  });
  return null;
}

function handleGesture(pressed: KeyframeLayerState, segment: number, handle: 0 | 1, press: ModelPoint): LayerGesture<KeyframeLayerState> {
  const track = trackGestureTarget(pressed.keys, segment, (key, index) => index >= 1 && bezierOf(key) !== null);
  const from = (pressed.drag as Extract<KeyframeDrag, { kind: 'handle' }>).bezier;
  let moved = false;
  const end = (state: KeyframeLayerState): KeyframeLayerState => {
    const settled = lostDrag(state);
    const selected = state.selectedSegment;
    return selected !== null && selected >= 1 && state.keys[selected] ? { ...settled, selectedSegment: selected } : settled;
  };
  return {
    onMove(state, model, _, ctx) {
      const i = track.find(state.keys);
      if (i === null) return end(state);
      const range = ctx.modelRange;
      moved ||= (range.xMin !== range.xMax && model.x !== press.x) || (range.yMin !== range.yMax && model.y !== press.y);
      if (!moved) return state;
      // An owner's refresh may have replaced the drag the last move placed; the gesture carries on and places it again.
      return withHandleAt(state, i, handle, from, { x: model.x - press.x, y: model.y - press.y }, ctx.modelRange, { pressed: state.keys[i], count: state.keys.length });
    },
    onCommit(state) {
      const i = track.find(state.keys);
      return i === null ? end(state) : settleDrag(state, i);
    },
  };
}

/**
 * Builds a keyframe layer for `LayeredCurveEditor`. Model x is time and model
 * y is value; each segment is drawn through the easing on the key it runs
 * into. Every key, segment and handle is focusable and named, and the arrow
 * keys move whichever one has focus.
 */
export function createKeyframeLayer(cfg: KeyframeLayerOptions = {}): CurveLayer<KeyframeLayerState> {
  return buildKeyframeLayer(cfg);
}

/** Drag key `index` of `pressed` with the pointer, from where `press` caught it. */
function keyGesture(
  pressed: KeyframeLayerState, index: number, press: ModelPoint, live: () => KeyframeLayerOptions,
): LayerGesture<KeyframeLayerState> {
  const track = trackGestureTarget(pressed.keys, index);
  const pressedKey = pressed.keys[index];
  const start = keyPoint(pressedKey);
  let travelX = false;
  let travelY = false;
  return {
    onMove(state, pointer, _, ctx) {
      const i = track.find(state.keys);
      if (i === null) return lostDrag(state);
      const model = draggedTo(start, press, pointer);
      const { xMin, xMax, yMin, yMax } = ctx.modelRange;
      const { xClamp, yClamp, snapX, snapRadiusPx: radius } = live();
      travelX ||= xMax !== xMin && pointer.x !== press.x;
      travelY ||= yMax !== yMin && pointer.y !== press.y;
      // An axis the pointer has not traveled on since the press keeps the key's starting place, unsnapped and
      // unclamped, so a vertical drag never retimes a key and a drop at the press leaves it untouched.
      let t = start.x;
      if (pointer.x !== press.x) {
        t = clampTo(model.x, xClamp);
        if (snapX && !ctx.modifiers.alt) {
          const perPx = (xMax - xMin) / ctx.plotSize.width;
          t = snappedTime(model.x, snapX, Math.abs(perPx) * (radius ?? kitSnapRadiusPx(ctx.kitSettings)), xClamp);
        }
      }
      let value = pointer.y === press.y ? start.y : clampTo(model.y, yClamp);
      // Along an axis with no span the pointer says nothing, so the key stays where the drag last had it.
      const held = state.drag?.kind === 'key' ? state.drag : { t: start.x, value: start.y };
      if (xMax === xMin) t = held.t;
      if (yMax === yMin) value = held.value;
      return { ...state, selectedKey: i, drag: { kind: 'key', index: i, t, value, travelX, travelY, pressed: state.keys[i], count: state.keys.length } };
    },
    onCommit(state) { return settleDrag(state, track.find(state.keys)); },
  };
}

export function buildKeyframeLayer(
  cfg: KeyframeLayerOptions, live: () => KeyframeLayerOptions = () => cfg,
): CurveLayer<KeyframeLayerState> {
  const id = cfg.id ?? 'keyframes';
  const { clip = false } = cfg;
  const looks: KeyframeLooks = {
    label: cfg.label ?? 'Curve',
    formatX: cfg.formatX ?? formatCoord,
    mark: cfg.markHold ?? FREE_MARK,
    played: cfg.played,
    clip,
  };

  function render(state: KeyframeLayerState, ctx: LayerRenderCtx): ReactNode {
    return <>{keyframeMarks(state, ctx, looks)}<FocusFollow /></>;
  }

  function onPointerDown(
    state: KeyframeLayerState,
    hit: LayerHit,
    e: PointerEvent,
    _ctx: LayerCtx,
    extra: EmptyDownArgs<KeyframeLayerState>,
  ): LayerGesture<KeyframeLayerState> | void {
    if (!isPrimaryPress(e)) return;
    if (hit.kind === 'handle') {
      const bezier = activeBezier(state);
      const segment = state.selectedSegment;
      if (!bezier || segment === null) return;
      const { handle } = hit.payload as { handle: 0 | 1 };
      const next = { ...state, drag: { kind: 'handle' as const, segment, bezier, moved: false, pressed: state.keys[segment], count: state.keys.length } };
      extra.commit(next);
      return handleGesture(next, segment, handle, extra.model);
    }
    if (hit.kind === 'key') {
      const { index } = hit.payload as { index: number };
      const k = state.keys[index];
      const next = {
        ...state, selectedKey: index, drag: { kind: 'key' as const, index, t: k.t, value: k.value, travelX: false, travelY: false, pressed: k, count: state.keys.length },
      };
      extra.commit(next);
      return keyGesture(next, index, extra.model, live);
    }
    if (hit.kind === 'segment') {
      const { segment } = hit.payload as { segment: number };
      extra.commit({ ...state, selectedSegment: segment });
    }
  }

  /** Enter or space selects the focused key; an arrow moves it, and focus follows it through a re-sort. */
  function keyOnKey(
    state: KeyframeLayerState, e: KeyboardEvent, keyEl: Element, move: { dx: number; dy: number } | null,
    ctx: LayerCtx, extra: KeyDownArgs<KeyframeLayerState>,
  ): void {
    const index = Number(keyEl.getAttribute('data-keyframe-index'));
    const k = state.keys[index];
    if (!k) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      extra.commit({ ...state, selectedKey: index });
      return;
    }
    if (!move) return;
    e.preventDefault();
    const moved = nudgedKey(state, index, move, ctx.modelRange, cfg);
    if (!moved) return;
    // Set before the commit, which may draw the move at once.
    pendingFocus = moved.selectedKey === index
      ? null
      : { keyEl, index: moved.selectedKey, at: ctx.toPlot(keyPoint(moved.keys[moved.selectedKey])), drawn: marksDrawn(keyEl) };
    extra.commit({ ...state, ...moved, drag: null });
  }

  function onKeyDown(
    state: KeyframeLayerState,
    e: KeyboardEvent,
    ctx: LayerCtx,
    extra: KeyDownArgs<KeyframeLayerState>,
  ): void {
    const target = keyTargetIn(e, extra.group);
    if (!target) return;
    const move = modelMove(e, ctx);

    const keyEl = target.closest('[data-keyframe-index]');
    if (keyEl) { keyOnKey(state, e, keyEl, move, ctx, extra); return; }

    const segEl = target.closest('[data-segment-index]');
    if (segEl && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      extra.commit({ ...state, selectedSegment: Number(segEl.getAttribute('data-segment-index')) });
      return;
    }

    const handleEl = target.closest('[data-handle-index]');
    const bezier = activeBezier(state);
    const seg = state.selectedSegment;
    if (handleEl && bezier && seg !== null && move) {
      e.preventDefault();
      const h = Number(handleEl.getAttribute('data-handle-index'));
      const next = nudgedBezier(bezier, h, move, state.keys[seg - 1], state.keys[seg], ctx.modelRange);
      const moved = applyKeyframeDrag({ ...state, drag: { kind: 'handle', segment: seg, bezier: next } });
      if (moved.keys !== state.keys) extra.commit({ ...state, ...moved, drag: null });
    }
  }

  /** The key, segment, or handle `el` is, or sits in. */
  function hitOf(state: KeyframeLayerState, el: Element): LayerHit | null {
    const at = (attr: string): number | null => {
      const v = el.closest(`[${attr}]`)?.getAttribute(attr);
      return v == null ? null : Number(v);
    };
    const key = at('data-keyframe-index');
    if (key !== null) return state.keys[key] ? { kind: 'key', payload: { index: key } } : null;
    const segment = at('data-segment-index');
    if (segment !== null) return segment >= 1 && state.keys[segment] ? { kind: 'segment', payload: { segment } } : null;
    const handle = at('data-handle-index');
    return handle !== null && activeBezier(state) ? { kind: 'handle', payload: { handle } } : null;
  }

  return { id, render, hitTest: (state, plot, ctx) => keyframeHitAt(state, plot, ctx, clip), hitOf, onPointerDown, onKeyDown };
}
