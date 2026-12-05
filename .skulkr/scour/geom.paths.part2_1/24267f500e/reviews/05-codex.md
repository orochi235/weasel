## Region merging hangs when the weld grid index exceeds the safe integer range
- where: packages/geom/src/paths/mergeRegion.ts:221 (welder)
- scenario: Merge a rectangle starting at x = 1e9 with tolerance 1e-6. The weld cell is around 1e18, where adding 1 leaves the index unchanged, so the neighbor loop never finishes. A finite translated rectangle should still return its outline.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/mergeRegion.ts
- size: function
- cause: unbounded increment on an unsafe grid index
- confidence: sure

## SVG path parsing silently draws through invalid punctuation
- where: packages/geom/src/paths/pathData.ts:61 (readNumbers)
- scenario: Import `M0 0 L10/20 L30 40`. The number scan skips the slash, draws both lines, and issues no warning. The malformed L should stop the path before either line.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/pathData.ts, packages/geom/src/paths/pathFromD.ts
- size: function
- cause: unanchored number scan discards syntax errors
- confidence: sure

## An overflowing coordinate shifts the rest of its SVG command into different slots
- where: packages/geom/src/paths/pathData.ts:63 (readNumbers)
- scenario: Import `M0 0 L10 10 1e400 20 30 40`. The second L pair is unrepresentable, but dropping the single value lets the parser draw a spurious line to (20,30) before warning about the remaining 40. The only valid line ends at (10,10).
- evidence: read
- severity: low
- fix: packages/geom/src/paths/pathData.ts
- size: function
- cause: drops an individual coordinate before grouping
- confidence: sure

## Large SVG arcs collapse to a straight chord when the start and end angles are very close
- where: packages/geom/src/paths/pathFromD.ts:273 (arcToCubics)
- scenario: Import `M0 0 A1000000000 1000000000 0 1 1 10 0`. The dot product of the normalized endpoint vectors rounds to 1, so acos returns zero. The sweep correction skips zero and the cubic's handles coincide with its endpoints. The large-arc flag calls for almost a full circle.
- evidence: read
- severity: low
- fix: packages/geom/src/paths/pathFromD.ts
- size: function
- cause: acos loses the small signed angle used to select the sweep
- confidence: sure

## A coarse heading tolerance can erase the exact length of a loop
- where: packages/geom/src/paths/pathMeasure.ts:112 (measurePath)
- scenario: Measure `M0 0 C10 10 -10 10 0 0` with `flattenTolerance: 100`. The heading polyline keeps only the coincident endpoints, pushChords skips their zero-length chord, and measurePath reports length zero and always returns (0,0). The arc table still has the full cubic and should determine length and position independently of heading tolerance.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/pathMeasure.ts
- size: design
- cause: exact stations depend on nonzero flattened chords
- confidence: sure

## A skew or stretch reshapes rounded corners differently from painting
- where: packages/geom/src/paths/pathInWorld.ts:67 (pathInWorld)
- scenario: Bake a square polygon with a radius-10 corner and a pose transform of [2,0,0,1]. A corner resolved in the pose box is stretched to twice its horizontal reach and keeps its vertical reach. The returned path still has a scalar corner radius, scaled by sqrt(2), and resolves to a different outline when drawn or queried.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/pathInWorld.ts
- size: line
- cause: applies affine to unresolved corner metadata
- confidence: sure

## A singular pose transform is reapplied to an edit stored in world coordinates
- where: packages/geom/src/paths/pathInWorld.ts:89 (worldEditToStorage)
- scenario: Store an edited 10×10 world rectangle under a pose with transform [1,0,0,0]. The inverse is unavailable, so the fallback stores the edited square as drawn but returns the same collapsing transform. Reading it via pathInWorld produces a horizontal line instead of the edited square.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/pathInWorld.ts
- size: function
- cause: fallback stores baked geometry while retaining a singular frame
- confidence: sure

## Region merging joins corner-touching outlines into a self-touching contour
- where: packages/geom/src/paths/mergeRegion.ts:366 (chain)
- scenario: Merge `M0 0 H10 V10 H0 Z M0 0 V-5 H-5 V0 Z`. The squares touch at the initial moveto. The smaller square's winding is reversed by the merge, so the chaining branch runs. When the first square returns to (0,0), it follows the second square's unused edge and emits a single contour that revisits the corner midway. The two closed boundaries should stay separate to preserve their stroke joins.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/mergeRegion.ts
- size: function
- cause: traversal continues past the ring's starting point
- confidence: sure

