import type { RefObject } from 'react';
import { clamp01 } from '@weasel-js/geom';
import { attract } from '@weasel-js/ui-input';
import { useSnapRadiusPx } from '../../snap';
import { alongTrack } from '../../alongTrack';
import type { BandTick } from './BandRuler';

/**
 * Where a pointer sits along a band editor's track, pulled onto a tick within the snap radius, `alt` defeating the
 * pull: as a value clamped to the track for a split, or in track units unclamped for an edge drag. `position` places
 * a value on the track unclamped, so a tick past either end is a target where it lies; `fromUnit` is its clamped
 * inverse.
 */
export function useTrackPointer(
  trackRef: RefObject<HTMLDivElement | null>,
  snap: boolean,
  ticks: BandTick[] | undefined,
  position: (value: number) => number,
  fromUnit: (unit: number) => number,
  min: number,
  max: number,
) {
  const snapRadiusPx = useSnapRadiusPx();
  const rawUnitAt = (clientX: number): number => alongTrack(trackRef.current, clientX)?.f ?? 0;
  /** The snap radius as a fraction of the track, or null where nothing snaps. */
  const tolerance = (altKey: boolean): number | null => {
    if (!snap || altKey || !ticks || ticks.length === 0) return null;
    const width = trackRef.current?.getBoundingClientRect().width ?? 0;
    return width === 0 ? null : snapRadiusPx / width;
  };
  return {
    snapRadiusPx,
    rawUnitAt,
    // A tick's own value, not its round trip through track units, as a seam dragged onto it takes.
    valueAt: (clientX: number, altKey: boolean): number => {
      const v = fromUnit(clamp01(rawUnitAt(clientX)));
      const t = tolerance(altKey);
      return t === null ? v : attract(v, ticks!.filter((tick) => tick.at >= min && tick.at <= max).map((tick) => tick.at), t, position);
    },
    /** `place` puts a tick on the axis the units are of. */
    pointerUnit: (clientX: number, altKey: boolean, offset: number, place: (value: number) => number): number => {
      const unit = rawUnitAt(clientX) + offset;
      const t = tolerance(altKey);
      return t === null ? unit : attract(unit, ticks!.map((tick) => place(tick.at)).filter(Number.isFinite), t);
    },
  };
}
