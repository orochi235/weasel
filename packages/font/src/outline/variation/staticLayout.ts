/** Variation deltas applied to static GPOS positions, anchors, and GDEF carets. */

import { sharedPairSets, subtableKey, withPositionReplacements } from './gposExtensions';
import { inRange } from './inRange';
import type { DeltaOf } from './itemVariationStore';
import { LayoutOverflow, settlePosition } from './staticPosition';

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
function first(p: Patch, kind: string, at: number | string): boolean {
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
export function settleGpos(gpos: Uint8Array, deltaOf: DeltaOf): Uint8Array {
  const copy = gpos.slice();
  const p = patchOf(copy, deltaOf);
  const replacements = new Map<string, Uint8Array>();
  try {
    const sharedSets = sharedPairSets(p.v, p.spend);
    inRange(() => {
      const list = p.v.getUint16(8);
      const lookups = p.v.getUint16(list);
      p.spend(lookups);
      for (let i = 0; i < lookups; i++) {
        const lookup = list + p.v.getUint16(list + 2 + i * 2);
        if (first(p, 'lookup', lookup)) inRange(() => settleLookup(p, lookup, replacements, sharedSets));
      }
    });
    if (!replacements.size) return copy;
    return inRange(() => withPositionReplacements(copy, p.v, replacements, p.spend)) ?? gpos;
  } catch (err) {
    if (err instanceof OverBudget || err instanceof LayoutOverflow) return gpos;
    throw err;
  }
}

function settleLookup(
  p: Patch, lookup: number, replacements: Map<string, Uint8Array>, sharedSets: ReadonlySet<number> | null,
): void {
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
      const key = subtableKey({ at: sub, type });
      if (!first(p, 'subtable', key)) return;
      if (type === 1 || type === 2) {
        const replacement = settlePosition(
          v, sub, type, p.deltaOf, p.spend, (at, value) => writeWord(p, at, value), sharedSets,
        );
        if (replacement) replacements.set(key, replacement);
      } else if (type >= 3 && type <= 6) settleAttachment(p, sub, type);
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
