import {
  rectToRect,
  boundsOfPath,
  coordsFrom,
  drawsBeforeMove,
  lerp,
  originFor,
  ORIGIN_THRESHOLD,
  lerpCorners,
  translatePath,
  transformPath,
  worldCoords,
  type Path,
  type PolygonPath,
} from '@weasel-js/geom';
import type { PoseDescriptor } from 'core/geometry/poseDescriptor';

/** Whether two polygons have one command stream, so their coordinates pair up point for point. */
function samePolygonShape(a: PolygonPath, b: PolygonPath): boolean {
  if (a.coords.length !== b.coords.length || a.commands.length !== b.commands.length) return false;
  for (let i = 0; i < a.commands.length; i++) if (a.commands[i] !== b.commands[i]) return false;
  return true;
}

/** Where a polygon that draws before its first `M` starts: its origin, which moves and animates as a point does.
 *  `null` for one whose every point is in its coords. */
function implicitStart(p: PolygonPath): { x: number; y: number } | null {
  return drawsBeforeMove(p.commands) ? p.origin ?? { x: 0, y: 0 } : null;
}

/** `base` moved to the interleaved world pairs `world`, with its implicit start, if it has one, at `start`. Without one
 *  it is measured from its own origin while every pair lies within
 *  `ORIGIN_THRESHOLD` of it, else from the origin `originFor` picks for them. */
function withWorldCoords(base: PolygonPath, world: ArrayLike<number>, start: { x: number; y: number } | null): PolygonPath {
  const origin = start ? (start.x !== 0 || start.y !== 0 ? start : undefined) : originForCoords(base, world);
  const { origin: _origin, ...rest } = base;
  return { ...rest, coords: coordsFrom(origin, world), ...(origin ? { origin } : {}) };
}

function originForCoords(base: PolygonPath, world: ArrayLike<number>): { x: number; y: number } | undefined {
  const ox = base.origin?.x ?? 0, oy = base.origin?.y ?? 0;
  let fits = true;
  for (let i = 0; i + 1 < world.length && fits; i += 2) {
    fits = Math.abs(world[i]! - ox) < ORIGIN_THRESHOLD && Math.abs(world[i + 1]! - oy) < ORIGIN_THRESHOLD;
  }
  return fits ? base.origin : originFor(world);
}

/** The numbers a polygon animates by: its world coords, then its implicit start's x and y where it has one. */
function polygonAxes(p: PolygonPath): ArrayLike<number> {
  const world = worldCoords(p);
  const start = implicitStart(p);
  return start ? Float64Array.of(...world, start.x, start.y) : world;
}

/** `base` at the numbers {@link polygonAxes} reads. */
function fromPolygonAxes(base: PolygonPath, a: ArrayLike<number>): PolygonPath {
  const n = base.coords.length;
  if (!drawsBeforeMove(base.commands)) return withWorldCoords(base, a, null);
  return withWorldCoords(base, Array.prototype.slice.call(a, 0, n), { x: a[n]!, y: a[n + 1]! });
}

/**
 * `PoseDescriptor` for `Path` poses — wires `useResize` to operate
 * on `Path` directly. `getBounds` defers to the same `boundsOfPath` kernel
 * the rest of the kit uses.
 *
 * `remapBounds` mirrors `fitPathToRect` but takes `src` explicitly: the
 * resize hook knows the group's origin AABB and uses it for every leaf,
 * instead of each leaf scaling against its own AABB (which would ignore
 * group context). It expands corners as `fitPathToRect` does, since a resize
 * that scales the axes apart stretches a corner rather than redrawing it.
 */
export const pathPoseDescriptor: PoseDescriptor<Path> = {
  getBounds: (path) => boundsOfPath(path),
  remapBounds: (path, src, dst) => transformPath(
    path,
    rectToRect(src.x, src.y, src.width, src.height, dst.x, dst.y, dst.width, dst.height),
    { expandCorners: true },
  ),
  fromBounds: (b) => ({ kind: 'rect', x: b.x, y: b.y, width: b.width, height: b.height }),
  translate: (path, dx, dy) => translatePath(path, dx, dy),
  lerp: (a, b, t) => {
    if (a.kind === 'rect' && b.kind === 'rect') {
      return {
        kind: 'rect',
        x: lerp(a.x, b.x, t),
        y: lerp(a.y, b.y, t),
        width: lerp(a.width, b.width, t),
        height: lerp(a.height, b.height, t),
      };
    }
    if (a.kind === 'polygon' && b.kind === 'polygon' && samePolygonShape(a, b)) {
      const aw = polygonAxes(a), bw = polygonAxes(b);
      const mid = new Float64Array(aw.length);
      for (let i = 0; i < aw.length; i++) mid[i] = lerp(aw[i], bw[i], t);
      // What does not interpolate is the nearer end's, as `lerpCorners` takes a corner's shape.
      const { corners: _a, ...bare } = fromPolygonAxes(t < 0.5 ? a : b, mid);
      const corners = lerpCorners(a, b, t);
      return corners ? { ...bare, corners } : bare;
    }
    throw new Error('pathPoseDescriptor.lerp: incompatible path shapes');
  },
  // A polygon's axes are its points, so a move needs both ends to have one command stream.
  axes: (like) => {
    if (like.kind === 'rect') {
      return {
        count: 4,
        names: ['x', 'y', 'width', 'height'],
        to: (p) => (p.kind === 'rect' ? [p.x, p.y, p.width, p.height] : []),
        from: (a) => ({ kind: 'rect', x: a[0]!, y: a[1]!, width: a[2]!, height: a[3]! }),
        add: (p, d) => (p.kind !== 'rect' ? p : {
          kind: 'rect', x: p.x + d[0]!, y: p.y + d[1]!, width: p.width + d[2]!, height: p.height + d[3]!,
        }),
        write: (p, out, at) => {
          if (p.kind !== 'rect') return;
          out[at] = p.x;
          out[at + 1] = p.y;
          out[at + 2] = p.width;
          out[at + 3] = p.height;
        },
      };
    }
    const count = like.coords.length + (drawsBeforeMove(like.commands) ? 2 : 0);
    // A pose of another shape has no axes here, as a polygon has none in the rect branch.
    const fits = (p: Path): p is PolygonPath => p.kind === 'polygon' && samePolygonShape(p, like);
    return {
      count,
      to: (p) => (fits(p) ? Array.from(polygonAxes(p)) : []),
      from: (a) => fromPolygonAxes(like, a as ArrayLike<number>),
      add: (p, d) => {
        if (!fits(p)) return p;
        const moved = Float64Array.from(polygonAxes(p));
        for (let i = 0; i < moved.length; i++) moved[i]! += d[i]!;
        return fromPolygonAxes(p, moved);
      },
      write: (p, out, at) => {
        if (!fits(p)) return;
        const world = polygonAxes(p);
        for (let i = 0; i < world.length; i++) out[at + i] = world[i]!;
      },
    };
  },
  // A geom `Path` has no field for a rotation, and `remapBounds` would drop one
  // on every commit, so the rotation affordance hides. A `{kind: 'rect'}` pose
  // that does carry a frame is not a Path to `AUTO_POSE_DESCRIPTOR`, which
  // reads it as a rect pose.
  supportsRotation: () => false,
};
