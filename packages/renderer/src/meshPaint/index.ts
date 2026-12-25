/**
 * The mesh-gradient paint kind's geometry, baking, and draw slots, published
 * as `@weasel-js/renderer/mesh`. `@weasel-js/core/mesh` registers the kind.
 *
 * @packageDocumentation
 */

export {
  MESH_GRADIENT_KIND,
  isMeshGradientPaint,
  meshFromStops,
  meshGradientXml,
  meshStops,
  seedMeshPatch,
  type MeshGradientPaint,
} from './meshPaint';
export {
  evalPatch,
  isTensorPatch,
  isValidPatch,
  patchBounds,
  patchCorner,
  patchPoints,
  cornerWeights,
  type CoonsPatchPoints,
  type MeshPatch,
  type MeshPatchPoints,
  type MeshPoint,
  type TensorPatchPoints,
} from './surface';
export { bakeMesh, meshBounds, MESH_BAKE_SIZE, type BakedMesh, type MeshRect } from './bake';
export { meshBakeSize, MESH_BAKE_MAX, MESH_BAKE_MIN } from './bakeCache';
export {
  meshGuides,
  meshHandlePoints,
  meshHandles,
  moveMeshHandle,
  type MeshGuides,
  type MeshHandle,
  type MeshHandleKind,
  type MeshPointRef,
} from './handles';
