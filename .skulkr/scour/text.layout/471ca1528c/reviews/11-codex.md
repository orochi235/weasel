## Long runs of bidi controls can abort layout
- where: packages/text/src/layout/bidiLines.ts:116 (restoreRemoved)
- scenario: Paste a document export with hundreds of thousands of soft hyphens between two letters into a wide or unwrapped text object with bidi enabled. X9 drops them together, and spreading the restored positions into one push can exceed the engine's argument limit and throw instead of laying out the line.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unbounded spread into a function call
- confidence: sure

## Tight line heights can produce a taller line box than requested
- where: packages/text/src/layout/layoutLines.ts:179 (breakLines)
- scenario: Use a font whose descent exceeds its ascent, such as a custom symbol face with ascent 0.2 em and descent 0.8 em, with lineHeight 0.5. The calculated baseline lies 0.05 em above the line top. The nonempty line clamps that ascent to zero, increasing the line height to 0.55 em. A blank line in the same face keeps the calculated ascent and the requested height.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: maximum ascent starts at zero
- confidence: sure

## Wrap accepts an oversized visible hyphen at the first break
- where: packages/text/src/layout/lineBreak/wrapLines.ts:139 (wrapAt)
- scenario: Set “one­more” in a box wide enough for “one” and narrower than “one-”. The first candidate is accepted without checking the hyphen because i equals start. When “more” takes the combined width over the limit, the wrapper emits that unchecked candidate and the painted hyphen overflows.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: first candidate bypasses discretionary hyphen fit
- confidence: sure

## A stroke needs an outline threshold to appear on an atlas-backed face
- where: packages/text/src/layout/paintRuns.ts:151 (glyphOutlineD)
- scenario: Paint a stroked run using a family with both a baked atlas and registered outlines. The default options return before checking the stroke. Providing a threshold above the run size makes the stroke appear, even though the documented stroke override applies at any size. A stroke-only run disappears entirely with the default options.
- evidence: read
- severity: medium
- fix: packages/text/src/layout/paintCache.ts
- size: function
- cause: optional threshold gate precedes stroke override
- confidence: sure

## Paint groups reorder overlapping glyphs with alternating fills
- where: packages/text/src/layout/paintGroups.ts:55 (groupFor)
- scenario: Set three adjacent glyphs in red, blue, red with negative tracking so they overlap. The third glyph joins the first red group, and the middle blue glyph is painted last over the third where they overlap. This changes compositing relative to visual glyph order.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: noncontiguous glyphs batch across intervening paint
- confidence: sure

## A caller can corrupt later outline bounds through the returned box
- where: packages/text/src/layout/inkReach.ts:42 (outlineReach)
- scenario: Measure an upright glyph and scale the returned InkReach in place to world units. Its fields are writable in the public type. Measuring the same outline again returns the modified cache entry as ems, including through the renderer's text bounds calculation. Italic glyphs instead receive a copy.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: writable cache entry escapes through public API
- confidence: sure

## Atlas shaping discards advance-only changes
- where: packages/text/src/layout/shapedRuns.ts:112 (isPlain)
- scenario: Lay out “AV” with a baked atlas and the matching registered font bytes, and disable kerning with the shaper's OpenType features. The glyph IDs and offsets can stay unchanged while the shaper returns unkerned advances. Both glyphs fall back to unshaped layout and the atlas kerning is applied again.
- evidence: read
- severity: medium
- fix: packages/text/src/layout/layoutEntries.ts
- size: design
- cause: atlas drawing eligibility is also used to discard shaping metrics
- confidence: sure

## Changing only a letter’s color can break Arabic joining
- where: packages/text/src/layout/layoutEntries.ts:135 (measureRuns)
- scenario: With a registered shaper and a font with Arabic outlines, highlight one letter of a joined word such as “سلام” by assigning it another fill. The letter and its neighbors now enter shaping as separate strings and acquire disconnected forms, although a fill change should preserve the word’s joining context.
- evidence: read
- severity: medium
- fix: packages/text/src/layout/shapedRuns.ts, packages/text/src/layout/runsKey.ts
- size: design
- cause: shaping context ends at every paint run boundary
- confidence: sure

## A nested layout from a shaper overwrites the outer layout’s measured entries
- where: packages/text/src/layout/layoutRuns.ts:245 (layoutRuns)
- scenario: Supply a custom shaper that measures a fallback sample through layoutRuns without itself before shaping a second styled run. The nested layout overwrites the module-level entry objects and output array already filled for the outer first run. The outer layout resumes at its second run and reads the sample’s entries as its first run.
- evidence: read
- severity: medium
- fix: packages/text/src/layout/layoutLines.ts
- size: design
- cause: module-wide scratch is shared across synchronous engine callbacks
- confidence: sure

## Wrapping tabular text repeatedly scans tabs on earlier lines
- where: packages/text/src/layout/tabStops.ts:45 (widthWithTabs)
- scenario: Paste thousands of tab-separated rows and lay them out with wrapping. Width checks on each later row start from the first tab in the document and skip all previous rows. The total work is quadratic in the number of rows even when each row fits and has the same small number of columns.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: each range query scans the sorted tab list from zero
- confidence: sure

## Long runs of pasted flag emoji take quadratic time to find break opportunities
- where: packages/text/src/layout/lineBreak/lineBreaks.ts:256 (decide)
- scenario: Paste a long repeated sequence of flag emoji into wrapped text. Each flag contributes two regional indicators. Every boundary scans back across the full prefix of that same run to recover parity, so wrapping repeated flags can stall the UI as the sequence grows.
- evidence: read
- severity: low
- fix:
- size: function
- cause: recalculation of regional indicator prefix parity at each boundary
- confidence: sure

## Locale-specific word segmenters accumulate process-wide
- where: packages/text/src/layout/lineBreak/wordBreaks.ts:32 (wordSegmenter)
- scenario: A multilingual editor opens imported runs with Thai text and distinct BCP 47 tags containing private-use suffixes, or malformed language attributes which trigger the fallback. Each distinct spelling retains a segmenter forever, even after its document closes.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unbounded cache keyed by raw language tag
- confidence: sure

## Files read

packages/text/src/layout/inkReach.ts
packages/text/src/layout/arrayPool.ts
packages/text/src/layout/bidiLines.ts
packages/text/src/layout/bidiRegistry.ts
packages/text/src/layout/bidiSeam.ts
packages/text/src/layout/decorationMetrics.ts
packages/text/src/layout/engineGeneration.ts
packages/text/src/layout/engineSlot.ts
packages/text/src/layout/glyphQuads.ts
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

<!-- done: 12 findings, files read: 33 -->
