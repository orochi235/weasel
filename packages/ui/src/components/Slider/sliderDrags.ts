import type { RefObject } from 'react';
import { isInControlWithin } from '@weasel-js/gestures';
import type { ControlDrag, ControlDragRun, ControlPress } from '@weasel-js/routing';
import type { ControlEdits } from '@weasel-js/ui-input';
import { regionRun } from './regionDrag';
import type { SliderGeometry } from './sliderGeometry';
import type { BoundsView } from './stops';
import { dragSpanOf, shiftAllRun, thumbRun, type HeldThumb } from './thumbDrags';
import { draggedValue } from './thumbDragValues';
import { thumbInPile } from './thumbPile';
import type { PlainSliderProps, Thumb } from './types';
import type { useScale, useSpan } from './useSpan';

/** The attribute naming a region's index. */
export const REGION_ATTR = 'data-slider-region';
/** The attribute a curved slider's pressable band wears. */
export const BAND_ATTR = 'data-slider-band';

/** What a press on a slider reads, as of one render: its props with the thumbs as drawn, the edits it opens, and the span,
 *  scale and geometry that turn a pointer into a value. */
export interface SliderPress<T extends Thumb> {
  props: PlainSliderProps<T> & { boundsView?: BoundsView };
  edits: ControlEdits<readonly T[]>;
  /** Held, or with no edit callbacks: no press is taken. */
  refuses: boolean;
  span: ReturnType<typeof useSpan>;
  scale: ReturnType<typeof useScale>;
  geometry: SliderGeometry;
  /** What the drags are heard on: the track on a line, the root on a curve. */
  trackRef: RefObject<HTMLDivElement | null>;
  /** Thumb `i`'s own element: a query for `[role="slider"]` would also find a slider a region draws. */
  thumbAt: (i: number) => HTMLElement | null;
}

/** An element's ancestors from the pressed one up to the slider's own track, across open shadow roots. */
function pathWithin(event: Event, track: Element | null): Element[] {
  const path = event.composedPath();
  return path.slice(0, Math.max(0, path.indexOf(track as EventTarget))) as Element[];
}

/** The slider's own region a press landed in: the outermost, past any of a slider drawn inside it. Null for none. */
function regionOf(path: readonly Element[]): number | null {
  for (let i = path.length - 1; i >= 0; i--) {
    const el = path[i]!;
    if (el.hasAttribute?.(REGION_ATTR)) return Number(el.getAttribute(REGION_ATTR));
  }
  return null;
}

/** A press taken and done with: what it did, it did at once. */
const DONE: ControlDragRun = { move: () => {}, end: () => {} };

/** Whether a press on the bare track does anything: with `onAddThumb` it adds a thumb, and under `trackClick:
 *  'move-nearest'` (a lone thumb's default) it brings the nearest one there. Never while the slider refuses input, held
 *  or with no edit callbacks. */
export function trackTakesPress(props: Pick<PlainSliderProps<Thumb>, 'thumbs' | 'trackClick' | 'onAddThumb'>, refuses: boolean): boolean {
  if (refuses) return false;
  const { thumbs } = props;
  return !!props.onAddThumb || (thumbs.length > 0 && (props.trackClick ?? (thumbs.length === 1 ? 'move-nearest' : 'none')) === 'move-nearest');
}

/**
 * The thumb a bare-track press at fraction `g`, value `v`, brings: the nearest along the track, as the eye sees it (under a
 * log or even-spaced scale value distance says otherwise), on a ring the short way round. There a thumb that cannot cross
 * the seam, ordered or held by its bounds, is only as near as where the press would really put it. Of stacked thumbs, the
 * one on the press's side, since under `ordered` the others can't pass it.
 */
export function nearestThumb<T extends Thumb>(at: Pick<SliderPress<T>, 'props' | 'span' | 'scale' | 'geometry'>, g: number, v: number): number {
  const { props: { thumbs }, geometry, scale: { valueToFraction } } = at;
  const span = dragSpanOf(at);
  const gap = (i: number) => Math.abs(geometry.toward(valueToFraction(thumbs[i]!.value), g));
  const miss = (i: number) => (geometry.closed ? Math.abs(geometry.toward(valueToFraction(draggedValue(thumbs, i, v, span)), g)) : 0);
  let index = 0;
  for (let i = 1; i < thumbs.length; i++) {
    const d = miss(i) - miss(index) || gap(i) - gap(index);
    if (d < 0 || (d === 0 && geometry.toward(valueToFraction(thumbs[i]!.value), g) > 0)) index = i;
  }
  return index;
}

