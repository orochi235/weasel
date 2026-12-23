## SVG path parsing resumes after stray punctuation following closepath
- where: packages/geom/src/paths/pathFromD.ts:70 (pathFromD)
- scenario: Import `M0 0 L10 0 Z? L10 10`. The tokenizer marks Z stray with zero arguments, but the closepath branch continues and draws the last line. Parsing should stop after Z and report the error.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: closepath bypasses stray check
- confidence: sure

## Malformed SVG comma lists are accepted as valid drawing commands
- where: packages/geom/src/paths/pathData.ts:59 (isSeparator)
- scenario: Import `M0 0 L10 0,,20 0`. The first line group should survive, with the duplicate comma stopping parsing. Both groups draw because arbitrary runs of commas are skipped. The same scanner policy accepts a comma directly after a command letter.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: commas treated as whitespace
- confidence: sure

## Path map mistakes a small resize for translation on large-origin drawings
- where: packages/geom/src/paths/pathMap.ts:29 (pathMapFor)
- scenario: Compare polygon squares from SVG data at (10000000,10000000) with sides 10 and 15 and the same first corner. The translation candidate is identity and passes with tolerance about 10, despite the 5-unit difference at other corners. A genuine affine scale exists and should be returned.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: tolerance uses absolute coordinates instead of extent
- confidence: sure

## Nearest station can ignore a curve that contains the query
- where: packages/geom/src/paths/pathMeasure.ts:153 (measurePath.nearest)
- scenario: Measure `M0 0 Q5 .5 10 0 M0 .125 L10 .125` at default tolerance and query (5,.25). The quadratic contains the point, but flattens to a chord at y=0. The line in the other subpath wins the chord search and the quadratic is excluded by the same-run refinement guard, so the returned distance is .125 instead of zero.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: chord ranking prunes exact curve candidates
- confidence: sure

## A positive-length curve can vanish from the station search beside a line
- where: packages/geom/src/paths/pathMeasure.ts:253 (pushChords)
- scenario: Measure `M0 0 Q0 .5 0 0 M10 0 L20 0` at default tolerance. The first curve travels .5 units out and back in total but flattens to a zero-length chord, so only the line has a station segment and the fallback never runs. `at(.25)` answers at the second subpath instead of (0,.25) on the quadratic.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: fallback only checks total chord count
- confidence: sure

## A short right-angle vertex is smoothed with keepCorners enabled
- where: packages/geom/src/paths/pathMeasure.ts:317 (isCorner)
- scenario: Measure `M0 0 L4 0 L4 4` with `keepCorners: true` and default tolerance. The 90-degree line-line turn falls under the two-radian threshold, so `breaks` omits it and `at(2, true)` points off the straight edge. This is an authored corner between straight edges.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: flattening heuristic also governs straight-edge joins
- confidence: sure

## Inverse world edits distort rounded corners under a nonuniform frame
- where: packages/geom/src/paths/pathInWorld.ts:84 (worldEditToStorage)
- scenario: Store a world-space 100×100 polygon square with 10-unit round corners under an existing pose whose transform doubles X. The inverse transform retains corner specs and multiplies their radii by the mean scale. The forward frame resolves those circular corners before doubling X, producing elliptical corners instead of the input's circular ones.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: inverse transform leaves corner expansion off
- confidence: sure

## Path maps ignore the implicit start of paths drawn before a moveto
- where: packages/geom/src/paths/pathMap.ts:25 (pathMapFor)
- scenario: Build a polygon command stream consisting of one L to (10,0) with no M, then stretch by 2 along X with `transformPath`. The implicit start stays at (0,0), but the only stored pair moves to (20,0). The reported translation by 10 moves the start to (10,0) and can make `strokedPosePathBounds` reuse the bounds of the shorter stroke.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: affine fit only considers stored coordinate pairs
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

<!-- done: 8 findings, files read: 13 -->
