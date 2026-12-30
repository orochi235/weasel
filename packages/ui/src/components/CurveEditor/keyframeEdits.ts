import { isBlitsEasing, type Keyframe } from '@weasel-js/animator';
import { clamp, easingBezier } from '@weasel-js/geom';
import { attract } from '@weasel-js/ui-input';
import type { ModelRange } from '../Plot2D/geometry';
import { trackedIndex } from './gestureTarget';

export type Bezier = readonly [number, number, number, number];

/**
 * What a drag in flight follows past the owner's edits to the keys: the key it pressed (for a handle, the key its
 * segment runs into), and how many keys there were when it was last placed. Absent, the drag means its index.
 */
export interface KeyframeDragTarget {
  pressed?: Keyframe<number>;
  count?: number;
}

/** A gesture in flight. The committed keys hold still underneath it. */
export type KeyframeDrag =
  | ({ kind: 'key'; index: number; t: number; value: number; travelX?: boolean; travelY?: boolean } & KeyframeDragTarget)
  | ({ kind: 'handle'; segment: number; moved?: boolean; bezier: readonly [number, number, number, number] } & KeyframeDragTarget);

/**
 * The state a keyframe layer owns, held by the consumer and round-tripped
 * through the layer's `onChange`.
 */
export interface KeyframeLayerState {
  /** Sorted ascending by `t`. */
  keys: readonly Keyframe<number>[];
  selectedKey: number | null;
  /** Index of the key the selected segment runs into. Its bezier handles show. */
  selectedSegment: number | null;
  drag: KeyframeDrag | null;
}

/** What {@link applyKeyframeDrag} returns: the fields of a state a drag rewrites. */
export interface KeyframeDragResult {
  keys: readonly Keyframe<number>[];
  selectedKey: number | null;
  selectedSegment: number | null;
}

/** A keyframe layer state with nothing selected and no gesture in flight. */
export function keyframeLayerState(keys: readonly Keyframe<number>[]): KeyframeLayerState {
  return { keys, selectedKey: null, selectedSegment: null, drag: null };
}

/** The control points `key`'s easing plays, its x controls held to 0..1 as playback holds them, or null for an easing
 *  with none. Handles are drawn, pressed, and edited from these. */
export function bezierOf(key: Keyframe<number> | undefined): Bezier | null {
  const e = key?.easing;
  return e === undefined || isBlitsEasing(e) ? null : easingBezier(e);
}

/**
 * `state` with its drag ended because its target is gone. The selection the drag carried goes with it, its index naming
 * a neighbor now; one that points elsewhere is the owner's and stays.
 */
export function lostDrag(state: KeyframeLayerState): KeyframeLayerState {
  const d = state.drag;
  if (!d) return state;
  if (d.kind === 'key') return { ...state, selectedKey: state.selectedKey === d.index ? null : state.selectedKey, drag: null };
  return { ...state, selectedSegment: state.selectedSegment === d.segment ? null : state.selectedSegment, drag: null };
}

/**
 * `state` with its drag aimed at where its target sits in the keys now, and the selected key or segment with it; with
 * neither once the target is gone. A drag that names no pressed key means its index, as it is.
 */
export function resolvedDrag(state: KeyframeLayerState): KeyframeLayerState {
  const d = state.drag;
  if (!d || d.pressed === undefined) return state;
  const index = d.kind === 'key' ? d.index : d.segment;
  const at = trackedIndex(state.keys, d.pressed, index, d.count ?? state.keys.length);
  if (at === null || (d.kind === 'handle' && at < 1)) return lostDrag(state);
  const count = state.keys.length;
  if (d.kind === 'key') {
    const key = state.keys[at];
    const t = d.travelX === false ? key.t : d.t;
    const value = d.travelY === false ? key.value : d.value;
    if (at === d.index && state.selectedKey === at && d.count === count && t === d.t && value === d.value) return state;
    return { ...state, selectedKey: at, drag: { ...d, index: at, count, t, value } };
  }
  const current = bezierOf(state.keys[at]);
  if (current === null) return { ...state, selectedSegment: at, drag: null };
  const bezier = d.moved === false ? current : d.bezier;
  if (at === d.segment && state.selectedSegment === at && d.count === count && bezier === d.bezier) return state;
  return { ...state, selectedSegment: at, drag: { ...d, segment: at, count, bezier } };
}

