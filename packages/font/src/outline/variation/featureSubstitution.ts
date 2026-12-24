/** The substitutions named by the first matching record. */
export function substitutionAt(
  v: DataView, at: number, coords: readonly number[] | undefined, spend: (steps: number) => void,
): { offset: number; swaps: ReadonlyMap<number, number> } | null {
  if (v.getUint32(at) !== 0x00010000) return null;
  const records = v.getUint32(at + 4);
  if (at + 8 + records * 8 > v.byteLength) return null;
  spend(records);
  for (let i = 0; i < records; i++) {
    const conditions = v.getUint32(at + 8 + i * 8);
    if (conditions !== 0 && !meets(v, at + conditions, coords, spend)) continue;
    const offset = v.getUint32(at + 12 + i * 8);
    const swap = at + offset;
    if (!offset || v.getUint32(swap) !== 0x00010000) return null;
    const count = v.getUint16(swap + 4);
    if (swap + 6 + count * 6 > v.byteLength) return null;
    spend(count);
    const swaps = new Map(Array.from({ length: count }, (_, s) =>
      [v.getUint16(swap + 6 + s * 6), swap + v.getUint32(swap + 8 + s * 6)] as const));
    return { offset, swaps };
  }
  return null;
}

function meets(
  v: DataView, set: number, coords: readonly number[] | undefined, spend: (steps: number) => void,
): boolean {
  const count = v.getUint16(set);
  if (set + 2 + count * 4 > v.byteLength) return false;
  spend(count);
  for (let i = 0; i < count; i++) {
    const condition = set + v.getUint32(set + 2 + i * 4);
    const axis = v.getUint16(condition + 2);
    const coord = coords === undefined ? 0 : coords[axis];
    // A condition of a format not known here cannot be said to hold.
    if (v.getUint16(condition) !== 1 || coord === undefined) return false;
    if (coord < v.getInt16(condition + 4) / 16384 || coord > v.getInt16(condition + 6) / 16384) return false;
  }
  return true;
}
