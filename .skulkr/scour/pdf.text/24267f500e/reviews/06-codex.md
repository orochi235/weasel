## A language span can label neighboring fallback content with the wrong language
- where: packages/pdf/src/textOps.ts:184 (writeText)
- scenario: With document language en, export embedded French text followed by Japanese text in a canvas-only face with rasterization enabled. The Japanese image is emitted inside the still-open French marked-content span. The French span should end before the unrelated fallback content.
- evidence: read
- severity: low
- fix: packages/pdf/src/textOps.ts
- size: function
- cause: fallback items bypass language span transitions
- confidence: sure

## Mixed vector and raster text clips glyph overhang and repaints neighboring ink
- where: packages/pdf/src/textOps.ts:192 (writeText)
- scenario: Export adjacent embedded and canvas-only runs with rasterization enabled. An italic canvas glyph extending past its advance is clipped at the slot boundary, and any neighboring embedded glyph ink extending into that slot is rendered again by the image. The raster callback receives the entire text command behind the slot clip, so it cannot isolate the intended glyphs.
- evidence: read
- severity: medium
- fix: packages/pdf/src/groupOps.ts
- size: design
- cause: advance rectangles are used to isolate glyph paint
- confidence: sure

## The catalog can infer a language that visible fallback text does not share
- where: packages/pdf/src/writePdf.ts:144 (writePages)
- scenario: Omit the document language and export an English run in an embeddable face alongside a Japanese run in a CFF-only face with outlines. Both runs appear, but only English enters the language map, so the catalog gets en despite the documented requirement that all runs share a language.
- evidence: read
- severity: low
- fix: packages/pdf/src/textOps.ts
- size: function
- cause: language tracking counts embedded segments only
- confidence: sure

## A screen-sized arrow can leave a gap at the end of a world-width shaft
- where: packages/pdf/src/strokeOps.ts:78 (writeNative)
- scenario: Export a horizontal solid line with a world-unit width, an inset arrowhead sized in pixels, and a group scaled fourfold horizontally and unchanged vertically. The head is placed in screen metric space, while PDF cuts the shaft back by the marker inset converted using mean scale. The shaft stops too early on this axis and can leave a visible gap to the head.
- evidence: read
- severity: medium
- fix: packages/pdf/src/strokeOps.ts
- size: function
- cause: native shaft cutting drops the marker's metric
- confidence: sure

## Outlining a stroke discards the screen geometry of its line-colored heads
- where: packages/pdf/src/strokeOps.ts:127 (writeStroke)
- scenario: Export a gradient line with an arrow sized in pixels under a group that scales one axis fourfold. The line-colored arrow is built by strokeToPath using a scalar marker size and stretches with the group. An equivalent solid line emits its head through metric-aware placement and keeps the requested screen shape.
- evidence: read
- severity: medium
- fix: packages/stroke/src/strokeToPath.ts
- size: function
- cause: the stroke outline path loses resolved marker spaces
- confidence: sure

## Native text stroking leaves a synthetic italic glyph's ribbon unsheared
- where: packages/pdf/src/textSegment.ts:285 (writeSegment)
- scenario: Export synthetic italic text with a centered solid world-unit stroke. The text matrix shears the glyph, then PDF strokes that sheared path at the current graphics-state width. The renderer builds the ribbon around the upright glyph and shears it together with the glyph, so widths and joins on the tilted edges differ.
- evidence: read
- severity: medium
- fix: packages/pdf/src/textSegment.ts
- size: function
- cause: native stroke eligibility ignores synthetic italic shear
- confidence: sure

## A gradient fill makes a native text stroke depend on optional outlines
- where: packages/pdf/src/textSegment.ts:305 (writeSegment)
- scenario: Supply valid embedding bytes but return null from the outline callback. A solid centered stroke around embedded text works with a solid fill. Change the fill to a gradient and the same stroke is omitted with a missing-outline report even though the embedded font can draw that stroke.
- evidence: read
- severity: medium
- fix: packages/pdf/src/textSegment.ts
- size: function
- cause: the clipping branch always switches strokes to outline painting
- confidence: sure

## Synthetic italic fallback shears text-local paint along with the glyph
- where: packages/pdf/src/textOutlines.ts:91 (outlineCommand)
- scenario: Export a synthetic italic glyph with a stroke and a local vertical gradient. The wrapper shears the gradient coordinates together with the upright glyph path. The renderer places the sheared glyph and ribbon into the original text frame before resolving paint in that frame, so the gradient should stay vertical.
- evidence: read
- severity: medium
- fix: packages/pdf/src/textOutlines.ts
- size: function
- cause: the outline wrapper changes the paint frame
- confidence: sure

## Synthetic bold can turn embeddable text invisible when outlines are unavailable
- where: packages/pdf/src/textSegment.ts:294 (writeSegment)
- scenario: Supply a custom font source that can embed the regular face but supplies no outlines, then export synthetic bold text in a translucent solid color. The writer emits invisible text and its outline pass skips every glyph. The same face paints successfully at full opacity. The embedded glyphs could still provide visible ink when the exact bold treatment is unavailable.
- evidence: read
- severity: medium
- fix: packages/pdf/src/textSegment.ts
- size: function
- cause: the bold outline branch replaces visible text before checking outline availability
- confidence: sure

## Missing optional outlines disable the dash-length guard on embedded glyphs
- where: packages/pdf/src/textSegment.ts:232 (dashLength)
- scenario: Embed a face whose outline callback returns null, then draw a large outlined heading with a very dense dash pattern such as [0.001, 0.001]. With zero as the inferred contour length, the writer emits the pattern even when the real contours exceed the renderer's dash cap and should go solid.
- evidence: read
- severity: low
- fix: packages/pdf/src/fonts/embedFont.ts
- size: design
- cause: unavailable contour lengths are treated as zero
- confidence: sure

## Files read

packages/pdf/src/strokeOps.ts
packages/pdf/src/testing/noFonts.ts
packages/pdf/src/textOps.ts
packages/pdf/src/textOutlines.ts
packages/pdf/src/textSegment.ts
packages/pdf/src/writePdf.ts

<!-- done: 10 findings, files read: 6 -->