/** Where the key at `index` sits after the key at `from` moved to `to`. */
function indexAfterMove(index: number, from: number, to: number): number {
  if (index === from) return to;
  if (from < index && index <= to) return index - 1;
  if (to <= index && index < from) return index + 1;
  return index;
}

/** A segment is named by the key it runs into, so it follows that key; the first key has none. */
function segmentAfterMove(segment: number | null, from: number, to: number): number | null {
  if (segment === null) return null;
  const next = indexAfterMove(segment, from, to);
  return next < 1 ? null : next;
}

/** The keys with the one at `index` moved to `t` and `value` and re-sorted, the selection following it. */
export function moveKeyTo(
  state: KeyframeLayerState, index: number, t: number, value: number,
): KeyframeDragResult & { selectedKey: number } {
  const moved = { ...state.keys[index], t, value };
  const prev = state.keys[index - 1];
  const after = state.keys[index + 1];
  // A key still between its neighbors keeps its place, so one sharing a time with another stays on its side of it.
  if ((!prev || prev.t <= t) && (!after || t <= after.t)) {
    const keys = state.keys.slice();
    keys[index] = moved;
    return { keys, selectedKey: index, selectedSegment: state.selectedSegment };
  }
  const rest = state.keys.filter((_, i) => i !== index);
  const at = rest.findIndex((k) => k.t > t);
  const selectedKey = at === -1 ? rest.length : at;
  rest.splice(selectedKey, 0, moved);
  return { keys: rest, selectedKey, selectedSegment: segmentAfterMove(state.selectedSegment, index, selectedKey) };
}

/**
 * The keys a state's drag would leave behind: a dragged key re-sorted into place, or a dragged handle's control
 * points written onto the key its segment runs into. `selectedKey` follows a moved key to its new index, and
 * `selectedSegment` follows the key it runs into; a key or handle dropped where it started returns the same `keys`.
 */
export function applyKeyframeDrag(given: KeyframeLayerState): KeyframeDragResult {
  const state = resolvedDrag(given);
  const { drag, keys, selectedSegment } = state;
  const unchanged = { keys, selectedKey: state.selectedKey, selectedSegment };
  if (!drag) return unchanged;
  // A drag whose key is gone, removed by the consumer mid-gesture, edits nothing.
  if (drag.kind === 'key') {
    const k = keys[drag.index];
    if (!k) return unchanged;
    if (k.t === drag.t && k.value === drag.value) return { ...unchanged, selectedKey: drag.index };
    return moveKeyTo(state, drag.index, drag.t, drag.value);
  }
  if (drag.segment < 1 || !keys[drag.segment]) return unchanged;
  if (bezierOf(keys[drag.segment])?.every((v, i) => v === drag.bezier[i])) return unchanged;
  const next = keys.slice();
  next[drag.segment] = { ...keys[drag.segment], easing: { bezier: drag.bezier } };
  return { ...unchanged, keys: next };
}

/** `v` held inside `range`, given either end first, or as it is with none. */
export function clampTo(v: number, range?: readonly [number, number]): number {
  return range ? clamp(v, Math.min(range[0], range[1]), Math.max(range[0], range[1])) : v;
}

/**
 * Time `t` drawn to the nearest of `targets` within `reach` of it, then held inside `range`. Only a target inside
 * `range` draws, and the reach is measured from `t` itself, so a pointer past a bound snaps only where it could land.
 */
export function snappedTime(t: number, targets: readonly number[], reach: number, range?: readonly [number, number]): number {
  const reachable = range ? targets.filter((s) => clampTo(s, range) === s) : targets;
  return clampTo(attract(t, reachable, reach), range);
}

/** A step from `from` to `to`, held inside `range`; a value already outside it is never pushed back across `from`. */
export function steppedWithin(from: number, to: number, range?: readonly [number, number]): number {
  if (!range) return to;
  const lo = Math.min(range[0], range[1], from);
  const hi = Math.max(range[0], range[1], from);
  return clamp(to, lo, hi);
}

/**
 * Key `index` nudged by an arrow key's `move`, re-sorted and still selected; null where the bounds hold it still.
 * A step is `step` on each axis, else a hundredth of the plot's range.
 */
