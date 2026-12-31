## Negative tracking can erase a visible underline
- where: packages/text/src/layout/decorationMetrics.ts:142 (lineDecorations)
- scenario: Underline `Am.` with tracking stronger than the period's advance but weaker than the letters' advances. Adding the period pulls the end of the open rule back, so the underline loses part of the preceding letter's already-covered pen span. A later backward step should preserve the extent already covered by the stretch.
- evidence: read
- severity: low
- size: line
- cause: stretch edge overwritten by a retreating pen
- confidence: likely

## Invisible trailing controls defeat decoration space trimming
- where: packages/text/src/layout/decorationMetrics.ts:125 (lineDecorations)
- scenario: Underline a line ending in an ordinary space followed by U+200E LEFT-TO-RIGHT MARK. The zero-width control is counted as the last nonspace ink boundary, so the underline runs beneath the trailing space instead of stopping at the last visible letter.
- evidence: read
- severity: medium
- size: line
- cause: decoration trim treats every non-space code point as visible
- confidence: sure

## A line's first soft-hyphen break is accepted without measuring its hyphen
- where: packages/text/src/layout/lineBreak/wrapLines.ts:137 (wrapAt)
- scenario: Wrap `ab\u00adcdef` in a box that fits `ab` but is narrower than `ab-`. The first chunk is recorded as a fitting break without checking its hyphen. The following chunk overflows, so the wrap emits the supposedly fitting break and layout puts an over-width hyphen on that line. The same unchecked registration happens to the first chunk carried down after another wrap.
- evidence: read
- severity: medium
- size: function
- cause: fit checks skip the first chunk of a line
- confidence: sure

## A wrapped line ending in a hard break can lose its final empty row
- where: packages/text/src/layout/lineBreak/wrapLines.ts:159 (wrapAt)
- scenario: Lay out editable text `Hello\n`. It reports only the Hello line and has no line at UTF-16 offset 6 for the caret after Enter. An empty row before another newline gets a line box, but the same row at document end is dropped.
- evidence: read
- severity: medium
- fix: packages/text/src/layout/layoutLines.ts
- size: function
- cause: terminal empty span suppressed
- confidence: sure

## Shaping drops pair kerning at outline run boundaries
- where: packages/text/src/layout/layoutEntries.ts:233 (measureInto)
- scenario: Color A and V separately in an outline face with AV kerning and enable the shaper. Each run is shaped alone, so neither shaped advance contains the pair. The shaped-entry branch resets the previous entry and also discards the inter-run kerning already computed when entering a shaped cluster, making a paint boundary open up the pair.
- evidence: read
- severity: medium
- size: function
- cause: shaped clusters discard boundary kerning state
- confidence: sure

## A nested outline paint overwrites the outer painting's groups and glyph cursor
- where: packages/text/src/layout/paintRuns.ts:249 (paintRunsInto)
- scenario: A registered outline parser's glyphD callback paints another string while resolving one glyph of a mixed atlas and outline label. The nested paint resets the module-wide groups and overwrites the outer call's cursor and quad scratch. The outer result can omit groups already emitted or attach the returned outline to the inner glyph's coordinates.
- evidence: read
- severity: medium
- fix: packages/text/src/layout/paintGroups.ts, packages/text/src/layout/placedBoxes.ts
- size: design
- cause: shared mutable paint scratch across synchronous callbacks
- confidence: sure

## A layout cache miss can file a result under another runs array after reentrant eviction
- where: packages/text/src/layout/layoutCache.ts:228 (cachedLayoutRuns)
- scenario: A custom shaper evicts the outer runs during a cache miss, then synchronously lays out different runs. Eviction returns the captured runs entry to the spare pool and the nested call can immediately take it. The outer call resumes and inserts its layout into that entry. A subsequent identity lookup of the inner runs under the same options returns the outer text.
- evidence: read
- severity: medium
- fix: packages/text/src/layout/runsEntries.ts
- size: function
- cause: pooled runs entry retained across shaper callback
- confidence: sure

## A shaper's shared glyph array can give a different string the wrong cluster slots
- where: packages/text/src/layout/shapedRuns.ts:69 (shapeRun)
- scenario: A custom shaper interns its immutable outputs. With a font in which `fi` and the precomposed `ﬁ` return the same glyph ID, cluster offset and advance, it returns one array for both. Lay out `fi` first and the cached two-slot shaping is then read for `ﬁ`. Its one cell takes half the ligature advance and can overlap the following text. A shaper's result array identifies the glyph instructions, but the source text still determines the slot count and advance shares.
- evidence: read
- severity: medium
- size: function
- cause: shaping slots keyed without the source text
- confidence: sure

## Shrink-to-fit can switch options midway through its search
- where: packages/text/src/layout/textFit.ts:154 (shrinkScale)
- scenario: Call shrinkScale through measureTextBounds with a shaper that measures other text using the same reusable options object, as the nested layout tests already exercise for layout. The first layout snapshots the original options, but subsequent trial layouts read the refilled object, and the cache snapshots it only after the search. One fit therefore combines measurements from different wrap widths and can be cached under the nested settings.
- evidence: read
- severity: medium
- size: function
- cause: trial layouts share mutable options across shaper callbacks
- confidence: likely

## Shrinking a run leaves its per-anchor stroke widths at their original size
- where: packages/text/src/layout/textFit.ts:62 (scaledStroke)
- scenario: Set a text pose to shrink and give its outline stroke explicit per-anchor widths using Stroke.vertexWidths. The font size, base stroke width and dashes shrink, but explicit anchor widths stay at their authored size, so those parts of the glyph stroke stay thick while other parts shrink.
- evidence: read
- severity: medium
- size: function
- cause: scaling omits explicit vertex widths
- confidence: likely

## The layout-and-paint test helper drops the cell mask
- where: packages/text/src/layout/testing/layoutAndPaint.ts:14 (layoutAndPaint)
- scenario: A test calls layoutAndPaint with `inkCells: []`, accepted through PaintRunsOptions. It reports the full glyph groups and decorations even though applying the same options directly to paintRuns produces none.
- evidence: read
- severity: low
- size: line
- cause: only one of the paint options is forwarded
- confidence: sure

## A missing-metrics run inherits the previous run's SVG ink mask bit
- where: packages/text/src/layout/inkCells.ts:55 (inkedUnits)
- scenario: Put an unavailable-face run after an inked cell in a text draw command with an ink mask. Layout creates no cells for that run, but every UTF-16 unit takes the previous cell's true bit. The SVG export uses those bits to keep the run's fill and stroke, so an SVG viewer that supplies a fallback font can show text absent from the painted command.
- evidence: read
- severity: low
- size: function
- cause: a skipped run reuses the prior cell's mask state
- confidence: sure

## A Thai word boundary can split the currency sign from its amount
- where: packages/text/src/layout/lineBreak/wordBreaks.ts:62 (tailorWordBreaks)
- scenario: Wrap a price such as `฿๑๐`. The default line breaker keeps the currency prefix with the digits. The whole price is inside the Thai block, so a dictionary segmenter that reports the baht sign as a separate nonword segment causes the tailoring to replace that no-break with a break.
- evidence: read
- severity: low
- size: function
- cause: dictionary boundaries override punctuation and numeric rules
- confidence: likely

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

<!-- done: 13 findings, files read: 38 -->
