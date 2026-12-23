## Auto-origin changes the start of a scaled implicit subpath
- where: packages/geom/src/paths/transformPath.ts:100 (transformPolygon)
- scenario: Scale an origin-free polygon beginning with a drawing command and extending from (0, 0) to (100000, 0) by two with no translation. Auto-origin chooses a new base from the stored coordinates, and the implicit first point follows that base. The first point should remain (0, 0).
- evidence: read
- severity: medium
- size: line
- cause: implicit start protected only for nonzero translation
- confidence: sure

## Axis-aligned fast path drops the shear offset of a degenerate rectangle
- where: packages/geom/src/paths/transformPath.ts:33 (transformPath)
- scenario: Apply x'=x+y to a horizontal RectPath at (10, 20) with width 50 and height 0. The shear changes no edge vector, so the fast path runs and returns x=10. Both endpoints should shift right by 20.
- evidence: read
- severity: medium
- size: line
- cause: fast-path origin omits off-diagonal terms
- confidence: sure

## Curvature tug loses its full turn when the pointer returns to the starting point
- where: packages/geom/src/paths/tugPathEnd.ts:100 (lengthToward)
- scenario: Drag a curved end around its curvature circle, with the preceding drag distance near one circumference. At the original endpoint the pointer displacement is zero, so the straight fallback returns zero and the extension disappears. The same point one turn away is reachable and is closer to the previous drag distance.
- evidence: read
- severity: medium
- size: function
- cause: pointer chord length gates arc unwrapping
- confidence: sure

## Tween endpoints drop visible round-cap dots
- where: packages/geom/src/paths/tweenPaths.ts:56 (prepareTween)
- scenario: Tween a path containing a visible round-cap dot made with M5 5 L5 5 to another shape. At t=0 the dot is absent. The reader drops that whole contour unless keepDots is enabled, so the endpoint is missing part of the source stroke.
- evidence: read
- severity: medium
- size: line
- cause: default cubic contour read discards drawn dots
- confidence: sure

## Coincident anchors cause factorial backtracking before an unrelated symmetry mismatch
- where: packages/geom/src/paths/symmetryPairing.ts:159 (pairAnchors)
- scenario: Check reflection across x=0 on a compound path containing 15 coincident move-only subpaths on the axis, followed by a closed triangle on the left and an open two-edge path through its mirrored vertices on the right. Every anchor has a positional candidate. The missing mirrored closing edge rejects every permutation of the 15 unrelated move anchors, so the synchronous symmetry check effectively hangs instead of rejecting the reflection promptly.
- evidence: read
- severity: medium
- size: design
- cause: flat-order search retries disconnected interchangeable anchors
- confidence: sure

## Reversing a closed path drops a stored corner on a coincident closing anchor
- where: packages/geom/src/paths/winding.ts:135 (reversePath)
- scenario: Start a closed contour with a cubic and return to the starting point with an explicit line before Z. Store distinct corner specs on the initial M and the final L, which are separate editable anchors. The reversed final segment is now a cubic and folds onto the initial M. carryCorners keeps only the first spec, so reversing twice cannot recover the closing anchor's spec.
- evidence: read
- severity: low
- size: function
- cause: reversing changes the closing anchor's folding eligibility
- confidence: sure

## Removing a spiro control point can transfer its kind to a nearby surviving point
- where: packages/geom/src/paths/spiroPath.ts:203 (spiroContoursFromControl)
- scenario: A control contour contains a corner at (0, 0) followed by a smooth point at (0.0004, 0) and a third point farther away. Delete the first point. Both nearby points use the same rounded lookup key, so the surviving smooth point becomes a corner even though its coordinates still identify it exactly.
- evidence: read
- severity: low
- size: function
- cause: rounded position key conflates distinct control points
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

<!-- done: 7 findings, files read: 14 -->
