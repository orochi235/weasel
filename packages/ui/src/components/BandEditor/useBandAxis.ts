import { useRef } from 'react';
import { linearScale, type ContinuousScaleFactory } from '@weasel-js/scale';
import { prefNumberScale } from '../Prefs/leafDrawing/prefNumberScale';
import type { BandTick } from './BandRuler';
import { drawnAxis } from './scale';
import { useTrackPointer } from './useTrackPointer';

/** What `useBandAxis` reads: the scale asked for, the axis and range drawn this render, and how a pointer snaps. */
export interface BandAxisInput {
  scale: 'linear' | 'log' | ContinuousScaleFactory | undefined;
  /** The axis `[min, max]` drawn, which a range drag in flight widens. */
  axis: readonly [number, number];
  /** The range a range drag in flight draws, else none. */
  range: readonly [number, number] | undefined;
  snap: boolean;
  ticks: BandTick[] | undefined;
}

/** A band editor's drawn axis and the track it is measured along: the scale, the drawn range and axis, the maps
 *  between values and track units, and where a pointer on the track lands. `trackRef` goes on the ruler. */
export function useBandAxis({ scale, axis: [min, max], range, snap, ticks }: BandAxisInput) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const sc = prefNumberScale(scale ?? 'log', 'BandEditor') ?? linearScale;
  const { unit, ...drawn } = drawnAxis(sc, min, max, range);
  const pointer = useTrackPointer(trackRef, snap, ticks, (v) => unit.position(v), drawn.fromUnit, drawn.lo, drawn.hi);
  return { trackRef, sc, unit, ...drawn, ...pointer };
}
