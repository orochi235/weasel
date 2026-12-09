import type { RefObject } from 'react';
import type { SliderGeometry } from './sliderGeometry';
import { useSliderRegions } from './SliderRegion';
import { onThumbKeyDown } from './thumbKeys';
import type { SliderProps, Thumb } from './types';
import { useSliderPointer } from './useSliderPointer';
import { useCancelWhenHeld, useSliderHold } from './useSliderHold';
import type { useScale, useSpan } from './useSpan';
import { useThumbDrags } from './useThumbDrags';

/** What a slider's input reads: its props, the span and scale, and where its track lies. */
export interface SliderInputArgs<T extends Thumb> {
  props: SliderProps<T> & { range?: readonly [number, number] };
  span: ReturnType<typeof useSpan>;
  scale: ReturnType<typeof useScale>;
  geometry: SliderGeometry;
  trackRef: RefObject<HTMLDivElement | null>;
  /** Thumb `i`'s own element, which a track press focuses. */
  thumbAt: (i: number) => HTMLElement | null;
  /** The direction values run on screen, and the one a region is laid out in. */
  keyDirection: 'ltr' | 'rtl';
  direction: 'ltr' | 'rtl';
}

/** A slider's drags, regions, presses, and keys, under its hold: one press owns the slider, a key waits for it, and
 *  becoming held cancels it. */
export function useSliderInput<T extends Thumb>({ props, span, scale, geometry, trackRef, thumbAt, keyDirection, direction }: SliderInputArgs<T>) {
  const { thumbs, step, constraint } = props;
  const { stops, min, max } = span;
  const { valueToFraction, valueAt } = scale;
  const drags = useThumbDrags<T>({ props, span, scale, geometry });
  const hold = useSliderHold(props);
  const regions = useSliderRegions<T>({ props: hold.refuses ? { ...props, regionDrag: false } : props, min, max, scale, geometry, direction, busy: drags.held });
  useCancelWhenHeld(hold.refuses, drags.cancel, regions.cancel);
  // One press owns the slider: a second finger starts neither a thumb drag nor a region drag.
  const busy = () => drags.held() || regions.held();
  const pointer = hold.pointer(useSliderPointer<T>({ thumbs, props, trackRef, thumbAt, geometry, valueAt, valueToFraction, onInput: drags.onInput, onChange: drags.onChange, drags: { ...drags, held: busy } }));
  const keyDown = hold.keys(onThumbKeyDown<T>({ thumbs, stops, min, max, step, constraint, keyStep: props.keyStep, range: props.range, onInput: drags.onInput, onChange: drags.onChange, direction: keyDirection, busy }));
  return { drags, hold, regions, pointer, keyDown };
}
