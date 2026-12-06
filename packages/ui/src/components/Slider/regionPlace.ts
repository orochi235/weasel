import { clamp } from '@weasel-js/geom';
import { snapToStep } from '@weasel-js/quantity';

/** The two thumbs either side of a dragged region: their values and track places, how far (as a track fraction)
 *  they can travel together, and the map between the two. */
export interface RegionPair {
  values: readonly [number, number];
  f: readonly [number, number];
  lo: number;
  hi: number;
  toFraction: (v: number) => number;
  toValue: (f: number) => number;
}

/** Where the step grid and the stops let a region's thumbs land. */
export interface RegionSnap {
  step: number | undefined;
  origin: number;
  stops: readonly number[];
  /** How near a stop pulls a thumb, as a track fraction. 0 passes the stops by. */
  pull: number;
}

/** The shift nearest `d`, within `pull` of it, that lands one of the pair on a stop, and which one and where. */
function magnetShift(pair: RegionPair, d: number, snap: RegionSnap): { d: number; j: number; stop: number } | null {
  let best: { d: number; j: number; stop: number } | null = null;
  for (const [j, f] of pair.f.entries()) {
    for (const stop of snap.stops) {
      const to = pair.toFraction(stop) - f;
      if (to < pair.lo || to > pair.hi || Math.abs(to - d) > snap.pull) continue;
      if (!best || Math.abs(to - d) < Math.abs(best.d - d)) best = { d: to, j, stop };
    }
  }
  return best;
}

const onGrid = (v: number, snap: RegionSnap): boolean => Math.abs(snapToStep(v, snap.step, snap.origin) - v) < 1e-9;

/**
 * The pair's values once moved together by track distance `shift`, held inside their reach. Either thumb a stop pulls
 * lands on it, as a dragged thumb would; otherwise the move snaps one thumb onto the step grid. The other is carried
 * the same track distance, so the region keeps its span. The grid takes the first thumb, unless only the second
 * starts on it (the first sat on an off-grid stop).
 */
export function shiftedPair(pair: RegionPair, shift: number, snap: RegionSnap): number[] {
  const d = clamp(shift, pair.lo, pair.hi);
  if (d === 0) return [...pair.values];
  const magnet = snap.pull > 0 ? magnetShift(pair, d, snap) : null;
  if (magnet) return pair.f.map((f, i) => (i === magnet.j ? magnet.stop : pair.toValue(f + magnet.d)));
  if (snap.step === undefined || snap.step <= 0) return pair.f.map(f => pair.toValue(f + d));
  const j = !onGrid(pair.values[0], snap) && onGrid(pair.values[1], snap) ? 1 : 0;
  const v = snapToStep(pair.toValue(pair.f[j] + d), snap.step, snap.origin);
  const exact = pair.toFraction(v) - pair.f[j];
  const snapped = clamp(exact, pair.lo, pair.hi);
  return pair.f.map((f, i) => (i === j && snapped === exact ? v : pair.toValue(f + snapped)));
}
