## A native square-capped point stroke disappears
- where: packages/pdf/src/strokeOps.ts:121 (writeStroke)
- scenario: Stroke `M5 5L5 5` with a solid paint, width 4 and square cap. The renderer draws the square from (3,3) to (7,7), as exercised by stroke.zeroLength.test.ts. PDF's native stroker omits a degenerate subpath with a projecting square cap, so the PDF draws nothing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: native stroke eligibility ignores degenerate subpaths
- confidence: sure

## Dash rounding can turn a visible ribbon into an all-gap pattern
- where: packages/pdf/src/strokeOps.ts:40 (strokeStyleOps)
- scenario: A 4-point line at page scale with butt caps and dash [0.00004, 0.00006] is below the renderer's 100,000-run cutoff and has a 40% ink duty cycle. PDF writes [0 0.0001], which paints no positive-length dashes. The all-zero safeguard misses this case.
- evidence: read
- severity: low
- fix:
- size: function
- cause: dash entries rounded independently without preserving positive ink intervals
- confidence: sure

## Mixed vector and raster text cuts off glyph overhangs and can paint neighboring glyphs twice
- where: packages/pdf/src/textOps.ts:171 (writeText)
- scenario: Put an italic canvas-only face beside an embeddable face in one text command with a raster hook. A canvas glyph whose ink extends beyond its advance slot is intact when rasterized alone, but the mixed path clips that ink. The hook also receives the entire text command, so an adjacent embedded glyph's overhang into the raster slot is painted both in the image and in the vector text.
- evidence: read
- severity: medium
- fix: packages/pdf/src/groupOps.ts
- size: design
- cause: slot rectangles used to isolate the ink of glyphs from a full-command raster
- confidence: sure

## Whole-command raster fallback redraws glyphs already reported as skipped
- where: packages/pdf/src/textOps.ts:196 (writeText)
- scenario: Export canvas-only text containing an ordinary letter and a color emoji with a raster hook. The emoji is reported as skipped and never becomes a raster item, but the letter triggers a raster of the complete command, which includes the emoji. With an embedded letter instead, the same emoji is omitted.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: raster fallback replays glyphs excluded by the item pass
- confidence: sure

## The blank filter discards the drawable Ogham space mark
- where: packages/pdf/src/textOps.ts:139 (writeText)
- scenario: Export U+1680 in a face that draws it. isSpace explicitly excludes it so it can ink, but the next check matches it with JavaScript's whitespace class and silently drops it.
- evidence: read
- severity: low
- fix:
- size: line
- cause: whitespace suppression overrides the drawable-space exception
- confidence: sure

## An embedded synthetic italic stroke does not lean with the glyph
- where: packages/pdf/src/textSegment.ts:285 (writeSegment)
- scenario: Use an upright TrueType face with synthetic italic and a solid world-width outline stroke on a large headline. The native text matrix shears the glyph shape, then the PDF stroke is applied in the page's user space. The renderer strokes the upright glyph first and shears the ribbon with it, so corners and stroke thickness differ. The PDF outline fallback already applies that shear to the ribbon.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: native text stroke selected for a world-width synthetic italic ribbon
- confidence: sure

## A gradient fill makes a native solid text stroke require outlines
- where: packages/pdf/src/textSegment.ts:305 (writeSegment)
- scenario: A PdfFontSource supplies embedding bytes for a TrueType face and returns null from outline. A solid-filled heading with a simple solid stroke draws both using native text. Change the fill to a gradient and the stroke disappears even though it is still eligible for native PDF stroking.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: non-solid fill branch unconditionally delegates strokes to outlines
- confidence: sure

## Synthetic bold can turn an embeddable heading entirely invisible
- where: packages/pdf/src/textSegment.ts:294 (writeSegment)
- scenario: A host supplies an upright TrueType face through embedding and returns null from outline. Request synthetic bold with a 50% opacity solid fill. The writer emits invisible selectable text and cannot paint its missing outlines, so the heading disappears. The embedded glyph can still supply visible ink.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: synthetic bold fallback enters outline-only painting without checking availability
- confidence: sure

## An outlined stroke can cover a preceding glyph's stroke with a later fill
- where: packages/pdf/src/textSegment.ts:251 (paintOutlines)
- scenario: Give a tightly tracked heading overlapping glyphs, a light fill and a dark inner stroke to select outline painting. The renderer paints all fills in the group before its stroke pass. PDF fills and strokes each glyph in turn, so a later light glyph can cover a stroke that should sit on top.
- evidence: read
- severity: medium
- fix: packages/pdf/src/textOutlines.ts
- size: function
- cause: per-glyph fill and stroke interleaving
- confidence: sure

## Files read

packages/pdf/src/strokeOps.ts
packages/pdf/src/testing/noFonts.ts
packages/pdf/src/textOps.ts
packages/pdf/src/textOutlines.ts
packages/pdf/src/textSegment.ts
packages/pdf/src/writePdf.ts

<!-- done: 9 findings, files read: 6 -->
