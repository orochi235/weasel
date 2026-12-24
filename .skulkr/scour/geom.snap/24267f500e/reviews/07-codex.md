## A half-turn changes which rectangle corner starts the rotated path
- where: packages/geom/src/poseRotation.ts:48 (rotatePathAbout)
- scenario: Rotate a rect at (0,0) of size 10×6 by π about its center. Its first corner should map to (10,6), as it does if the same rect is supplied as a four-corner polygon. The rect fast path normalizes the bounds and emits (0,0) first. A caller reading anchors or applying a trim or dash from the path start gets a different result for equivalent input paths.
- evidence: read
- severity: low
- fix: packages/geom/src/paths/transformPath.ts if adding a way to force corner-preserving polygon output
- size: function
- cause: conversion to a normalized rectangle discards corner order
- confidence: sure

## Bounded snap targets pass admission and then lose their endpoint snap
- where: packages/geom/src/snap/resolve.ts:214 (extend)
- scenario: With free XY input, an origin probe, raw delta (12,1), and a target segment from (0,0) to (10,0) within a 4px reach, liveCandidates admits the endpoint (10,0). extend recomputes (12,0) on the infinite line and rejects it for leaving the span. A bounded edge target such as the ones in kernel3d's snap sources should snap to its endpoint when that is the closest feasible move.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: combination projection drops span constraints
- confidence: sure

## The admission step can discard a bounded face that intersects the input
- where: packages/geom/src/snap/resolve.ts:165 (liveCandidates)
- scenario: Constrain motion in 3D to the plane x=y and use a target face in z=0 spanning x=[3,8], y=[0,8], as supported by kernel3d's face snap source. From delta0=(0,0,0), the unbounded intersection projects to the origin, and the face clamp returns (3,0,0), which is off the input plane. Admission drops the candidate even though (3,3,0) meets both and is within a 5-unit reach with an XY screen projection.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: sequential projection cannot solve the bounded intersection
- confidence: sure

## A required line can hide the better point snap that already meets it
- where: packages/geom/src/snap/resolve.ts:280 (search)
- scenario: In free XY motion from delta (0,0), give the first probe at (0,0) an ordinary target point at (2,3), and the second probe at (10,0) a required target line x=12. Both have reach 8px and the point candidate is listed first, so its probe's pool precedes the line's. The point pins both axes and search stops before it can add the redundant required line. It returns (2,0) with codimension one, though (2,3) meets both and pins both axes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: recursion ends before attaching a redundant required candidate
- confidence: sure

## A target pool filled by fallbacks drops the target before tier ranking
- where: packages/geom/src/snap/resolve.ts:185 (pool)
- scenario: Give one probe poolSize 1, a fallback grid point one pixel away and a target anchor three pixels away, both in reach. The fallback takes the only slot and the anchor never reaches the search, even though targets claim axes ahead of fallbacks. The same happens with the default size when 24 closer fallback candidates fill the probe's pool.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: tier-blind pooling before tier-aware search
- confidence: sure

## The documented null-normal waypoint fallback leaves a kink
- where: packages/geom/src/portCurve.ts:22 (portControls)
- scenario: Join an unported leg from (0,0) to (20,0) with one from (20,0) to (20,20), passing null normals as described for an unported waypoint. The chord controls give a horizontal incoming tangent and a vertical outgoing tangent, so the route has a right-angle kink despite the comment promising a smooth waypoint. The diagram router gets smooth joins by computing explicit shared tangents.
- evidence: read
- severity: low
- fix:
- size: line
- cause: documentation attributes shared tangent behavior to chord interpolation
- confidence: sure

## A collapsed snap metric can discard a stroke with eligible nearest points
- where: packages/geom/src/snap/pathSnap.ts:269 (findPathSnaps)
- scenario: Query the stroke M0 0 L20 0 with nearest enabled, origin (0,0), probe (10,1), radius 2, and scale {x:0,y:1}. A zero scale is explicitly supported. The entire stroke is one pixel away under the query metric, and points such as (20,0) are eligible. The scaled segment collapses and returns t=0, which offer rejects as the origin, leaving no hit.
- evidence: read
- severity: low
- fix:
- size: function
- cause: origin exclusion happens after picking a single tied minimizer
- confidence: sure

## Translating a thin closed path can erase one quadrant snap
- where: packages/geom/src/snap/quadrants.ts:64 (quadrantPoints)
- scenario: A rectangle of width 100 and height 0.0005 has four distinct centerline crossings at the origin. Move it to x=1000000 with y unchanged, which a RectPath can represent directly. The deduplication radius grows to about 0.001 world units. The two vertical centerline crossings are only 0.0005 apart, so one disappears even though the path geometry and both crossings are preserved.
- evidence: read
- severity: low
- fix:
- size: function
- cause: absolute position sets a merge radius larger than a geometric feature
- confidence: sure

## Files read

packages/geom/src/portCurve.ts
packages/geom/src/portCurve2.ts
packages/geom/src/poseFrame.ts
packages/geom/src/poseRotation.ts
packages/geom/src/pxExtent.ts
packages/geom/src/resolvedFill.ts
packages/geom/src/scalar.ts
packages/geom/src/screenBand.ts
packages/geom/src/snap/flat.ts
packages/geom/src/snap/pathSnap.ts
packages/geom/src/snap/quadrants.ts
packages/geom/src/snap/resolve.ts
packages/geom/src/snap/screenMetric.ts

<!-- done: 8 findings, files read: 13 -->
