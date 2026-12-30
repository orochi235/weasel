/**
 * The draggable points of a mesh paint, as pure geometry — what an on-canvas
 * editor lists, and what moving one of them does to the paint.
 *
 * Nothing here knows a frame: the handles are in whatever space the mesh's
 * points are, so a caller resolves a `'bounds'` mesh onto its box first
 * (`paintToLocalUnits`) and normalizes the result back (`paintToBoundsUnits`).
 */

import { patchesOf, type MeshGradientPaint } from './meshPaint';
import { isTensorPatch, isValidPatch, patchPoints, type MeshPatch, type MeshPoint } from './surface';

/** What a handle moves: a patch corner, one of the two controls of an edge,
 *  or one of a tensor patch's four interior points. */
export type MeshHandleKind = 'corner' | 'control' | 'interior';

/** One stored point: `patches[patch].points[index]`. */
export interface MeshPointRef {
  patch: number;
  index: number;
}

/**
 * One draggable point.
 *
 * Patches store their points in full rather than sharing edges, so two
 * patches that meet each carry a copy of the corner and controls they meet
 * at. Those copies are one handle, with a `ref` per copy — dragging one of
 * them alone would tear the surface open along the seam.
 */
export interface MeshHandle {
  /** Stable while the handle moves: its first ref, as `"patch:index"`. */
  id: string;
  kind: MeshHandleKind;
  at: MeshPoint;
  refs: readonly MeshPointRef[];
}

/** Corner `k`'s interior neighbor in the tensor net: the trailing four, net points `(1,1)`, `(2,1)`, `(2,2)` and
 *  `(1,2)` with the first index along `u` (PDF's `p11 p12 p22 p21`), sit beside corners 0, 1, 2 and 3 in turn. */
const INTERIOR_OF_CORNER = [12, 13, 14, 15] as const;

function kindOf(index: number): MeshHandleKind {
  if (index >= 12) return 'interior';
  return index % 3 === 0 ? 'corner' : 'control';
}

/** How far apart two points may sit and still be copies of one: a billionth of the mesh's extent, so the
 *  test means the same wherever the mesh sits and at whatever scale. */
function pointsMatch(a: MeshPoint, b: MeshPoint, tolerance: number): boolean {
  return Math.abs(a.x - b.x) <= tolerance && Math.abs(a.y - b.y) <= tolerance;
}

function toleranceOf(patches: readonly MeshPatch[]): number {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const patch of patches) {
    for (const p of patch.points) {
      minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
      minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
    }
  }
  return patches.length > 0 ? 1e-9 * Math.max(maxX - minX, maxY - minY) : 0;
}

/** The rest of the cubic, ordered from the corner beside this control. */
function restOfEdge(points: readonly MeshPoint[], index: number): [MeshPoint, MeshPoint, MeshPoint] {
  const start = index - (index % 3);
  const end = points[(start + 3) % 12];
  return index % 3 === 1 ? [points[start], points[index + 1], end] : [end, points[index - 1], points[start]];
}

type Edge = [MeshPoint, MeshPoint, MeshPoint, MeshPoint];

function controlEdge(points: readonly MeshPoint[], index: number): Edge {
  const [near, farControl, far] = restOfEdge(points, index);
  return [near, points[index], farControl, far];
}

function straightEdge([a, b, c, d]: Edge, tolerance: number): boolean {
  const dx = d.x - a.x, dy = d.y - a.y;
  const length = Math.hypot(dx, dy);
  if (length <= tolerance) return false;
  return [b, c].every(({ x, y }) => {
    const along = ((x - a.x) * dx + (y - a.y) * dy) / length;
    const away = ((x - a.x) * dy - (y - a.y) * dx) / length;
    return along >= -tolerance && along <= length + tolerance && Math.abs(away) <= tolerance;
  });
}

function edgeMatch(a: Edge, b: Edge, tolerance: number): 'controls' | 'straight' | undefined {
  if (!pointsMatch(a[0], b[0], tolerance) || !pointsMatch(a[3], b[3], tolerance)) return undefined;
  if (pointsMatch(a[1], b[1], tolerance) && pointsMatch(a[2], b[2], tolerance)) return 'controls';
  return straightEdge(a, tolerance) && straightEdge(b, tolerance) ? 'straight' : undefined;
}

