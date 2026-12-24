/** Points within a distance of each other joined onto one. */

type Pt = [number, number];

/** A map from a point to the earliest representative within `snap`.
 *  A point with no match becomes a representative. Repeated inputs keep their first answer. */
export function welder(snap: number): (p: Pt) => Pt {
  if (!(snap > 0)) return (p) => p;
  const grid = new Map<string, Pt[]>();
  const order = new Map<Pt, number>();
  const seen = new Map<string, Pt>();
  const cell = (v: number) => Math.floor(v / snap);
  return ([x, y]) => {
    const asked = `${x},${y}`;
    const known = seen.get(asked);
    if (known) return known;
    const cx = cell(x),
      cy = cell(y);
    let best: Pt | null = null;
    // Past 2^53 a cell index plus one is itself, so neighbors are stepped by offset, not by counting up to them.
    for (const di of NEAR) {
      for (const dj of NEAR) {
        for (const p of grid.get(`${cx + di},${cy + dj}`) ?? []) {
          if (Math.hypot(p[0] - x, p[1] - y) <= snap && (!best || order.get(p)! < order.get(best)!)) best = p;
        }
      }
    }
    if (!best) {
      best = [x, y];
      order.set(best, order.size);
      const k = `${cx},${cy}`;
      const list = grid.get(k);
      if (list) list.push(best);
      else grid.set(k, [best]);
    }
    seen.set(asked, best);
    return best;
  };
}

const NEAR = [-1, 0, 1] as const;
