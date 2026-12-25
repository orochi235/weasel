/**
 * The fill an inner or outer stroke is cut to, as the stroke's own flattening of the path draws it: which side of a
 * chord the stroke inks. What the edge queries ask in place of the curved path, whose fill a flattened chord's
 * neighborhood need not agree with.
 */
import { fillsOpenSubpaths, lerp, type Path } from '@weasel-js/geom';
import type { Polyline } from '@weasel-js/geom/tessellate';

/** Where along a chord a side is probed, kept off its ends: at a vertex the neighboring chord's side would answer. */
const NUDGE = 1e-3;

/** The fill an aligned stroke is cut to. */
export interface AlignedFill {
  /**
   * Whether the stroke inks the side of the chord from `(ax, ay)` to `(bx, by)` that the unit normal `(nx, ny)`
   * points to, read beside the point `f` of the way along it: inside the fill for an inner stroke, outside for an
   * outer. A chord a self-crossing contour or an overlap runs through can change answer along its length, and can
   * have both sides inked, or neither.
   */
  inks(ax: number, ay: number, bx: number, by: number, f: number, nx: number, ny: number): boolean;
}

/**
 * The fill of `path` as `whole`, every contour of its flattening, closes it under its fill rule: each closed
 * contour, and each open one a fill closes. The edge queries' runs lie on these chords, so a probe a hair off one
 * reads the side the renderer clips the ribbon to.
 */
export function alignedFill(path: Path, whole: readonly Polyline[], inner: boolean): AlignedFill {
  const closesOpen = path.kind === 'rect' || fillsOpenSubpaths(path);
  const rings = whole.filter((pl) => (pl.closed || closesOpen) && pl.points.length >= 6).map((pl) => pl.points);
  const evenodd = path.kind === 'polygon' && path.fillRule === 'evenodd';
  const allowed = (x: number, y: number): boolean => {
    const w = winding(rings, x, y);
    return (evenodd ? (w & 1) === 1 : w !== 0) === inner;
  };
  return {
    inks(ax, ay, bx, by, f, nx, ny) {
      const g = Math.min(Math.max(f, NUDGE), 1 - NUDGE);
      const px = lerp(ax, bx, g), py = lerp(ay, by, g);
      // Small beside the chord, and still above rounding far from the origin.
      const probe = Math.max(Math.min(Math.hypot(bx - ax, by - ay), 1) * 1e-4, 1e-9 * Math.max(1, Math.abs(px), Math.abs(py)));
      return allowed(px + nx * probe, py + ny * probe);
    },
  };
}

/** The winding number of `rings` about `(x, y)`, each ring a flat `[x0, y0, x1, y1, …]` closed back to its start. */
function winding(rings: readonly ArrayLike<number>[], x: number, y: number): number {
  let w = 0;
  for (const P of rings) {
    const n = P.length / 2;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const ay = P[i * 2 + 1], by = P[j * 2 + 1];
      if ((ay > y) === (by > y)) continue;
      if (x < lerp(P[i * 2], P[j * 2], (y - ay) / (by - ay))) w += by > ay ? 1 : -1;
    }
  }
  return w;
}
