## A short interior trim takes its vertex colors from invisible stroke segments
- where: packages/renderer/src/draw/clippedTrim.ts:112 (markAndCover)
- scenario: Give a long self-crossing stroke per-anchor colors, with the first pass through the crossing red and the later pass blue. Trim to a short interior span of the blue pass so clipWindow emits only ends geometry. The ends mark the crossing, but the full untrimmed ribbon is painted first and its earlier red segment consumes the stencil there. The crossing should take its color from the retained blue span. The same ordering error occurs with a shader-clipped body when an excluded segment covers the marked pixels.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: one coverage mask is shared by visible and excluded triangles
- confidence: sure

## A custom stroke paint can leave trim coverage in stencil bit 0
- where: packages/renderer/src/draw/clippedTrim.ts:127 (markAndCover)
- scenario: Use a registered paint whose fragment shader discards part of a large trimmed stroke, then draw an even-odd fill over the discarded region. trimMark sets bit 0 even where the paint later discards. Those fragments never run the cover pass's stencil operation, and the successful bind path returns without clearing them. The next parity mask starts with those bits set and inverts them off inside its fill.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: cleanup assumes every marked sample survives the paint shader
- confidence: sure

## Corner expansion turns empty vertex color arrays into invalid colors
- where: packages/renderer/src/draw/cornersResolved.ts:26 (withCornersResolved)
- scenario: Draw a polygon with rounded corners using a solid stroke with `vertexColors: []`, the default-equivalent stroke data used in packages/pdf/src/coverage.test.ts. The expansion copies absent entries into a nonempty array. pathPaint treats any nonempty array as active colors and interpolates undefined channels into NaNs. The ordinary path keeps the solid stroke when the color array is empty. The same remapping affects a direct draw command's empty fill color array.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: truthiness checks ignore empty color arrays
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

<!-- done: 3 findings, files read: 9 -->
