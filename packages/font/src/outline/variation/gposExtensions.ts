import { inRange } from './inRange';
import { offset16 } from './staticPosition';

const EXTENSION = 9;

interface Subtable { at: number; type: number }
interface Lookup { at: number; flags: number; markSet: number | null; subtables: Subtable[] }

export const subtableKey = ({ at, type }: Subtable): string => `${type}:${at}`;

function lookupsOf(v: DataView, spend: (steps: number) => void): Lookup[] {
  const list = v.getUint16(8);
  const count = v.getUint16(list);
  spend(count);
  const known = new Map<number, Lookup>();
  return Array.from({ length: count }, (_, i) => {
    const at = list + v.getUint16(list + 2 + i * 2);
    const cached = known.get(at);
    if (cached) return cached;
    const type = v.getUint16(at);
    const flags = v.getUint16(at + 2);
    const length = v.getUint16(at + 4);
    spend(length);
    const markSet = flags & 0x10 ? v.getUint16(at + 6 + length * 2) : null;
    const subtables = Array.from({ length }, (_, k) => {
      const sub = at + v.getUint16(at + 6 + k * 2);
      return type === EXTENSION ? { at: sub + v.getUint32(sub + 4), type: v.getUint16(sub + 2) } : { at: sub, type };
    });
    const lookup = { at, flags, markSet, subtables };
    known.set(at, lookup);
    return lookup;
  });
}

/** PairSets seen more than once, or null if unreadable lookups prevent determining ownership. */
export function sharedPairSets(v: DataView, spend: (steps: number) => void): ReadonlySet<number> | null {
  return inRange(() => {
    const seen = new Set<number>();
    const shared = new Set<number>();
    const walked = new Set<number>();
    for (const { subtables } of new Set(lookupsOf(v, spend))) {
      for (const { at, type } of subtables) {
        if (type !== 2 || walked.has(at) || v.getUint16(at) !== 1) continue;
        walked.add(at);
        const count = v.getUint16(at + 8);
        spend(count);
        for (let i = 0; i < count; i++) {
          const set = at + v.getUint16(at + 10 + i * 2);
          if (seen.has(set)) shared.add(set);
          seen.add(set);
        }
      }
    }
    return shared;
  });
}

/** Gives rewritten subtables private ExtensionPos wrappers, leaving all other relative offsets intact. */
export function withPositionReplacements(
  table: Uint8Array, v: DataView, replacements: ReadonlyMap<string, Uint8Array>, spend: (steps: number) => void,
): Uint8Array {
  const lookups = lookupsOf(v, spend);
  const header = v.getUint32(0) === 0x00010001 ? 14 : 10;
  const rewritten = new Map<Lookup, number>();
  let prefix = header + 2 + lookups.length * 2;
  for (const lookup of new Set(lookups)) {
    if (!lookup.subtables.some((sub) => replacements.has(subtableKey(sub)))) continue;
    rewritten.set(lookup, prefix);
    prefix += 6 + lookup.subtables.length * 10 + (lookup.markSet === null ? 0 : 2);
  }

  const appended = new Map<string, number>();
  let size = prefix + table.byteLength;
  for (const [key, subtable] of replacements) {
    appended.set(key, size);
    size += subtable.byteLength;
  }
  const out = new Uint8Array(size);
  const w = new DataView(out.buffer);
  out.set(table.subarray(0, header));
  out.set(table, prefix);
  for (const [key, subtable] of replacements) out.set(subtable, appended.get(key)!);
  for (const slot of [4, 6]) {
    const at = v.getUint16(slot);
    if (at) w.setUint16(slot, offset16(prefix + at));
  }
  if (header === 14 && v.getUint32(10)) w.setUint32(10, prefix + v.getUint32(10));
  w.setUint16(8, header);
  w.setUint16(header, lookups.length);
  lookups.forEach((lookup, i) => {
    w.setUint16(header + 2 + i * 2, offset16((rewritten.get(lookup) ?? prefix + lookup.at) - header));
  });
  for (const [lookup, at] of rewritten) {
    writeExtensionLookup(w, lookup, at, (sub) => appended.get(subtableKey(sub)) ?? prefix + sub.at);
  }
  return out;
}

function writeExtensionLookup(w: DataView, lookup: Lookup, at: number, targetOf: (sub: Subtable) => number): void {
  const { flags, markSet, subtables } = lookup;
  w.setUint16(at, EXTENSION);
  w.setUint16(at + 2, flags);
  w.setUint16(at + 4, subtables.length);
  let wrapper = at + 6 + subtables.length * 2;
  if (markSet !== null) {
    w.setUint16(wrapper, markSet);
    wrapper += 2;
  }
  subtables.forEach((sub, i) => {
    w.setUint16(at + 6 + i * 2, offset16(wrapper - at));
    w.setUint16(wrapper, 1);
    w.setUint16(wrapper + 2, sub.type);
    w.setUint32(wrapper + 4, targetOf(sub) - wrapper);
    wrapper += 8;
  });
}
