import { clamp } from '@weasel-js/geom';
import { editRun, type ControlDragRun, type ControlPress } from '@weasel-js/routing';
import { DROP_OFF, type SliderGeometry, type SliderMeasure } from './sliderGeometry';
import { resolveBounds } from './stops';
import type { SliderPress } from './sliderDrags';
import { draggedValue, keepsApart, shiftedValues, type DragSpan } from './thumbDragValues';
import { heldList, thumbLocator, thumbPart, thumbsPart } from './thumbParts';
import type { Thumb } from './types';

/** Finds the thumb a drag holds in a later list, or -1. */
export interface HeldThumb {
  locate: (whole: readonly Thumb[]) => number;
}

/** A pointer followed along the span from a press. */
export interface PointerTrack {
  /** The press, measured about the place it was given. */
  start: SliderMeasure;
  /** The pointer at `(x, y)`, measured about the last reading, so its `gRaw` runs on past a ring's seam or into an open
   *  arc's gap rather than jumping to the other end. Null with no place to measure from. */
  move: (x: number, y: number) => SliderMeasure | null;
}

/** Follows a pointer from a press at `at` along `geometry`'s span, the press read about track fraction `about`: the held
 *  thumb's place, or a place within a held region. Null with no place to measure from. */
export function trackPointer(geometry: SliderGeometry, at: { x: number; y: number }, about: number): PointerTrack | null {
  const start = geometry.measure(at.x, at.y, about);
  if (!start) return null;
  let last = start.gRaw;
  return {
    start,
    move: (x, y) => {
      const m = geometry.measure(x, y, last);
      if (m) last = m.gRaw;
      return m;
    },
  };
}

/** What a dragged or pressed thumb is held by: the span, its bounds and neighbors, and under strict snap the stops. */
export function dragSpanOf<T extends Thumb>({ props, span, scale }: Pick<SliderPress<T>, 'props' | 'span' | 'scale'>): DragSpan {
  const { snap, valueToFraction } = scale;
  return {
    min: span.min, max: span.max, step: props.step, ordered: props.constraint === 'ordered',
    strict: snap.strict ? { stops: snap.stops, toFraction: valueToFraction } : undefined,
    view: props.boundsView,
    range: snap.range,
  };
}

/**
 * Drags thumb `index` along the rail, from a press on it or from the track press that put it at `pressed`. `at` is the
 * slider as it was pressed, and `latest` its props since. `hold` is told which thumb is held, for one that draws itself
 * differently while it is, and null as the drag ends. Null while the slider takes no edit.
 */
export function thumbRun<T extends Thumb>(
  press: ControlPress, at: SliderPress<T>, latest: () => SliderPress<T>['props'], index: number,
  hold: (thumb: HeldThumb | null) => void, pressed?: number,
): ControlDragRun | null {
  const { thumbs } = at.props;
  const { geometry, scale: { valueToFraction, valueAt } } = at;
  const start = thumbs[index]!.value;
  // Followed from the press, read about the thumb's place (or where a track press put it), so a ring's seam is never
  // between the press and the thumb.
  const pointer = trackPointer(geometry, press.at, valueToFraction(pressed ?? start));
  if (!pointer) return null;
  const part = thumbPart(thumbs, index);
  const edit = at.edits.begin(part);
  if (!edit) return null;
  const locate = thumbLocator(thumbs, index);
  const dragSpan = dragSpanOf(at);
  hold({ locate });
  // A thumb pressed off its center keeps that offset, unclamped, so the drag moves it from where it sits even past an end.
  const grabbed = pressed === undefined;
  const offset = grabbed ? valueToFraction(start) - pointer.start.gRaw : 0;
  const run = editRun(edit, (to, { modifiers }): number | null => {
    const m = pointer.move(to.x, to.y);
    if (!m) return null;
    // Back at the press is back at the start, which the step grid or a stop would round.
    if (grabbed && m.gRaw === pointer.start.gRaw) return edit.from;
    const now = part.write(latest().thumbs, edit.now());
    const i = locate(now);
    return i < 0 ? null : draggedValue(now, i, valueAt(clamp(m.gRaw + offset, 0, 1), m.length, modifiers.alt), dragSpan);
  }, { over: () => hold(null), ...(pressed === undefined || pressed === start ? {} : { pressed }) });
  // Only a pointer that travelled drops a thumb: a click on it, however far off the centerline, is not a drag off it.
  let travelled = false;
  return {
    ...run,
    move(to, ctx) {
      if (to.x !== press.at.x || to.y !== press.at.y) travelled = true;
      run.move(to, ctx);
    },
    end(how, release, why) {
      // Where the pointer is released decides a drop, and the handler the latest render passed whether it is taken.
      if (how === 'commit' && release && (travelled || release.moved) && edit.open && droppedAt(at, latest(), locate, release.at)) {
        hold(null);
        edit.commit(null);
      } else run.end(how, release, why);
    },
  };
}

