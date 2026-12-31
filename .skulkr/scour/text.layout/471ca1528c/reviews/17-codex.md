## Bidi kerning is dropped across zero-width marks and soft hyphens
- where: packages/text/src/layout/bidiKerning.ts:48 (settleLineKerning)
- scenario: With the bidi engine registered, lay out `A\u00ADV` on one line in a face with an AV pair. Measurement kerns V against A, but the restored soft hyphen occupies the intervening visual slot and the placement/settling code treats it as a character separating the pair. The invisible discretionary break changes the width and loses the AV kerning even when unused.
- evidence: read
- severity: medium
- fix: packages/text/src/layout/layoutLines.ts
- size: function
- cause: adjacency checks count zero-width entries
- confidence: sure

## The first soft-hyphen candidate is accepted without measuring its hyphen
- where: packages/text/src/layout/lineBreak/wrapLines.ts:138 (wrapAt)
- scenario: Lay out `ab\u00ADcd` in a box that holds `ab` but neither `ab-` nor `abcd`. The first candidate becomes fitEnd without a hyphen-width check because i equals start. The next candidate overflows, so the wrap emits `ab-` wider than the box despite the documented test for accepting a discretionary break.
- evidence: read
- severity: medium
- size: function
- cause: hyphen fit test bypassed for first candidate
- confidence: sure

## Without bidi, kerning across an invisible character widens the box but never moves the pen
- where: packages/text/src/layout/layoutLines.ts:332 (placeLine)
- scenario: With no bidi engine, use a face with an AV kerning pair and lay out `A\u00ADV` without wrapping. The measured width includes the pair because measurement reads through the soft hyphen. Placement looks only at immediate neighbors, so V receives no kerning and the last cell ends at a different x than the line box.
- evidence: read
- severity: medium
- fix: packages/text/src/layout/layoutEntries.ts
- size: function
- cause: width and placement use different kerning partners
- confidence: sure

## Shrink-to-fit can discard a range of larger sizes that fit
- where: packages/text/src/layout/textFit.ts:117 (search)
- scenario: Use a 100×83 wrapping box. Set the first paragraph's three words to widths 60, 45, and 15 and line heights 10, 50, and 50, with inter-word gaps of 1. Set the second paragraph to two 51-unit words of height 20. At full size A is on its own line and B and C share the next, while the second paragraph takes two lines, for height 100. At scale 0.83 A and B share a line and C takes another, so the height is about 100 and the search discards all higher scales. At 0.97 A is again alone, B and C share a line, and the second paragraph fits on one line, for height 77.6. That larger size fits.
- evidence: read
- severity: medium
- size: design
- cause: binary search assumes scaled mixed-size line heights are monotonic
- confidence: sure

## Recycled layout columns keep materialized glyph and cell views alive
- where: packages/text/src/layout/layoutColumns.ts:93 (LayoutColumns.recycle)
- scenario: Call cachedLayoutRuns with read use for a very long single-line text, read its glyphs, release the result, then evict the runs and churn the structural cache. The pooled column keeps the LineBox and its previously materialized glyphs array, with one object and font references per character. The cap on saved line boxes does not bound the size of any saved view, and it remains held until that particular box is reused or discarded.
- evidence: read
- severity: medium
- size: function
- cause: recycling keeps lazy views after they become values
- confidence: sure

## A transformed run that draws nothing loses its source length
- where: packages/text/src/layout/layoutEntries.ts:170 (measureInto)
- scenario: Lowercase three styled runs containing Turkish `I`, a separately styled U+0307 combining dot, and `x`. The dot transforms to an empty run with a one-unit source map. That run never enters the code-point loop, so the x cell starts at UTF-16 offset 1 instead of 2 and caret and selection offsets after the dot are early.
- evidence: read
- severity: medium
- size: line
- cause: source cursor only advances inside the drawn-code-point loop
- confidence: sure

## Shaped outline glyphs cannot kern across run boundaries
- where: packages/text/src/layout/layoutEntries.ts:232 (measureInto)
- scenario: Use a shaper and an outline-only face with a classic AV kern pair. Put A and V in two differently colored runs. The shaper sees two individual glyphs, and the first shaped cluster clears prev, so the explicit edge kerning never runs. Coloring V changes the AV spacing despite the layout contract that pairs kern across runs.
- evidence: read
- severity: medium
- size: function
- cause: shaped cluster discards the preceding glyph at run edges
- confidence: sure

## Invisible trailing controls keep preceding spaces inside the aligned width
- where: packages/text/src/layout/layoutLines.ts:239 (hungWidth)
- scenario: Compare right-aligned `A ` and `A \u200B` in the same box using a face where the zero-width space draws nothing. The second line stops looking for hanging whitespace at U+200B and aligns on the space after A. A moves left by a space and the bounds grow even though the added character has no advance or ink.
- evidence: read
- severity: medium
- fix: packages/text/src/layout/lineBreak/wrapLines.ts, packages/text/src/layout/decorationMetrics.ts
- size: function
- cause: trailing-space scan stops at invisible break controls
- confidence: sure

## The layout-and-paint test helper drops the ink-cell mask
- where: packages/text/src/layout/testing/layoutAndPaint.ts:14 (layoutAndPaint)
- scenario: Pass inkCells: [] in the helper's declared options for a labeled run. It forwards only outlineMinSize to paintRuns, so the returned groups contain all the glyphs instead of none.
- evidence: read
- severity: low
- size: line
- cause: incomplete forwarding of paint options
- confidence: sure

