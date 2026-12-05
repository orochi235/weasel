/** Points within a distance of each other joined onto one. */

type Pt = [number, number];

/** A map from a point to the first point it was given within `snap` of it,
 *  or to itself when there is none. */
export function welder(snap: number): (p: Pt) => Pt {
  if (!(snap > 0)) return (p) => p;
  const grid = new Map<string, Pt[]>();
  const cell = (v: number) => Math.floor(v / snap);
  return ([x, y]) => {
    const cx = cell(x),
      cy = cell(y);
    // Past 2^53 a cell index plus one is itself, so neighbors are stepped by offset, not by counting up to them.
    for (const di of NEAR) {
      for (const dj of NEAR) {
        for (const p of grid.get(`${cx + di},${cy + dj}`) ?? []) if (Math.hypot(p[0] - x, p[1] - y) <= snap) return p;
      }
    }
    const p: Pt = [x, y];
    const k = `${cx},${cy}`;
    grid.set(k, [...(grid.get(k) ?? []), p]);
    return p;
  };
}

const NEAR = [-1, 0, 1] as const;
