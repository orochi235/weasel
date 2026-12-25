import { useLayoutEffect, type ReactElement, type RefObject } from 'react';
import { maxOf } from '@weasel-js/geom';
import { useLatest } from '@weasel-js/react';
import on from '../Along/onRun.module.css';
import s from './Slider.module.css';
import { alongBoxOf, crowdedBoxes } from './alongBox';
import { GAP } from './staggerRows';
import { useResizeWatch } from './useResizeWatch';
import type { SliderGeometry } from './sliderGeometry';
import type { SliderProps, SliderStop } from './types';

/** One tick per stop, each at its place along the span. */
export function SliderTicks({ stops, valueToFraction, geometry }: {
  stops: readonly number[];
  valueToFraction: (v: number) => number;
  geometry: SliderGeometry;
}): ReactElement {
  return (
    <div className={s.ticks} data-slider-ticks aria-hidden="true">
      {stops.map(v => {
        const f = valueToFraction(v);
        return <span key={v} className={geometry.curved ? `${s.tick} ${on.onRun}` : s.tick} data-slider-tick data-fraction={String(f)} style={geometry.place(f)} />;
      })}
    </div>
  );
}

/** A stop with the position it holds in the stop list, which tells an end from the middle. */
export interface LabeledStop {
  stop: SliderStop;
  i: number;
}

/** The stops whose labels `mode` shows. */
export function labeledStopsOf(stopList: readonly SliderStop[], mode: NonNullable<SliderProps['stopLabels']>): LabeledStop[] {
  if (mode === 'none') return [];
  const last = stopList.length - 1;
  return stopList
    .map((stop, i) => ({ stop, i }))
    .filter(({ stop, i }) => stop.label !== undefined && (mode === 'all' || i === 0 || i === last));
}

/** Which edge of a straight track a stop at fraction `f` stands at, if either. */
function edgeOf(f: number, direction: 'ltr' | 'rtl'): 'left' | 'right' | undefined {
  if (f !== 0 && f !== 1) return undefined;
  return (f === 0) === (direction === 'ltr') ? 'left' : 'right';
}

/** The labels under their stops. Inside the track so it shares the track's width, not the row's: an inline
 *  readout beside the track would otherwise shift every label off its stop. On a curve an end label is not
 *  held to the track's edge, which a curve does not have. A label that would print over one before it is hidden, as
 *  the last is at the seam of a ring. `reserve` is told the tallest shown label's height after layout, or null with no
 *  layout to measure, so what follows can clear a label of several lines; a hidden label reserves nothing. */
export function SliderStopLabels({ labeled, selected, valueToFraction, geometry, reserve, layer }: {
  labeled: readonly LabeledStop[];
  selected: readonly number[];
  valueToFraction: (v: number) => number;
  geometry: SliderGeometry;
  reserve: (px: number | null) => void;
  /** Takes the element holding the labels. */
  layer: RefObject<HTMLDivElement | null>;
}): ReactElement {
  const latestReserve = useLatest(reserve);
  const measure = () => {
    const labels = [...(layer.current?.querySelectorAll<HTMLElement>(':scope > [data-slider-stop-label]') ?? [])];
    const crowded = crowdedBoxes(labels.map(alongBoxOf), GAP);
    labels.forEach((el, i) => el.toggleAttribute('data-crowded', crowded[i]));
    // A crowded label is only hidden, so it still measures and can return when the track widens; it reserves nothing.
    const tallest = maxOf(labels.filter((_, i) => !crowded[i]), (el) => el.offsetHeight);
    latestReserve.current(tallest > 0 ? tallest : null);
  };
  useLayoutEffect(measure);
  // The track's width moves every label without resizing one, and on a curve so do its metrics, which the probe resizes with.
  useResizeWatch(() => (layer.current ? [layer.current, ...layer.current.children] : []), measure);
  useLayoutEffect(() => () => latestReserve.current(null), [latestReserve]);
  return (
    <div ref={layer} className={s.stopLabels} data-slider-stop-labels aria-hidden="true">
      {geometry.curved && <span className={s.reachProbe} />}
      {labeled.map(({ stop }) => (
        <span
          key={stop.value}
          className={geometry.curved ? `${s.stopLabel} ${on.onRun}` : s.stopLabel}
          data-slider-stop-label
          data-selected={selected.includes(stop.value) ? 'true' : undefined}
          data-edge={geometry.curved ? undefined : edgeOf(valueToFraction(stop.value), geometry.direction)}
          style={geometry.place(valueToFraction(stop.value))}
        >
          {stop.label}
        </span>
      ))}
    </div>
  );
}
