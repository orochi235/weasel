## Trimmed vertex-colored strokes can take their color from an excluded segment
- where: packages/renderer/src/draw/clippedTrim.ts:107 (markAndCover)
- scenario: Draw a long vertex-colored figure-eight with the early crossing segment red and the late crossing segment blue. Trim away the early segment while retaining the late one. The clipped mark pass marks the crossing from the blue segment, then the unrestricted cover draws the red segment first and consumes the mark. The crossing should show the retained blue segment. The same issue lets the body supply color to a mark contributed by a cut cap.
- evidence: read
- severity: medium
- fix: packages/renderer/src/shaders/trimmedRibbon.ts
- size: design
- cause: coverage mask loses the identity of the contributing segment
- confidence: sure

## A registered paint that discards fragments leaves trim marks in the stencil
- where: packages/renderer/src/draw/clippedTrim.ts:128 (markAndCover)
- scenario: Draw a large trimmed stroke with a registered paint whose fragment shader discards alternating stripes, then draw a stencil-backed even-odd fill over it. The discarded stripes never execute the cover's stencil operation, so their mark bits survive. The next fill inverts those bits and gets holes in the overlap. The stroke should leave bit 0 clear after the cover.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/clippedTrim.ts
- size: line
- cause: successful bind assumes fragment coverage is sufficient for stencil cleanup
- confidence: sure

## A registered paint ending in -gradient receives the ribbon's trim attribute
- where: packages/renderer/src/draw/clippedTrim.ts:125 (markAndCover)
- scenario: Register a custom gradient paint named app-gradient with a program reading the same vertex attribute location as a_trim. On a large center stroke the cover uses the trim-bearing geometry, so the shader reads arc lengths at that slot. On an ordinary path the slot is unbound. The custom kind should receive the position-only geometry used for other registered paints.
- evidence: read
- severity: low
- fix: packages/renderer/src/draw/clippedTrim.ts
- size: line
- cause: suffix test substitutes for the built-in kind list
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