export function nudgedKey(
  state: KeyframeLayerState,
  index: number,
  move: { dx: number; dy: number },
  range: ModelRange,
  limits: { step?: { x?: number; y?: number }; xClamp?: readonly [number, number]; yClamp?: readonly [number, number] },
): (KeyframeDragResult & { selectedKey: number }) | null {
  const k = state.keys[index];
  const stepX = limits.step?.x ?? Math.abs(range.xMax - range.xMin) / 100;
  const stepY = limits.step?.y ?? Math.abs(range.yMax - range.yMin) / 100;
  const t = steppedWithin(k.t, k.t + move.dx * stepX, limits.xClamp);
  const value = steppedWithin(k.value, k.value + move.dy * stepY, limits.yClamp);
  if (t === k.t && value === k.value) return null;
  return moveKeyTo(state, index, t, value);
}

const HANDLE_STEP = 0.01;

/** A segment's end key, as a handle edit reads it. */
type SegmentEnd = { t: number; value: number };

/**
 * Which axes a handle of the segment from `a` to `b` moves on, in a plot over `range`: an axis is held where the two keys
 * share it, or where the plot gives it no span, since a move there draws nothing.
 */
function handleAxes(a: SegmentEnd, b: SegmentEnd, range: ModelRange): { x: boolean; y: boolean } {
  return { x: b.t !== a.t && range.xMax !== range.xMin, y: b.value !== a.value && range.yMax !== range.yMin };
}

/**
 * `bezier` of the segment from key `a` to key `b` with handle `h` moved by `move`, in key steps in model terms, over a
 * plot of `range`. A handle's x stays within its segment, and an axis that draws nowhere ({@link handleAxes}) stays as
 * it is, so a nudge along it returns an equal bezier.
 */
export function nudgedBezier(
  bezier: Bezier, h: number, move: { dx: number; dy: number }, a: SegmentEnd, b: SegmentEnd, range: ModelRange,
): Bezier {
  const next = [...bezier] as [number, number, number, number];
  const axes = handleAxes(a, b, range);
  if (axes.x) next[h * 2] = clamp(next[h * 2] + move.dx * HANDLE_STEP, 0, 1);
  // A handle's y is a fraction of the segment's rise, so on a falling segment it runs against the value.
  if (axes.y) next[h * 2 + 1] += (b.value < a.value ? -move.dy : move.dy) * HANDLE_STEP;
  return next;
}

/**
 * The handle drag in `state` with handle `handle` of `segment` moved from where it sat in `from`, the bezier at the
 * press, by the pointer's `travel` since the press, in model units: each fraction moves by the travel over the
 * segment's span on that axis, so the grab's offset holds and no travel gives `from` exactly. A handle's x stays within
 * its segment once it moves; an axis that draws nowhere ({@link handleAxes}) keeps the fraction the drag last gave it.
 * The segment is selected with it. A state holding no handle drag, one an owner's refresh replaced, is left as it was unless
 * `rebuild` says the gesture carries on, when the drag is made again, following `target`.
 */
export function withHandleAt(
  state: KeyframeLayerState, segment: number, handle: 0 | 1, from: Bezier, travel: { x: number; y: number }, range: ModelRange,
  rebuild?: KeyframeDragTarget,
): KeyframeLayerState {
  const a = state.keys[segment - 1];
  const b = state.keys[segment];
  const held = state.drag?.kind === 'handle' ? state.drag : null;
  if (!a || !b || (!held && !rebuild)) return state;
  const target: KeyframeDragTarget = held ? { pressed: held.pressed, count: held.count } : rebuild!;
  const bezier = [...from] as [number, number, number, number];
  const xi = handle * 2;
  const axes = handleAxes(a, b, range);
  const last = held?.bezier ?? from;
  if (!axes.x) bezier[xi] = last[xi];
  else if (travel.x !== 0) bezier[xi] = clamp(from[xi] + travel.x / (b.t - a.t), 0, 1);
  if (!axes.y) bezier[xi + 1] = last[xi + 1];
  else if (travel.y !== 0) bezier[xi + 1] = from[xi + 1] + travel.y / (b.value - a.value);
  const followed = target.pressed === undefined ? {} : { pressed: target.pressed, count: state.keys.length };
  return { ...state, selectedSegment: segment, drag: { kind: 'handle', segment, bezier, ...followed } };
}

/** The bezier of the selected segment, live under a handle drag; null with no selected segment or no bezier easing. */
export function activeBezier(state: KeyframeLayerState): Bezier | null {
  const seg = state.selectedSegment;
  if (seg === null || seg < 1 || seg >= state.keys.length) return null;
  const d = state.drag;
  if (d?.kind === 'handle' && d.segment === seg) return d.bezier;
  return bezierOf(state.keys[seg]);
}
