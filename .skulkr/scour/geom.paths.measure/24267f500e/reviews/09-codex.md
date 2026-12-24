## Moving a small path far from the origin can turn a resize into a translation
- where: packages/geom/src/paths/pathMap.ts:28 (pathMapFor)
- scenario: Map a 10-unit square to a 10.5-unit square whose local origin is at x=1000000. The tolerance becomes about 1 unit, so the function returns an exact translation and callers carrying derived geometry retain the old size. Moving both squares back near zero changes the answer even though the resize is the same.
- evidence: read
- severity: medium
- size: function
- cause: tolerance scales with absolute position instead of path extent
- confidence: sure

## SVG parsing accepts malformed comma separators
- where: packages/geom/src/paths/pathData.ts:61 (readNumbers)
- scenario: Import `M0 0 L10 10,,20 20`. The scanner skips both commas and emits the second line. SVG stops at the unexpected comma after drawing the first line. Arc arguments use the same unconditional separator skipping.
- evidence: read
- severity: low
- size: function
- cause: commas treated as unrestricted whitespace
- confidence: sure

## Invalid characters after a close command fail to stop SVG parsing
- where: packages/geom/src/paths/pathFromD.ts:74 (pathFromD)
- scenario: Import `M0 0 H10 Z? M20 20 H30`. The scanner marks `Z` as stray with zero numeric arguments. The close branch ignores that marker and draws the following contour without warning. Parsing should end after the close and warn about the unexpected character.
- evidence: read
- severity: low
- size: line
- cause: close branch ignores stray token flag
- confidence: sure

## A fully consumed rounded edge is offered whole as a snap target
- where: packages/geom/src/paths/pathAwayFromAnchors.ts:39 (trimTo)
- scenario: On the open chain `M0 0 L10 0 L10 10 L20 10`, give the third anchor a radius of 10 and drag the last anchor. The corner consumes the whole vertical edge. In the surviving run the corner's incoming cut is exactly at the preceding anchor, so the projection returns t=0, trimming is skipped, and the new open run exposes the entire vertical edge to anchor-drag snapping.
- evidence: read
- severity: medium
- size: function
- cause: complete trims treated as no-ops
- confidence: sure

## Region merging can erase a thin curved region altogether
- where: packages/geom/src/paths/mergeRegion.ts:56 (mergeRegion)
- scenario: At default tolerance, merge `M0 0 Q500 0.00015 1000 0 Z`. The elevated controls are 0.0001 off the chord, greater than the 0.00001 snap, so this curve survives straightening. The winding polyline flattens it onto the closing chord at tolerance 0.00015625. Both sides then report winding zero everywhere and the output is empty, although the source encloses a nonzero region that can be inspected under zoom.
- evidence: read
- severity: low
- fix: packages/geom/src/paths/mergeRegionSides.ts
- size: design
- cause: winding approximation collapses distinct boundaries
- confidence: sure

## Nearest-path search can miss the closest curve on another subpath
- where: packages/geom/src/paths/pathMeasure.ts:153 (measurePath)
- scenario: Measure `M0 0 Q5 0.4 10 0 M0 0.3 H10` and query (5, 0.2). With default tolerance the quadratic flattens to y=0, so its chord loses to the line at y=0.3. Refinement excludes the other run and returns a point 0.1 away while the query lies on the quadratic.
- evidence: read
- severity: medium
- size: function
- cause: closest-chord pruning excludes viable curves
- confidence: sure

## A surviving line can hide a positive-length loop from station lookup
- where: packages/geom/src/paths/pathMeasure.ts:108 (measurePath)
- scenario: Measure `M0 0 C0 10 10 10 0 0 L20 0` with flattenTolerance 20. The coincident-end cubic produces a zero-length chord that is discarded. The exact length table still includes the loop, but the fallback sees a surviving line and skips reflattening. Any station inside the loop returns the start of the line instead of a point on the curve.
- evidence: read
- severity: medium
- size: function
- cause: fallback checks the whole path for missing chords
- confidence: sure

## A singular world edit drops a transform the result type still requires
- where: packages/geom/src/paths/pathInWorld.ts:94 (worldEditToStorage)
- scenario: Pass an inferred pose object with a required transform declared as PoseLinear and set to the zero matrix. The singular branch strips the property but casts the new pose to the input type. Reading the first coefficient of result.pose.transform typechecks and throws.
- evidence: read
- severity: low
- size: design
- cause: return type preserves required fields the function removes
- confidence: sure

## Path mapping omits the implicit start of a path
- where: packages/geom/src/paths/pathMap.ts:26 (pathMapFor)
- scenario: Compare paths built with `new PathBuilder().lineTo(10, 0).build()` and `new PathBuilder().lineTo(20, 0).build()`. Both start implicitly at (0, 0). The only stored pair is the endpoint, so the function returns a translation by 10. That translation moves the start as well and makes the stroke-bounds cache reuse a translated 10-unit box for a 20-unit line.
- evidence: read
- severity: medium
- size: function
- cause: affine fitting ignores implicit anchors
- confidence: sure

## Uniform scaling of an editable rounded path returns no affine map
- where: packages/geom/src/paths/pathMap.ts:24 (pathMapFor)
- scenario: Uniformly double a square with a radius-2 corner using transformPath. The result has a radius-4 corner in a new corner array and the drawn outline is exactly doubled. The reference check returns null before fitting the scale.
- evidence: read
- severity: low
- size: function
- cause: corner array identity substitutes for geometric comparison
- confidence: sure

## World edits redraw editable corners under a non-uniform inverse
- where: packages/geom/src/paths/pathInWorld.ts:90 (worldEditToStorage)
- scenario: Store a world-space square with a radius-4 round corner under a pose with transform [2, 0, 0, 1]. The inverse transforms the anchors and replaces the radius with a single mean-scaled radius. Applying pathInWorld again stretches that new corner, producing unequal setbacks in world space where the original had equal setbacks.
- evidence: read
- severity: medium
- size: line
- cause: inverse transform retains corner specs through anisotropic scaling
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
