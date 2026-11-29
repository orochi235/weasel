import { type Affine, type Path, multiply, transformPath, mat3, type GlMat3 } from '@weasel-js/geom';
import { planeMatrix, planeToPlane, type PlaneMap } from 'core/viewport/parallax';

/**
 * Carries a container's clip into the world a descendant is drawn or picked
 * in. A clip is built from the container's pose, so it is in the container's
 * plane; a child on another plane reads it in its own. Null `planeOf` means no
 * layer is a plane, and every clip passes through untouched.
 *
 * Memoized per clip path and pair of planes, so a container with many
 * children on one other plane maps its clip once. The source plane is part
 * of the key: one clip object can come from containers on different planes.
 */
export function clipCarrier(
  planeOf: ((layer: string) => PlaneMap | null) | null,
): (clip: Path, fromLayer: string | undefined, toLayer: string | undefined) => Path {
  if (planeOf === null) return (clip) => clip;
  const mapOf = (layer: string | undefined) => (layer === undefined ? null : planeOf(layer));
  const cache = new WeakMap<Path, Map<PlaneMap | null, Map<PlaneMap | null, Path>>>();
  return (clip, fromLayer, toLayer) => {
    const from = mapOf(fromLayer);
    const to = mapOf(toLayer);
    const m = planeToPlane(from, to);
    if (m === null) return clip;
    let byFrom = cache.get(clip);
    if (byFrom === undefined) cache.set(clip, byFrom = new Map());
    let byTarget = byFrom.get(from);
    if (byTarget === undefined) byFrom.set(from, byTarget = new Map());
    let out = byTarget.get(to);
    if (out === undefined) byTarget.set(to, out = transformPath(clip, planeMatrix(m)));
    return out;
  };
}

/** Carries the transform of a copy a container draws, made in the container's plane, into the plane a
 *  descendant is drawn or picked in: the same move, seen from there. Null `planeOf` passes every copy through. */
export function copyCarrier(
  planeOf: ((layer: string) => PlaneMap | null) | null,
): (copy: Affine, fromLayer: string | undefined, toLayer: string | undefined) => Affine {
  if (planeOf === null) return (copy) => copy;
  const mapOf = (layer: string | undefined) => (layer === undefined ? null : planeOf(layer));
  return (copy, fromLayer, toLayer) => {
    const from = mapOf(fromLayer);
    const to = mapOf(toLayer);
    const there = planeToPlane(from, to);
    if (there === null) return copy;
    return multiply(multiply(planeMatrix(there), copy), planeMatrix(planeToPlane(to, from)!));
  };
}

/** The group transform that draws `from`'s world inside `to`'s, where `null`
 *  is the camera's. Undefined when they are the same world. */
export function planeTransform(from: PlaneMap | null, to: PlaneMap | null): GlMat3 | undefined {
  const m = planeToPlane(from, to);
  return m === null ? undefined : mat3.fromAffine(planeMatrix(m));
}

/** A path in a plane's world, in the camera's. Anything that is not a path
 *  passes through. */
export function pathFromPlane<T>(path: T, m: PlaneMap | null): T {
  const p = path as { kind?: string } | null;
  if (m === null || !p || (p.kind !== 'polygon' && p.kind !== 'rect')) return path;
  const back = planeToPlane(m, null);
  return back === null ? path : transformPath(path as unknown as Path, planeMatrix(back)) as unknown as T;
}
