/**
 * An xychart's series binned along its category axis, for a view too small to tell one value from the next. A bin keeps
 * what a reader would take from the marks it stands for: how many there are, the least and greatest of them, and their
 * mean. Everything here is one-dimensional, in values and in places along an axis, so a host lays the bins along
 * whichever direction of its own space it lays the axis.
 */
import type { XyScales } from './compile';

/** One series' bins, in order along the category axis; the arrays run in step, and a bin holding no value is left out. */
export interface XyBins {
  /** How much of the category axis each bin covers. */
  readonly size: number;
  /** Where each bin starts along the category axis: a multiple of `size`. */
  readonly start: Float64Array;
  /** The least, the greatest and the mean of the values in each, in the chart's own units. */
  readonly min: Float64Array;
  readonly max: Float64Array;
  readonly mean: Float64Array;
  /** How many values each holds. */
  readonly count: Uint32Array;
}

/** The finite values of a series binned `size` apart along the category axis `slots` places them on, in either order. */
export function binXySeries(values: readonly number[], slots: XyScales['slots'], size: number): XyBins {
  const occupied = new Map<number, { min: number; max: number; mean: number; count: number }>();
  const n = Math.min(values.length, slots.length);
  for (let i = 0; i < n; i++) {
    const value = values[i]!;
    const index = Math.floor(slots[i]! / size);
    if (!Number.isFinite(value) || !Number.isFinite(index)) continue;
    const bin = occupied.get(index);
    if (!bin) {
      occupied.set(index, { min: value, max: value, mean: value, count: 1 });
      continue;
    }
    if (value < bin.min) bin.min = value;
    if (value > bin.max) bin.max = value;
    bin.count++;
    // A running mean, which a sum of huge values would overflow.
    bin.mean += (value - bin.mean) / bin.count;
  }
  const indices = [...occupied.keys()].sort((a, b) => a - b);
  const start = new Float64Array(occupied.size);
  const min = new Float64Array(occupied.size);
  const max = new Float64Array(occupied.size);
  const mean = new Float64Array(occupied.size);
  const count = new Uint32Array(occupied.size);
  for (const [i, index] of indices.entries()) {
    const bin = occupied.get(index)!;
    start[i] = index * size;
    min[i] = bin.min;
    max[i] = bin.max;
    // A mean rounded a step past its own values would draw outside them.
    mean[i] = Math.min(bin.max, Math.max(bin.min, bin.mean));
    count[i] = bin.count;
  }
  return { size, start, min, max, mean, count };
}
