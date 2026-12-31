/**
 * Tuple variation data, the form `gvar` keeps each glyph's point deltas in and `cvar` the control values': a list of
 * regions of the design space, each with packed deltas for all of the values or a numbered few.
 */

import { tableOf } from '../container/sfnt';
import { axisScalar } from './coordinates';
import type { Points } from './glyf';
import { inRange } from './inRange';

const SHARED_POINT_NUMBERS = 0x8000;
const COUNT_MASK = 0x0fff;
const EMBEDDED_PEAK = 0x8000;
const INTERMEDIATE = 0x4000;
const PRIVATE_POINT_NUMBERS = 0x2000;
const TUPLE_INDEX_MASK = 0x0fff;

/** Past this many deltas in one glyph the data is damage, not design: its regions times its points. */
const MAX_DELTAS = 1 << 24;

/** The four points after a glyph's own that its metrics vary by: left, right, top and bottom. */
export const PHANTOM_POINTS = 4;

interface TupleData {
  table: DataView;
  /** Where the tuple count is, and what its data offset counts from. */
  at: number;
  base: number;
  /** Where shared peak `index` is. */
  sharedPeakAt(index: number): number;
  sharedPeaks?: DataView;
}

/** A reader that moves along `table` from `at`. */
interface Cursor { at: number }

/** Packed point numbers, or `null` for "every point". */
function readPointNumbers(table: DataView, c: Cursor): number[] | null {
  let count = table.getUint8(c.at++);
  if (count === 0) return null;
  if (count & 0x80) count = ((count & 0x7f) << 8) | table.getUint8(c.at++);
  const points: number[] = [];
  let point = 0;
  while (points.length < count) {
    const control = table.getUint8(c.at++);
    for (let run = (control & 0x7f) + 1; run > 0 && points.length < count; run--) {
      if (control & 0x80) { point += table.getUint16(c.at); c.at += 2; } else point += table.getUint8(c.at++);
      points.push(point);
    }
  }
  return points;
}

/** `count` packed deltas. */
function readDeltas(table: DataView, c: Cursor, count: number): Float64Array {
  const out = new Float64Array(count);
  for (let i = 0; i < count;) {
    const control = table.getUint8(c.at++);
    const run = (control & 0x3f) + 1;
    if (control & 0x80) { i += run; continue; }
    for (let r = 0; r < run && i < count; r++, i++) {
      if (control & 0x40) { out[i] = table.getInt16(c.at); c.at += 2; } else out[i] = table.getInt8(c.at++);
    }
  }
  return out;
}

/**
 * The deltas at `coords` of `total` values in each of `dimensions`, every applying region's summed and unrounded.
 * `infer` fills in, for one region, the values its point numbers leave out. Throws a `RangeError` on data that runs
 * past its table.
 */
function sumTuples(
  { table, at, base, sharedPeakAt, sharedPeaks = table }: TupleData, coords: readonly number[], total: number, dimensions: number,
  infer: ((deltas: Float64Array[], touched: Uint8Array) => void) | null, spend: (deltas: number) => void = () => {},
): Float64Array[] {
  const sums = Array.from({ length: dimensions }, () => new Float64Array(total));
  const countField = table.getUint16(at);
  const count = countField & COUNT_MASK;
  if (count * total > MAX_DELTAS) throw new RangeError('more deltas than a glyph varies by');
  spend(count * total);
  const data: Cursor = { at: base + table.getUint16(at + 2) };
  const dataStart = data.at;
  if (dataStart < at + 4 || dataStart > table.byteLength) throw new RangeError('invalid tuple data offset');
  const headers = new DataView(table.buffer, table.byteOffset, dataStart);
  const shared = countField & SHARED_POINT_NUMBERS ? readPointNumbers(table, data) : null;
  const tupleBytes = coords.length * 2;
  let header = at + 4;
  for (let t = 0; t < count; t++) {
    const size = headers.getUint16(header);
    const index = headers.getUint16(header + 2);
    header += 4;
    const peakAt = index & EMBEDDED_PEAK ? header : sharedPeakAt(index & TUPLE_INDEX_MASK);
    if (index & EMBEDDED_PEAK) header += tupleBytes;
    const regionAt = index & INTERMEDIATE ? header : null;
    if (regionAt !== null) header += tupleBytes * 2;
    const peaks = index & EMBEDDED_PEAK ? headers : sharedPeaks;
    const scalar = tupleScalar(peaks, headers, coords, peakAt, regionAt);
    const next = data.at + size;
    if (next > table.byteLength) throw new RangeError('a tuple runs past its record');
    if (scalar !== 0) {
      const payload = new DataView(table.buffer, table.byteOffset + data.at, size);
      const cursor = { at: 0 };
      const points = index & PRIVATE_POINT_NUMBERS ? readPointNumbers(payload, cursor) : shared;
      let deltas = sums.map(() => readDeltas(payload, cursor, points ? points.length : total));
      if (points) {
        const touched = new Uint8Array(total);
        for (const p of points) if (p < total) touched[p] = 1;
        deltas = deltas.map((packed) => {
          const placed = new Float64Array(total);
          points.forEach((p, i) => { if (p < total) placed[p] = packed[i]!; });
          return placed;
        });
        infer?.(deltas, touched);
      }
      deltas.forEach((d, axis) => { for (let i = 0; i < total; i++) sums[axis]![i]! += d[i]! * scalar; });
    }
    data.at = next;
  }
  return sums;
}

