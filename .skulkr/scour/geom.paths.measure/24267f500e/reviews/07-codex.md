## Stray characters after closepath allow subsequent drawing
- where: packages/geom/src/paths/pathFromD.ts:80 (pathFromD)
- scenario: `M0 0 L10 0 Z? M20 20 L30 20` draws the second contour without warning. The tokenizer sets stray with zero numeric arguments for Z, so lowering should stop after the close and warn.
- evidence: read
- severity: medium
- size: line
- cause: closepath bypasses stray handling
- confidence: sure

## Repeated commas in imported path data are treated as valid separators
- where: packages/geom/src/paths/pathData.ts:59 (isSeparator)
- scenario: `M0 0 L10 0,,20 0 L30 0` draws to x=30 without warning. The second comma is invalid and SVG error recovery should retain the first line to x=10 only. The same separator rule admits a comma immediately after a command letter.
- evidence: read
- severity: low
- size: function
- cause: commas skipped as unrestricted whitespace
- confidence: sure

## An already oriented outline can retain two lobes joined in a single self-touching contour
- where: packages/geom/src/paths/mergeRegion.ts:73 (mergeRegion)
- scenario: `M0 0 H10 V10 H0 V0 H-10 V-10 H0 Z` draws two same-winding squares that meet at (0,0). Every edge survives with its original direction and there are no interior cuts, so the fast path emits one contour that revisits the shared vertex. The ring chaining used on the changed path would split it there, giving each square its own closed stroke join.
- evidence: read
- severity: low
- size: function
- cause: unchanged-edge shortcut bypasses ring extraction
- confidence: sure

## Endpoint corner cuts consuming a full edge leave that edge in the drag snap target
- where: packages/geom/src/paths/pathAwayFromAnchors.ts:39 (trimTo)
- scenario: On a 100-unit square A–B–C–D with a single corner at B with a 100-unit setback, drag A. The held run B–C–D starts at B, although the resolved B corner rejoins its outgoing edge at C. The projection onto B–C is at t=1, so trimming does nothing and drag snapping sees the entire invisible B–C edge.
- evidence: read
- severity: medium
- size: function
- cause: endpoint guard discards a valid full-segment trim
- confidence: sure

## Path measurement can lose a positive-length excursion when another chord survives
- where: packages/geom/src/paths/pathMeasure.ts:276 (pushChords)
- scenario: Measure `M0 0 Q0 .4 0 0 L10 0` with the default flattening tolerance. The quadratic becomes a zero-length chord and is discarded, while its arc length remains in the table and the line survives, preventing reflattening. At distance 0.2, the path should be at the quadratic's turning point (0,0.2), but lookup uses the line and returns its start.
- evidence: read
- severity: medium
- size: function
- cause: discarded chords leave gaps in arc-length coverage
- confidence: sure

## Nearest station misses curves in a different subpath when a chord wins the coarse search
- where: packages/geom/src/paths/pathMeasure.ts:175 (measurePath)
- scenario: Measure `M0 0 Q10 20 20 0 M0 9 L20 9` with flattenTolerance 25 and query (10,10). The quadratic passes through the query, but its flat chord is ten units away. The line wins at distance one and refinement excludes every chord in the quadratic's run. The result is one unit away instead of zero.
- evidence: read
- severity: medium
- size: function
- cause: refinement is restricted to the winning chord's local neighborhood
- confidence: sure

## Affine path-map tolerance grows with distance from the coordinate origin
- where: packages/geom/src/paths/pathMap.ts:28 (pathMapFor)
- scenario: Compare a 10-unit square near (1000000,1000000) with the same square after moving only its third vertex by 0.5 units. The world-coordinate tolerance exceeds one unit, so the unchanged first vertex makes the function return an identity move for a non-affine reshape. At the origin the same edit fails the map test.
- evidence: read
- severity: medium
- size: function
- cause: tolerance uses absolute coordinate magnitude instead of extent
- confidence: sure

## Uniform scaling of a rounded path is rejected as having no affine map
- where: packages/geom/src/paths/pathMap.ts:24 (pathMapFor)
- scenario: Uniformly double a rounded square with transformPath and pass the original and scaled path to pathMapFor. The scaled radius creates a different corner array, so the function returns null even though the same 2× map carries the full drawn outline, including the rounded corners.
- evidence: read
- severity: medium
- size: function
- cause: corner array identity required before checking geometry
- confidence: sure

## Eased path growth silently clips requested turns above 90 degrees
- where: packages/geom/src/paths/pathEndExtension.ts:90 (easeTurnOf)
- scenario: Request an eased extension with easeTurn equal to 2π/3 and enough distance to reach its straight run. The documented angle is 120 degrees, but the straight run begins after 90 degrees and easeLength returns the shorter run for that angle.
- evidence: read
- severity: low
- size: function
- cause: undocumented upper clamp on easeTurn
- confidence: sure

## A singular world edit can return a pose that violates its declared subtype
- where: packages/geom/src/paths/pathInWorld.ts:94 (worldEditToStorage)
- scenario: Pass a typed pose that requires transform, with a singular linear transform, and a drawn path. The result claims the original pose type, so reading the required result.pose.transform is accepted by TypeScript, but the singular branch removed that property. The returned type needs to represent the documented loss of transform and rotation.
- evidence: read
- severity: low
- size: design
- cause: generic cast hides removed and rewritten pose fields
- confidence: sure

## Path maps ignore the start of a path drawn without a moveto
- where: packages/geom/src/paths/pathMap.ts:26 (pathMapFor)
- scenario: Compare two origin-free polygon paths whose commands are three lines with endpoints (10,0), (10,10), (20,10) and (15,0), (15,10), (25,10). Both start implicitly at (0,0), as supported by transformPath's drawsBeforeMove handling. The endpoints force a five-unit translation, but that would also move the start. pathMapFor returns that translation even though no affine map carries the entire path.
- evidence: read
- severity: medium
- size: function
- cause: coordinate fitting omits the implicit initial vertex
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
<!-- done: 11 findings, files read: 13 -->
