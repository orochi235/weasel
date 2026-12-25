## Rectangular marker entries lose the anchor geometry
- where: packages/stroke/src/markerHeads.ts:57 (markerShape)
- scenario: Register a head whose path returns a rectangle and render it at the end of a connector. The declared Path return type permits rectangles, but markerShape returns a rectangle under the PolygonPath type. Consumers of markerShape that read commands and coords directly receive undefined. The public helper should return polygon geometry for either Path variant.
- evidence: read
- severity: medium
- size: line
- cause: unchecked cast of the registry path
- confidence: sure

## Marker reach assumes every registered path scales linearly with size
- where: packages/stroke/src/markerHeads.ts:201 (measureUnitReach)
- scenario: Register the documented constant-path marker, a rectangle 10 units wide, and use an explicit size of 0.5. The marker still draws the full rectangle, but markerReach halves its unit reach. Culling and picking can omit visible ink.
- evidence: read
- severity: medium
- size: function
- cause: size-independent reach cache for size-dependent geometry
- confidence: sure

## Marker placement mistakes synthetic corner endpoints for authored vertices
- where: packages/stroke/src/markerHeads.ts:166 (markerPolylines)
- scenario: Apply markerMid to an open three-anchor path whose middle anchor has a rounded corner. extractPolylines resolves the corner into a curve with two new anchors, and markerSites emits at both ends of that curve. A single authored interior vertex should contribute one head.
- evidence: read
- severity: medium
- fix: packages/stroke/src/markerHeads.ts, packages/stroke/src/markerSites.ts
- size: design
- cause: corner resolution loses authored anchor identity
- confidence: sure

## Fixed-angle heads with insets can detach at a bend
- where: packages/stroke/src/markerHeads.ts:147 (markerPlacements)
- scenario: Use an end head with inset 10 and fixed orientation 0 on a polyline that goes right and then up for 5 units, with a long preceding horizontal segment. The head is displaced in the direction of the shaft at the cut. For a simpler reproduction, use this same head on a vertical line: the head's back lies 10 units to the left of its anchor while the shaft stops 10 units below it. The visible head and shaft can be separated even though the inset is meant to make them meet.
- evidence: read
- severity: medium
- fix: packages/stroke/src/markerHeads.ts, packages/stroke/src/markerSites.ts
- size: function
- cause: seating translation and head rotation use different directions
- confidence: sure

## Combined marker insets can consume a short connector without either head noticing
- where: packages/stroke/src/markerSites.ts:141 (seated)
- scenario: Put inset-8 start and end heads on a 12-unit connector. The ribbon trims both insets together and disappears. Each marker seats independently as if enough shaft remains at its cut, yielding crossed seating points and overlapping heads. The documented fallback for an inset that consumes the run should be decided from the actual shared ribbon cut.
- evidence: read
- severity: low
- fix: packages/stroke/src/markerSites.ts, packages/stroke/src/markerHeads.ts
- size: function
- cause: independent endpoint trimming
- confidence: likely

## Shrinking a filled path erodes redundant contours inside its fill
- where: packages/stroke/src/offsetPath.ts:35 (offsetPath)
- scenario: Use a nonzero-fill polygon with a clockwise outer square and a smaller clockwise square entirely inside it. The original fills a solid square. Shrinking by one unit subtracts the band around both contours, cutting an internal square-shaped slit where the filled region has no boundary. The result should be a smaller solid square.
- evidence: read
- severity: medium
- size: function
- cause: offset band follows authored contours instead of the fill boundary
- confidence: sure

## Aligned stroke edge picking chooses one side across a self-intersection
- where: packages/stroke/src/strokeEdge.ts:82 (nearestStrokeEdge)
- scenario: Query an inner-aligned bow-tie polygon on either half of one of its crossing segments. The side inside the fill switches at the crossing. The renderer clips to the actual fill, while nearestStrokeEdge picks one side for the entire run from a probe beside a single segment, returning the opposite edge on part of the polygon.
- evidence: read
- severity: medium
- size: design
- cause: fill side assumed constant across a subpath
- confidence: sure

## Edge picking reports an edge inside a dash gap
- where: packages/stroke/src/strokeEdge.ts:126 (drawnRuns)
- scenario: Pick the stroke edge of a 100-unit horizontal line of width 4 with dash [10, 10] at (15, 2). nearestStrokeEdge reports zero gap because it walks the continuous polyline, although the first painted dash stops at x=10 and the next starts at x=20.
- evidence: read
- severity: medium
- size: function
- cause: edge runs omit dash splitting
- confidence: sure

## Closed-side edge picking misclassifies the inside of flattened curves
- where: packages/stroke/src/strokeEdge.ts:178 (inkedSide)
- scenario: Pick an inner-aligned circular path flattened at a tolerance of one unit. The chord midpoint can sit well inside the true curve, so a probe only 0.001 units to either side stays inside. When the interior lies to the left of travel, the right-hand probe also tests inside and the function returns the outer edge as the inner edge.
- evidence: read
- severity: medium
- size: function
- cause: fill probe is smaller than flattening error
- confidence: likely

## A zero-length terminal segment suppresses butt and square cap handling
- where: packages/stroke/src/strokeEdge.ts:101 (nearestStrokeEdge)
- scenario: End a horizontal line with a repeated line-to at the same point, then query just past its butt cap on the centerline. The repeated segment is skipped and the preceding nonzero segment fails the last-segment test. The radial formula can report a negative gap beyond the butt cap, where the point is outside the ink.
- evidence: read
- severity: low
- size: function
- cause: terminal segment detected by index before skipping degenerate segments
- confidence: likely

## Files read

packages/stroke/src/alignedRibbonStroke.ts
packages/stroke/src/index.ts
packages/stroke/src/markerHeads.ts
packages/stroke/src/markerInset.ts
packages/stroke/src/markerSites.ts
packages/stroke/src/offsetPath.ts
packages/stroke/src/pbt.fixture.ts
packages/stroke/src/strokeAtScale.ts
packages/stroke/src/strokeEdge.ts

<!-- done: 10 findings, files read: 9 -->
