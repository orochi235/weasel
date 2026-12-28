/**
 * `GPOS` and `GDEF` made static at an instance: each value's delta added to it where it lies, and the reference to the
 * variation store cleared. Nothing moves, so every offset in the tables holds.
 */

import { inRange } from './inRange';
import type { DeltaOf } from './itemVariationStore';

const VARIATION_INDEX = 0x8000;

class OverBudget extends Error {}

/** A table being edited in place. */
interface Patch {
  v: DataView;
  deltaOf: DeltaOf;
  /** Offsets already handled: tables share subtables, records and anchors, and a delta is added once. */
  done: Set<string>;
  pending?: { words: Map<number, number>; done: Set<string> };
  /** Counts what is read, and throws once it passes what an honest table of this size needs. */
  spend(steps: number): void;
}

function patchOf(table: Uint8Array, deltaOf: DeltaOf): Patch {
  let left = 4 * table.byteLength + 0x10000;
  return {
    v: new DataView(table.buffer, table.byteOffset, table.byteLength),
    deltaOf,
    done: new Set(),
    spend: (steps) => {
      left -= steps;
      if (left < 0) throw new OverBudget();
    },
  };
}

/** Is this the first time `kind` is asked for at `at`? */
function first(p: Patch, kind: string, at: number): boolean {
  const key = kind + at;
  if (p.done.has(key) || p.pending?.done.has(key)) return false;
  (p.pending?.done ?? p.done).add(key);
  return true;
}

function atomic(p: Patch, edit: () => void): void {
  const words = new Map<number, number>();
  const done = new Set<string>();
  p.pending = { words, done };
  try {
    if (!inRange(() => { edit(); return true; })) return;
    for (const [at, value] of words) p.v.setUint16(at, value);
    for (const key of done) p.done.add(key);
  } finally {
    p.pending = undefined;
  }
}

function writeWord(p: Patch, at: number, value: number): void {
  if (at + 2 > p.v.byteLength) throw new RangeError('layout value runs past its table');
  p.pending!.words.set(at, value);
}

const clamp16 = (n: number): number => Math.max(-32768, Math.min(32767, n));

/** The whole-unit delta of the VariationIndex table `offset` names from `parent`; `null` for a hinting Device table, a
 *  null offset, or one out of range. */
function deltaAt({ v, deltaOf }: Patch, parent: number, offset: number): number | null {
  if (offset === 0) return null;
  return inRange(() => (v.getUint16(parent + offset + 4) === VARIATION_INDEX
    ? Math.round(deltaOf(v.getUint16(parent + offset), v.getUint16(parent + offset + 2)))
    : null));
}

/** Adds to the 16-bit value at `valueAt` the delta the device offset at `deviceAt` names, and clears that offset. */
function settle(p: Patch, valueAt: number, deviceAt: number, parent: number): void {
  const delta = deltaAt(p, parent, p.v.getUint16(deviceAt));
  if (delta === null) return;
  writeWord(p, valueAt, clamp16(p.v.getInt16(valueAt) + delta));
  writeWord(p, deviceAt, 0);
}

const bitCount = (format: number): number => {
  let n = 0;
  for (let f = format; f; f >>= 1) n += f & 1;
  return n;
};

/** Device-only columns keep their offsets unless a VariationIndex needs the slot. In a mixed column the delta
 *  takes precedence and the ppem adjustment is dropped. */
function settledFormat(v: DataView, format: number, records: ValueRecords): number {
  const alone = (format >> 4) & ~format & 0xf;
  let converted = 0;
  if (alone) records((at, parent) => {
    let slot = at;
    for (let bit = 0; bit < 8; bit++) {
      if (!(format & (1 << bit))) continue;
      if (bit >= 4 && (alone & (1 << (bit - 4)))) {
        const offset = v.getUint16(slot);
        const target = parent + offset + 4;
        if (offset && target + 2 <= v.byteLength && v.getUint16(target) === VARIATION_INDEX) {
          converted |= 1 << (bit - 4);
        }
      }
      slot += 2;
    }
  });
  return (format & ~(converted << 4)) | converted;
}

