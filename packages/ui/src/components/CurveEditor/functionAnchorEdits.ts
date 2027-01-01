import { snapToStep } from '@weasel-js/quantity';
import type { ModelRange } from '../Plot2D/geometry';
import { steppedWithin } from './keyframeEdits';
import { canAnchorMove, isPinnedEndpointAt } from './anchorRules';
import type { ModelPoint } from './layerTypes';
import type { ControlPoint, EndpointMode, FunctionLayerOptions, FunctionLayerState } from './functionLayerTypes';

/** What a function layer's options say about where its anchors may go, fixed when the layer is built. */
export interface AnchorRules {
  readonly endpoints: EndpointMode;
  /** Anchors keep their x order: a `'function'` constraint or a `'1d'` domain. */
  readonly ordered: boolean;
  /** Ordered anchors keep a sliver of x between them, so the curve stays a function. */
  readonly strict: boolean;
  readonly xClamp?: readonly [number, number];
  readonly minPoints?: number;
}

/** Where a function layer's options let its anchors go. */
export function anchorRulesFor(cfg: FunctionLayerOptions): AnchorRules {
  const strict = (cfg.constrain ?? 'none') === 'function';
  return {
    endpoints: cfg.endpoints ?? 'free',
    ordered: strict || (cfg.domain ?? '2d') === '1d',
    strict,
    xClamp: cfg.xClamp,
    minPoints: cfg.minPoints,
  };
}

/** `p` held inside the plot's model range, whichever way its axes run. */
export function clampToModelRange(p: ModelPoint, m: ModelRange): ModelPoint {
  const xLo = Math.min(m.xMin, m.xMax);
  const xHi = Math.max(m.xMin, m.xMax);
  const yLo = Math.min(m.yMin, m.yMax);
  const yHi = Math.max(m.yMin, m.yMax);
  return {
    x: Math.max(xLo, Math.min(xHi, p.x)),
    y: Math.max(yLo, Math.min(yHi, p.y)),
  };
}

/** The x range a layer's anchors stay in, low to high: its `xClamp`, an open end of it taken from the plot's. */
function layerXBounds(range: ModelRange, rules: AnchorRules): [number, number] {
  const plotLo = Math.min(range.xMin, range.xMax);
  const plotHi = Math.max(range.xMin, range.xMax);
  if (!rules.xClamp) return [plotLo, plotHi];
  const [a, b] = rules.xClamp;
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  return [Number.isFinite(lo) ? lo : plotLo, Number.isFinite(hi) ? hi : plotHi];
}

/**
 * The x range an anchor may be put in, low to high: the layer's, inside the plot's. Null where the two do not meet, a
 * plot panned clear of the layer's `xClamp`, which leaves an anchor no x it may be put at.
 */
function xRoom(range: ModelRange, rules: AnchorRules): [number, number] | null {
  const [lo, hi] = layerXBounds(range, rules);
  const roomLo = Math.max(lo, Math.min(range.xMin, range.xMax));
  const roomHi = Math.min(hi, Math.max(range.xMin, range.xMax));
  return roomLo > roomHi ? null : [roomLo, roomHi];
}

/**
 * Whether a new anchor at `x` would crowd one at `anchorX`: closer than `gap`, or at its very x, which a gap of none
 * still rules out. An anchor exactly a gap away does not crowd it.
 */
function crowds(x: number, anchorX: number, gap: number): boolean {
  return x === anchorX || Math.abs(x - anchorX) < gap;
}

/** The sliver of x a strict layer keeps between neighboring anchors, a thousandth of its x range; none otherwise. */
function anchorGap(range: ModelRange, rules: AnchorRules): number {
  if (!rules.strict) return 0;
  const [xLo, xHi] = layerXBounds(range, rules);
  return (xHi - xLo) / 1000;
}

/** Where an anchor added at `model` goes: inside `room`, the x the layer and plot allow, and inside the plot's y. */
function insertPoint(model: ModelPoint, range: ModelRange, room: readonly [number, number]): ModelPoint {
  return { x: Math.max(room[0], Math.min(room[1], model.x)), y: clampToModelRange(model, range).y };
}

function orderDirection(points: readonly ControlPoint[]): 1 | -1 {
  if (points.length < 2 || points[points.length - 1].x >= points[0].x) return 1;
  return points.every((point, i) => i === 0 || point.x <= points[i - 1].x) ? -1 : 1;
}

/**
 * Where ordered anchor `index` goes, dragged toward `x`: between its neighbors, a gap off each, and inside the room
 * the layer and plot give it; where a neighbor outside that room leaves none, it keeps its x, so its order holds.
 */
