import type { ValueDelta } from './gposKerning.ts';

/** Bytes in a ValueRecord of this format: two per set bit. */
function valueSize(format: number): number {
  let n = 0;
  for (let f = format; f; f >>= 1) n += f & 1;
  return n * 2;
}

/** XAdvance of the ValueRecord at `at`, or 0 when the format carries none, with the instance's delta to it. `parent`
 *  is the table the record's device offsets count from. */
function xAdvance(v: DataView, at: number, format: number, parent: number, deltaOf: ValueDelta | null): number {
  const value = format & 0x4 ? v.getInt16(at + (format & 0x1 ? 2 : 0) + (format & 0x2 ? 2 : 0)) : 0;
  return deltaOf && format & 0x40 ? value + deviceDelta(v, at + valueSize(format & 0x3f), parent, deltaOf) : value;
}

/** The whole-unit delta of the VariationIndex table the offset at `at` names, counted from `parent`; 0 for a null
 *  offset, a hinting Device table, or one that cannot be read. */
function deviceDelta(v: DataView, at: number, parent: number, deltaOf: ValueDelta): number {
  return inRange(() => {
    const device = v.getUint16(at);
    if (device === 0 || v.getUint16(parent + device + 4) !== 0x8000) return 0;
    return Math.round(deltaOf(v.getUint16(parent + device), v.getUint16(parent + device + 2)));
  }) ?? 0;
}

/** Whether the structures needed to read pairs lie inside the table. */
export function isPairPos(v: DataView, sub: number, spend: (steps: number) => void): boolean {
  return inRange(() => {
    const format = v.getUint16(sub);
    const coverage = v.getUint16(sub + 2);
    if (coverage === 0 || !readableGlyphArray(v, sub + coverage, false)) return false;
    const valueBytes = valueSize(v.getUint16(sub + 4)) + valueSize(v.getUint16(sub + 6));
    if (format === 1) {
      const count = v.getUint16(sub + 8);
      const offsets = sub + 10;
      if (offsets + count * 2 > v.byteLength) return false;
      for (let i = 0; i < count; i++) {
        spend(1);
        const set = pairSetAt(v, sub, i);
        if (set !== null && (v.getUint16(set) === 0 || completePairs(v, set, valueBytes + 2) > 0)) return true;
      }
      return false;
    }
    if (format !== 2) return false;
    const class1 = v.getUint16(sub + 8);
    const class2 = v.getUint16(sub + 10);
    const cells = v.getUint16(sub + 12) * v.getUint16(sub + 14);
    return sub + 16 + cells * valueBytes <= v.byteLength
      && class1 !== 0 && class2 !== 0
      && readableGlyphArray(v, sub + class1, true) && readableGlyphArray(v, sub + class2, true);
  }) ?? false;
}

function readableGlyphArray(v: DataView, at: number, classDef: boolean): boolean {
  const format = v.getUint16(at);
  if (format !== 1 && format !== 2) return false;
  const countAt = at + (format === 1 && classDef ? 4 : 2);
  return countAt + 2 + v.getUint16(countAt) * (format === 1 ? 2 : 6) <= v.byteLength;
}

function pairSetAt(v: DataView, sub: number, covIndex: number): number | null {
  const offset = v.getUint16(sub + 10 + covIndex * 2);
  return offset !== 0 && sub + offset + 2 <= v.byteLength ? sub + offset : null;
}

function completePairs(v: DataView, set: number, recordSize: number): number {
  return Math.min(v.getUint16(set), Math.floor((v.byteLength - set - 2) / recordSize));
}

/** The subtable's adjustment for this pair, or `null` when it does not apply: a pair whose record runs past the table
 *  has none, whichever fields the record holds. */
export function pairValue(
  v: DataView, sub: number, left: number, right: number, deltaOf: ValueDelta | null,
): number | null {
  const format = v.getUint16(sub);
  const covIndex = coverageIndex(v, sub + v.getUint16(sub + 2), left);
  if (covIndex < 0) return null;
  const vf1 = v.getUint16(sub + 4);
  const vf2 = v.getUint16(sub + 6);
  const recordSize = 2 + valueSize(vf1) + valueSize(vf2);

  if (format === 1) {
    if (covIndex >= v.getUint16(sub + 8)) return null;
    const pairSet = pairSetAt(v, sub, covIndex);
    if (pairSet === null) return null;
    let lo = 0;
    let hi = completePairs(v, pairSet, recordSize) - 1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      const rec = pairSet + 2 + mid * recordSize;
      const second = v.getUint16(rec);
      if (second === right) return xAdvance(v, rec + 2, vf1, pairSet, deltaOf);
      if (second < right) lo = mid + 1; else hi = mid - 1;
    }
    return null;
  }
  if (format === 2) {
    const class1 = classOf(v, sub + v.getUint16(sub + 8), left);
    const class2 = classOf(v, sub + v.getUint16(sub + 10), right);
    const class1Count = v.getUint16(sub + 12);
    const class2Count = v.getUint16(sub + 14);
    if (class1 >= class1Count || class2 >= class2Count) return null;
    const rec = sub + 16 + (class1 * class2Count + class2) * (recordSize - 2);
    return rec + recordSize - 2 <= v.byteLength ? xAdvance(v, rec, vf1, sub, deltaOf) : null;
  }
  return null;
}

export function coverageIndex(v: DataView, cov: number, glyph: number): number {
  const format = v.getUint16(cov);
  const count = v.getUint16(cov + 2);
  let lo = 0;
  let hi = count - 1;
  if (format === 1) {
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      const g = v.getUint16(cov + 4 + mid * 2);
      if (g === glyph) return mid;
      if (g < glyph) lo = mid + 1; else hi = mid - 1;
    }
    return -1;
  }
  if (format === 2) {
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      const rec = cov + 4 + mid * 6;
      const start = v.getUint16(rec);
      const end = v.getUint16(rec + 2);
      if (glyph < start) hi = mid - 1;
      else if (glyph > end) lo = mid + 1;
      else return v.getUint16(rec + 4) + glyph - start;
    }
  }
  return -1;
}

export function classOf(v: DataView, def: number, glyph: number): number {
  const format = v.getUint16(def);
  if (format === 1) {
    const start = v.getUint16(def + 2);
    const count = v.getUint16(def + 4);
    const i = glyph - start;
    return i >= 0 && i < count ? v.getUint16(def + 6 + i * 2) : 0;
  }
  if (format === 2) {
    let lo = 0;
    let hi = v.getUint16(def + 2) - 1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      const rec = def + 4 + mid * 6;
      if (glyph < v.getUint16(rec)) hi = mid - 1;
      else if (glyph > v.getUint16(rec + 2)) lo = mid + 1;
      else return v.getUint16(rec + 4);
    }
  }
  return 0;
}

/** `read()`, or null when it reads past the end of the table. */
function inRange<T>(read: () => T): T | null {
  try {
    return read();
  } catch (err) {
    if (err instanceof RangeError) return null;
    throw err;
  }
}
