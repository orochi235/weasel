## Corner expansion can give the fill mesh an origin that tessellate discards
- where: packages/geom/src/tessellate/tessellate.ts:31 (tessellate)
- scenario: Translate a rounded 100-unit polygon to x=20000 with transformPath and its documented autoOrigin: false option, then call tessellate. The corner resolver emits through PathBuilder, which picks an origin for those coordinates. Tessellation reads the new relative coordinates but checks only the original path for an origin, so the mesh draws around zero instead of around x=20000.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: mesh origin taken from the path before expansion
- confidence: sure

## Extracted polylines lose the placement of a rebased polygon
- where: packages/geom/src/tessellate/polyline.ts:58 (extractPolylines)
- scenario: Follow the path guide's draw-the-vertices example with a PathBuilder square at x=20000 instead of the ellipse at zero. The builder stores coordinates relative to a chosen origin, and the returned polylines contain only those offsets. Drawing the returned vertices places the square around zero. A RectPath at the same location returns points around x=20000. The output carries no origin, including when corner resolution picks one internally.
- evidence: read
- severity: medium
- fix: packages/geom/docs/guides/paths.md
- size: design
- cause: relative coordinates escape without their origin
- confidence: sure

## Trimming can discard an exactly representable visible window on a long run
- where: packages/geom/src/tessellate/trim.ts:102 (trimPolyline)
- scenario: Use windowPolylines to keep an interior one-unit segment of a 3,000,000-unit straight CAD or map route in a document zoomed onto that segment. For example, set the cut distances to 1,500,000 and 1,500,001. The subtraction is exact, but ROUNDING times the total is about 1.43, so trimPolyline returns null. At a local zoom the one-unit line can cover many pixels.
- evidence: read
- severity: low
- fix:
- size: function
- cause: run-wide float32 error bound used to reject a positive visible length
- confidence: sure

## One contacting contour pair forces winding scans across all unrelated contours
- where: packages/geom/src/tessellate/crossings.ts:47 (nonzeroContours)
- scenario: Import a compound SVG path containing 10,000 small disjoint rectangular cells, with one pair touching after an edit. That pair sends the whole path down resolve. Each of roughly 40,000 boundary pieces then calls windingBeside over all 40,000 edges, around 1.6 billion edge visits for a single synchronous mesh build. The unrelated cells could retain the independent ring path used before the edit.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: one global contact check selects a whole-path quadratic resolver
- confidence: sure

## A rebuilt fill boundary drops one of the two anchor samples at a crossing
- where: packages/geom/src/tessellate/crossings.ts:312 (chainLoops)
- scenario: Tessellate the nonzero bow tie M0 0 L10 10 L0 10 L10 0 Z, giving anchors 0 and 1 red and anchors 2 and 3 blue. At (5,5), the diagonal from anchors 0 to 1 should reach red and the other diagonal should reach blue. The resolver computes both samples, but each lobe keeps only the sample from its outgoing edge at the crossing. Along the incoming diagonal of that lobe, interpolation now approaches the other diagonal's color before reaching the crossing.
- evidence: read
- severity: medium
- fix: packages/geom/src/tessellate/tessellate.ts
- size: design
- cause: one parameter tuple per loop vertex at a change of source edge
- confidence: sure

## Corner expansion changes the anchor index space of public tessellation results
- where: packages/geom/src/tessellate/tessellate.ts:31 (tessellate)
- scenario: Call tessellate directly with a rounded four-anchor polygon, then use Mesh.anchorA and Mesh.anchorB to read its four authored vertex colors as documented on Mesh. The rounded contour introduces additional anchors, and the mesh indexes the expanded contour, so some reads are past the end of the color array. extractPolylines has the same mismatch for per-anchor widths. The renderer and stroker avoid this internally by separately expanding the path and remapping their arrays before calling these entry points.
- evidence: read
- severity: medium
- fix: packages/geom/src/tessellate/polyline.ts, packages/geom/src/tessellate/mesh.ts
- size: design
- cause: public parameterization exposes expanded IDs without their source mapping
- confidence: sure

## Curve lookup interprets unannotated subdivision vertices as segment ends
- where: packages/geom/src/tessellate/atCurve.ts:60 (anchorIndices)
- scenario: Pass a custom flattening of a single quadratic from (0,0) to (10,0) with control (5,10), using the three samples (0,0), (5,5), and (10,0) and the matching LengthRun. Polyline declares anchor arrays optional. polylineAtCurve(pl, 0, 1, run) returns (5,5) and the first chord's length because it silently assumes every sample is an authored endpoint. The named segment ends at (10,0), at the end of the second chord.
- evidence: read
- severity: low
- fix:
- size: design
- cause: curved lookup accepts polylines without the anchor metadata needed to identify its segments
- confidence: sure

## Files read

packages/geom/src/tessellate/anchorParams.ts
packages/geom/src/tessellate/atCurve.ts
packages/geom/src/tessellate/crossings.ts
packages/geom/src/tessellate/evenOdd.ts
packages/geom/src/tessellate/index.ts
packages/geom/src/tessellate/mesh.ts
packages/geom/src/tessellate/nearPairs.ts
packages/geom/src/tessellate/nesting.ts
packages/geom/src/tessellate/polyline.ts
packages/geom/src/tessellate/sweep.ts
packages/geom/src/tessellate/tessellate.ts
packages/geom/src/tessellate/trim.ts

<!-- done: 7 findings, files read: 12 -->
