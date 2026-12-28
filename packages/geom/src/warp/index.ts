/**
 * `@weasel-js/geom/warp` — warping paths: plane warps and cloth warps, as maps
 * and as data a shape can hold, and carrying any map over a path. A pin warp is
 * data here; what makes its map is in `@weasel-js/geom/warp/pins`, which needs
 * `earcut`, an optional peer of geom.
 *
 * @packageDocumentation
 */
export { bilinearQuad, projectiveQuad, squareToQuadHomography, type Quad, type UvMap } from './quad';
export { bicubicMesh, coonsMesh, meshGridFrom, meshGridOver, type MeshGrid } from './mesh';
export { unwarpPoint } from './unwarpPoint';
export { warpPath, type WarpPathOptions } from './warpPath';
export {
  boxWarpMap,
  planeOver,
  clothOver,
  clothUvMap,
  moveWarpControl,
  resizeCloth,
  warpControls,
  type BoxWarp,
  type PlaneMode,
  type PlaneWarp,
  type ClothMapping,
  type ClothWarp,
  type PathWarp,
  type PinWarp,
  type WarpPin,
  type WarpRect,
} from './pathWarp';
