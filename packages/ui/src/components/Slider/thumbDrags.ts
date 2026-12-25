import { clamp } from '@weasel-js/geom';
import { editRun, type ControlDragRun, type ControlPress } from '@weasel-js/routing';
import { DROP_OFF } from './sliderGeometry';
import type { SliderPress } from './sliderDrags';
import { draggedValue, shiftedValues, type DragSpan } from './thumbDragValues';
import { thumbLocator, thumbPart, thumbsPart } from './thumbParts';
import type { Thumb } from './types';

/** Finds the thumb a drag holds in a later list, or -1. */
export interface HeldThumb {
  locate: (whole: readonly Thumb[]) => number;
}

/** What a dragged or pressed thumb is held by: the span, its bounds and neighbors, and under strict snap the stops. */
export function dragSpanOf<T extends Thumb>({ props, span, scale }: Pick<SliderPress<T>, 'props' | 'span' | 'scale'>): DragSpan {
  const { snap, valueToFraction } = scale;
  return {
    min: span.min, max: span.max, step: props.step, ordered: props.constraint === 'ordered',
    strict: snap.strict ? { stops: snap.stops, toFraction: valueToFraction } : undefined,
    view: props.boundsView,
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
  const part = thumbPart(thumbs, index);
  const edit = at.edits.begin(part);
  if (!edit) return null;
  const start = thumbs[index]!.value;
  const locate = thumbLocator(thumbs, index);
  const dragSpan = dragSpanOf(at);
  hold({ locate });
  // A thumb pressed off its center keeps that offset, so the drag moves it from where it sits.
  const grab = pressed === undefined ? geometry.measure(press.at.x, press.at.y) : null;
  const offset = grab ? valueToFraction(start) - grab.g : 0;
  const run = editRun(edit, (to, { modifiers }): number | null => {
    const m = geometry.measure(to.x, to.y);
    if (!m) return null;
    // Back at the press is back at the start, which the step grid or a stop would round.
    if (grab && m.g === grab.g) return edit.from;
    const now = part.write(latest().thumbs, edit.now());
    const i = locate(now);
    return i < 0 ? null : draggedValue(now, i, valueAt(clamp(m.g + offset, 0, 1), m.length, modifiers.alt), dragSpan);
  }, { over: () => hold(null), ...(pressed === undefined || pressed === start ? {} : { pressed }) });
  return {
    ...run,
    end(how, release, why) {
      // Where the pointer is released decides a drop, and the handler the latest render passed whether it is taken.
      if (how === 'commit' && release && edit.open && droppedAt(at, latest(), locate, release.at)) {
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

/** Drags every thumb together, by the same distance along the track. Null while the slider takes no edit, or has no
 *  place to measure from. */
export function shiftAllRun<T extends Thumb>(press: ControlPress, at: SliderPress<T>): ControlDragRun | null {
  const { props: { thumbs, constraint }, geometry, span: { min, max }, scale: { valueToFraction, fractionToValue, snap } } = at;
  const anchor = geometry.measure(press.at.x, press.at.y);
  const edit = anchor && at.edits.begin(thumbsPart(thumbs, thumbs.map((_, i) => i)));
  if (!edit) return null;
  const shift = { valueToFraction, fractionToValue, min, max, ordered: constraint === 'ordered', snap };
  return editRun(edit, (to) => {
    const m = geometry.measure(to.x, to.y);
    if (!m) return null;
    return m.gRaw === anchor.gRaw ? edit.from : shiftedValues(edit.from, anchor.gRaw, m.gRaw, shift);
  });
}
