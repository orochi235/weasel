## Replacing a text command's runs before drawing can crash paint refresh
- where: packages/renderer/src/textPaints.ts:68 (refreshTextPaints)
- scenario: Build a two-run command with a measured bounds gradient while its font is loading, then replace the run list with one solid run before drawing. Replacing the original run list is exercised in textCommand.faceLoad.test.ts. After the face lands, the saved paints overwrite the replacement run's fill and the second saved paint writes to an undefined run, throwing. The replacement list should keep its own paints and draw.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: measured paints tracked by command without checking run-list identity
- confidence: sure

## A legal text refill can keep drawing the old GPU text layer
- where: packages/renderer/src/textCommand.ts:101 (textCommandFromRunsInto)
- scenario: Draw a completed text layer containing a solid atlas-backed "A", evict its runs for refill, and refill the same command with "B" from the same loaded atlas. The documented refill exception promises that holders of the command see its new text. The refill reaches bounds and retained-group keys, but TextLayers.layerFor still serves the old instance buffer under the unchanged array and glyph generation. It should upload the B instances.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/textLayer.ts
- size: function
- cause: GPU layer cache omits the text refill generation
- confidence: sure

## Bounds frozen before a deferred glyph bake can clip the glyph after it lands
- where: packages/renderer/src/textBounds.ts:133 (layerBoxOf), packages/renderer/src/textBounds.ts:170 (settledTextBox)
- scenario: Set the synchronous bake budget to zero and bound canvas-font text with a swash glyph whose ink extends more than half an em past its advance. The pending canvas glyph records its left offset and advance but has zero width until bakeQueue fills the atlas rectangle. If the pen is offscreen and the right swash extends onscreen beyond the fallback box and cull slack, the cached box still drops the text after baking. A retained surface can also crop the swash. The deferred bake changes glyphGeneration only, so both cached boxes should account for the final extent.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cached bounds depend on mutable raster extents but track only face and engine changes
- confidence: sure

## Text built before a lazy paint kind lands never applies its bounds conversion
- where: packages/renderer/src/textPaints.ts:18 (paintsResolved), packages/renderer/src/textPaints.ts:63 (refreshTextPaints)
- scenario: Declare a custom gradient through registerPaintDrawKindLoader with the documented toLocalUnits and toBoundsUnits callbacks. Build and hold a text command for a pose at (100, 100) using that kind's bounds paint before it lands. The initial conversion starts the loader and passes the original paint through. Subsequent draws call the loaded kind's bind with the original normalized coordinates because pose commands never save those paints for refresh. Measured run commands also ignore paint-kind changes, and fixed-size run commands skip the refresh record altogether. The same command built after loading maps the gradient to the text box.
- evidence: read
- severity: medium
- fix: packages/renderer/src/textCommand.ts
- size: design
- cause: text paint resolution does not track the paint-kind registry
- confidence: sure

## Nested text measurement can file an outer layout under the inner layout's options
- where: packages/renderer/src/textLayout.ts:35 (laidOutText)
- scenario: A registered shaper measures a separate reference text via laidOutText during its shape callback, a nested engine layout supported by layoutRuns. The outer text wraps at 100 and the reference text has width 500. The outer layout correctly uses its copied 100-unit options while shaping, but cachedLayoutRuns reads the caller options again to file the result. The nested call overwrote the shared options, so a later command sharing the outer runs and asking for width 500 can receive the wrapped 100-unit layout.
- evidence: read
- severity: medium
- fix: packages/text/src/layout/layoutCache.ts
- size: function
- cause: shared command options overwritten before cache insertion
- confidence: sure

## Nested command construction can replace the outer command's inherited style
- where: packages/renderer/src/textCommand.ts:49 (textCommandFromRuns), packages/renderer/src/textCommand.ts:88 (textCommandFromRunsInto)
- scenario: A registered shaper's hasFeature callback builds an ordinary diagnostic text command while answering the small-caps query for a two-run heading. Give the diagnostic a different fill, alignment and font size. The inner command overwrites resolvedStyle while the outer resolveRuns is between choosing its first run's face and reading its paint. The outer heading can inherit the diagnostic's fill, direction and alignment, and its second run can take the diagnostic's size. Each command should use its own style.
- evidence: read
- severity: low
- fix:
- size: function
- cause: shared resolved style remains live across a shaper callback
- confidence: sure

## The last tile can round beyond its own canvas's backing buffer
- where: packages/renderer/src/targetRect.ts:7 (bufferSide), packages/renderer/src/targetRect.ts:36 (deviceRectFor)
- scenario: At DPR 1.25, size a shared canvas for a 100.1 CSS pixel panel followed by a 0.3 CSS pixel strip. The JS sum times DPR is 125.49999999999999 and sizeCanvas allocates 125 pixels. The strip's viewport starts at 125 and rounds its right edge to 126 under the tile tie rule, so its whole viewport falls outside the buffer. The outer tile edge and buffer edge should make the same tie decision.
- evidence: read
- severity: low
- fix:
- size: line
- cause: buffer size and tile edges use different half-pixel rules
- confidence: sure

## Files read

packages/renderer/src/spriteSheet.ts
packages/renderer/src/state/GroupState.ts
packages/renderer/src/state/colorMatrix.ts
packages/renderer/src/state/identityColorMatrix.ts
packages/renderer/src/strokeLengths.ts
packages/renderer/src/targetRect.ts
packages/renderer/src/test-seams.ts
packages/renderer/src/textBounds.ts
packages/renderer/src/textCommand.ts
packages/renderer/src/textLayout.ts
packages/renderer/src/textPaints.ts
packages/renderer/src/textRuns.ts
packages/renderer/src/textures/imageLoadCount.ts
packages/renderer/src/textures/registerTexture.ts
packages/renderer/src/warmPrograms.ts
packages/renderer/src/warnOnce.ts

<!-- done: 7 findings, files read: 16 -->
