/**
 * `@weasel-js/geom/warp/pins` — pin warps, and the maps that take a warp of any
 * kind. A pin warp triangulates the shape's fill, which needs `earcut`, an
 * optional peer of geom.
 *
 * @packageDocumentation
 */
export { applyPathWarp, pathWarpMap } from '../pathWarpMap';
export { pinWarpMap, pinWarpSolve } from '../pinWarp';
export { pinWarpMesh, type PinWarpMesh, type PinWarpMeshOptions } from '../pinWarpMesh';
export {
  ARAP_INJECTIVE_ROUNDS,
  ARAP_ROUNDS,
  createArapSolver,
  type ArapMesh,
  type ArapSolveOptions,
  type ArapSolver,
  type ArapStage,
  type ArapStep,
} from '../arap';
