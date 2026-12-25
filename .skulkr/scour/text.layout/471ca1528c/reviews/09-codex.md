## The first soft-hyphen opportunity is recorded without checking its hyphen width
- where: packages/text/src/layout/lineBreak/wrapLines.ts:138 (wrapAt)
- scenario: Wrap an isolated word containing a soft hyphen so its first fragment fits exactly and the hyphen adds width. The first fragment bypasses the hyphen-fit check and is saved as a fitting end. When the remainder overflows, the wrap draws the hyphen beyond the requested width despite the stated requirement to include it when accepting a break.
- evidence: read
- severity: medium
- size: function
- cause: first segment bypasses hyphen width check
- confidence: sure

## Mixed-direction kerning can leave a line box wider or narrower than its cells
- where: packages/text/src/layout/layoutLines.ts:309 (placeLine)
- scenario: Use a face with a nonzero pair across the LTR/RTL boundary in text such as `Aאב`. Measurement includes the A–alef pair, but visual order A–bet–alef drops it. The line still aligns and reports its right edge using the logically kerned width, so the closing edge disagrees with the placed cells.
- evidence: read
- severity: medium
- size: design
- cause: measurement and placement use different pairs
- confidence: sure

## Glyph positioning that changes only the advance is discarded on atlas faces
- where: packages/text/src/layout/shapedRuns.ts:107 (isPlain)
- scenario: Register an atlas and its matching sfnt and shape a kerned pair such as AV with the OpenType feature `kern=0`. With unchanged glyph IDs and zero offsets, both slots fall back to ordinary atlas measurement, which reapplies the atlas's kerning and ignores the feature. Positioning that changes the first glyph's advance without an offset is likewise lost when the atlas does not supply that adjustment.
- evidence: read
- severity: medium
- fix: packages/text/src/layout/layoutEntries.ts
- size: design
- cause: glyph identity is used as a proxy for positioning equality
- confidence: sure

## A text stroke can disappear when the outline threshold is omitted
- where: packages/text/src/layout/paintRuns.ts:148 (glyphOutlineD)
- scenario: Set a stroked run in an atlas face whose outline is available, then call `paintRuns` with its default options. The omitted threshold bypasses outline lookup before the stroke is checked. The atlas cannot draw the stroke, so stroke-only text disappears. Setting any numeric threshold enables the stroke, despite the group contract saying a stroke pulls the run onto the outline tier at any size.
- evidence: read
- severity: medium
- fix: packages/text/src/layout/paintCache.ts
- size: line
- cause: threshold absence is checked before stroke eligibility
- confidence: sure

## A terminal hard break loses the empty line after it
- where: packages/text/src/layout/lineBreak/wrapLines.ts:160 (wrapAt)
- scenario: Lay out editable text `hello\n` or `hello\r\n`. The hard break emits the line before it, then advances start to the sequence length. The final condition skips the empty line after it, leaving the layout without a line box or closing caret position at the source offset after the break.
- evidence: read
- severity: medium
- fix: packages/text/src/layout/layoutLines.ts
- size: function
- cause: final span is emitted only when nonempty
- confidence: sure

## A nested layout from a registered engine overwrites the outer layout
- where: packages/text/src/layout/layoutRuns.ts:245 (layoutRuns)
- scenario: Supply a documented custom bidi engine that measures a diagnostic label using layoutRuns with a separate bidi engine inside its analyze callback. The outer call has already filled its entries and code points. The nested call rewrites those same arrays and entry objects, so the outer wrap proceeds with the diagnostic label's data and can use the wrong run indices or text. The engine contract permits synchronous callbacks without a restriction on calling layout.
- evidence: read
- severity: medium
- fix: packages/text/src/layout/layoutEntries.ts, packages/text/src/layout/layoutLines.ts
- size: design
- cause: shared scratch is borrowed across consumer callbacks
- confidence: sure

## A long sequence of flag emoji makes line-break analysis quadratic
- where: packages/text/src/layout/lineBreak/lineBreaks.ts:257 (decide)
- scenario: Paste a long repeated string of flag emoji into wrapping text. Each flag contributes two regional indicators, and every boundary inside the sequence rescans to its beginning to determine parity. A pasted sequence of 50,000 indicators performs over a billion scans on the synchronous layout path.
- evidence: read
- severity: low
- size: function
- cause: regional-indicator parity is recomputed for every boundary
- confidence: sure

## Files read
packages/text/src/layout/arrayPool.ts
packages/text/src/layout/bidiLines.ts
packages/text/src/layout/bidiRegistry.ts
packages/text/src/layout/bidiSeam.ts
packages/text/src/layout/decorationMetrics.ts
packages/text/src/layout/engineGeneration.ts
packages/text/src/layout/engineSlot.ts
packages/text/src/layout/glyphQuads.ts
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
packages/text/src/layout/paintCache.ts
packages/text/src/layout/paintGroups.ts
packages/text/src/layout/paintRuns.ts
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
<!-- done: 7 findings, files read: 33 -->
