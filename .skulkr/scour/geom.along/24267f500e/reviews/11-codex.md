## Anchor-paced trim skips a drawn segment after closepath
- where: packages/geom/src/along/lengthTable.ts:251 (anchorBreakpoints)
- scenario: Apply an anchor-paced trim to SVG path `M0 0 L10 0 Z L20 0`. The first run's synthetic closing endpoint and the final line's authored endpoint both receive anchor 2. The final line contributes zero to the anchor range, so progress approaching 1 cuts near pen length 20 and progress at 1 jumps to length 40. A progressive trim should traverse that last line continuously.
- evidence: read
- severity: medium
- fix: packages/geom/src/along/lengthTable.ts
- size: design
- cause: synthetic closing anchor collides with the next endpoint
- confidence: sure

## Tangent queries turn a smooth hairpin into a cusp
- where: packages/geom/src/along/positions.ts:56 (cuspTangent)
- scenario: For `M0 0 Q100 0 0 0.0000001`, query the station from `lengthAtCurve` at parameter 0.5. The quadratic is moving straight up there with a nonzero derivative. Its speed dip is narrow enough to pass the cusp check, which substitutes a nearly horizontal arriving tangent. An object oriented along the path receives a different direction from the curve's derivative.
- evidence: read
- severity: low
- fix: packages/geom/src/along/positions.ts
- size: function
- cause: dip width substitutes for a vanishing derivative
- confidence: sure

## Consecutive closing anchors change anchor-paced trim when the path is flattened
- where: packages/geom/src/along/lengthTable.ts:300 (expandedBreaks)
- scenario: Build a table for `M0 0 L10 0 L0 0 L0 0 Z` directly with `pathLengthTable` and via the supported `lengthTable(extractPolylines(path), 2)` route. The direct table retains authored anchor 2 and records anchor 3 as the closing endpoint, giving three anchor intervals. The flattened run carries both closing anchors in `closeAnchors`, but the table reads only the first, giving two intervals. At anchor fraction 0.5 the same straight-edged path cuts at length 15 in the direct table and length 10 in the flattened one.
- evidence: read
- severity: medium
- fix: packages/geom/src/along/lengthTable.ts
- size: function
- cause: only one of the flattened run's closing anchors is counted
- confidence: sure

## Removing items from a formerly large BVH can keep triggering full historical scans
- where: packages/geom/src/bvh/bvh.ts:124 (BvhImpl.remove)
- scenario: A wide container's reach index starts with tens of thousands of bounded children, then most are removed. Repeatedly add a few temporary children and remove them again. Each time the live size crosses the automatic rebuild threshold, `BvhTree.build` scans every item slot up to the old allocation high-water mark. Editing the now-small container continues to incur work proportional to its historical size on repeat cycles.
- evidence: read
- severity: medium
- fix: packages/geom/src/bvh/bvh.ts, packages/geom/src/bvh/bvhTree.ts
- size: design
- cause: shrink-triggered rebuild leaves item iteration proportional to historical capacity
- confidence: sure

## The 3D matrix type accepts a 2D affine matrix and multiplication returns NaNs
- where: packages/geom/src/3d/mat4.ts:9 (Mat4)
- scenario: In code using both geometry barrels, pass the root barrel's six-element affine identity as the first argument to the 3D barrel's `multiply`, with a 3D identity as the second. The call typechecks, then the multiplication reads past the affine tuple and returns a matrix filled with NaNs. The declared 16-component representation should reject an affine matrix at the call site.
- evidence: read
- severity: low
- fix: packages/geom/src/3d/mat4.ts
- size: design
- cause: matrix type leaves its component count unconstrained
- confidence: sure

## Files read

packages/geom/src/3d/along3.ts
packages/geom/src/3d/index.ts
packages/geom/src/3d/mat4.ts
packages/geom/src/3d/portCurve3.ts
packages/geom/src/3d/ray3.ts
packages/geom/src/3d/vec3.ts
packages/geom/src/affine.ts
packages/geom/src/affineFit.ts
packages/geom/src/along/along.bench.ts
packages/geom/src/along/arcLookup.ts
packages/geom/src/along/bezier.ts
packages/geom/src/along/curvePosition.ts
packages/geom/src/along/lengthTable.ts
packages/geom/src/along/pathTable.ts
packages/geom/src/along/positions.ts
packages/geom/src/angle.ts
packages/geom/src/box.ts
packages/geom/src/bvh/bvh.ts
packages/geom/src/bvh/bvhQuery.ts
<!-- done: 5 findings, files read: 19 -->
