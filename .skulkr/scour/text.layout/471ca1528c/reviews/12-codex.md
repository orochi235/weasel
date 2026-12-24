## Long runs of removed bidi characters can throw during layout
- where: packages/text/src/layout/bidiLines.ts:122 (restoreRemoved)
- scenario: Lay out an unwrapped paragraph containing a visible character followed by hundreds of thousands of zero-width spaces with bidi enabled. The engine removes their positions and restoration spreads the entire list into a single push call, exceeding the JavaScript argument limit. The line should retain their source positions without throwing.
- evidence: read
- severity: low
- fix: packages/text/src/layout/bidiLines.ts
- size: function
- cause: unbounded argument spread
- confidence: sure

## A first-word soft hyphen can wrap even when its visible hyphen cannot fit
- where: packages/text/src/layout/lineBreak/wrapLines.ts:138 (wrapAt)
- scenario: Lay out `co\u00adoperate` in a box wide enough for `co` but narrower than `co-`. The first segment skips the hyphen fit check because it starts the line, then records its end as fitting. Overflow on the next segment selects that end and draws an overflowing hyphen. If there is no earlier usable break, the word should remain unsplit.
- evidence: read
- severity: medium
- fix: packages/text/src/layout/lineBreak/wrapLines.ts
- size: function
- cause: first segment bypasses discretionary hyphen fit
- confidence: sure

## An unfitting discretionary hyphen is still selected when no prior break fits
- where: packages/text/src/layout/lineBreak/wrapLines.ts:144 (wrapAt)
- scenario: Lay out `inter\u00adnation\u00adal` in a box narrower than `inter`. With no fitting boundary, overflow on the next segment falls back to the boundary before that segment, even when it ends in an unfitting discretionary hyphen. An oversized unbreakable portion can overflow, but should not acquire a hyphen at a break the fit contract disallows.
- evidence: read
- severity: low
- fix: packages/text/src/layout/lineBreak/wrapLines.ts
- size: function
- cause: overflow fallback accepts discretionary boundaries indiscriminately
- confidence: sure

## Atlas shaping can silently discard enabled OpenType advance adjustments
- where: packages/text/src/layout/shapedRuns.ts:107 (isPlain)
- scenario: Enable a positioning feature such as proportional figures on a font whose positioning changes numeral advances without changing their glyph IDs or offsets. On the atlas path these slots are classified as plain and measured at atlas advances. The same face on the outline-only path retains the shaper's narrower or wider advances. A plain glyph can keep its atlas image while using its shaped advance.
- evidence: read
- severity: medium
- fix: packages/text/src/layout/layoutEntries.ts
- size: design
- cause: matching glyph identity conflated with matching positioning
- confidence: sure

## Reentrant shaping can overwrite the outer layout's earlier runs
- where: packages/text/src/layout/layoutRuns.ts:245 (layoutRuns)
- scenario: Supply a TextShaper wrapper that lays out a diagnostic label when called on the second run, then delegates to the real shaper. The nested layout uses the same entry objects and array, overwriting entries already measured for the first run. The outer layout resumes with the diagnostic label's entries or missing entries where its first run should be.
- evidence: read
- severity: medium
- fix: packages/text/src/layout/layoutEntries.ts, packages/text/src/layout/layoutLines.ts
- size: design
- cause: shared scratch spans an external callback
- confidence: sure

## Soft hyphens interrupt visible kerning even when they stay invisible
- where: packages/text/src/layout/layoutLines.ts:309 (placeLine)
- scenario: Lay out unwrapped `A\u00adV` without a shaper in a face that kerns AV. The measured kerning precedes V, and placement applies it after the zero-width soft hyphen. The hyphen's cell remains at the pre-kerning pen while V starts earlier under negative kerning. The cell now lies inside V and differs from the shared boundary of A and V.
- evidence: read
- severity: low
- fix: packages/text/src/layout/layoutLines.ts
- size: function
- cause: transparent cell positioned before the kerning gap
- confidence: likely

## Word-segmentation cache retains every distinct language tag
- where: packages/text/src/layout/lineBreak/wordBreaks.ts:32 (wordSegmenter)
- scenario: A long-running document service wraps Thai paragraphs with document-authored language tags, including distinct BCP 47 private-use suffixes. Each spelling retains a segmenter indefinitely. Malformed tags also each retain their own default-locale segmenter.
- evidence: read
- severity: low
- fix: packages/text/src/layout/lineBreak/wordBreaks.ts
- size: function
- cause: unbounded cache keyed by raw locale strings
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
