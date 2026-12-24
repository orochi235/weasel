## Stray punctuation after close lets parsing continue
- where: packages/geom/src/paths/pathFromD.ts:73 (pathFromD)
- scenario: `M0 0 L10 0 Z? M20 20 L30 30` closes the first contour and draws the second without warning. Parsing should warn and stop at the question mark.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: close branch skips the stray flag
- confidence: sure

## Malformed commas are treated as ordinary SVG whitespace
- where: packages/geom/src/paths/pathData.ts:59 (readNumbers), packages/geom/src/paths/pathData.ts:82 (readArcArgs)
- scenario: `M0 0 L10,,10 L20 20` draws both lines. SVG permits only one comma in an argument separator, so the incomplete first line and everything after the second comma should be dropped.
- evidence: read
- severity: low
- fix:
- size: function
- cause: separator scan discards arbitrary comma runs
- confidence: sure

## A distant polygon resize can be classified as an exact move
- where: packages/geom/src/paths/pathMap.ts:30 (pathMapFor)
- scenario: Translate a 20-unit square to x=2,000,000, then resize its width to 21 while keeping its first vertex fixed. The move check accepts the identity because its tolerance grows to roughly 2 units from the world position. A consumer carrying derived geometry via the reported move misses the resize.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: tolerance uses absolute coordinates instead of extent
- confidence: sure

## Rounded corners can pass the affine-map check even when they change shape
- where: packages/geom/src/paths/pathMap.ts:26 (pathMapFor)
- scenario: Double a polygon rectangle's anchor coordinates while reusing its original fixed-radius corner metadata. The helper reports a 2× scale because the raw anchors match and the metadata reference matches. The target still draws the old corner radius, while scaling the source drawing doubles that radius.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: affine fit checks unresolved anchors only
- confidence: likely

## The nearest chord can hide the nearest curve on another subpath
- where: packages/geom/src/paths/pathMeasure.ts:155 (measurePath)
- scenario: Measure `M0 0 Q5 0.4 10 0 M0 0.25 L10 0.25` with flattenTolerance 1 and query (5, 0.2), the quadratic's midpoint. The flattened quadratic chord at y=0 loses to the line at y=0.25. Refinement skips the quadratic because it is on another run, so nearest returns distance 0.05 instead of zero.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: exact search restricted to the chord winner's run
- confidence: sure

## A sharp join on short straight edges is smoothed with keepCorners enabled
- where: packages/geom/src/paths/pathMeasure.ts:317 (isCorner)
- scenario: Measure `M0 0 L4 0 L4 4` with keepCorners and default tolerance. The 90-degree turn fails the 2-radian threshold. The smooth heading bends along both straight edges, and breaks omits the join. This authored right angle should keep each straight edge's heading and report the corner.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: flattening threshold also applied to authored straight joins
- confidence: sure

## Differently subdivided copies of the same curved outline survive merging
- where: packages/geom/src/paths/mergeRegion.ts:46 (mergeRegion)
- scenario: Merge `M0 0 Q10 20 20 0 Z M0 0 Q5 10 10 10 Q15 10 20 0 Z`. Both contours fill the same region. Deduplication checks whole segments with the same ends, and overlap cuts handle straight pieces. The full quadratic and its two equivalent halves can all survive the fill-side test, leaving overlapping boundary pieces in a result intended to trace the edge once.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/crossingsAmong.ts
- size: design
- cause: coincident curved spans are only deduplicated when segmentation matches
- confidence: likely

## The singular-transform branch returns a pose that can violate its declared type
- where: packages/geom/src/paths/pathInWorld.ts:94 (worldEditToStorage)
- scenario: A caller passes a pose typed with a required transform, such as a pose with one axis collapsed during resize. The returned pose is typed as the caller's P, so reading its required transform typechecks, but the singular branch deletes that field. The result type should expose that the transform can be absent.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: generic pose assertion hides field removal
- confidence: sure

## Files read

packages/geom/src/paths/markers.ts
packages/geom/src/paths/mergeRegion.ts
packages/geom/src/paths/mergeRegionSides.ts
packages/geom/src/paths/nearestAnchor.ts
packages/geom/src/paths/pathAt.ts
packages/geom/src/paths/pathAwayFromAnchors.ts
packages/geom/src/paths/pathData.ts
packages/geom/src/paths/pathDistance.ts
packages/geom/src/paths/pathEndExtension.ts
packages/geom/src/paths/pathFromD.ts
packages/geom/src/paths/pathInWorld.ts
packages/geom/src/paths/pathMap.ts
packages/geom/src/paths/pathMeasure.ts
<!-- done: 8 findings, files read: 13 -->
