## Rounded corners turn empty stroke color arrays into active vertex colors

- where: packages/renderer/src/draw/cornersResolved.ts:31 (withCornersResolved)
- scenario: Draw a rounded polygon with a solid stroke whose vertexColors is an empty array, as when a caller clears its per-anchor colors. Remapping produces a nonempty array of undefined components. drawStrokeRibbon then selects vertex-color drawing and uploads invalid color components. The same empty input on a polygon without corner expansion uses the solid stroke paint.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: empty arrays remapped as present anchor data
- confidence: sure

## Hidden subpaths can supply the colors of a visible trimmed stroke

- where: packages/renderer/src/draw/clippedTrim.ts:112 (markAndCover)
- scenario: Render a large vertex-colored path with intersecting subpaths, with red anchors on the first and blue anchors on the second. Trim the stroke to a portion of the second subpath containing the intersection. drawRanges marks the second subpath, then the vertex-color cover draws the first subpath too. Its red fragments consume the mark at the crossing, where only blue should be visible.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: cover geometry includes triangles discarded by the trim
- confidence: sure

## A registered stroke paint can leave the trim's stencil marks behind

- where: packages/renderer/src/draw/clippedTrim.ts:127 (markAndCover)
- scenario: Draw a large stroke using a registered paint whose fragment shader discards fragments to make a cutout. The mark pass sets bit 0 throughout the stroke, and the cover's discarded fragments leave it set. A subsequent overlapping even-odd path inverts those stale bits and can develop holes. Bit 0 should be cleared before the next command.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: stencil cleanup relies on every cover fragment surviving
- confidence: sure

## Large strokes clip a registered paint's vertex displacement to the original ribbon

- where: packages/renderer/src/draw/clippedTrim.ts:99 (markAndCover)
- scenario: Register a paint with a vertex stage that shifts its geometry 10 CSS pixels perpendicular to a 2-pixel stroke, using the vertex entry point documented in packages/renderer/README.md. An ordinary ribbon draw uses the displaced geometry. A large ribbon goes through drawClippedTrim even with no trim. Its mark pass uses the built-in vertex program at the original position, so the displaced stroke fails the stencil test and disappears.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: coverage and paint use different vertex transforms
- confidence: sure

## Files read

packages/renderer/src/draw/alignedRibbon.ts
packages/renderer/src/draw/batch.ts
packages/renderer/src/draw/batchMatrices.ts
packages/renderer/src/draw/batchRun.ts
packages/renderer/src/draw/clip.ts
packages/renderer/src/draw/clippedTrim.ts
packages/renderer/src/draw/closedBitmap.ts
packages/renderer/src/draw/colorGlyphs.ts
packages/renderer/src/draw/cornersResolved.ts

<!-- done: 4 findings, files read: 9 -->