type ValueRecords = (visit: (at: number, parent: number) => void) => void;

/** Rewrites a ValueRecord, keeping its size and the base of its device offsets. */
function settleValue(p: Patch, at: number, format: number, out: number, parent: number): void {
  if (!(format & 0xf0) || !first(p, 'value', at)) return;
  const { v } = p;
  const slots = new Map<number, number>();
  let slot = at;
  for (let bit = 0; bit < 8; bit++) {
    if (!(format & (1 << bit))) continue;
    slots.set(bit, bit < 4 ? v.getInt16(slot) : v.getUint16(slot));
    slot += 2;
  }
  slot = at;
  for (let bit = 0; bit < 8; bit++) {
    if (!(out & (1 << bit))) continue;
    if (bit < 4) writeWord(p, slot, clamp16((slots.get(bit) ?? 0) + (deltaAt(p, parent, slots.get(bit + 4) ?? 0) ?? 0)));
    else writeWord(p, slot, deltaAt(p, parent, slots.get(bit)!) === null ? slots.get(bit)! : 0);
    slot += 2;
  }
}

function settleAnchor(p: Patch, at: number): void {
  if (!first(p, 'anchor', at) || p.v.getUint16(at) !== 3) return;
  settle(p, at + 2, at + 6, at);
  settle(p, at + 4, at + 8, at);
}

/** Every anchor a table of `count` offsets at `at` names from `parent`. */
function settleAnchors(p: Patch, at: number, count: number, parent: number): void {
  p.spend(count);
  for (let i = 0; i < count; i++) {
    const offset = p.v.getUint16(at + i * 2);
    if (offset !== 0) settleAnchor(p, parent + offset);
  }
}

function settleSingle(p: Patch, sub: number): void {
  const format = p.v.getUint16(sub + 4);
  const count = p.v.getUint16(sub) === 1 ? 1 : p.v.getUint16(sub + 6);
  const start = p.v.getUint16(sub) === 1 ? sub + 6 : sub + 8;
  p.spend(count);
  const stride = bitCount(format) * 2;
  const records: ValueRecords = (visit) => {
    for (let i = 0; i < count; i++) visit(start + i * stride, sub);
  };
  const out = settledFormat(p.v, format, records);
  records((at, parent) => settleValue(p, at, format, out, parent));
  writeWord(p, sub + 4, out);
}

function settlePair(p: Patch, sub: number): void {
  const { v } = p;
  const [one, two] = [v.getUint16(sub + 4), v.getUint16(sub + 6)];
  if (!((one | two) & 0xf0)) return;
  const [size1, size2] = [bitCount(one) * 2, bitCount(two) * 2];
  const ranges = pairRanges(p, sub, size1 + size2);
  const pairs: ValueRecords = (visit) => {
    for (const { start, count, stride, parent } of ranges) {
      for (let i = 0; i < count; i++) visit(start + i * stride, parent);
    }
  };
  const out1 = settledFormat(v, one, pairs);
  const out2 = settledFormat(v, two, (visit) => pairs((at, parent) => visit(at + size1, parent)));
  pairs((at, parent) => {
    settleValue(p, at, one, out1, parent);
    settleValue(p, at + size1, two, out2, parent);
  });
  writeWord(p, sub + 4, out1);
  writeWord(p, sub + 6, out2);
}

function pairRanges(p: Patch, sub: number, size: number) {
  const { v } = p;
  if (v.getUint16(sub) !== 1) {
    const count = v.getUint16(sub + 12) * v.getUint16(sub + 14);
    p.spend(count);
    return [{ start: sub + 16, count, stride: size, parent: sub }];
  }
  const ranges: { start: number; count: number; stride: number; parent: number }[] = [];
  const sets = v.getUint16(sub + 8);
  p.spend(sets);
  for (let s = 0; s < sets; s++) {
    const set = sub + v.getUint16(sub + 10 + s * 2);
    if (!first(p, 'set', set)) continue;
    const count = v.getUint16(set);
    p.spend(count);
    ranges.push({ start: set + 4, count, stride: 2 + size, parent: set });
  }
  return ranges;
}