function orderedX(points: readonly ControlPoint[], index: number, x: number, range: ModelRange, rules: AnchorRules, nudge: boolean): number {
  const room = xRoom(range, rules);
  if (!room) return points[index].x;
  const [roomLo, roomHi] = room;
  const [xLo, xHi] = layerXBounds(range, rules);
  const last = points.length - 1;
  const sign = orderDirection(points);
  const lo = index > 0 ? sign * points[index - 1].x : Math.min(sign * xLo, sign * xHi);
  const hi = index < last ? sign * points[index + 1].x : Math.max(sign * xLo, sign * xHi);
  // Neighbors closer than two gaps leave no room for the gap, so the anchor keeps only their order.
  const epsilon = Math.min(anchorGap(range, rules), Math.max(0, (hi - lo) / 2));
  const min = Math.max(Math.min(sign * roomLo, sign * roomHi), index > 0 ? lo + epsilon : lo);
  const max = Math.min(Math.max(sign * roomLo, sign * roomHi), index < last ? hi - epsilon : hi);
  if (min > max) return points[index].x;
  const next = nudge ? steppedWithin(sign * points[index].x, sign * x, [min, max]) : Math.max(min, Math.min(max, sign * x));
  if (rules.strict && ((index > 0 && next === lo) || (index < last && next === hi))) return points[index].x;
  return sign * next;
}

/**
 * Where anchor `index` goes in x, dragged toward `x`. A `'pinned-x'` endpoint keeps its own, as does any anchor where
 * no x is allowed by both the layer and plot.
 */
function movedX(points: readonly ControlPoint[], index: number, x: number, range: ModelRange, rules: AnchorRules, nudge: boolean): number {
  const room = xRoom(range, rules);
  if (!room || (rules.endpoints === 'pinned-x' && (index === 0 || index === points.length - 1))) return points[index].x;
  if (rules.ordered) return orderedX(points, index, x, range, rules, nudge);
  return nudge ? steppedWithin(points[index].x, x, room) : Math.max(room[0], Math.min(room[1], x));
}

/**
 * The state with the anchor at `index` moved toward `model`, as far as the rules let it go, and made active; `state`
 * itself where the anchor may not move at all.
 */
export function withAnchorMoved(
  state: FunctionLayerState,
  index: number,
  model: Partial<ModelPoint>,
  range: ModelRange,
  rules: AnchorRules,
  nudge = false,
): FunctionLayerState {
  const points = state.points;
  if (index < 0 || index >= points.length || !canAnchorMove(points, index, rules.endpoints)) return state;
  const point = points[index];
  const nx = model.x === undefined || range.xMin === range.xMax ? point.x : movedX(points, index, model.x, range, rules, nudge);
  const y = model.y === undefined || range.yMin === range.yMax ? point.y
    : nudge ? steppedWithin(point.y, model.y, [range.yMin, range.yMax])
    : Math.max(Math.min(range.yMin, range.yMax), Math.min(Math.max(range.yMin, range.yMax), model.y));
  if (nx === point.x && y === point.y) return state;
  const next = points.slice();
  next[index] = { ...points[index], x: nx, y };
  return { ...state, points: next, activeIndex: index };
}

/** The state with one anchor removed, or null where it may not be. */
export function withoutAnchor(state: FunctionLayerState, index: number, rules: AnchorRules): FunctionLayerState | null {
  if (state.points[index]?.locked) return null;
  if (isPinnedEndpointAt(index, state.points.length, rules.endpoints)) return null;
  if (rules.minPoints !== undefined && state.points.length <= rules.minPoints) return null;
  return { ...state, points: state.points.filter((_, i) => i !== index), activeIndex: null };
}

/**
 * On an ordered curve, the neighbor of `insertIndex` that a new anchor at `x` would land on top of, which the press
 * drags instead: mouse jitter would otherwise drop a phantom point directly above an existing anchor. Null otherwise.
 */
function crowdedNeighbor(
  points: readonly ControlPoint[],
  insertIndex: number,
  x: number,
  range: ModelRange,
  rules: AnchorRules,
): number | null {
  if (!rules.ordered) return null;
  const epsilon = anchorGap(range, rules);
  const left = insertIndex > 0 ? points[insertIndex - 1] : null;
  const right = insertIndex < points.length ? points[insertIndex] : null;
  if (left && crowds(x, left.x, epsilon)) return insertIndex - 1;
  if (right && crowds(x, right.x, epsilon)) return insertIndex;
  return null;
}

/** Where an anchor added at `x` by a click in empty space goes, or null where pinned endpoints forbid it. */
function emptyInsertIndex(points: readonly ControlPoint[], x: number, rules: AnchorRules): number | null {
  const count = points.length;
  const pinned = rules.endpoints !== 'free' && count >= 2;
  const sign = orderDirection(points);
  const after = rules.ordered ? points.findIndex((p) => sign * p.x > sign * x) : -1;
  const insertIndex = !rules.ordered ? count - (pinned ? 1 : 0) : after === -1 ? count : after;
  if (pinned && (insertIndex === 0 || insertIndex === count)) return null;
  return insertIndex;
}

