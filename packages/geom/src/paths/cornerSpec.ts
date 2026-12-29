/**
 * Per-anchor corner specs: the stored half of corner shapes. A path carries
 * them in `PolygonPath.corners`, indexed by flat anchor index, and every
 * reader of its geometry sees them expanded (`resolveCorners`).
 */
import { decodeContours } from './cornerSegments';
import type { PolygonPath } from '../path';
import { cornerShapeK, type CornerShape } from './cornerShape';
import { lerp } from '../scalar';
import { createPart } from '@weasel-js/registry';

/** The corner at one anchor: its shape, and its setback, how far along each
 *  edge from the anchor the cut starts. A `round` corner between edges at a
 *  right angle is a circle of that radius. */
export interface CornerSpec {
  shape: CornerShape;
  radius: number;
}

/** The corner cut at flat anchor `index`, or null. A zero radius cuts nothing. The first anchor of a closed contour and
 *  the end of a line closing onto it name one corner, and either answers with the spec it is drawn by. */
export function cornerAt(path: PolygonPath, index: number): CornerSpec | null {
  if (!hasCorners(path)) return null;
  const twin = cornerSlots(path).twins.get(index);
  const spec = twin === undefined ? cornerSpecAt(path, index) : storedCorner(path, Math.min(index, twin), Math.max(index, twin));
  return spec && spec.radius > 0 ? spec : null;
}

/** The spec stored at flat anchor `index`, radius zero included: a shape
 *  picked before any radius is dragged out. The slot alone: {@link cornerAt} finds a corner two anchors name. */
export function cornerSpecAt(path: PolygonPath, index: number): CornerSpec | null {
  return path.corners?.[index] ?? null;
}

/** Whether any anchor of `path` carries a corner with a radius. */
export function hasCorners(path: { kind: string; corners?: PolygonPath['corners'] }): boolean {
  const corners = path.corners;
  if (!corners) return false;
  for (const c of corners) if (c && c.radius > 0) return true;
  return false;
}

/** `corners` without trailing empty slots, or undefined when none is left. */
export function compactCorners(
  corners: readonly (CornerSpec | null | undefined)[],
): (CornerSpec | null)[] | undefined {
  let end = corners.length;
  while (end > 0 && !corners[end - 1]) end--;
  if (end === 0) return undefined;
  const out: (CornerSpec | null)[] = new Array(end);
  for (let i = 0; i < end; i++) out[i] = corners[i] ?? null;
  return out;
}

/** `path` without its corner specs: the bare anchors the specs decorate. */
export function withoutCorners(path: PolygonPath): PolygonPath {
  if (path.corners === undefined) return path;
  const { corners: _dropped, ...rest } = path;
  return rest;
}

/** `path` with the corner at flat anchor `index` set to `spec`, or cleared
 *  when `spec` is null. A zero radius keeps the shape and cuts nothing.
 *  Never mutates `path`. An `index` that numbers none of the path's anchors
 *  throws a `RangeError`. Writing either name for a corner shared by the first anchor and the
 *  end of a closing line clears the other name's spec. */
export function withCorner(path: PolygonPath, index: number, spec: CornerSpec | null): PolygonPath {
  return withCorners(path, [{ index, spec }]);
}

/** One corner {@link withCorners} sets: its flat anchor index and spec, or null to clear it. */
export interface CornerEntry {
  index: number;
  spec: CornerSpec | null;
}

/** `path` with every entry of `entries` set as {@link withCorner} sets one,
 *  in order, copying the corner array once. */
export function withCorners(path: PolygonPath, entries: readonly CornerEntry[]): PolygonPath {
  const { count, twins } = cornerSlots(path);
  const next: (CornerSpec | null)[] = path.corners ? [...path.corners] : [];
  for (const { index, spec } of entries) {
    if (!Number.isInteger(index) || index < 0 || index >= count) {
      throw new RangeError(`withCorner: no anchor at index ${index}`);
    }
    while (next.length <= index) next.push(null);
    next[index] = spec ? { shape: spec.shape, radius: Math.max(0, spec.radius) } : null;
    const twin = twins.get(index);
    if (twin !== undefined && twin < next.length) next[twin] = null;
  }
  const corners = compactCorners(next);
  const bare = withoutCorners(path);
  return corners ? { ...bare, corners } : bare;
}

