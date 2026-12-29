import { SliderDragState } from './sliderDragState';
import { useContext, useState, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { useLatest } from '@weasel-js/react';
import { useControlDrags } from '@weasel-js/routing/react';
import { markPressed } from '../InlineRange/pressedRanges';
import { useSliderRegions } from './SliderRegion';
import { sliderDrags, type SliderPress } from './sliderDrags';
import type { HeldThumb } from './thumbDrags';
import { isThumbEvent } from './thumbEvent';
import { onThumbKeyDown } from './thumbKeys';
import { thumbPart } from './thumbParts';
import { thumbInPile } from './thumbPile';
import type { BoundsView } from './stops';
import type { PlainSliderProps, Thumb } from './types';

/** What a slider's input reads: its props, the span and scale, and where its track lies. */
export interface SliderInputArgs<T extends Thumb> extends Omit<SliderPress<T>, 'props'> {
  /** The slider's props, its thumbs as drawn. */
  props: PlainSliderProps<T> & { range?: readonly [number, number]; boundsView?: BoundsView };
  /** The direction values run on screen, and the one a region is laid out in. */
  keyDirection: 'ltr' | 'rtl';
  direction: 'ltr' | 'rtl';
}

/** A press the slider took is the slider's alone, for handlers around it. */
const keepTaken = (e: ReactPointerEvent): void => { if (e.nativeEvent.defaultPrevented && isThumbEvent(e)) e.stopPropagation(); };

/** A slider's drags, regions, presses, and keys unless it refuses them, each an edit from the one `edits`: while one is open the
 *  rest start nothing. */
export function useSliderInput<T extends Thumb>({ props, edits, refuses, span, scale, geometry, trackRef, thumbAt, keyDirection, direction }: SliderInputArgs<T>) {
  const dragState = useLatest(useContext(SliderDragState));
  const { thumbs, step, constraint } = props;
  const { stops, min, max } = span;
  // A thumb that draws itself differently while held is found again in each render's list.
  const [held, setHeld] = useState<HeldThumb | null>(null);
  const live = useLatest<SliderPress<T>>({ props, edits, refuses, span, scale, geometry, trackRef, thumbAt });
  const [drags] = useState(() => {
    let pressed: Element | null = null;
    return sliderDrags<T>(() => live.current, (thumb) => {
      if (pressed) markPressed(pressed, false);
      pressed = thumb && trackRef.current;
      if (pressed) markPressed(pressed, true);
      setHeld(thumb);
      dragState.current?.(thumb !== null);
    });
  });
  useControlDrags(trackRef, drags);
  const regions = useSliderRegions<T>({ props, min, max, valueToFraction: scale.valueToFraction, geometry, direction });

  const onThumbContextMenu = (topmost: number) => (e: ReactMouseEvent) => {
    if (refuses || !props.onRemoveThumb || !isThumbEvent(e)) return;
    e.preventDefault();
    // A touch long-press opens the menu mid-drag, and the slider takes one edit at a time.
    if (edits.active) return;
    // A menu key opens it on the focused thumb, wherever the event says it is.
    const index = e.button === 2 ? thumbInPile(live.current, topmost, { x: e.clientX, y: e.clientY }) : topmost;
    if (!props.onRemoveThumb(index)) return;
    edits.step(null, thumbPart(thumbs, index));
  };
  const onKey = onThumbKeyDown<T>({ thumbs, stops, strict: scale.snap.strict, valueToFraction: scale.valueToFraction, min, max, step, constraint, keyStep: props.keyStep, range: props.range, boundsView: props.boundsView, edits, direction: keyDirection });
  const keyDown = (index: number) => (refuses ? undefined : onKey(index));
  const dragged = held ? held.locate(thumbs) : -1;
  return { dragged: dragged < 0 ? null : dragged, regions, onThumbPointerDown: keepTaken, onThumbContextMenu, keyDown };
}
