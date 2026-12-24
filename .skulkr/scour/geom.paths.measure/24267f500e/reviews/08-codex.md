## Invalid punctuation after a close command lets SVG parsing continue
- where: packages/geom/src/paths/pathFromD.ts:74 (pathFromD)
- scenario: `M0 0 L10 0 Z! M20 20 L30 30` produces both contours without warning. The tokenizer marks the close token stray, but lowering checks only its argument count. The drawing should stop after the close and warn.
- evidence: read
- severity: low
- fix:
- size: line
- cause: close branch bypasses stray flag
- confidence: sure

## Repeated and trailing commas bypass SVG error recovery
- where: packages/geom/src/paths/pathData.ts:62 (readNumbers, readArcArgs)
- scenario: `M0 0 L10 0,,20 0 M30 30` draws the second line and processes the next moveto. SVG comma-wsp permits one comma between arguments and no trailing comma before a command. The first complete line should survive, and parsing should stop at the second comma.
- evidence: read
- severity: low
- fix:
- size: function
- cause: commas treated as freely repeatable whitespace
- confidence: sure

## Far-from-origin reshapes can be classified as exact moves
- where: packages/geom/src/paths/pathMap.ts:28 (pathMapFor)
- scenario: Import `M10000000 0 L10000100 0 L10000100 100 Z` with pathFromD and stretch it horizontally by 5 units about its first vertex. The tolerance exceeds 10 units, so the exact identity candidate wins and callers using isPathMove see a move despite the 5-unit reshape of a 100-unit object. Origin-relative storage preserves that change.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: tolerance uses absolute position instead of path size
- confidence: sure

## Measuring a rounded path uses incompatible segment numbering
- where: packages/geom/src/paths/pathMeasure.ts:195 (chordsOf)
- scenario: Measure a square whose four anchors have round corners. The length table is built from straight spans and corner curves, but the chord walk uses the four authored edges and advances its exact-table index once per authored vertex. Stations and headings then represent different edges, and at(length) still evaluates one of the first four resolved segments instead of reaching the closed path's seam.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: chord walk uses unresolved geometry
- confidence: sure

## Closest-station search can miss a curve in another subpath
- where: packages/geom/src/paths/pathMeasure.ts:153 (measurePath.nearest)
- scenario: Measure `M0 0 Q50 10 100 0 M0 6 L100 6` with flattenTolerance 12 and query (50,5). The quadratic passes exactly through the query, but its single flattened chord lies on y=0. The line on y=6 wins, and refinement skips the quadratic because it is in another run. The reported distance is 1 instead of 0.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: exact search restricted to winner's local chord neighbors
- confidence: sure

## A corner that consumes an entire kept edge puts that edge back into the snap path
- where: packages/geom/src/paths/pathAwayFromAnchors.ts:39 (trimTo)
- scenario: Use an open right angle with anchors (0,0), (10,0), (10,10), and a corner at the middle whose trim reaches both adjacent endpoints. Drag the first anchor. The last straight edge has no drawn span because it is entirely inside the corner cut. Its head trim projects to t=1, which returns early and leaves the whole straight edge available for snapping.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: endpoint trim treated as no-op in both directions
- confidence: sure

## Eased extensions silently cap the requested turn at 90 degrees
- where: packages/geom/src/paths/pathEndExtension.ts:90 (easeTurnOf)
- scenario: Request an eased extension with easeTurn set to 2π/3 and enough distance to reach its straight tail. EaseOptions describes that angle as the turn before the tail, but the tail starts after a π/2 turn and the spiral length is shortened as well.
- evidence: read
- severity: low
- fix:
- size: line
- cause: undocumented upper clamp on easeTurn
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

<!-- done: 7 findings, files read: 13 -->