/** Whether a thumb let go at `to` is off the track, and its removal is taken. */
function droppedAt<T extends Thumb>(
  { geometry }: SliderPress<T>, { onRemoveThumb, thumbs }: SliderPress<T>['props'], locate: HeldThumb['locate'], to: { x: number; y: number },
): boolean {
  const m = geometry.measure(to.x, to.y);
  return m !== null && m.across > DROP_OFF * m.reach && onRemoveThumb?.(locate(thumbs)) === true;
}

/** Drags every thumb together, by the same distance along the track, from a press on thumb `index`, which `hold` is told
 *  is held, as a thumb drag tells it. Null while the slider takes no edit, or has no place to measure from. `latest` is the slider's props since the press: each move reads
 *  the list as it is now, the held thumbs where they started, so bounds changed mid-drag hold them, and under `ordered`
 *  they keep off a thumb inserted since, which the drag does not hold. */
export function shiftAllRun<T extends Thumb>(
  press: ControlPress, at: SliderPress<T>, latest: () => SliderPress<T>['props'], index: number, hold: (thumb: HeldThumb | null) => void,
): ControlDragRun | null {
  const { props: { thumbs, constraint }, geometry, span: { min, max }, scale: { valueToFraction, fractionToValue, snap } } = at;
  const pointer = trackPointer(geometry, press.at, valueToFraction(thumbs[index]!.value));
  const indices = thumbs.map((_, i) => i);
  const edit = pointer && at.edits.begin(thumbsPart(thumbs, indices));
  if (!edit) return null;
  const held = heldList(thumbs, indices);
  hold({ locate: thumbLocator(thumbs, index) });
  const anchor = pointer.start.gRaw;
  const view = at.props.boundsView;
  const ordered = constraint === 'ordered';
  const moved = (whole: readonly T[], where: readonly number[], vs: readonly number[]): T[] =>
    whole.map((t, i) => (where.includes(i) ? { ...t, value: vs[where.indexOf(i)]! } : t));
  return editRun(edit, (to) => {
    const m = pointer.move(to.x, to.y);
    if (!m) return null;
    if (m.gRaw === anchor) return edit.from;
    const now = held(latest().thumbs, edit.from);
    if (!now) return null;
    const { list, at: where } = now;
    const own = where.map((i) => list[i]!);
    // Each thumb's bounds read with the others moved and itself where it started, as a region's are.
    const boundsAt = own.some((t) => t.bounds)
      ? (vs: readonly number[]) => where.map((i, k) => resolveBounds(list[i]!, { thumbs: moved(list, where.filter((_, j) => j !== k), vs.filter((_, j) => j !== k)), index: i }, min, max, view, snap.range))
      : undefined;
    const fixedBounds = own.map((t, k) => (Array.isArray(t.bounds) ? resolveBounds(t, { thumbs: list, index: where[k]! }, min, max, view, snap.range) : undefined));
    const values = list.map((t) => t.value);
    // Off the thumbs the drag does not hold, kept apart as the held ones are kept from each other.
    const keeps = ordered && where.length < list.length
      ? (vs: readonly number[]) => keepsApart(values, moved(list, where, vs).map((t) => t.value), snap.step, min, max)
      : undefined;
    return shiftedValues(edit.from, anchor, m.gRaw, { valueToFraction, fractionToValue, min, max, ordered, snap, boundsAt, fixedBounds, keeps });
  }, { over: () => hold(null) });
}
