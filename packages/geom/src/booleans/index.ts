/**
 * `@weasel-js/geom/booleans` — booleans on `Path` values, curve-preserving
 * where an input has curves, and the path splitting built on them. The only geom entry that needs `polygon-clipping`,
 * which geom takes as an optional peer so the root barrel stays `deps: {}`.
 *
 * @packageDocumentation
 */
export {
  pathUnion, pathIntersect, pathSubtract, pathExclude, pathDivide, pathCrop,
  pathDividePieces, pathDividePiecesFrom, pathFacePieces, pathCropPieces, pathCropPiecesFrom,
  pathTrim, pathTrimFrom, pathMerge, type BooleanPiece,
  pathFaceArrangement, type FaceArrangement, type FaceArrangementOptions,
} from './ops';
export { clipPathOutline } from './clipOutline';
export type { FaceNeighbor } from './curveFaces';
export { trianglesToPath } from './trianglesToPath';
export { ringsToPath } from './ringsToPath';
export { pathToMultiPolygon, multiPolygonToPath } from './adapter';
export type { Pair, Ring, Polygon, MultiPolygon, PathToMultiPolygonOptions } from './adapter';
export { splitPathBySegment, splitPathByPolyline, snipPathByPolyline } from './splitBySegment';
export { snipPathsAtCrossings, snipPathsAtCrossingsTracked } from './snipAtCrossings';
export { snipPathByPolylineTracked, type SnippedPiece } from './snipTracked';
