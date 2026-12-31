/**
 * What core adds to `@weasel-js/geom`'s paths: the layers that draw and edit
 * them, and the descriptors that let a path be a node's pose. Exported through
 * the top-level barrel; this file exists so internal callers can import the
 * whole module under one path.
 *
 * @packageDocumentation
 */

export { pathSnapGlyph, PATH_SNAP_LABELS } from './pathSnap/glyphs';
export { createPathLayer, pathLayerIndexKey, type CreatePathLayerOptions } from './pathLayer';
export { pathPoseDescriptor } from 'core/geometry/pathPoseDescriptor';
export { pathOriginProjection } from './originProjection';
export {
  createPathEditingOverlayLayer,
  type CreatePathEditingOverlayLayerOptions,
  type PathEditingOverlayStyle,
} from './pathEditingOverlayLayer';
export {
  GEOMETRY_BOUND_DATA,
  withoutGeometryBoundData,
  type FinishedPathEdit,
  type PathEditDrag,
  type PathEditDragStart,
  type PathEditExtension,
  type PathEditFinishCtx,
  type PathTransformFinishCtx,
  type PathEditHandleMove,
  type PathEditMark,
  type PathEditMarksCtx,
  type PathEditOther,
  type PathEditOtherRemoval,
  type PathEditOtherUpdate,
  type PathEditPart,
  type PathEditCommit,
  type PathEditStore,
  type PathEditTarget,
  pathEditTarget,
} from './pathEditExtension';
export type { AnchorMarkerShape, PathForm, PathInsertion, PathRepresentation } from './pathRepresentation';
