/** The arrangement of line segments, checked for being one: edges linked into faces that could be drawn in the plane. */

import { type Arrangement, type LineSeg, arrangeLines, noiseOf } from './arrangement';
import { type Cycles, cyclesOf } from './faceCycles';

/** How much farther apart points may lie and still merge, each time a piece does not come out planar. */
const WIDEN = 8;
/** Past this many tries the weld is some hundred-millionth of the coordinates. */
const TRIES = 9;

/** The connected pieces of `a` whose vertices, edges, and faces do not count as a planar drawing's do. */
function tangled(a: Arrangement, c: Cycles): Set<number> {
  const count = new Map<number, number>();
  const add = (piece: number, n: number) => count.set(piece, (count.get(piece) ?? 0) + n);
  const met = new Uint8Array(a.xs.length);
  for (let h = 0; h < a.origin.length; h++) {
    const piece = c.piece[c.cycleOf[h]];
    if (h % 2 === 0) add(piece, -1);
    if (met[a.origin[h]]) continue;
    met[a.origin[h]] = 1;
    add(piece, 1);
  }
  for (const piece of c.piece) add(piece, 1);
  return new Set([...count].filter(([, n]) => n !== 2).map(([piece]) => piece));
}

/**
 * The arrangement of `lines` and its cycles. Lines that cross at a very shallow
 * angle cross nowhere in particular, and cut only as finely as their
 * coordinates are known they can be linked in an order no drawing has, a face
 * running into the outside. The lines of such a piece alone are cut again,
 * points farther apart counting as one, until it comes out planar.
 */
export function arrangePlanar(lines: readonly LineSeg[]): { arr: Arrangement; cycles: Cycles } {
  let at = lines;
  for (let tries = 1; ; tries++) {
    const arr = arrangeLines(at);
    const cycles = cyclesOf(arr);
    const bad = tangled(arr, cycles);
    if (bad.size === 0 || tries === TRIES) return { arr, cycles };
    const again = new Set<number>();
    arr.along.forEach((along, e) => {
      if (bad.has(cycles.piece[cycles.cycleOf[2 * e]])) for (const { seg } of along) again.add(seg);
    });
    at = at.map((l, i) => {
      if (!again.has(i)) return l;
      const { x, y } = noiseOf(l);
      return { ...l, noise: { x: x * WIDEN, y: y * WIDEN } };
    });
  }
}