/** How many corner slots `path` has, an explicit closing line's twin
 *  included, and each closed contour's first anchor's twin. */
const cornerSlots = createPart((path: PolygonPath): { count: number; twins: ReadonlyMap<number, number> } => {
  let count = 0;
  const twins = new Map<number, number>();
  for (const c of decodeContours(path)) {
    count += c.anchors.length - Number(c.implicit === true) + Number(c.twin !== undefined);
    if (c.twin !== undefined && !c.implicit) {
      twins.set(c.first, c.twin);
      twins.set(c.twin, c.first);
    }
  }
  return { count, twins };
});

/** `path` with every corner radius multiplied by `factor`, as a uniform
 *  scale of its geometry would carry them. */
export function scaleCorners(path: PolygonPath, factor: number): PolygonPath {
  const scale = Math.abs(factor);
  if (!path.corners || scale === 1) return path;
  return {
    ...path,
    corners: path.corners.map((c) => (c ? { shape: c.shape, radius: c.radius * scale } : null)),
  };
}

/**
 * The corners of a path `t` of the way from `a` to `b`, which share their
 * anchors. A corner whose shape both ends agree on, spelled alike or not, or
 * that one end leaves sharp (no spec, or a radius of zero), grows its radius
 * between them; one whose shape changes takes the nearer end's. In an end where a
 * closing line's end shares the first anchor's corner, that corner is the first
 * anchor's, whichever of the two stores it.
 */
export function lerpCorners(
  a: PolygonPath,
  b: PolygonPath,
  t: number,
): (CornerSpec | null)[] | undefined {
  if (!a.corners && !b.corners) return undefined;
  const cornerOfA = cornersByAnchor(a), cornerOfB = cornersByAnchor(b);
  const n = Math.max(a.corners?.length ?? 0, b.corners?.length ?? 0);
  const out: (CornerSpec | null)[] = new Array(n);
  for (let i = 0; i < n; i++) {
    const ca = cornerOfA(i), cb = cornerOfB(i);
    const cutA = ca && ca.radius > 0 ? ca : null, cutB = cb && cb.radius > 0 ? cb : null;
    if (!cutA && !cutB) out[i] = t < 0.5 ? ca ?? cb : cb ?? ca;
    else if (cutA && cutB && cornerShapeK(cutA.shape) !== cornerShapeK(cutB.shape)) out[i] = t < 0.5 ? cutA : cutB;
    else {
      const shape = cutA && cutB ? (t < 0.5 ? cutA : cutB).shape : (cutA ?? cutB)!.shape;
      const radius = lerp(cutA?.radius ?? 0, cutB?.radius ?? 0, t);
      out[i] = radius > 0 ? { shape, radius } : cutA ? cb : ca;
    }
  }
  return compactCorners(out);
}

/** Reads the spec of each anchor of `path`, giving a corner two anchors name to the first of them and none to the other. */
export function cornersByAnchor(path: PolygonPath): (index: number) => CornerSpec | null {
  if (!path.corners) return () => null;
  const { twins } = cornerSlots(path);
  return (index) => {
    const twin = twins.get(index);
    return twin !== undefined && twin < index ? null : storedCorner(path, index, twin);
  };
}

/** The spec a corner is drawn by: the one stored at its first anchor `index`, a zero radius included, else the one at
 *  `alias`, the end of a line closing onto that anchor. */
export function storedCorner(path: PolygonPath, index: number, alias?: number): CornerSpec | null {
  return cornerSpecAt(path, index) ?? (alias === undefined ? null : cornerSpecAt(path, alias));
}
