## A soft hyphen at the first break opportunity can overflow a line that otherwise fits
- where: packages/text/src/layout/lineBreak/wrapLines.ts:138 (wrapAt)
- scenario: Using the soft-hyphen test fixture, wrap `aa­bb` at 24 units. The first two letters take 22 units, adding the hyphen takes 27, and the full word takes 44. The first opportunity is recorded without checking its hyphen. When the next fragment overflows, layout selects that break and emits a 27-unit line despite the requirement to choose a discretionary hyphen only if it fits.
- evidence: read
- severity: low
- size: function
- cause: fit check is skipped for the first fragment
- confidence: sure

## Lowercasing away a separately styled Turkish dot shifts subsequent source offsets
- where: packages/text/src/layout/layoutEntries.ts:195 (measureInto)
- scenario: Give `resolveRuns` three styled runs containing `I`, U+0307 COMBINING DOT ABOVE, and `X`, with Turkish lowercase transformation. The transformed runs are `i`, an empty run with source length one, and `x`. With metrics available, measureInto updates the source offset only inside the empty run's character loop, so the x cell reports index 1 instead of 2. Caret and selection consumers read the wrong source span.
- evidence: read
- severity: medium
- size: line
- cause: source length consumed only in the glyph loop
- confidence: sure

## A zero-width separator after spaces makes an underline extend through trailing spaces
- where: packages/text/src/layout/decorationMetrics.ts:125 (lineDecorations)
- scenario: Underline a run containing `word  \u200b`. The zero-width space has no visible ink or advance, but the decoration edge scan treats it as a non-space at the pen after both ordinary spaces. The underline extends through the spaces even though they are at the line's visible end.
- evidence: read
- severity: medium
- size: function
- cause: the edge scan counts invisible separators as ink boundaries
- confidence: sure

## A glyph's stroke can cover a later glyph's fill within one outline group
- where: packages/text/src/layout/paintGroups.ts:68 (groupFor)
- scenario: Set overlapping opaque glyphs of the same face and paint in one run, using contrasting fill and outline colors and negative letter spacing. The group shortcut puts both glyphs in one outline group with no overlap check. The renderer draws the entire group's fill, then its entire stroke, so the first glyph's right-side stroke can cover the second glyph's fill. The documented visual-order layering requires the second glyph's fill to cover the earlier stroke where they overlap.
- evidence: read
- severity: medium
- size: function
- cause: batching ignores the separate fill and stroke passes within a group
- confidence: sure

## Nested painting from an outline callback overwrites the outer painting
- where: packages/text/src/layout/paintRuns.ts:283 (paintRunsInto)
- scenario: Register a custom outline parser whose glyphD callback paints an independent label when it first resolves a glyph. The callback runs synchronously from glyphOutlineD. The nested paint clears the outer paint's groups and reuses its shared glyph cursor and quad scratch. After it returns, the outer paint can lose groups and place the returned outline using the nested label's glyph fields.
- evidence: read
- severity: medium
- fix: packages/text/src/layout/paintRuns.ts, packages/text/src/layout/paintGroups.ts, packages/text/src/layout/placedBoxes.ts
- size: design
- cause: painting scratch is shared across nested calls
- confidence: sure

## Text shrink leaves per-vertex stroke widths at full size
- where: packages/text/src/layout/textFit.ts:62 (scaledStroke)
- scenario: Use a stroke with vertex widths on outline text and shrink the text to half its authored size. The outline and uniform stroke width halve, but the vertex widths remain at their authored values. The renderer interprets those widths in world units, so the stroke profile stays too thick on the smaller glyph.
- evidence: read
- severity: medium
- size: line
- cause: vertexWidths omitted from stroke scaling
- confidence: sure

## Shrink-to-fit re-reads mutable layout options between probes
- where: packages/text/src/layout/textFit.ts:154 (shrinkScale)
- scenario: A shaper starts a nested layout using a shared options object, refilling it before the nested call, as described in layoutCache.ts. shrinkScale's first probe snapshots options inside layoutRuns, but the next probe sees the nested layout's width or line height. shrinkScale then caches the mixed result under the mutated options. Every probe and the cache key should use the options in force at the outer call.
- evidence: read
- severity: medium
- size: function
- cause: search and cache insertion use the caller's options after an engine callback
- confidence: sure

## SVG ink masking can paint a run that contributed no canvas cells
- where: packages/text/src/layout/inkCells.ts:55 (inkedUnits)
- scenario: Select the cell of a visible A, followed by a differently styled B in a family with no metrics and no fallback. Layout produces no cell for B, but inkedUnits carries A's true flag into B and SVG export leaves B filled. An SVG viewer able to fall back to another family can display an extra glyph that was outside the selected canvas cells.
- evidence: read
- severity: low
- size: function
- cause: runs without metrics inherit the previous cell's mask
- confidence: sure

## The layout-and-paint test helper drops ink-cell filtering
- where: packages/text/src/layout/testing/layoutAndPaint.ts:13 (layoutAndPaint)
- scenario: Pass `inkCells: []` to the helper to test a fully hidden label. Every glyph and decoration still paints because the helper forwards only the outline threshold to paintRuns.
- evidence: read
- severity: low
- size: line
- cause: paint option forwarded to layout
- confidence: sure

## Shaping outline text removes kerning at a paint-only run boundary
- where: packages/text/src/layout/layoutEntries.ts:235 (measureInto)
- scenario: With an outline font that kerns AV and a registered shaper, set A and V in separate runs that differ only in fill. They are shaped individually to preserve their paints. The shaped-cluster branch clears the preceding entry and never stores kerningBefore on the right cluster, so the pair loses its gap adjustment. The same runs retain it on the unshaped path, and changing only the fill should preserve the documented cross-run kerning.
- evidence: read
- severity: medium
- size: function
- cause: shaped slots skip all manual kerning, including run edges
- confidence: sure

## A zero-width space makes ordinary spaces count against wrap width
- where: packages/text/src/layout/lineBreak/wrapLines.ts:133 (wrapAt)
- scenario: Wrap `one two \u200bthree` in a box wide enough for `one two` but narrower than `one two `. The zero-width space is classified as the last ink of its fragment, so widthOf includes the ordinary space before it. The line breaks before `two` even though the only advance that does not fit belongs to trailing whitespace.
- evidence: read
- severity: medium
- fix: packages/text/src/layout/lineBreak/wrapLines.ts, packages/text/src/layout/layoutLines.ts
- size: function
- cause: zero-width break controls stop trailing-space detection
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

<!-- done: 11 findings, files read: 38 -->