/** How much of the region peaking at `peakAt` applies at `coords`; `regionAt` is where its start and end tuples are
 *  when it states them. */
function tupleScalar(
  peaks: DataView, headers: DataView, coords: readonly number[], peakAt: number, regionAt: number | null,
): number {
  let scalar = 1;
  for (let a = 0; a < coords.length; a++) {
    const peak = peaks.getInt16(peakAt + a * 2) / 16384;
    const start = regionAt === null ? Math.min(0, peak) : headers.getInt16(regionAt + a * 2) / 16384;
    const end = regionAt === null ? Math.max(0, peak) : headers.getInt16(regionAt + (coords.length + a) * 2) / 16384;
    scalar *= axisScalar(coords[a]!, start, peak, end);
  }
  return scalar;
}

/** The deltas of the points a region leaves out of a contour, from the nearest points either side that it moves. */
function inferDeltas(deltas: Float64Array, touched: Uint8Array, values: Float64Array, ends: readonly number[]): void {
  let first = 0;
  for (const end of ends) {
    const moved: number[] = [];
    for (let i = first; i <= end; i++) if (touched[i]) moved.push(i);
    moved.forEach((from, k) => {
      const to = moved[(k + 1) % moved.length]!;
      for (let i = from === end ? first : from + 1; i !== to; i = i === end ? first : i + 1) {
        deltas[i] = between(values[i]!, values[from]!, deltas[from]!, values[to]!, deltas[to]!);
      }
    });
    first = end + 1;
  }
}

function between(v: number, a: number, da: number, b: number, db: number): number {
  if (a === b) return da === db ? da : 0;
  if (a > b) return between(v, b, db, a, da);
  if (v <= a) return da;
  return v >= b ? db : da + ((db - da) * (v - a)) / (b - a);
}

/** Every delta of one glyph: its points', or its components' offsets', and then the phantom points'. */
export interface GlyphDeltas { dx: Float64Array; dy: Float64Array }

/**
 * Each glyph's deltas at `coords`, from `gvar`: asked with how many points or components it has, and for a simple glyph
 * the points, which the deltas a region leaves out are inferred from. It answers `null` for a glyph that does not vary
 * or whose data is damaged, and the reader is `null` for a font whose `gvar` cannot be read.
 */
export function gvarReader(
  sfnt: ArrayBuffer, coords: readonly number[], spend?: (deltas: number) => void,
): ((gid: number, count: number, points: Points | null) => GlyphDeltas | null) | null {
  const gvar = tableOf(sfnt, 'gvar');
  if (!gvar || gvar.byteLength < 20 || gvar.getUint16(0) !== 1 || gvar.getUint16(4) !== coords.length) return null;
  const sharedCount = gvar.getUint16(6);
  const sharedAt = gvar.getUint32(8);
  const glyphCount = gvar.getUint16(12);
  const long = (gvar.getUint16(14) & 1) !== 0;
  const dataAt = gvar.getUint32(16);
  const offsetAt = (i: number) => (long ? gvar.getUint32(20 + i * 4) : gvar.getUint16(20 + i * 2) * 2);
  const sharedPeakAt = (index: number) => {
    if (index >= sharedCount) throw new RangeError('a glyph names a shared tuple past the last');
    return sharedAt + index * coords.length * 2;
  };
  return (gid, count, points) => inRange(() => {
    if (gid >= glyphCount) return null;
    const start = dataAt + offsetAt(gid);
    const end = dataAt + offsetAt(gid + 1);
    if (end <= start || end > gvar.byteLength) return null;
    const table = new DataView(gvar.buffer, gvar.byteOffset + start, end - start);
    const infer = points && ((deltas: Float64Array[], touched: Uint8Array) => {
      inferDeltas(deltas[0]!, touched, points.xs, points.ends);
      inferDeltas(deltas[1]!, touched, points.ys, points.ends);
    });
    const [dx, dy] = sumTuples(
      { table, at: 0, base: 0, sharedPeakAt, sharedPeaks: gvar }, coords, count + PHANTOM_POINTS, 2, infer, spend,
    );
    return { dx: dx!, dy: dy! };
  });
}

/** The deltas of the font's `count` control values at `coords`, or `null` when its `cvar` is absent or damaged. */
export function cvarDeltas(sfnt: ArrayBuffer, coords: readonly number[], count: number): Float64Array | null {
  const cvar = tableOf(sfnt, 'cvar');
  if (!cvar || cvar.byteLength < 8 || cvar.getUint32(0) !== 0x00010000) return null;
  return inRange(() => {
    const sharedPeakAt = () => { throw new RangeError('cvar holds no shared tuples'); };
    return sumTuples({ table: cvar, at: 4, base: 0, sharedPeakAt }, coords, count, 1, null)[0]!;
  });
}
