import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { openPointerSession, type PointerSession } from '@weasel-js/routing';
import { clamp } from '@weasel-js/geom';
import { DROP_OFF, type SliderGeometry } from './sliderGeometry';
import { draggedValue, shiftedValues, type DragSpan } from './thumbDragValues';
import type { SliderProps, Thumb } from './types';
import type { useScale, useSpan } from './useSpan';
import { useLatestHandlers } from './useLatestHandlers';
import { sameThumbValues } from './tagged';
import { useRecountWatch, type RecountWatch } from './useRecountWatch';

/** A custom `ThumbShape.render` may put interactive content inside the thumb,
 *  and capture would retarget pointerup and kill the click on it. */
const NO_CAPTURE = { capture: false } as const;

const copy = <T extends Thumb>(thumbs: readonly T[]): T[] => thumbs.map(t => ({ ...t }));

type Handlers<T extends Thumb> = ReturnType<typeof useLatestHandlers<T>>;

/** What a dragged or pressed thumb is held by: the span, its bounds and neighbors, and under strict snap the stops. */
export function dragSpanFor(
  span: Pick<ReturnType<typeof useSpan>, 'min' | 'max'>, step: number | undefined, constraint: SliderProps['constraint'],
  scale: Pick<ReturnType<typeof useScale>, 'snap' | 'valueToFraction'>,
): DragSpan {
  const { snap, valueToFraction } = scale;
  return {
    min: span.min, max: span.max, step, ordered: constraint === 'ordered',
    strict: snap.strict ? { stops: snap.stops, toFraction: valueToFraction } : undefined,
  };
}

/** End a drag that began at `start`: commit what it moved, or put the preview back and say so. A drag released
 *  where it began after a preview (`previewed`) ends as a cancel too, and one that never sent one ends silently. A
 *  drag the thumb list changed length under (`live.lost`) only says it was canceled: its start would undo the change. */
function finish<T extends Thumb>(buffer: T[] | null, start: readonly T[], commit: boolean, previewed: boolean, live: RecountWatch, h: Handlers<T>): void {
  if (!buffer) return;
  if (live.lost) { if (previewed) h.onCancel(); return; }
  const same = sameThumbValues(buffer, start);
  if (same && !previewed) return;
  if (commit && !same) { h.onChange(copy(buffer)); return; }
  h.onInput(copy(start));
  h.onCancel();
}

/** What the drags read: the slider's props, the span and scale they run over, and the geometry they measure through. */
export interface ThumbDragArgs<T extends Thumb> {
  props: SliderProps<T>;
  span: ReturnType<typeof useSpan>;
  scale: ReturnType<typeof useScale>;
  geometry: SliderGeometry;
}

