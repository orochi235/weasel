/** The `GSUB` or `GPOS` features a font swaps in over part of its design space, made the only ones at an instance. */

import { tagAt } from '../tag';
import { inRange } from './inRange';

const HEADER = 10;

interface Feature { tag: string; lookups: number[]; hasParameters: boolean }

/**
 * `layout`, a `GSUB` or `GPOS` table, with each feature the instance at `coords` replaces replaced, and the conditions
 * gone: a static font would be held to them at the default instance. If the feature list cannot be moved, the matching
 * substitution becomes unconditional.
 */
export function withFeaturesAt(layout: Uint8Array, coords: readonly number[]): Uint8Array {
  const v = new DataView(layout.buffer, layout.byteOffset, layout.byteLength);
  const variations = inRange(() => v.getUint32(0) === 0x00010001 ? v.getUint32(10) : 0);
  if (!variations) return layout;
  const match = inRange(() => substitutionAt(v, variations, coords));
  if (!match) {
    v.setUint32(10, 0);
    return layout;
  }
  const features = inRange(() => readFeatures(v, v.getUint16(6), match.swaps));
  const rebuilt = features && withFeatureList(layout, v, features);
  if (rebuilt) return rebuilt;
  v.setUint32(variations + 4, 1);
  v.setUint32(variations + 8, 0);
  v.setUint32(variations + 12, match.offset);
  return layout;
}

/** The substitutions named by the first matching record. */
function substitutionAt(v: DataView, at: number, coords: readonly number[]) {
  for (let i = 0; i < v.getUint32(at + 4); i++) {
    const conditions = v.getUint32(at + 8 + i * 8);
    if (conditions !== 0 && !meets(v, at + conditions, coords)) continue;
    const offset = v.getUint32(at + 12 + i * 8);
    const swap = at + offset;
    const count = v.getUint16(swap + 4);
    const swaps = new Map(Array.from({ length: count }, (_, s) =>
      [v.getUint16(swap + 6 + s * 6), swap + v.getUint32(swap + 8 + s * 6)] as const));
    return { offset, swaps };
  }
  return null;
}

function meets(v: DataView, set: number, coords: readonly number[]): boolean {
  for (let i = 0; i < v.getUint16(set); i++) {
    const condition = set + v.getUint32(set + 2 + i * 4);
    const coord = coords[v.getUint16(condition + 2)];
    // A condition of a format not known here cannot be said to hold.
    if (v.getUint16(condition) !== 1 || coord === undefined) return false;
    if (coord < v.getInt16(condition + 4) / 16384 || coord > v.getInt16(condition + 6) / 16384) return false;
  }
  return true;
}

function readFeatures(v: DataView, list: number, swaps: ReadonlyMap<number, number>): Feature[] {
  let left = v.byteLength;
  return Array.from({ length: v.getUint16(list) }, (_, i) => {
    const record = list + 2 + i * 6;
    const table = swaps.get(i) ?? list + v.getUint16(record + 4);
    const count = v.getUint16(table + 2);
    if ((left -= count) < 0) throw new RangeError('features share more lookups than the table holds');
    return { tag: tagAt(v, record), hasParameters: v.getUint16(table) !== 0, lookups: Array.from({ length: count }, (_lookup, k) => v.getUint16(table + 4 + k * 2)) };
  });
}

/**
 * `layout` as a version 1.0 table whose feature list is `features`, written ahead of everything the header names so that
 * 16-bit offsets still reach it all; `null` when they do not or when a feature has parameters to preserve.
 */
function withFeatureList(layout: Uint8Array, v: DataView, features: readonly Feature[]): Uint8Array | null {
  if (features.some((feature) => feature.hasParameters)) return null;
  const records = 2 + features.length * 6;
  const size = features.reduce((n, f) => n + 4 + f.lookups.length * 2, records);
  const [scripts, lookups] = [v.getUint16(4), v.getUint16(8)].map((at) => at + size);
  if (Math.max(size, scripts!, lookups!) > 0xffff) return null;
  const out = new Uint8Array(layout.byteLength + size);
  const w = new DataView(out.buffer);
  w.setUint32(0, 0x00010000);
  w.setUint16(4, scripts!);
  w.setUint16(6, HEADER);
  w.setUint16(8, lookups!);
  w.setUint16(HEADER, features.length);
  let at = records;
  features.forEach(({ tag, lookups: indexes }, i) => {
    const record = HEADER + 2 + i * 6;
    for (let c = 0; c < 4; c++) out[record + c] = tag.charCodeAt(c);
    w.setUint16(record + 4, at);
    w.setUint16(HEADER + at + 2, indexes.length);
    indexes.forEach((index, k) => w.setUint16(HEADER + at + 4 + k * 2, index));
    at += 4 + indexes.length * 2;
  });
  out.set(layout.subarray(HEADER), HEADER + size);
  return out;
}
