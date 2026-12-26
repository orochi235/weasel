import type { KeyboardEvent as ReactKeyboardEvent } from 'react';
import { rangeKey, sliderKey, type ControlEdits } from '@weasel-js/ui-input';
import { resolveBounds, type BoundsView } from './stops';
import { isThumbEvent } from './thumbEvent';
import { thumbPart } from './thumbParts';
import type { PlainSliderProps, Thumb } from './types';

/** What a key press reads: the thumbs, the span, and the props that steer a keystroke. */
export interface ThumbKeyArgs<T extends Thumb> {
  thumbs: readonly T[];
  stops: number[];
  /** The thumb rests only on a stop. */
  strict: boolean;
  valueToFraction: (v: number) => number;
  min: number;
  max: number;
  step: number | undefined;
  constraint: PlainSliderProps<T>['constraint'];
  keyStep: PlainSliderProps<T>['keyStep'];
  /** The finite range, where the track runs past it to an endless end's stop. */
  range: readonly [number, number] | undefined;
  /** Each key is an edit of its own, and one pressed while another edit is open moves nothing. */
  edits: ControlEdits<readonly T[]>;
  /** Under `'rtl'` the horizontal arrows are mirrored, as the values run from the right end. */
  direction: 'ltr' | 'rtl';
  /** How a `bounds` function sees the thumbs, where the slider has an endless end. */
  boundsView?: BoundsView;
}

/** The keydown handler for thumb `index`: arrows, page keys, Home and End move its value. */
export function onThumbKeyDown<T extends Thumb>(a: ThumbKeyArgs<T>) {
  const { thumbs, min, max, keyStep } = a;
  return (index: number) => (e: ReactKeyboardEvent) => {
    if (!isThumbEvent(e)) return;
    // A chord with Alt, Control or Meta is the page's shortcut, at rest or mid-drag; Shift keeps its coarse step.
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (a.edits.active) {
      if (rangeKey(e.key, e.shiftKey, a.direction) !== null) e.preventDefault();
      return;
    }
    const thumb = thumbs[index]!;
    const v = sliderKey(e.key, e.shiftKey, {
      thumbs,
      index,
      min,
      max,
      step: a.step,
      stops: a.stops,
      strict: a.strict,
      toFraction: a.valueToFraction,
      ordered: a.constraint === 'ordered',
      range: a.range,
      dir: a.direction,
      bounds: () => resolveBounds(thumb, { thumbs, index }, min, max, a.boundsView, a.range),
      keyStep: keyStep && (steps => keyStep(thumb, steps, index)),
    });
    if (v === null) return;
    e.preventDefault();
    if (v !== thumb.value) a.edits.step(v, thumbPart(thumbs, index));
  };
}
