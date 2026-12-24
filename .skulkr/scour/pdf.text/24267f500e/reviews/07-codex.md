## Mixed embedded and raster text clips ordinary glyph overhangs
- where: packages/pdf/src/textOps.ts:171 (writeText)
- scenario: Put a canvas-tier italic word with an overhanging final letter beside text from an embeddable face. The raster crop ends at the last advance and cuts off the overhang, while the same word exported alone can use the whole-command raster.
- evidence: read
- severity: medium
- fix: packages/pdf/src/groupOps.ts
- size: design
- cause: advance slots used as raster ink bounds
- confidence: sure

## Raster fallback can repaint an embedded glyph
- where: packages/pdf/src/textOps.ts:194 (writeText)
- scenario: Extend the mixed canvas-tier and embedded text setup in packages/pdf/src/textOps.raster.test.ts with negative letter spacing so an embedded letter overlaps the neighboring raster slot. The rasterizer receives the whole command, so the overlap contains a second copy of the embedded glyph. With translucent ink this darkens the overlap.
- evidence: read
- severity: medium
- fix: packages/pdf/src/groupOps.ts
- size: design
- cause: raster fallback clips the entire command instead of selecting glyphs
- confidence: sure

## A whole-command raster can paint an emoji that the PDF reports as omitted
- where: packages/pdf/src/textOps.ts:197 (writeText)
- scenario: Put a renderer-backed color emoji beside a canvas-tier word with no embedding or outline, with a raster hook capable of drawing both. The emoji produces a glyph skip, then the whole-command fallback draws the emoji along with the word. The same emoji by itself is omitted.
- evidence: read
- severity: low
- fix:
- size: function
- cause: whole-command raster bypasses the glyph decisions
- confidence: sure

## A translucent synthetic-bold face can lose all its visible text
- where: packages/pdf/src/textSegment.ts:294 (writeSegment)
- scenario: Request bold from a normal embeddable face whose PdfFontSource returns null for outlines. An opaque solid fill can draw the synthetic bold through PDF text, but changing the paint opacity to 0.5 switches to invisible text and skips every visible glyph. The embeddable glyphs are still available to paint a fallback.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: synthetic bold fallback assumes outlines exist
- confidence: sure

## Native strokes on synthetic italic glyphs do not lean with the glyph
- where: packages/pdf/src/textSegment.ts:285 (writeSegment)
- scenario: Export faux-italic text with a solid world-width stroke and rounded joins. The glyph is sheared by Tm, but the PDF stroking pen and its round joins remain in user space. The renderer constructs the world-width ribbon upright and then shears its geometry with the glyph.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: native glyph stroke under a sheared text matrix
- confidence: sure

## The synthetic-italic outline wrapper also shears local paint coordinates
- where: packages/pdf/src/textOutlines.ts:90 (outlineCommand)
- scenario: Export a synthetically italic run with a local vertical gradient and a trimmed stroke, forcing outline painting. Each glyph path is painted inside its own shear group, so its local gradient is sheared about that glyph's pen. The renderer shears the outline vertices before resolving the paint in the text command's frame.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the geometry shear changes the paint frame
- confidence: sure

## A screen-sized arrowhead and its shaft use different inset metrics
- where: packages/pdf/src/strokeOps.ts:78 (writeNative)
- scenario: Draw a horizontal world-width line in a group scaled 2x in x, with an end arrowhead sized in px. The head uses the screen metric from resolveStrokeLengths, but the shaft inset uses the marker's scalar resolved size as a world length. The shaft can stop visibly short of the head or extend into it, depending on the line direction. The documented mean-scale approximation for screen stroke widths does not account for this case with a world-width stroke.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: shaft insets ignore resolved marker spaces
- confidence: sure

## An outline lookup error prevents a canvas face from using the raster fallback
- where: packages/pdf/src/textOps.ts:169 (writeText)
- scenario: Use the renderer-backed canvas face from packages/pdf/src/textOps.raster.test.ts with a host PdfFontSource whose embedding returns null and whose outline lookup throws for that face. With a working raster hook, returning null from outline draws the word, while throwing discards the same drawable word. The outline error can be reported while still trying the independent renderer path.
- evidence: read
- severity: low
- fix:
- size: function
- cause: outline lookup failure blocks independent raster fallback
- confidence: sure

## A dashed embedded glyph bypasses the dash cap when its outline is unavailable
- where: packages/pdf/src/textSegment.ts:230 (dashLength)
- scenario: Supply an embeddable face with an outline callback returning null, and draw a large heading with a fine dotted stroke whose repeat count exceeds the cap. With outlines available the writer switches the stroke to solid, but without them it passes zero length to the cap and sends the fine pattern to the PDF viewer.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unknown contour length treated as zero length
- confidence: sure

## The documented shared-language rule ignores runs drawn as outlines
- where: packages/pdf/src/writePdf.ts:144 (writePages)
- scenario: Without an explicit document language, export an English heading in an embeddable face and a French caption in an outline-only face. The catalog declares English because the outline path never registers French. The WritePdfOptions contract says the catalog has no inferred language when the text runs differ.
- evidence: read
- severity: low
- fix: packages/pdf/src/textOps.ts
- size: function
- cause: language collection only observes embedded segments
- confidence: sure

## Files read

packages/pdf/src/strokeOps.ts
packages/pdf/src/testing/noFonts.ts
packages/pdf/src/textOps.ts
packages/pdf/src/textOutlines.ts
packages/pdf/src/textSegment.ts
packages/pdf/src/writePdf.ts

<!-- done: 10 findings, files read: 6 -->
