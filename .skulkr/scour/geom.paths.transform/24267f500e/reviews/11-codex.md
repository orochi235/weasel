## A zero-translation affine can move an implicit path start
- where: packages/geom/src/paths/transformPath.ts:101 (transformPolygon)
- scenario: Build an origin-free path consisting of lines from the implicit start to (20,0) and (20,10), then close it. Scale it so its coordinates exceed the automatic origin threshold. The implicit start must stay at (0,0), but automatic rebasing subtracts the picked origin only from explicit coordinates, and the implicit start moves to the picked origin. The first and closing edges both change.
- evidence: read
- severity: medium
- size: line
- cause: automatic rebasing ignores implicit starts when translation is zero
- confidence: sure

## Coincident anchors make a failed symmetry search revisit interchangeable assignments
- where: packages/geom/src/paths/symmetryPairing.ts:151 (pairAnchors)
- scenario: Check reflection across the y-axis for a compound path with 12 coincident move-only subpaths at (0,0), followed by an open triangle with vertices (1,1), (2,1), (1,2) and three move-only subpaths at the reflected vertices. Every anchor has a candidate. The triangle has no matching segments, but discovering that at the triangle makes the search backtrack through all 12! assignments of the unrelated on-axis anchors before returning null.
- evidence: read
- severity: low
- size: design
- cause: unrestricted backtracking over interchangeable candidates
- confidence: sure

## A drag past a full curvature turn jumps to a short extension
- where: packages/geom/src/paths/tugPathEnd.ts:108 (lengthToward)
- scenario: In curvature mode, move the tug pointer along the circle to just short of a full turn, then just past it. With near close to one turn and the new principal angle slightly positive, the upper bound forces turns to zero and the extension jumps from almost a whole circle to a tiny arc. The continuous length nearest the previous sweep reaches the full-turn stop.
- evidence: read
- severity: medium
- size: line
- cause: wrapping is bounded before clamping the continuous sweep
- confidence: sure

## Extra coincident control points inherit a Spiro kind from an already matched point
- where: packages/geom/src/paths/spiroPath.ts:209 (spiroContoursFromControl)
- scenario: Add another anchor at a right-kind point's position in a Spiro control path, changing the anchor count. The original point consumes its old kind, and the new anchor also gets right from the exhausted bucket, even with fallback set to smooth. The new point can force an additional straight segment although no prior point remains for it to match.
- evidence: read
- severity: low
- size: line
- cause: exhausted position buckets repeat their last kind
- confidence: likely

## Tweening drops visible stroke dots from the endpoint shapes
- where: packages/geom/src/paths/tweenPaths.ts:56 (prepareTween)
- scenario: Tween a path that includes M(5,5) L(5,5) with round stroke caps to another shape. The input draws a dot, as covered by packages/stroke/src/tessellate/stroke.zeroLength.test.ts, but prepareTween uses the conversion's default of dropping zero-length contours, so at(0) omits the dot. This occurs before matching and does not require an empty contour to reach subdivision.
- evidence: read
- severity: medium
- size: line
- cause: contour conversion omits the keepDots option
- confidence: sure

## Files read

packages/geom/src/paths/snipPath.ts
packages/geom/src/paths/spanFit.ts
packages/geom/src/paths/spiro.ts
packages/geom/src/paths/spiroPath.ts
packages/geom/src/paths/splitByClosure.ts
packages/geom/src/paths/splitSubpaths.ts
packages/geom/src/paths/straightOverlaps.ts
packages/geom/src/paths/symmetryPairing.ts
packages/geom/src/paths/transform.ts
packages/geom/src/paths/transformPath.ts
packages/geom/src/paths/tugPathEnd.ts
packages/geom/src/paths/tweenPaths.ts
packages/geom/src/paths/winding.ts
packages/geom/src/paths/zigzagPath.ts

<!-- done: 5 findings, files read: 14 -->