/** A press on the bare track: it adds a thumb, or brings the nearest one there and drags it on. */
function trackRun<T extends Thumb>(
  press: ControlPress, at: SliderPress<T>, latest: () => SliderPress<T>['props'], hold: (thumb: HeldThumb | null) => void,
): ControlDragRun | null {
  const { props, geometry, edits, scale: { valueAt } } = at;
  const { thumbs } = props;
  if (!trackTakesPress(props, false)) return null;
  press.event.preventDefault();
  const m = geometry.measure(press.at.x, press.at.y);
  if (!m) return null;
  const v = valueAt(m.g, m.length, press.event.altKey);

  if (props.onAddThumb) {
    const created = props.onAddThumb(v);
    if (!created) return null;
    const next = [...thumbs];
    const above = props.constraint === 'ordered' ? next.findIndex(t => t.value > created.value) : -1;
    next.splice(above === -1 ? next.length : above, 0, created);
    edits.step(next);
    return DONE;
  }

  const index = nearestThumb(at, m.g, v);
  // preventDefault above suppresses the focus the press would give; the arrow keys are on the thumb.
  at.thumbAt(index)?.focus();
  return thumbRun(press, at, latest, index, hold, draggedValue(thumbs, index, v, dragSpanOf(at)));
}

/**
 * A slider's pointer drags, the likelier owner of a press first: a thumb, dragged alone or with Shift along with every
 * other, then a region, then the bare track, which is a press on neither. `live` is the slider as last rendered. A press
 * while an edit is open starts none.
 */
export function sliderDrags<T extends Thumb>(live: () => SliderPress<T>, hold: (thumb: HeldThumb | null) => void): ControlDrag[] {
  const latest = (): SliderPress<T>['props'] => live().props;
  /** `begin` for a press the slider takes at all, given the path to what was pressed. */
  const when = (begin: (press: ControlPress, at: SliderPress<T>, path: readonly Element[]) => ControlDragRun | null): ControlDrag['begin'] => (press) => {
    const at = live();
    return at.refuses || at.edits.active ? null : begin(press, at, pathWithin(press.event, at.trackRef.current));
  };
  return [
    {
      id: 'slider.thumb.move', label: 'Move', opens: 'press',
      begin: when((press, at, path) => {
        const { thumbs, allowShiftAll } = at.props;
        const topmost = thumbs.findIndex((_, i) => path.includes(at.thumbAt(i)!));
        if (topmost < 0) return null;
        const index = thumbInPile(at, topmost, press.at);
        // preventDefault suppresses the focus the press would otherwise give the thumb, and the arrow keys are on the thumb.
        at.thumbAt(index)!.focus();
        press.event.preventDefault();
        return (press.event.shiftKey && allowShiftAll ? shiftAllRun(press, at, latest, index, hold) : null) ?? thumbRun(press, at, latest, index, hold);
      }),
    },
    {
      id: 'slider.region.move', label: 'Move both ends', opens: 'travel',
      begin: when((press, at, path) => {
        const content = path.find((element) => element.hasAttribute('data-slider-region-content'));
        if (content && isInControlWithin(press.element, content)) return null;
        const index = at.props.regionDrag ? regionOf(path) : null;
        return index === null ? null : regionRun(press, at, latest, index);
      }),
    },
    {
      id: 'slider.track.press', label: 'Move here', opens: 'press',
      begin: when((press, at, path) => {
        // Only the band of a curve is track, not the empty middle of its circle.
        if (at.geometry.curved && !path.some((el) => el.hasAttribute?.(BAND_ATTR))) return null;
        // A thumb or a control a region (or the painted track) drew takes its own press; under `regionDrag` the whole
        // region does.
        if (isInControlWithin(press.element, at.trackRef.current!)) return null;
        if (at.props.regionDrag && regionOf(path) !== null) return null;
        return trackRun(press, at, latest, hold);
      }),
    },
  ];
}