## Drag snapping exposes an invisible extension of a rounded segment
- where: packages/geom/src/paths/pathAwayFromAnchors.ts:63 (pathAwayFromAnchors)
- scenario: Start dragging anchor 2 of `M0 0 H20 V20` with radius 5 on anchor 1. The retained horizontal run ends at (20,0) and loses its rounding because anchor 1 is now an endpoint. Snap receives the segment all the way to (20,0), even though the drawn straight segment ends at (15,0). The stationary target should exclude the extension that was never drawn.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/pathAwayFromAnchors.ts
- size: design
- cause: removes adjoining spans before resolving corner cuts
- confidence: sure

## A nearly circular rounded marker can still contain zero-length edges
- where: packages/geom/src/paths/markers.ts:80 (roundRectPath)
- scenario: Build `roundRectPath(0, 0, 20.0000001, 20, 10)`. The top and bottom runs are positive in doubles, but adjacent corner samples at x = 10 and x = 10.0000001 both store as x = 10 in Float32. The output contains duplicate consecutive vertices, with the same stroke-join problem as a circle with a zero-length side.
- evidence: read
- severity: low
- fix: packages/geom/src/paths/markers.ts
- size: function
- cause: tests side length before coordinate quantization
- confidence: sure

## Eased reach can end away from the boundary it found
- where: packages/geom/src/paths/pathEndExtension.ts:153 (easedPieces)
- scenario: Use `reachToMeet` in eased mode against a wall that intersects the interior of a fitted cubic during the spiral. The search intersects the cubic fit over the longer reach and converts the hit to a distance. The commit fits a different cubic to a shorter spiral whose endpoint is the analytic spiral point. That point generally differs from the cubic hit, so the new endpoint can miss the wall.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/pathEndExtension.ts, packages/geom/src/paths/reachPath.ts
- size: design
- cause: searches an approximation and rebuilds a different prefix
- confidence: likely

## A tiny positive SVG arc radius can drop a drawable semicircle
- where: packages/geom/src/paths/pathFromD.ts:246 (arcToCubics)
- scenario: Import `M0 0 A1e-320 1e-320 0 0 1 10 0 l5 0`. Both radii should grow to 5 to span the chord. Dividing by the tiny radius first yields infinite reach, then NaN normalized coordinates, so no cubic is emitted. The following line is calculated from the missing arc's endpoint and instead runs from the old builder position to (15,0).
- evidence: read
- severity: low
- fix: packages/geom/src/paths/pathFromD.ts
- size: function
- cause: chord normalization overflows before radius correction
- confidence: sure

## Region merging never cuts a crossing within one cubic
- where: packages/geom/src/paths/mergeRegion.ts:57 (mergeRegion)
- scenario: Merge `M0 0 C13 16 0 16 9 0 Z`. The cubic meets itself at (5.625,9), at t = 0.25 and 0.75. The only other segment is the closing chord, which touches only the cubic's ends. No interior cuts reach the merge, so it can only keep, reverse, or discard the whole crossing cubic. The filled-region outline requires splitting it at both parameters.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/mergeRegion.ts, packages/geom/src/paths/crossingsAmong.ts
- size: design
- cause: crossing collection only compares distinct segments
- confidence: sure

## Region merging misses intersections between curve samples near an extremum
- where: packages/geom/src/paths/mergeRegion.ts:57 (mergeRegion)
- scenario: Merge `M0 0 Q50 100 100 10 Z M50 52.6 H56 V54 H50 Z`. The quadratic reaches y ≈ 52.632 and crosses the rectangle's lower edge twice. Its highest 1/16-spaced sample is y = 52.5, so the crossing pass rejects the pair by its sampled bounds. The merge never cuts the two intersections that the union outline needs.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/mergeRegion.ts, packages/geom/src/paths/crossingsAmong.ts
- size: design
- cause: crossing broad phase uses nonconservative sampled bounds
- confidence: sure

## Files read
packages/geom/src/paths/markers.ts
packages/geom/src/paths/mergeRegion.ts
packages/geom/src/paths/nearestAnchor.ts
packages/geom/src/paths/pathAt.ts
packages/geom/src/paths/pathAwayFromAnchors.ts
packages/geom/src/paths/pathData.ts
packages/geom/src/paths/pathDistance.ts
packages/geom/src/paths/pathEndExtension.ts
packages/geom/src/paths/pathFromD.ts
packages/geom/src/paths/pathInWorld.ts
packages/geom/src/paths/pathMeasure.ts
<!-- done: 14 findings, files read: 11 -->