## Painting is corrupted when a custom outline parser paints another label
- where: packages/text/src/layout/paintRuns.ts:270 (paintRunsInto)
- scenario: Register a custom outline face whose glyphD callback lazily paints a separate label the first time it sees B. Paint an atlas-backed AB label with an outline threshold or stroke that asks this parser for outlines. When B enters the callback, A's group is already open. The nested paint clears that group and overwrites the shared glyph cursor. The outer paint resumes with missing groups and glyph fields from the nested label.
- evidence: read
- severity: medium
- fix: packages/text/src/layout/paintGroups.ts, packages/text/src/layout/placedBoxes.ts
- size: design
- cause: mutable painting scratch is shared across nested calls
- confidence: sure

## SVG masking can break an emoji cluster the canvas paints intact
- where: packages/text/src/layout/inkCells.ts:53 (inkedUnits)
- scenario: Use a heart followed by U+FE0F that the dynamic atlas draws as one color emoji, and select only the closing cell. Canvas painting draws the whole emoji from that cell. inkedUnits marks only the variation selector as painted, so textLeafOf in packages/svg/src/export/commandLeaves.ts emits the heart in an unfilled span and the selector in a filled span. The SVG loses the painted heart instead of retaining the cluster as one painted unit.
- evidence: read
- severity: medium
- fix: packages/svg/src/export/commandLeaves.ts
- size: design
- cause: mask conversion has no access to the drawn cluster's span
- confidence: sure

## Fit scaling leaves explicit per-vertex stroke widths at their original size
- where: packages/text/src/layout/textFit.ts:62 (scaledStroke)
- scenario: Apply a text stroke with width 4 and vertexWidths containing a full width of 6 and an asymmetric pair of 2 and 3 world units. When the pose shrinks to half size the fallback width becomes 2 but the specified widths stay 6 and 2/3. The outline stroke is heavier than the same text and stroke authored at the fitted size.
- evidence: read
- severity: low
- size: function
- cause: scaling covers base width and dashes only
- confidence: likely

## RTL detection misses reordering between Arabic-Indic number groups
- where: packages/text/src/layout/bidiRegistry.ts:116 (holdsRtl)
- scenario: Probe an LTR run containing `١٢ ٣٤`. The two Arabic-number groups keep their internal order, but the neutral space resolves right-to-left between them, so the bidi engine swaps the groups. holdsRtl is false because it excludes the digits, and the SVG glyph-shift reader can skip its mixed-direction guard for this text.
- evidence: read
- severity: low
- size: function
- cause: individual digit order is mistaken for the order of groups
- confidence: sure

## Overlapping glyphs with the same stroke can paint in the wrong order
- where: packages/text/src/layout/paintGroups.ts:65 (groupFor)
- scenario: Render two overlapping glyphs with opaque white fill and black outline, using negative tracking. The second glyph immediately matches the first group, so both are batched. The renderer draws all fills and then all strokes, which lets the first glyph's outline show through the later glyph's opaque fill. In visual order the later glyph's fill should cover the earlier outline.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/text.ts
- size: function
- cause: a shared fill/stroke batch changes glyph compositing order
- confidence: sure

## Negative tracking can retract an underline from an earlier glyph
- where: packages/text/src/layout/decorationMetrics.ts:144 (lineDecorations)
- scenario: Give two adjacent 20-unit glyphs the same underline paint, face, and baseline. Set tracking to 0 on the first and −25 on the second. Their pens span from 0 to 20 and back to 15. The second glyph joins the rule and overwrites the end with 15, erasing the part from 15 to 20 that the first cell already covered.
- evidence: read
- severity: low
- size: function
- cause: decoration stretch keeps its latest endpoint instead of its extent
- confidence: sure

## Files read

packages/text/src/layout/arrayPool.ts
packages/text/src/layout/bidiKerning.ts
packages/text/src/layout/bidiLines.ts
packages/text/src/layout/bidiRegistry.ts
packages/text/src/layout/bidiSeam.ts
packages/text/src/layout/decorationMetrics.ts
packages/text/src/layout/engineGeneration.ts
packages/text/src/layout/engineSlot.ts
packages/text/src/layout/glyphQuads.ts
packages/text/src/layout/inkBox.ts
packages/text/src/layout/inkCells.ts
packages/text/src/layout/inkReach.ts
packages/text/src/layout/layoutCache.ts
packages/text/src/layout/layoutColumns.ts
packages/text/src/layout/layoutEntries.ts
packages/text/src/layout/layoutLines.ts
packages/text/src/layout/layoutOpts.ts
packages/text/src/layout/layoutRuns.ts
packages/text/src/layout/lineBreak/lineBreakTable.ts
packages/text/src/layout/lineBreak/lineBreaks.ts
packages/text/src/layout/lineBreak/wordBreaks.ts
packages/text/src/layout/lineBreak/wrapLines.ts
packages/text/src/layout/mirrorEntries.ts
packages/text/src/layout/outlineBox.ts
packages/text/src/layout/paintCache.ts
packages/text/src/layout/paintGroups.ts
packages/text/src/layout/paintRuns.ts
packages/text/src/layout/placedBoxes.ts
packages/text/src/layout/runsEntries.ts
packages/text/src/layout/runsKey.ts
packages/text/src/layout/shapedRuns.ts
packages/text/src/layout/shaperRegistry.ts
packages/text/src/layout/shaperSeam.ts
packages/text/src/layout/tabStops.ts
packages/text/src/layout/testing/fontFixtures.ts
packages/text/src/layout/testing/layoutAndPaint.ts
packages/text/src/layout/textFit.ts
packages/text/src/layout/textPoseLayout.ts

<!-- done: 15 findings, files read: 38 -->
