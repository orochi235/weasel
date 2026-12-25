/** Edits to an xychart, as plain data in and out. */
import type { LinearScale } from '@weasel-js/scale';
import { snapToDomain } from '../valueSnap';
import { xyLength } from './compile';
import type { XyChartData, XyValueAxis } from './types';

/** How many rows the chart has: its categories, or its longest series where that is longer. */
export const xyRows = (data: XyChartData): number => Math.max(data.x?.kind === 'band' ? data.x.categories.length : 0, xyLength(data));

/** `data` with series `series`'s value at `index` set to `value`, any rows of a shorter series before it left missing
 *  (`NaN`). Throws on a series the chart does not hold or an index past its last row. */
export function setXyValue(data: XyChartData, series: number, index: number, value: number): XyChartData {
  const target = data.series[series];
  if (target === undefined || !Number.isInteger(index) || index < 0 || index >= xyRows(data)) {
    throw new Error(`setXyValue: series ${series} holds no value ${index}`);
  }
  if (target.values[index] === value) return data;
  const values = Array.from({ length: Math.max(target.values.length, index + 1) }, (_, i) => (i === index ? value : target.values[i] ?? Number.NaN));
  return { ...data, series: data.series.map((s, i) => (i === series ? { ...s, values } : s)) };
}

/** The value standing at `along` on the value axis `value` (an `XyScales` or `XyLayout`'s), rounded to a
 *  tenth of its tick step, and held inside whichever ends `held` sets, a set end reached exactly. */
export function xyValueAt(value: LinearScale, along: number, held: XyValueAxis = {}): number {
  const [d0, d1] = value.domain;
  const [lowEnd, highEnd] = d0 <= d1 ? [held.min, held.max] : [held.max, held.min];
  return snapToDomain(value.invert(along), value.domain, value.tickStep() / 10, { lo: lowEnd !== undefined, hi: highEnd !== undefined });
}
