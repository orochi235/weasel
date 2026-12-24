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
  /** The least and the greatest of the values in each, reach included, in the chart's own units. */
  readonly min: Float64Array;
  readonly max: Float64Array;
  /** The mean of the values in each; in a bin holding only reach, the mean of that reach. */
  readonly mean: Float64Array;
  /** How many values each holds, reach not counted: 0 in a bin holding only reach. */
  readonly count: Uint32Array;
}

/** Places along the category axis that a series passes through without a value of its own there, such as where a line
 *  crosses a bin's edge: each extends its bin's least and greatest, and is not counted or averaged with the values. */
export interface XyReach {
  readonly values: readonly number[];
  readonly slots: readonly number[];
}

/** What a bin gathers of the values and the reach that fall in it. */
interface Gathered { min: number; max: number; mean: number; count: number; reach: number; reachCount: number }

const gathered = (value: number): Gathered => ({ min: value, max: value, mean: 0, count: 0, reach: 0, reachCount: 0 });

/** `bin` with `value` in it: counted and averaged when `counted`, else only reach. */
function gather(bin: Gathered, value: number, counted: boolean): void {
  if (value < bin.min) bin.min = value;
  if (value > bin.max) bin.max = value;
  // Running means, which a sum of huge values would overflow.
  if (counted) bin.mean += (value - bin.mean) / ++bin.count;
  else bin.reach += (value - bin.reach) / ++bin.reachCount;
}

/** A bin's mean: its values', or with none, its reach's; held to its least and greatest, since a mean rounded a step
 *  past them would draw outside them. */
const meanOf = (bin: Gathered): number => Math.min(bin.max, Math.max(bin.min, bin.count > 0 ? bin.mean : bin.reach));

/** The finite values of a series binned `size` apart along the category axis `slots` places them on, in either order,
 *  with `reach` extending the bins it falls in, and adding a bin of its own where no value does. */
export function binXySeries(values: readonly number[], slots: XyScales['slots'], size: number, reach?: XyReach): XyBins {
  const occupied = new Map<number, Gathered>();
  const add = (value: number, slot: number, counted: boolean) => {
    const index = Math.floor(slot / size);
    if (!Number.isFinite(value) || !Number.isFinite(index)) return;
    let bin = occupied.get(index);
    if (!bin) occupied.set(index, bin = gathered(value));
    gather(bin, value, counted);
  };
  const n = Math.min(values.length, slots.length);
  for (let i = 0; i < n; i++) add(values[i]!, slots[i]!, true);
  const r = reach === undefined ? 0 : Math.min(reach.values.length, reach.slots.length);
  for (let i = 0; i < r; i++) add(reach!.values[i]!, reach!.slots[i]!, false);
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
    mean[i] = meanOf(bin);
    count[i] = bin.count;
  }
  return { size, start, min, max, mean, count };
}

/**
 * Bins gathered from values that arrive in order along the category axis, as {@link binXySeries} gathers them, written
 * into plain growable columns: one bin is open at a time, so a long run of short pieces, each binned on its own, costs
 * no more than one pass. {@link XyBinStream.cut} closes a piece, so no bin spans two.
 */
export class XyBinStream {
  readonly start: number[] = [];
  readonly min: number[] = [];
  readonly max: number[] = [];
  readonly mean: number[] = [];
  readonly count: number[] = [];
  private open: Gathered | undefined;
  private index = 0;

  constructor(readonly size: number) {}

  /** `value` at bin `index`, which is never behind the last one taken since the last cut: counted and averaged when
   *  `counted`, else only reach. */
  take(index: number, value: number, counted: boolean): void {
    if (this.open === undefined || index !== this.index) {
      this.cut();
      this.open = gathered(value);
      this.index = index;
    }
    gather(this.open, value, counted);
  }

  /** Closes the open bin, so the next value starts another even in the same place. */
  cut(): void {
    const bin = this.open;
    if (bin === undefined) return;
    this.start.push(this.index * this.size);
    this.min.push(bin.min);
    this.max.push(bin.max);
    this.mean.push(meanOf(bin));
    this.count.push(bin.count);
    this.open = undefined;
  }
}