interface Gathered {
  id: string;
  kind: MeshHandleKind;
  at: MeshPoint;
  refs: MeshPointRef[];
  edge?: Edge;
}

/**
 * Every draggable point of `mesh`, in walk order: each patch's corners and
 * edge controls, then a tensor patch's interior. Coincident corners and matching cubic edges
 * share handles across patches. Interior points belong to their own patch.
 * A patch that cannot be evaluated has no handles.
 */
export function meshHandles(mesh: MeshGradientPaint): MeshHandle[] {
  const valid = patchesOf(mesh).filter(isValidPatch);
  const tol = toleranceOf(valid);
  const same = (a: MeshPoint, b: MeshPoint): boolean => pointsMatch(a, b, tol);
  const handles: Gathered[] = [];
  patchesOf(mesh).forEach((patch, p) => {
    if (!isValidPatch(patch)) return;
    patch.points.forEach((at, index) => {
      const kind = kindOf(index);
      const edge = kind === 'control' ? controlEdge(patch.points, index) : undefined;
      // Two points of one patch are never copies of each other, however close they sit.
      const twin = kind === 'interior' ? undefined : handles.find((h) => h.kind === kind
        && (edge ? h.edge && edgeMatch(h.edge, edge, tol) : same(h.at, at))
        && !h.refs.some((r) => r.patch === p));
      if (twin) twin.refs.push({ patch: p, index });
      else handles.push({ id: `${p}:${index}`, kind, at, refs: [{ patch: p, index }], edge });
    });
  });
  return handles.map(({ id, kind, at, refs }) => ({ id, kind, at, refs }));
}

/** The points a corner carries: the controls of the two edges it joins, and
 *  its interior neighbor when the patch has one. */
function carriedBy(patch: MeshPatch, corner: number): number[] {
  const k = corner / 3;
  const carried = [corner + 1, (corner + 11) % 12];
  if (isTensorPatch(patch)) carried.push(INTERIOR_OF_CORNER[k]);
  return carried;
}

function cornerOf(patches: readonly MeshPatch[], { patch, index }: MeshPointRef) {
  const current = patches[patch];
  if (!current || !isValidPatch(current) || kindOf(index) !== 'corner' || !current.points[index]) return undefined;
  return { points: current.points, carried: carriedBy(current, index) };
}

/**
 * Every stored point moving `handle` writes: its own copies, then the edge controls and interior neighbor each corner
 * copy carries. A patch `mesh` does not have contributes only the handle's own refs.
 */
export function meshHandlePoints(mesh: MeshGradientPaint, handle: MeshHandle): MeshPointRef[] {
  const patches = patchesOf(mesh);
  const carried = carriedRefs(patches, handle);
  const normalized = normalizedControls(patches, handle, carried);
  const refs = [...handle.refs, ...carried, ...normalized.map(({ patch, index }) => ({ patch, index }))];
  return [...new Map(refs.map((r) => [pointKey(r), r])).values()];
}

function carriedRefs(patches: readonly MeshPatch[], handle: MeshHandle): MeshPointRef[] {
  if (handle.kind !== 'corner') return [];
  return handle.refs.flatMap((ref) => cornerOf(patches, ref)?.carried.map((index) => ({ patch: ref.patch, index })) ?? []);
}

const pointKey = ({ patch, index }: MeshPointRef): string => `${patch}:${index}`;

