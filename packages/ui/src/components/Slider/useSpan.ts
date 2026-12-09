import { useCallback, useMemo } from 'react';
import { clamp } from '@weasel-js/geom';
import { useKitSetting } from '@weasel-js/react';
import { evenMap, sliderAt, usableStops, type TrackMap } from '@weasel-js/ui-input';
import { linearScale, type ContinuousScaleFactory } from '@weasel-js/scale';
import { STOP_SNAP_PX } from './stops';
import type { SliderProps } from './types';
import type {} from '../../kitSettings';

/** The reachable stops and the value span the track runs over: the first stop
 *  to the last under `spacing: 'even'`, else `min` to `max`. */
export function useSpan(props: Pick<SliderProps, 'stops' | 'min' | 'max' | 'spacing'>) {
  const stopList = useMemo(() => usableStops(props.stops, props.min, props.max), [props.stops, props.min, props.max]);
  const stops = useMemo(() => stopList.map(stop => stop.value), [stopList]);
  const even = props.spacing === 'even' && stops.length >= 2;
  return { stopList, stops, even, min: even ? stops[0] : props.min, max: even ? stops[stops.length - 1] : props.max };
}

/** What else steers the map: a non-linear `scale`, and a stop snap distance that wins over the kit setting. */
export interface ScaleOptions {
  scale?: ContinuousScaleFactory;
  stopSnapPx?: number;
  /** The finite range, where the span runs past it to an endless end's stop. The step grid starts at its start. */
  range?: readonly [number, number];
}

/** The two-way map between a value and its 0..1 place along `span`, and the
 *  value a pointer at a place chooses once step and stops have had their say. */
export function useScale(span: ReturnType<typeof useSpan>, strict: boolean, step: number | undefined, options: ScaleOptions = {}) {
  const { stops, even, min, max } = span;
  const { scale = linearScale } = options;
  const [lo, hi] = options.range ?? [min, max];
  const kitSnapPx = useKitSetting('targets.sliderStopSnapPx');
  const stopSnapPx = options.stopSnapPx ?? kitSnapPx ?? STOP_SNAP_PX;

  // No scale is built under `even`: the stops place values there, and a log scale would throw on a first stop of 0.
  const map = useMemo((): TrackMap => {
    if (even) return evenMap(stops);
    const unit = scale({ domain: [min, max], range: [0, 1] });
    return { toFraction: (v) => clamp(unit.position(v), 0, 1), toValue: (f) => unit.invert(clamp(f, 0, 1)) };
  }, [scale, even, stops, min, max]);

  const valueToFraction = useCallback((v: number): number => (max === min ? 0 : map.toFraction(v)), [map, min, max]);
  const fractionToValue = map.toValue;
  // An endless end's stop pulls only a pointer past the finite range, which the branches below decide.
  const finiteStops = useMemo(() => stops.filter((stop) => stop >= lo && stop <= hi), [stops, lo, hi]);

  /** The value a pointer at track fraction `f` chooses, before bounds. `free` passes magnetic stops by. */
  const valueAt = useCallback(
    (f: number, length: number, free = false): number => {
      // Past an endless end, the pointer picks that end or its stop, whichever it is nearer along the track.
      const at = clamp(f, 0, 1);
      if (!strict && hi < max && at > valueToFraction(hi)) return at - valueToFraction(hi) >= (1 - valueToFraction(hi)) / 2 ? max : hi;
      if (!strict && lo > min && at < valueToFraction(lo)) return valueToFraction(lo) - at >= valueToFraction(lo) / 2 ? min : lo;
      return sliderAt(f, {
        min: strict ? min : lo, max: strict ? max : hi, step, origin: lo, stops: strict ? stops : finiteStops, strict, free, pull: stopSnapPx / length,
        toFraction: valueToFraction, toValue: fractionToValue,
      });
    },
    [fractionToValue, valueToFraction, strict, stops, finiteStops, step, lo, hi, min, max, stopSnapPx],
  );

  // `pullPx`: how near, in px along the track, a magnetic stop pulls a pointer.
  const snap = useMemo(() => ({ strict, stops, step, origin: lo, pullPx: stopSnapPx }), [strict, stops, step, lo, stopSnapPx]);

  return { valueToFraction, fractionToValue, valueAt, snap };
}
