/** Settles COLR v1 paints in place in a copy. An unreadable variable table is omitted from the static font. */

import { deltaSetIndexes } from './advances';
import { inRange } from './inRange';
import { itemVariationStore } from './itemVariationStore';

const NO_VARIATION = 0xffffffff;

type Adjust = (at: number, base: number, index: number, kind?: 'signed' | 'unsigned' | 'alpha' | 'fixed') => void;

export function settleColor(bytes: Uint8Array, coords: readonly number[]): Uint8Array | null {
  return inRange(() => {
    const source = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (source.getUint16(0) === 0) return bytes;
    if (source.getUint16(0) !== 1) return null;
    const store = source.getUint32(30);
    if (!store) return bytes;
    const deltas = itemVariationStore(source, store, coords, true);
    if (!deltas) return null;
    const map = source.getUint32(26);
    const out = bytes.slice();
    const target = new DataView(out.buffer);
    const adjust: Adjust = (at, base, index, kind = 'signed') => {
      if (base === NO_VARIATION) return;
      const entry = base + index;
      if (entry >= NO_VARIATION) throw new RangeError('invalid COLR variation index');
      const [outer, inner] = map ? deltaSetIndexes(source, map, entry) : [entry >>> 16, entry & 0xffff];
      const delta = outer === 0xffff && inner === 0xffff ? 0 : Math.round(deltas(outer, inner));
      if (kind === 'fixed') {
        target.setInt32(at, clamp(source.getInt32(at) + delta, -0x80000000, 0x7fffffff));
      } else if (kind === 'unsigned') {
        target.setUint16(at, clamp(source.getUint16(at) + delta, 0, 0xffff));
      } else {
        const [min, max] = kind === 'alpha' ? [0, 0x4000] : [-0x8000, 0x7fff];
        target.setInt16(at, clamp(source.getInt16(at) + delta, min, max));
      }
    };
    settlePaints(source, target, adjust);
    settleClips(source, target, adjust);
    target.setUint32(26, 0);
    target.setUint32(30, 0);
    return out;
  });
}

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));
const offset24 = (v: DataView, at: number): number => v.getUint16(at) * 256 + v.getUint8(at + 2);

function reference(at: number, offset: number): number {
  if (!offset) throw new RangeError('missing COLR subtable offset');
  return at + offset;
}

function recordCount(v: DataView, at: number, size: number): number {
  const count = v.getUint32(at);
  if (at + 4 + count * size > v.byteLength) throw new RangeError('truncated COLR records');
  return count;
}

function settlePaints(v: DataView, out: DataView, adjust: Adjust): void {
  const bases = v.getUint32(14);
  const layers = v.getUint32(18);
  const layerCount = layers ? recordCount(v, layers, 4) : 0;
  const pending: number[] = [];
  const seen = new Set<number>();
  const enqueue = (at: number) => {
    if (at >= v.byteLength) throw new RangeError('paint lies outside COLR');
    if (seen.has(at)) return;
    seen.add(at);
    pending.push(at);
  };
  if (bases) {
    const count = recordCount(v, bases, 6);
    for (let i = 0; i < count; i++) enqueue(reference(bases, v.getUint32(bases + 6 + i * 6)));
  }
  const layerSeen = new Set<number>();
  const nested = (first: number, count: number) => {
    if (first + count > layerCount) throw new RangeError('paint layers lie outside the layer list');
    for (let i = first; i < first + count; i++) {
      if (layerSeen.has(i)) continue;
      layerSeen.add(i);
      enqueue(reference(layers, v.getUint32(layers + 4 + i * 4)));
    }
  };

  const stops = new Set<number>();
  const transforms = new Set<number>();
  let left = v.byteLength;
  while (pending.length) {
    const at = pending.pop()!;
    const format = v.getUint8(at);
    if (format < 1 || format > 32) throw new RangeError('unknown COLR paint format');
    if (format === 1) nested(v.getUint32(at + 2), v.getUint8(at + 1));
    if (format === 10 || format >= 12) enqueue(reference(at, offset24(v, at + 1)));
    if (format === 32) enqueue(reference(at, offset24(v, at + 5)));
    if (format === 3) adjust(at + 3, v.getUint32(at + 5), 0, 'alpha');
    if (format === 5 || format === 7 || format === 9) {
      const line = reference(at, offset24(v, at + 1));
      if (!stops.has(line)) {
        stops.add(line);
        const count = v.getUint16(line + 1);
        if ((left -= count * 10) < 0) throw new RangeError('COLR color stops exceed the table budget');
        settleStops(v, out, adjust, line, count);
      }
      settlePaintFields(v, adjust, at, format);
    }
    if (format === 13) {
      const transform = reference(at, offset24(v, at + 4));
      if (!transforms.has(transform)) {
        transforms.add(transform);
        const base = v.getUint32(transform + 24);
        for (let i = 0; i < 6; i++) adjust(transform + i * 4, base, i, 'fixed');
      }
    }
    if (format >= 15 && format % 2 === 1) settlePaintFields(v, adjust, at, format);
    if (format >= 3 && format <= 31 && format % 2 === 1 && format !== 11) out.setUint8(at, format - 1);
  }
}

const PAINT_FIELDS = new Map([
  [5, 6], [7, 6], [9, 4], [15, 2], [17, 2], [19, 4], [21, 1],
  [23, 3], [25, 1], [27, 3], [29, 2], [31, 4],
]);

function settlePaintFields(v: DataView, adjust: Adjust, at: number, format: number): void {
  const count = PAINT_FIELDS.get(format)!;
  const base = v.getUint32(at + 4 + count * 2);
  for (let i = 0; i < count; i++) adjust(at + 4 + i * 2, base, i, format === 7 && i % 3 === 2 ? 'unsigned' : 'signed');
}

function settleStops(v: DataView, out: DataView, adjust: Adjust, at: number, count: number): void {
  for (let i = 0; i < count; i++) {
    const from = at + 3 + i * 10;
    const to = at + 3 + i * 6;
    const base = v.getUint32(from + 6);
    adjust(from, base, 0);
    adjust(from + 4, base, 1, 'alpha');
    out.setInt16(to, out.getInt16(from));
    out.setUint16(to + 2, v.getUint16(from + 2));
    out.setInt16(to + 4, out.getInt16(from + 4));
  }
}

function settleClips(v: DataView, out: DataView, adjust: Adjust): void {
  const clips = v.getUint32(22);
  if (!clips) return;
  if (v.getUint8(clips) !== 1) throw new RangeError('unknown COLR clip list format');
  const count = recordCount(v, clips + 1, 7);
  const seen = new Set<number>();
  for (let i = 0; i < count; i++) {
    const at = reference(clips, offset24(v, clips + 9 + i * 7));
    if (seen.has(at)) continue;
    seen.add(at);
    const format = v.getUint8(at);
    if (format === 1) continue;
    if (format !== 2) throw new RangeError('unknown COLR clip box format');
    const base = v.getUint32(at + 9);
    for (let axis = 0; axis < 4; axis++) adjust(at + 1 + axis * 2, base, axis);
    out.setUint8(at, 1);
  }
}
