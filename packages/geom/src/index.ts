/** @weasel-js/geom — geometry kernel whose one dependency is `@msb235/blits` (the named easings): scalars, affines, curves,
 *  the `Path` command stream and the math over it, easing curves, and exact
 *  pen-order arc-length queries over 2D or 3D runs of lines and Bézier curves
 *  (`./3d` holds the rest of 3D). Curve representations, tessellation and
 *  booleans live in subpaths.
 *
 * @packageDocumentation
 */
export { clamp, clamp01, cross, dot, sub, len2, sign, approxEq, lerp, trimNumber, minOf, maxOf, invertible, EPS, SINGULAR_RATIO } from './scalar';
export { niceStep, type NiceRounding } from './niceStep';
export { DEG_TO_RAD, RAD_TO_DEG, wrapAngle, wrapPositive, type HalfTurn } from './angle';
export { normalizeZoom, viewRectToScreen, viewScreenToWorld, viewWorldToScreen, ZOOM_FLOOR, type View } from './view';
export { identity, translate, scale, rotate, multiply, invert, transformPoint, rectToRect, extentScale, rotateAboutPoint, uniformScaleOf, isNonUniform, type Affine } from './affine';
export {
  boundsOfCoords, unionBox, boxContainsPoint, boxContainsBox, boxesIntersect, rectToContour,
  rectsEqual, rectsOverlap, rectsCross, rectsIntersect, rectContainsPoint, rectContainsPointHalfOpen, rectBetween, growRect, unionRects,
  type Box, type Rect,
} from './box';
export { alignToGrid, snapToPitch, type AlignedPose, type OutputGrid } from './outputGrid';
export { PATH_COMMANDS, PATH_M, PATH_L, PATH_C, PATH_Q, PATH_Z, PATH_CMD_LENGTHS, pathCommandCoordCount, forEachSegment, type PathCommandName, type PathCommandCode } from './commands';
export {
  cubicEvalAt, quadraticEvalAt, elevateQuadraticToCubic, cubicBounds, cubicAxisExtremaTs,
  splitCubicAt, splitQuadraticAt, splitLineAt,
  type LineCoords, type QuadraticCoords, type CubicCoords,
} from './curve';
export { nearestOnSegment, nearestOnQuadratic, nearestOnCubic, nearestOnPath, type CurveNearest, type PathNearest } from './nearest';
export { lineShape, type TrackShape, type TrackShapeKind, type TrackStation, type TrackNearest, type TrackNearestOptions, type TrackAtOptions, type TrackLift, type TrackLiftSide, type TrackCorner, type TrackContinuation } from './track/shape';
export { arcShape, type ArcTrackSpec, type ArcTrackShape } from './track/arc';
export { ellipseShape, type EllipseTrackSpec, type EllipseTrackShape } from './track/ellipse';
export { pathShape, type PathTrackShape } from './track/path';
export { trackRun, type TrackRun, type TrackPlace, type TrackSide, type TrackRunOptions } from './track/run';
export { trackShapeD } from './track/pathData';
export { bendSide, shiftTrack } from './track/shift';
export { trackSlice } from './track/slice';
export { lineCenterAlong, placeLineAlong, type LaidLine, type PlaceLineAlongOptions } from './track/line';
export {
  placeAlongRun, runLength, runPlaces, runPlaceAt,
  type PlaceAlongRunOptions, type RunAlign, type RunOrder, type RunPast, type RunPlace, type RunSpot,
} from './track/place';
export { PORT_REACH, portControls, portCurvePoints } from './portCurve2';
export {
  DEFAULT_FLATTEN_TOLERANCE, flattenCubic, flattenQuadratic,
  flattenCubicWithArcLen, flattenQuadraticWithArcLen, type SymmetricMap2,
} from './flatten';
export { polygonContainsPoint, ringSignedArea, segmentsCross } from './polyline';
export { flatSubpaths, type FlatSubpaths } from './pathSubpaths';
export { hasCrossingContour } from './contourCrossings';
export { distance, distance2, lerpPoint, pointSegmentDistance, pointSegmentDistance2, segmentT } from './points2';
export {
  anchorAtLength, closingAnchor, lengthAtAnchor, lengthAtSegmentFraction, lengthAtSubpath, lengthTable,
  type LengthRun, type LengthSpan, type LengthTable,
} from './along/lengthTable';
export { pointAtLength } from './along/positions';
export { curveBefore, curveSpan, lengthAtCurve, runSegments, type CurvePosition, type CurveSpan } from './along/curvePosition';
export { pathLengthTable } from './along/pathTable';
export type { Path, PolygonPath, RectPath, PathFillRule, PathOpenFill } from './path';
export { defaultOpenFill, fillsOpenSubpaths, setDefaultOpenFill } from './openFill';
export {
  PathBuilder, rectPath, asPolygonPath, polylineFromPoints, polygonFromPoints,
  ellipsePath, regularPolygonPath, starPath, linePath,
} from './paths/builder';
export { boundsOfPath } from './paths/bounds';
export {
  ORIGIN_THRESHOLD, addOrigin, coordsFrom, joinPaths, originFor, originOf, pathPoint, worldCoords,
} from './paths/pathOrigin';
export { samePolygon } from './paths/samePolygon';
export {
  cornerCuts, cornerFrameAt, cornerFrames, invalidatePathCorners, remapPerAnchor, resolveCorners,
  resolveCornersWithSources, type CornerCut, type CornerFrame, type ResolvedCorners,
} from './paths/corners';
export {
  CORNER_RESTORE_TOLERANCE, cornerTraces, keepCorners, restoreCorners, type CornerTrace,
} from './paths/cornerRestore';
export { offsetCornerTraces } from './paths/cornerOffset';
export {
  compactCorners, cornerAt, cornerSpecAt, cornersByAnchor, hasCorners, lerpCorners, scaleCorners, withCorner,
  withCorners, withoutCorners, type CornerEntry, type CornerSpec,
} from './paths/cornerSpec';
export {
  CORNER_FIT_TOLERANCE, CORNER_KEYWORDS, cornerCenter, cornerKeywordOf, cornerShapeK, cornerShapePieces,
  cornerShapePoint, isCornerShape, nextCornerShape, type CornerKeyword, type CornerPiece, type CornerShape,
  type CornerShapeFrame,
} from './paths/cornerShape';
export { boundsOfPaths } from './paths/boundsOfPaths';
export { translatePath, fitPathToRect } from './paths/transform';
export { drawsBeforeMove, transformPath, type TransformPathOptions } from './paths/transformPath';
export { flatAnchorIndices } from './paths/cornerCarry';
export { composePath, decomposePath } from './paths/compose';
export { splitSubpaths, splitSubpathsTracked } from './paths/splitSubpaths';
export { hasOpenSubpath, splitByClosure } from './paths/splitByClosure';
export { pathSignedArea, reversePath } from './paths/winding';
export { pathFromD, tokenizePathData, type PathDataCommand } from './paths/pathFromD';
export { pathToD } from './paths/pathToD';
export { pointAlongPath, type PathStation, type PointAlongPathOptions } from './paths/pathAt';
export { measurePath, type MeasurePathOptions, type PathBreak, type PathMeasure, type PathNearestStation } from './paths/pathMeasure';
export { segmentLength, segmentTAtLength } from './paths/segmentLength';
export {
  pathToCubicContours, cubicContoursToPath, type CubicContour, type CubicContoursOptions,
  type CubicSegment,
} from './paths/cubicContours';
export { tweenPaths, prepareTween, type TweenPathsOptions, type PathTween } from './paths/tweenPaths';
export { DEFAULT_BEND_TOLERANCE, bendAlongPath, type BendAlongPathOptions } from './paths/bendAlongPath';
export {
  repeatAlongPath, stationsAlongPath, type RepeatAlongPathOptions, type RepeatStation,
} from './paths/repeatAlongPath';
export { roughenPath, type RoughenPathOptions } from './paths/roughenPath';
export { zigzagPath, type ZigzagPathOptions } from './paths/zigzagPath';
export { puckerBloatPath, type PuckerBloatPathOptions } from './paths/puckerBloatPath';
export { pathDistanceToPoint } from './paths/pathDistance';
export { segmentCrossings, type SegmentCrossing } from './intersect/segmentIntersections';
export { pathSegments, type PathSegment } from './intersect/pathSegments';
export { pathCrossings, type PathCrossing, type PathCrossingsOptions, type PathStop } from './intersect/pathCrossings';
export {
  createPathSnapIndex, findPathSnap, findPathSnaps, PATH_SNAP_KINDS,
  type PathSnapHit, type PathSnapIndex, type PathSnapKind, type PathSnapQuery, type PathSnapTarget,
  type StaticPathSnapKind,
} from './snap/pathSnap';
export { snipPathAt, type SnipPathOptions, type SnipResult } from './paths/snipPath';
export { pathAwayFromAnchors, type PathAwayFromAnchors } from './paths/pathAwayFromAnchors';
export {
  reachToMeet, reachPathEnd, tugOpenEnd, openEndRay, openPathEnds, type ReachToMeetOptions, type OpenPathEnd,
} from './paths/reachPath';
export {
  tugPathEnd, lengthToward, openEndAt, pathEndAnchorIndex, pathEndFrame,
  type EaseOptions, type TugMode, type PathEndFrame,
} from './paths/tugPathEnd';
export { easeLength, extensionPieces, type ExtensionPiece } from './paths/pathEndExtension';
export { cubicPointAt, splitCubicPoints, type Point } from './paths/cubicMath';
export { fitCubicThroughDeletion } from './paths/spanFit';
export { schneiderFit, fitCubicWithTangents } from './paths/schneiderFit';
export { simplifyPath, simplifyPathTracked, simplifySpan, simplifySubpath, type SimplifyPathOptions } from './paths/simplifyPath';
export { growRegion, type GrowRegionOptions } from './paths/growRegion';
export { mergeRegion, type MergeRegionOptions } from './paths/mergeRegion';
export { simplifyAnchorsAt } from './paths/simplifyAnchors';
export { resamplePath, resamplePathTracked, type ResamplePathOptions } from './paths/resamplePath';
export { addExtremaAnchors, segmentExtremaTs, type ExtremaAxes } from './paths/extremaAnchors';
export {
  anchorsWhere, cornerAnchors, everyNthAnchor, growAnchorSelection, invertAnchorSelection,
  shrinkAnchorSelection, smoothAnchors,
} from './paths/anchorSelection';
export {
  averageAnchorsAt, nearestOpenEnds, joinAnchorsAt, joinSubpathEnds, subpathEndAt,
  type AverageAxis, type JoinOptions, type SubpathEnd,
} from './paths/joinAnchors';
export {
  SPIRO_KINDS, isSpiroKind, solveSpiro, type SpiroKind, type SpiroPoint, type SpiroSegment,
} from './paths/spiro';
export {
  spiroContoursFromControl, spiroContoursOf, spiroControlPath, spiroToPath,
  type SpiroContour, type SpiroPath, type SpiroToPathOptions,
} from './paths/spiroPath';
export {
  eulerAngleAt, eulerCurvatureAt, eulerCurvatureDerivativesAt, eulerPointAt, fitEulerSegment, placeEulerSegment,
  type EulerFit, type EulerSegment,
} from './paths/eulerSpiral';
export {
  strokeHitTest,
  pathContainsPoint, pathContainsRect, pathIntersectsRect,
  pathContainsPolygon, pathIntersectsPolygon,
  polygonContainsPath, polygonIntersectsPath,
  type PathHitTestOptions, type PolygonContainsPathOptions, type PolygonIntersectsPathOptions, type StrokeHitTestOptions,
} from './pathHitTest';
export { transformCoords } from './affine';
export { fitAffine } from './affineFit';
export { pathMapFor, isPathMove } from './paths/pathMap';
export { circlePath, squarePath, rectMarkerPath, roundRectPath } from './paths/markers';
export {
  countPathAnchors, pathToAnchors, anchorsToPath, isAnchorSmooth, segmentEnds, isStraightSegment,
  nearestSegmentT, isSpelledClosingEdge, type PenAnchor,
} from './paths/anchors';
export { mat3, type GlMat3 } from './glMat3';
export { viewToMat3 } from './viewToMat3';
export { placeRect, clampRectWithin, type Placement, type PlacementSide, type PlacementAlign, type PlaceRectOptions, type PlacedRect } from './place';
export {
  linear,
  easeInQuad, easeOutQuad, easeInOutQuad,
  easeInCubic, easeOutCubic, easeInOutCubic,
  easeInQuart, easeOutQuart, easeInOutQuart,
  easeInQuint, easeOutQuint, easeInOutQuint,
  easeInSine, easeOutSine, easeInOutSine,
  easeInExpo, easeOutExpo, easeInOutExpo,
  easeInCirc, easeOutCirc, easeInOutCirc,
  easeInBack, easeOutBack, easeInOutBack,
  easeInElastic, easeOutElastic, easeInOutElastic,
  easeInBounce, easeOutBounce, easeInOutBounce,
  EASINGS, SPRING_PRESETS,
  type EasingFn, type EasingName, type SpringPreset, type SpringPresetName,
} from './easings';
export {
  resolveEasing, easingBezier, easingDataOf, easingLabel, sampleEasing, EASING_NAMES, type BezierEasing, type EasingData, type EasingSpec,
} from './easingSpec';
export { sampleCatmullRom } from './spline/catmullRom';
export { sampleMonotone } from './spline/monotone';
export { sampleByInterpolation, type InterpolationMode } from './spline/interpolation';
export { meanScale } from './meanScale';
export { pxExtent, pxExtentInFrame, pxReach, scaleDelta, screenAngleOf, standoff, withinPxBox, withinPxRadius, type Scale2 } from './pxExtent';
export { poseRotationOf, rotatePathAbout, type PoseRotation } from './poseRotation';
export {
  boxFrameOf, poseFrameOf, poseFrameInverseOf, poseLinearOf, pathThroughPoseFrame, type FramedRect, type PoseLinear,
} from './poseFrame';
export {
  anchorAt, anchorCount, anchorsInRect, deleteAnchorsAt, editAnchorSet, flatAnchorIndex, insertAnchorOnSegment,
  locateAnchor, moveHandleTo, openSubpathAt, segmentAt, translateAnchorBy,
  type AnchorRect, type AnchorSet, type SegmentHit,
} from './paths/anchorEdits';
export { anchorsUnderBrush } from './paths/anchorBrush';
export {
  anchorSymmetries, anchorSymmetry, bendSegmentSymmetric, moveHandleSymmetric, translateAnchorsSymmetric,
  translateEachSymmetric, type AnchorSymmetry,
} from './paths/anchorSymmetry';
export { bendSegment, type BendGrip } from './paths/bendSegment';
export { kneadPath, kneadPathTracked, type KneadPathOptions } from './paths/kneadPath';
export { handleAlongItsAngle, handleAtItsLength, makeHandlesSymmetric, retractHandles } from './paths/handleEdits';
export {
  measureAnchorPath, drapeFalloff, drapeBand, drapeWeights,
  type AnchorPathMeasure, type AnchorSubpathMeasure, type MeasureAnchorPathOptions, type SegmentMeasure,
  type DrapeFalloff,
} from './paths/drape';
export {
  combTeeth, cubicCurvatureAt, cubicCurvatureSource, cubicDerivativeAt, curvatureComb,
  type CombTooth, type CurvatureCombOptions, type CurvatureSource, type SegmentComb,
} from './paths/curvature';
export {
  poiseFactorToward, equalizeSegmentHandles, poiseLines, scaleSegmentHandles, type PoiseLine,
} from './paths/poiseHandles';
export { fairAnchors } from './paths/fairing';
export { composePointOrigins, editAnchorSetTracked, remapAnchorSelection, remapPointValues, type PointOrigin } from './paths/anchorOrigins';
export { anchorEntriesOf, anchorOriginsOf, remapAnchorValues } from './paths/anchorValues';
export {
  anchorsBefore, conflictingConstraints, conflictingPathConstraints, constrainPathEdit, constraintAnchors, constraintApplies, constraintFits,
  constraintFitsPaths, unsatisfiedPathConstraints,
  mapConstraintAnchors,
  constrainPathsEdit, pathAnchorPoints, remapConstraints, segmentBetween, solveConstraints, solvePathConstraints,
  unsatisfiedConstraints, withAnchorPoints, CONSTRAINT_TOLERANCE,
  type AnchorPair, type ConflictingConstraintsOptions, type ConflictingPathConstraintsOptions, type ConstrainPathEditOptions, type ConstrainedPathEdit,
  type ConstrainedPathsEdit, type ConstraintPoint, type HandleRef, type PathLink, type PathsEditItem,
  type PathConstraint, type PathConstraintKind, type ConstraintProjection, type ConstraintProjections, type SolveConstraintsOptions, type SolveConstraintsResult,
  type SolvePathConstraintsResult, type UnsatisfiedConstraintsOptions, type UnsatisfiedPathConstraintsOptions,
} from './constraints';
export {
  directionMarks, flatIndexesAfterReverse, reverseSubpaths, setSubpathStart, subpathsOfAnchors,
  type DirectionMark,
} from './paths/pathStructure';
export {
  convertSegments, isSegmentStraight, segmentsBetweenAnchors, type SegmentRef, type SegmentType,
} from './paths/segmentType';
export {
  ANCHOR_FIELDS, readAnchorFields, writeAnchorField,
  type AnchorField, type AnchorFieldValues, type NumberEntry,
} from './paths/anchorFields';
export { nearestPathAnchor, reverseAnchors, type PathAnchorHit } from './paths/nearestAnchor';
export { pathInPoseBox, pathInWorld, worldEditToStorage, type PathInWorldPose } from './paths/pathInWorld';
export {
  reviveTypedArrays, tagTypedArray, tagTypedArrays, typedArrayReplacer, typedArrayReplacerWrapping, untagTypedArray,
  isRawWrapper, namedNumber, numberName, TYPED_ARRAY_CONSTRUCTORS, type NumberName, type NumberTypedArray, type RawWrapper,
  type TaggedTypedArray, type TypedArrayTag,
} from './typedArrayJson';