/** A slider's two pointer gestures: one thumb dragged along the rail, and every thumb moved together. */
export function useThumbDrags<T extends Thumb>({ props, span, scale, geometry }: ThumbDragArgs<T>) {
  const { thumbs, step, constraint } = props;
  const handlers = useLatestHandlers(props), { onInput, onChange } = handlers;
  const { min, max } = span;
  const { valueToFraction, fractionToValue, valueAt, snap } = scale;
  const dragSpan = useMemo(() => dragSpanFor(span, step, constraint, scale), [span, step, constraint, scale]);
  // In-flight thumb buffer during a drag; null when not dragging.
  const dragBufferRef = useRef<T[] | null>(null);
  const sessionRef = useRef<PointerSession | null>(null);
  // Which thumb a drag holds, for a thumb that draws itself differently while held.
  const [dragged, setDragged] = useState<number | null>(null);

  const recount = useRecountWatch(thumbs.length);
  const { unwatch } = recount;

  useEffect(() => () => { sessionRef.current?.cancel(); }, []);

  /** End the session, and hand back the buffer the drag left. */
  const release = useCallback((): T[] | null => {
    sessionRef.current = null;
    unwatch();
    const buffer = dragBufferRef.current;
    dragBufferRef.current = null;
    return buffer;
  }, [unwatch]);

  // `seed` replaces the thumb list the drag starts from. A track press moves a
  // thumb before the drag begins, and without seeding, a release with no
  // movement would commit the stale buffer and undo that move.
  const beginThumbDrag = useCallback(
    (origin: Element, down: ReactPointerEvent, index: number, seed?: readonly T[]) => {
      const start = copy(thumbs);
      dragBufferRef.current = copy(seed ?? thumbs);
      setDragged(index);
      const live = recount.watch();
      // A track press that moved a thumb previews the move as the drag begins; one that landed on its value sends nothing.
      let previewed = seed !== undefined && !sameThumbValues(seed, start);
      if (previewed) onInput(copy(seed!));
      const bounds = dragSpan;
      // A thumb pressed off its center keeps that offset, so the drag moves it from where it sits.
      const grab = seed === undefined ? geometry.measure(down.clientX, down.clientY) : null;
      const offset = grab ? valueToFraction(start[index]!.value) - grab.g : 0;

      const onMove = (ev: PointerEvent) => {
        const m = geometry.measure(ev.clientX, ev.clientY);
        const buffer = dragBufferRef.current;
        if (live.lost) setDragged(null);
        if (!m || !buffer || live.lost) return;
        const v = draggedValue(buffer, index, valueAt(clamp(m.g + offset, 0, 1), m.length, ev.altKey), bounds);
        buffer[index] = { ...buffer[index], value: v };
        previewed = true;
        onInput(copy(buffer));
      };

      const onCancel = () => {
        const buffer = release();
        setDragged(null);
        finish(buffer, start, false, previewed, live, handlers);
      };

      // Where the pointer is released decides a drop, and the handler the latest render passed whether it is taken.
      const onEnd = (ev: PointerEvent) => {
        const buffer = release();
        setDragged(null);
        if (!buffer) return;
        const m = geometry.measure(ev.clientX, ev.clientY);
        if (!live.lost && m && m.across > DROP_OFF * m.reach && handlers.onRemoveThumb(index)) {
          const next = copy(buffer.filter((_, i) => i !== index));
          onInput(next);
          onChange(next);
          return;
        }
        finish(buffer, start, true, previewed, live, handlers);
      };

      sessionRef.current = openPointerSession(origin, down, { onMove, onEnd, onCancel }, NO_CAPTURE);
    },
    [thumbs, onInput, onChange, handlers, valueAt, valueToFraction, dragSpan, geometry, release, recount],
  );

  const beginShiftAllDrag = useCallback(
    (origin: Element, down: ReactPointerEvent, anchorG: number) => {
      setDragged(null);
      const start = copy(thumbs);
      const startValues = start.map(t => t.value);
      dragBufferRef.current = copy(thumbs);
      const live = recount.watch();
      let previewed = false;
      const shift = { valueToFraction, fractionToValue, min, max, ordered: constraint === 'ordered', snap };

      const onMove = (ev: PointerEvent) => {
        const m = geometry.measure(ev.clientX, ev.clientY);
        const buffer = dragBufferRef.current;
        if (!m || !buffer || live.lost) return;
        const values = shiftedValues(startValues, anchorG, m.gRaw, shift);
        for (let i = 0; i < buffer.length; i++) buffer[i] = { ...buffer[i], value: values[i] };
        previewed = true;
        onInput(copy(buffer));
      };

      const onCancel = () => finish(release(), start, false, previewed, live, handlers);
      const onEnd = () => finish(release(), start, true, previewed, live, handlers);

      sessionRef.current = openPointerSession(origin, down, { onMove, onEnd, onCancel }, NO_CAPTURE);
    },
    [thumbs, onInput, handlers, min, max, snap, constraint, valueToFraction, fractionToValue, geometry, release, recount],
  );

  // `held`: a drag belongs to the finger that started it, so a second finger's press is not a new drag.
  return {
    beginThumbDrag, beginShiftAllDrag, dragged, dragSpan, onInput, onChange,
    held: () => sessionRef.current?.active === true,
    /** End a running drag as canceled: its start put back through `onInput`, then `onCancel`. */
    cancel: () => sessionRef.current?.cancel(),
  };
}
