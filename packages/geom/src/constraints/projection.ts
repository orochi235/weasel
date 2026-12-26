/**
 * The frame a link compares its anchors in. Each anchor a constraint names is
 * read through a map of its own, so one named twice, through two views of its
 * path, sits at two places.
 */

/** An axis-aligned map from an anchor's world to the frame a link was made in. */
export interface ConstraintProjection {
  scale: { x: number; y: number };
  offset: { x: number; y: number };
}

/** A map per anchor one constraint names, in {@link constraintAnchors} order; a missing one leaves its anchor in the world. */
export type ConstraintProjections = readonly (ConstraintProjection | null | undefined)[];

type Map1 = ConstraintProjection | null | undefined;

/** `map`'s scale along x (`k` 0) or y (1). */
export const scaleAlong = (map: Map1, k: number): number => (map ? (k === 0 ? map.scale.x : map.scale.y) : 1);

/**
 * The world displacement along x (`k` 0) or y (1) that moves what `map` reads by `d`. A map that flattens the
 * axis (scale 0) reads no world move there, so none is asked for: the answer is 0, never a division by zero.
 */
export const unprojectDelta = (map: Map1, k: number, d: number): number => {
  const s = scaleAlong(map, k);
  return s === 0 ? 0 : d / s;
};

/** Coordinate `v`, along x (`k` 0) or y (1), as `map` carries it. */
export const project = (map: Map1, k: number, v: number): number =>
  (map ? v * scaleAlong(map, k) + (k === 0 ? map.offset.x : map.offset.y) : v);

/** The point `map` carries `p` to. */
export const projectPoint = (map: Map1, p: { x: number; y: number }): { x: number; y: number } =>
  ({ x: project(map, 0, p.x), y: project(map, 1, p.y) });

/** A name for `map` by what it does: every map that moves nothing, and none at all, is `''`. */
export function projectionKey(map: Map1): string {
  if (!map) return '';
  const { scale: s, offset: o } = map;
  return s.x === 1 && s.y === 1 && o.x === 0 && o.y === 0 ? '' : `${s.x},${s.y},${o.x},${o.y}`;
}