/** A cursive, mark-to-base, mark-to-ligature or mark-to-mark subtable: all anchors. */
function settleAttachment(p: Patch, sub: number, type: number): void {
  const { v } = p;
  if (type === 3) return settleAnchors(p, sub + 6, v.getUint16(sub + 4) * 2, sub);
  const classes = v.getUint16(sub + 6);
  const marks = sub + v.getUint16(sub + 8);
  const markCount = v.getUint16(marks);
  p.spend(markCount);
  for (let i = 0; i < markCount; i++) {
    const offset = v.getUint16(marks + 4 + i * 4);
    if (offset !== 0) settleAnchor(p, marks + offset);
  }
  const bases = sub + v.getUint16(sub + 10);
  if (type !== 5) return settleAnchors(p, bases + 2, v.getUint16(bases) * classes, bases);
  const ligatures = v.getUint16(bases);
  p.spend(ligatures);
  for (let i = 0; i < ligatures; i++) {
    const attach = bases + v.getUint16(bases + 2 + i * 2);
    if (first(p, 'set', attach)) settleAnchors(p, attach + 2, v.getUint16(attach) * classes, attach);
  }
}

/** Applies layout edits on a copy, leaving all values at their defaults if the work budget runs out. */
function settleTable(table: Uint8Array, deltaOf: DeltaOf, edit: (p: Patch) => void): void {
  const copy = table.slice();
  try {
    inRange(() => edit(patchOf(copy, deltaOf)));
    table.set(copy);
  } catch (err) {
    if (!(err instanceof OverBudget)) throw err;
  }
}

/** Adds each GPOS value's and anchor's delta. An unreadable subtable stays at its default. */
export function settleGpos(gpos: Uint8Array, deltaOf: DeltaOf): void {
  settleTable(gpos, deltaOf, (p) => {
    const { v } = p;
    const list = v.getUint16(8);
    const lookups = v.getUint16(list);
    p.spend(lookups);
    for (let i = 0; i < lookups; i++) {
      const lookup = list + v.getUint16(list + 2 + i * 2);
      if (first(p, 'lookup', lookup)) inRange(() => settleLookup(p, lookup));
    }
  });
}

function settleLookup(p: Patch, lookup: number): void {
  const { v } = p;
  const count = v.getUint16(lookup + 4);
  p.spend(count);
  for (let i = 0; i < count; i++) {
    atomic(p, () => {
      let type = v.getUint16(lookup);
      let sub = lookup + v.getUint16(lookup + 6 + i * 2);
      if (type === 9) {
        type = v.getUint16(sub + 2);
        sub += v.getUint32(sub + 4);
      }
      if (!first(p, 'subtable', sub)) return;
      if (type === 1) settleSingle(p, sub);
      else if (type === 2) settlePair(p, sub);
      else if (type >= 3 && type <= 6) settleAttachment(p, sub, type);
    });
  }
}

/** Adds each ligature caret's delta to it, in place, and takes the variation store out of the table's header. */
export function settleGdef(gdef: Uint8Array, deltaOf: DeltaOf | null): void {
  const v = new DataView(gdef.buffer, gdef.byteOffset, gdef.byteLength);
  if (deltaOf) settleTable(gdef, deltaOf, settleCarets);
  inRange(() => {
    if (v.getUint32(0) < 0x00010003) return;
    v.setUint32(14, 0);
    v.setUint16(2, 2);
  });
}

function settleCarets(p: Patch): void {
  const { v } = p;
  const carets = v.getUint16(8);
  if (carets === 0) return;
  const ligatures = v.getUint16(carets + 2);
  p.spend(ligatures);
  for (let i = 0; i < ligatures; i++) {
    atomic(p, () => {
      const ligature = carets + v.getUint16(carets + 4 + i * 2);
      if (!first(p, 'set', ligature)) return;
      const count = v.getUint16(ligature);
      p.spend(count);
      for (let c = 0; c < count; c++) {
        const caret = ligature + v.getUint16(ligature + 2 + c * 2);
        if (v.getUint16(caret) === 3 && first(p, 'caret', caret)) settle(p, caret + 2, caret + 4, caret);
      }
    });
  }
}
