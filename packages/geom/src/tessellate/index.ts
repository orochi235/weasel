/**
 * `@weasel-js/geom/tessellate` — paths to triangle meshes and polylines. The
 * fill tessellator needs `earcut`, which geom takes as an optional peer, and
 * importing anything from this entry loads it: install `earcut` to import the
 * polyline functions too.
 *
 * @packageDocumentation
 */
export { tessellate, type TessellateOptions } from './tessellate';
export { MAX_EVENODD_RESOLVE_WORK } from './crossings';
export {
  extractPolylines, IMPLICIT_ANCHOR, anchorSlot, polylineAnchors, type Polyline, type PolylineAnchors, type ExtractOptions,
} from './polyline';
export type { SymmetricMap2 } from '../flatten';
export { cutPolyline, trimPolyline, trimPolylineFrom } from './trim';
export { polylineAtCurve, type PolylinePlace } from './atCurve';
export { anchorParamsBetween } from './anchorParams';
export { withAuthoredAnchors, type Mesh } from './mesh';
