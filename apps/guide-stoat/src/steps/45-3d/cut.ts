/** A corner of a polygon, and whether the edge leaving it is an edge of the shape rather than one a cut made. */
export interface Corner<P> {
  at: P;
  edge: boolean;
}

/** The two sides of a cut polygon. A side the polygon does not reach holds nothing. */
export interface Cut<P> {
  over: Corner<P>[];
  under: Corner<P>[];
}

/** How near a plane a corner counts as on it: a box standing on the floor is not cut by it. */
export const ON_PLANE = 1e-6;

/**
 * Cuts a convex polygon in two where `side` changes sign: `over` keeps what is at or above 0, `under` the rest. A side
 * holds something only when a corner is strictly on it, so a polygon lying in the plane goes to `over` alone. `mix`
 * answers the point a fraction of the way between two others. The edges the cut makes are marked, so an outline can
 * leave them out.
 */
export function cutPolygon<P>(
  corners: readonly Corner<P>[], side: (p: P) => number, mix: (a: P, b: P, t: number) => P,
): Cut<P> {
  const distances = corners.map((c) => {
    const d = side(c.at);
    return Math.abs(d) < ON_PLANE ? 0 : d;
  });
  if (!distances.some((d) => d < 0)) return { over: corners.length < 3 ? [] : [...corners], under: [] };
  if (!distances.some((d) => d > 0)) return { over: [], under: corners.length < 3 ? [] : [...corners] };
  const over: Corner<P>[] = [];
  const under: Corner<P>[] = [];
  corners.forEach((a, i) => {
    const next = (i + 1) % corners.length;
    const da = distances[i]!;
    const db = distances[next]!;
    // A corner on the plane belongs to both sides, and the side its edge leaves runs along the cut from there.
    if (da >= 0) over.push(da === 0 && db < 0 ? { at: a.at, edge: false } : a);
    if (da <= 0) under.push(da === 0 && db > 0 ? { at: a.at, edge: false } : a);
    if (da * db < 0) {
      const at = mix(a.at, corners[next]!.at, da / (da - db));
      over.push({ at, edge: da < 0 && a.edge });
      under.push({ at, edge: da > 0 && a.edge });
    }
  });
  return { over: over.length < 3 ? [] : over, under: under.length < 3 ? [] : under };
}