/** `points` with `p` inserted at `index`. */
function withPointAt(points: readonly ControlPoint[], index: number, p: ControlPoint): ControlPoint[] {
  return [...points.slice(0, index), p, ...points.slice(index)];
}

/**
 * A press on the curve between anchors `segIdx` and `segIdx + 1`: the state with a new anchor at `model` and that
 * anchor active, or with the neighbor it would crowd active instead, and which anchor the press then drags. Null
 * where that neighbor may not move, or where the segment, or the layer and plot, hold no x both allow.
 */
export function pressOnCurve(
  state: FunctionLayerState, segIdx: number, model: ModelPoint, range: ModelRange, rules: AnchorRules,
): { next: FunctionLayerState; index: number } | null {
  const insertIndex = segIdx + 1;
  const room = xRoom(range, rules);
  if (!room) return null;
  const at = insertPoint(model, range, room);
  let [lo, hi] = room;
  // A press beside a steep segment, or on a spline overshooting its anchors, lies outside the segment's x span.
  if (rules.ordered) {
    const sign = orderDirection(state.points);
    const a = state.points[sign === 1 ? segIdx : insertIndex].x;
    const b = state.points[sign === 1 ? insertIndex : segIdx].x;
    lo = Math.max(lo, a);
    hi = Math.min(hi, b);
    if (lo > hi) return null;
  }
  const p = { ...at, x: Math.max(lo, Math.min(hi, model.x)) };
  const neighbor = crowdedNeighbor(state.points, insertIndex, p.x, range, rules);
  if (neighbor !== null && !canAnchorMove(state.points, neighbor, rules.endpoints)) return null;
  if (neighbor !== null) return { next: { ...state, activeIndex: neighbor }, index: neighbor };
  return { next: { ...state, points: withPointAt(state.points, insertIndex, p), activeIndex: insertIndex }, index: insertIndex };
}

/** The state with an anchor added at `model` by a click in empty space, or null where pinned endpoints forbid it or
 *  the layer and plot share no x. */
export function withEmptyInsert(
  state: FunctionLayerState, model: ModelPoint, range: ModelRange, rules: AnchorRules,
): FunctionLayerState | null {
  const room = xRoom(range, rules);
  if (!room) return null;
  const at = insertPoint(model, range, room);
  const index = emptyInsertIndex(state.points, at.x, rules);
  if (index === null) return null;
  if (!rules.strict) return { ...state, points: withPointAt(state.points, index, at), activeIndex: null };
  const gap = anchorGap(range, rules);
  const left = state.points[index - 1];
  const right = state.points[index];
  // On a strict layer a click on an anchor's x adds its point a gap right of it, and none where there is no room: past
  // the room, crowding the anchor to its right, or, with a room too narrow for any gap, still on its left one's x.
  const sign = orderDirection(state.points);
  const p = left && crowds(at.x, left.x, gap) ? { ...at, x: left.x + sign * gap } : at;
  if (p.x < room[0] || p.x > room[1]) return null;
  if ((left && sign * (p.x - left.x) <= 0) || (right && (sign * (p.x - right.x) > 0 || crowds(p.x, right.x, gap)))) return null;
  return { ...state, points: withPointAt(state.points, index, p), activeIndex: null };
}

/** An arrow-key nudge, as a fraction of the range; shift takes ten. */
const KEY_STEP_FRACTION = 0.01;

function nudgedY(y: number, dy: number, range: ModelRange, step: number | undefined): number | undefined {
  if (dy === 0) return undefined;
  const span = range.yMax - range.yMin;
  if (step === undefined || !(step > 0)) return y - dy * span * KEY_STEP_FRACTION;
  const direction = -Math.sign(dy) * Math.sign(span);
  const min = Math.min(range.yMin, range.yMax);
  const nearest = snapToStep(y, step, min);
  const count = Math.abs(dy) - (direction * (nearest - y) > 0 ? 1 : 0);
  return snapToStep(nearest + direction * count * step, step, min);
}

/**
 * The state with anchor `index` nudged by an arrow key's `move`, a hundredth of the range per step by default; null where it is
 * missing or locked, or where the rules hold it still.
 */
export function withAnchorNudged(
  state: FunctionLayerState, index: number, move: { dx: number; dy: number }, range: ModelRange, rules: AnchorRules, yStep?: number,
): FunctionLayerState | null {
  const p = state.points[index];
  if (!p || p.locked) return null;
  const [xLo, xHi] = layerXBounds(range, rules);
  const next = withAnchorMoved(state, index, {
    // A step follows the screen: an inverted axis runs its model value the other way.
    x: move.dx === 0 ? undefined : p.x + move.dx * Math.sign(range.xMax - range.xMin) * (xHi - xLo) * KEY_STEP_FRACTION,
    y: nudgedY(p.y, move.dy, range, yStep),
  }, range, rules, true);
  return next === state ? null : { ...next, activeIndex: null };
}