function normalizedControls(
  patches: readonly MeshPatch[], handle: MeshHandle, carried: readonly MeshPointRef[], tolerance?: number,
): (MeshPointRef & { at: MeshPoint })[] {
  const refs = handle.kind === 'control' ? handle.refs : carried.filter(({ index }) => index < 12);
  if (refs.length < 2) return [];
  const tol = tolerance ?? toleranceOf(patches.filter(isValidPatch));
  const canonical: (MeshPointRef & { edge: Edge })[] = [];
  const normalized: (MeshPointRef & { at: MeshPoint })[] = [];
  for (const ref of refs) {
    const patch = patches[ref.patch];
    if (!isValidPatch(patch) || kindOf(ref.index) !== 'control' || !patch.points[ref.index]) continue;
    const edge = controlEdge(patch.points, ref.index);
    let match: ReturnType<typeof edgeMatch>;
    const first = canonical.find((candidate) => candidate.patch !== ref.patch && (match = edgeMatch(candidate.edge, edge, tol)));
    if (!first) canonical.push({ ...ref, edge });
    else if (match === 'straight') {
      const far = ref.index + (ref.index % 3 === 1 ? 1 : -1);
      if (handle.kind === 'corner') normalized.push({ ...ref, at: first.edge[1] });
      if (!pointsMatch(first.edge[2], edge[2], tol)) normalized.push({ patch: ref.patch, index: far, at: first.edge[2] });
    }
  }
  return normalized;
}

/**
 * `mesh` with `handle` moved to `to`. A corner carries its edge controls
 * and interior neighbor along by the same offset, the way a path editor's
 * anchor carries its handles; a control or interior point moves alone.
 * Returns a new paint; `mesh` is not modified.
 */
export function moveMeshHandle(
  mesh: MeshGradientPaint, handle: MeshHandle, to: MeshPoint,
): MeshGradientPaint {
  const patches = patchesOf(mesh);
  const tolerance = handle.kind === 'corner' ? toleranceOf(patches.filter(isValidPatch)) : undefined;
  const normalized = normalizedControls(patches, handle, carriedRefs(patches, handle), tolerance);
  const aligned = normalized.length ? new Map(normalized.map((ref) => [pointKey(ref), ref.at])) : undefined;
  const placed = new Map<string, MeshPoint>();
  for (const { patch, index } of handle.refs) {
    placed.set(`${patch}:${index}`, to);
  }
  if (tolerance !== undefined) {
    let first: MeshPoint | undefined;
    for (const { patch, index } of handle.refs) {
      // Measured from the corner as `mesh` has it, not `handle.at`: a handle kept across moves is where it was found.
      const corner = cornerOf(patches, { patch, index });
      if (!corner) continue;
      const { points, carried } = corner;
      const current = points[index];
      first ??= current;
      const fromCorner = pointsMatch(first, current, tolerance) ? first : current;
      const dx = to.x - fromCorner.x;
      const dy = to.y - fromCorner.y;
      for (const i of carried) {
        const key = `${patch}:${i}`;
        if (placed.has(key)) continue;
        const from = aligned?.get(key) ?? points[i];
        placed.set(key, { x: from.x + dx, y: from.y + dy });
      }
    }
  }
  if (aligned) for (const [key, at] of aligned) if (!placed.has(key)) placed.set(key, at);
  return {
    ...mesh,
    patches: patches.map((patch, p) => (isValidPatch(patch) ? {
      ...patch,
      points: patchPoints(patch.points.map((point, i) => placed.get(`${p}:${i}`) ?? point)),
    } : patch)),
  };
}

/** The lines an editor draws under the handles, as control polygons. */
export interface MeshGuides {
  /** Every patch edge as its four cubic control points, from the corner it
   *  leaves to the corner it reaches. */
  edges: [MeshPoint, MeshPoint, MeshPoint, MeshPoint][];
  /** Corner to each point it carries — an edge control or interior point. */
  arms: [MeshPoint, MeshPoint][];
}

/** The guides for `mesh`'s valid patches. Shared edges appear once per patch. */
export function meshGuides(mesh: MeshGradientPaint): MeshGuides {
  const edges: MeshGuides['edges'] = [];
  const arms: MeshGuides['arms'] = [];
  for (const patch of patchesOf(mesh)) {
    if (!isValidPatch(patch)) continue;
    const p = patch.points;
    for (let k = 0; k < 4; k++) {
      const corner = k * 3;
      edges.push([p[corner], p[corner + 1], p[corner + 2], p[(corner + 3) % 12]]);
      for (const carried of carriedBy(patch, corner)) arms.push([p[corner], p[carried]]);
    }
  }
  return { edges, arms };
}
