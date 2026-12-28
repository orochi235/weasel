/** The `GSUB` or `GPOS` features a font swaps in over part of its design space, made the only ones at an instance. */

import { tagAt } from '../tag';
import { inRange } from './inRange';
import { substitutionAt } from './featureSubstitution';

const HEADER = 10;

interface Feature { tag: string; at: number; record: number }

/**
 * `layout`, a `GSUB` or `GPOS` table, with each feature the instance at `coords` replaces replaced, and the conditions
 * gone. Only when neither the existing list nor a relocated list can reach every feature does the matching
 * substitution remain as an unconditional record.
 */
export function withFeaturesAt(layout: Uint8Array, coords: readonly number[]): Uint8Array {
  const v = new DataView(layout.buffer, layout.byteOffset, layout.byteLength);
  const variations = inRange(() => v.getUint32(0) === 0x00010001 ? v.getUint32(10) : 0);
  if (!variations) return layout;
  let left = 4 * v.byteLength;
  const match = inRange(() => substitutionAt(v, variations, coords, (steps) => {
    if ((left -= steps) < 0) throw new RangeError('feature variation conditions exceed the table budget');
  }));
  if (!match) {
    v.setUint32(10, 0);
    return layout;
  }
  const list = v.getUint16(6);
  if (inRange(() => repointFeatures(v, list, match.swaps))) return layout;
  const rebuilt = inRange(() => withFeatureList(layout, v, list, match.swaps));
  if (rebuilt) return rebuilt;
  v.setUint32(variations + 4, 1);
  v.setUint32(variations + 8, 0);
  v.setUint32(variations + 12, match.offset);
  return layout;
}

function repointFeatures(v: DataView, list: number, swaps: ReadonlyMap<number, number>): boolean {
  const count = v.getUint16(list);
  if (list + 2 + count * 6 > v.byteLength) return false;
  for (const [i, at] of swaps) {
    if (i >= count || at <= list || at - list > 0xffff || at + 4 + 2 * v.getUint16(at + 2) > v.byteLength) {
      return false;
    }
  }
  for (const [i, at] of swaps) v.setUint16(list + 6 + i * 6, at - list);
  v.setUint32(10, 0);
  return true;
}

/** Copies only features the new list cannot reach, starting with the farthest. */
function withFeatureList(
  layout: Uint8Array, v: DataView, list: number, swaps: ReadonlyMap<number, number>,
): Uint8Array | null {
  const count = v.getUint16(list);
  const scripts = v.getUint16(4);
  const lookups = v.getUint16(8);
  const maxSize = 0xffff - Math.max(scripts, lookups);
  let size = 2 + count * 6;
  if (size > maxSize) return null;
  const features = Array.from({ length: count }, (_, i): Feature => {
    const record = list + 2 + i * 6;
    return { tag: tagAt(v, record), at: swaps.get(i) ?? list + v.getUint16(record + 4), record };
  });
  const copies = new Map<string, { offset: number; bytes: Uint8Array }>();
  for (const { at, tag } of features.toSorted((a, b) => b.at - a.at)) {
    if (at + size - HEADER <= 0xffff) break;
    const key = `${at}:${tag}`;
    if (copies.has(key)) continue;
    const bytes = copyFeature(layout, v, at, tag);
    if (!bytes || size + bytes.length > maxSize) return null;
    copies.set(key, { offset: size, bytes });
    size += bytes.length;
  }

  const out = new Uint8Array(layout.byteLength + size);
  const w = new DataView(out.buffer);
  w.setUint32(0, 0x00010000);
  w.setUint16(4, scripts + size);
  w.setUint16(6, HEADER);
  w.setUint16(8, lookups + size);
  w.setUint16(HEADER, count);
  features.forEach(({ at, tag, record }, i) => {
    const dest = HEADER + 2 + i * 6;
    out.set(layout.subarray(record, record + 4), dest);
    w.setUint16(dest + 4, copies.get(`${at}:${tag}`)?.offset ?? at + size - HEADER);
  });
  for (const { offset, bytes } of copies.values()) out.set(bytes, HEADER + offset);
  out.set(layout.subarray(HEADER), HEADER + size);
  return out;
}

function copyFeature(layout: Uint8Array, v: DataView, at: number, tag: string): Uint8Array | null {
  const size = 4 + v.getUint16(at + 2) * 2;
  const params = v.getUint16(at);
  if (at + size > v.byteLength) return null;
  if (!params) return layout.subarray(at, at + size);
  const start = at + params;
  const length = tag === 'size' ? 10
    : /^ss[0-9]{2}$/.test(tag) ? 4
    : /^cv[0-9]{2}$/.test(tag) ? 14 + v.getUint16(start + 12) * 3 : 0;
  if (!length || size > 0xffff || start + length > v.byteLength) return null;
  const copy = new Uint8Array(size + length);
  copy.set(layout.subarray(at, at + size));
  copy.set(layout.subarray(start, start + length), size);
  new DataView(copy.buffer).setUint16(0, size);
  return copy;
}
