## A marker's custom outline shows the shaft paint underneath
- where: packages/pdf/src/strokeOps.ts:116 (writeStroke)
- scenario: Export a gradient stroke with an end marker whose fill is `'none'` and whose outline is a half-opacity red. The outline turns up first in the gradient-filled silhouette and then again in red, so the gradient shows through the red instead of the page beneath it.
- evidence: read
- severity: medium
- fix: packages/stroke/src/strokeToPath.ts
- size: function
- cause: stroke silhouette includes marker ink without checking its paint
- confidence: sure

## Non-native strokes can paint a translucent marker fill twice
- where: packages/pdf/src/strokeOps.ts:115 (writeStroke)
- scenario: Give a half-opacity stroke an end marker using the line for its fill and an explicit outline. An aligned or gradient stroke includes the head fill in the silhouette, and the presence of the outline prevents the complete marker command from being filtered, so its fill is drawn again and darkens.
- evidence: read
- severity: medium
- size: function
- cause: marker deduplication operates on whole commands
- confidence: sure

## Native text strokes ignore the trim window
- where: packages/pdf/src/textSegment.ts:258 (writeSegment)
- scenario: Give an embedded glyph a solid centered stroke with `trim: {start: 0.5, end: 0.5}`. PDF still strokes its complete outline using the text rendering mode, whereas the empty trim window should draw no line.
- evidence: read
- severity: medium
- size: line
- cause: native text eligibility ignores trim
- confidence: sure

## BCP 47 tags that differ only in case prevent document language inference
- where: packages/pdf/src/writePdf.ts:142 (writePages)
- scenario: Set two embedded runs to `en-US` and `en-us` and omit the document language. The runs share a language, but the raw strings occupy separate set entries, so the catalog receives no `/Lang`.
- evidence: read
- severity: low
- fix: packages/pdf/src/textOps.ts
- size: line
- cause: case-sensitive language set
- confidence: sure

## Trimming a native stroke drops covered round-capped dots
- where: packages/pdf/src/strokeOps.ts:57 (writeNative)
- scenario: Stroke `M0 0L100 0 M50 50L50 50` with a solid round cap and `trim: {}`. The renderer keeps the dot at (50, 50) under the full window. PDF's trimmed path omits the zero-length subpath, so adding a full trim removes visible ink.
- evidence: read
- severity: medium
- fix: packages/stroke/src/trim/trimmedPath.ts
- size: function
- cause: trim extraction discards zero-length runs
- confidence: sure

## Marker insets are ignored when deciding whether a native stroke can be dashed
- where: packages/pdf/src/strokeOps.ts:66 (writeNative)
- scenario: Choose a dash whose repeat count exceeds the cap on the original line but is under it on the shaft after a large arrow inset. The renderer dashes the shorter shaft, while PDF evaluates the cap on the original path and produces a solid shaft.
- evidence: read
- severity: low
- size: function
- cause: dash cap uses the centerline before marker insets
- confidence: sure

## A non-finite dash offset cancels the phase of a trim cut
- where: packages/pdf/src/strokeOps.ts:42 (strokeStyleOps)
- scenario: Stroke a 100-point straight line with `dash: [4, 2], trim: {start: 0.02}, dashOffset: NaN`. The renderer treats the invalid offset as zero and starts two points into the pattern. PDF sums it with the cut phase before normalizing, so it starts at phase zero and extends the first dash.
- evidence: read
- severity: low
- size: line
- cause: offset normalization happens after adding the cut phase
- confidence: sure

## Narrow no-break spaces are omitted from PDF text
- where: packages/pdf/src/textOps.ts:110 (writeText)
- scenario: Export French text containing U+202F before a colon in an embeddable font that covers it. The layout reserves its advance, but PDF emits no glyph or Unicode mapping for it, so copying or searching for the original text depends on a reader guessing a word break from geometry.
- evidence: read
- severity: medium
- fix: packages/pdf/src/textOutlines.ts
- size: function
- cause: embedded spaces use a two-code-point whitelist
- confidence: sure

## An unsupported outline stroke can erase a glyph's supported fill
- where: packages/pdf/src/textSegment.ts:264 (writeSegment)
- scenario: Supply a valid TrueType embedding with an outline callback that returns null, and export a black-filled glyph with a solid inner stroke. The stroke requires outlines, so PDF makes the embedded glyph invisible and fails to draw either paint. The fill is still available directly from the embedded face.
- evidence: read
- severity: medium
- size: function
- cause: stroke fallback disables native fill as well
- confidence: sure

## One long glyph can make every glyph in its text segment solid
- where: packages/pdf/src/textSegment.ts:284 (writeSegment)
- scenario: In a run with both a short-outline glyph and a much longer one, choose dashes whose repeat count crosses the cap only on the longer outline. Renderer tessellation applies the cap per glyph, while PDF measures the maximum and writes one solid style for both.
- evidence: read
- severity: low
- size: function
- cause: dash cap is shared across unequal glyph outlines
- confidence: sure

## Positive stroke widths can round to PDF hairlines
- where: packages/pdf/src/strokeOps.ts:28 (strokeStyleOps)
- scenario: Export a black line with width 0.00001 points at unit scale. The width passes the positive-width check but serializes as `0 w`, which asks a PDF viewer to draw a device-pixel hairline. The renderer draws a subpixel ribbon at the requested width.
- evidence: read
- severity: low
- size: line
- cause: width rounding changes zero into a special PDF stroke mode
- confidence: sure

## Embedded glyphs after an outline fallback can paint before it
- where: packages/pdf/src/textOps.ts:128 (writeText)
- scenario: Export a tightly tracked run `ABA` using a face whose supplied embedding contains A but whose B is available only through the outline callback. The writer appends the last A to the first A's segment, which is already queued before B, so the fallback B paints over both As where their ink overlaps. The last A should paint after B.
- evidence: read
- severity: medium
- size: line
- cause: outline fallback leaves the preceding text segment open
- confidence: sure

## Dropped text commands can suppress the language of valid text
- where: packages/pdf/src/textOps.ts:141 (writeText)
- scenario: Export an embedded English text command with `x: NaN` followed by valid French text, with no explicit document language. The English command records its language before the invalid matrix triggers rollback. Only French text survives, but the catalog still sees two languages and omits `/Lang`.
- evidence: read
- severity: low
- fix: packages/pdf/src/drawCommands.ts
- size: function
- cause: command rollback leaves language observations behind
- confidence: sure

## The stated minimum page size differs from the accepted minimum
- where: packages/pdf/src/writePdf.ts:74 (hasArea)
- scenario: A page with width 0.000075 and height 10 is accepted because the width serializes as 0.0001. The public contract and validation error both say each input side must be at least 0.0001.
- evidence: read
- severity: low
- size: line
- cause: validation compares rounded dimensions
- confidence: sure

## Files read

packages/pdf/src/strokeOps.ts
packages/pdf/src/testing/noFonts.ts
packages/pdf/src/textOps.ts
packages/pdf/src/textOutlines.ts
packages/pdf/src/textSegment.ts
packages/pdf/src/writePdf.ts

<!-- done: 14 findings, files read: 6 -->
