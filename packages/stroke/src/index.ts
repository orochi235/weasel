/**
 * @weasel-js/stroke — a stroke as geometry: the ribbon mesh a renderer draws,
 * the marker heads that cap it, and the region its ink covers as a path.
 * Paths come from `@weasel-js/geom` and the `Stroke` itself from
 * `@weasel-js/paint`; nothing here knows about a scene graph, a renderer or
 * React.
 *
 * @packageDocumentation
 */

export { widthHasInk, tessellateStroke, ribbonAligns, strokePolylines } from './tessellate/stroke';
export type { StrokeOptions } from './tessellate/stroke';
export { dashShaftLength } from './tessellate/ribbonWindow';
export { dashRunLength, splitForDash, type MeasuredPolyline } from './tessellate/dash';
export type { RibbonPolyline, RibbonStyle } from './tessellate/expandPolyline';
export { populatePolylineWidths, widestStrokeWidth } from './tessellate/vertexWidths';
export { nibWidthScale } from './tessellate/nib';
export type { WidthScale } from './tessellate/vertexWidths';
export { trimInSpace } from './tessellate/insets';
export { resolveTrim } from './trim/resolveTrim';
export { trimSpan } from './trim/trimSpan';
export { trimmedPath, trimmedPathWithSources, trimmedRuns } from './trim/trimmedPath';
export { trimPathEnds } from './trim/trimPathEnds';
export type { TrimmedPath, TrimmedRun, TrimmedRunsOptions } from './trim/trimmedPath';
export { CLIP_CUT, CLIP_OPEN, CLIP_WHOLE, clipRibbon } from './trim/clipRibbon';
export type { ClipRibbon, ClipRibbonOptions, ClipSubpath } from './trim/clipRibbon';
export { clipWindow } from './trim/clipWindow';
export type { ClipRange, ClipWindow } from './trim/clipWindow';
export type { InsetLength, MeasuredLength } from './tessellate/insets';
export { headInset } from './tessellate/insets';
export {
  screenSpaceKey, strokeMetricOf, metricKey, polylineIntoMetric, polylineOutOfMetric, sameMetric,
  worldWidthInMetric, worldWidthInMetricAlongWorld, coordsOutOfMetric, metricKeepsRects, rectIntoMetric,
} from './tessellate/metric';
export type { StrokeMetric, ScreenSpace, StrokeSpaces } from './tessellate/metric';
export { strokeSpacesOf } from './strokeSpaces';

export { markerRegistry, markerGeneration, registerMarker, getMarker, listMarkers, markerFromDrawing, markerOf } from './strokeMarkers';
export type { MarkerCtx, MarkerEntry } from './strokeMarkers';
export type { MarkerPaint } from '@weasel-js/paint';
export { BUILTIN_MARKERS } from './strokeMarkerShapes';
export { markerInset, markerKeyOf, resolveMarkerSize, strokeInsets } from './markerInset';
export { strokeAtScale } from './strokeAtScale';
export { alignedRibbonStroke } from './alignedRibbonStroke';
export { markerSites } from './markerSites';
export type { MarkerSite, MarkerSiteInsets, MarkerSiteRequest } from './markerSites';
export {
  markerHeads, markerPlacementMap, markerPlacements, markerPolylines, markerReadsKey, markerShape, paintedMarkerParts,
} from './markerHeads';
/** @internal */
export { markerFlattening, withResolvedWidth } from './markerHeads';
export { markerReach } from './markerReach';
export { drawnPxAt, PX_WIDTH_TOLERANCE, quantizeStrokeScale } from './quantizeStrokeScale';
export type { MarkerHead, MarkerPlacement, PaintedMarkerParts } from './markerHeads';

export { strokeEdgesAtAnchors } from './anchorEdges';
export type { AnchorNormal } from './anchorEdges';
export { nearestStrokeEdge } from './strokeEdge';
export type { StrokeEdgeHit, StrokeEdgeOptions, StrokeEdgeSegment, StrokeSide } from './strokeEdge';
export { headDrawnApart, headParts, headRing, withoutHeadsApart } from './headParts';
export type { HeadPart, HeadPartsOptions } from './headParts';
export { strokeToPath } from './strokeToPath';
export type { StrokeToPathOptions } from './strokeToPath';
export { offsetPath } from './offsetPath';
export type { OffsetPathOptions } from './offsetPath';
