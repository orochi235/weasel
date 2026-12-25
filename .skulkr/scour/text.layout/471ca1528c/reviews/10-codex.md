## A long paste of bidi formatting characters can throw during layout
- where: packages/text/src/layout/bidiLines.ts:121 (restoreRemoved)
- scenario: With bidi enabled, paste one letter followed by a long uninterrupted stretch of soft hyphens into unwrapped text. The engine drops those positions and restoration pushes the entire stretch as arguments to one call, exceeding the JavaScript argument limit. Layout should restore the positions without throwing.
- evidence: read
- severity: low
- fix:
- size: function
- cause: variadic push on an unbounded sequence
- confidence: sure

## The first discretionary break is accepted without measuring its hyphen
- where: packages/text/src/layout/lineBreak/wrapLines.ts:157 (wrapAt)
- scenario: In a word with two soft hyphens, the first syllable fits only without its visible hyphen, and the second break would overflow. The first segment bypasses the fit check because i equals start, so its boundary becomes fitEnd and the wrap paints an overflowing hyphen as though the break fit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: first segment skips discretionary fit test
- confidence: sure

## Long strings of flag emoji take quadratic time to find line breaks
- where: packages/text/src/layout/lineBreak/lineBreaks.ts:255 (decide)
- scenario: Paste a long sequence of adjacent flag emojis into wrapped text. Each regional-indicator boundary scans back to the beginning of the same sequence, so wrapping a large paste can stall the UI. The pairing rule only needs the running parity.
- evidence: read
- severity: low
- fix:
- size: function
- cause: repeated backward scan over regional indicators
- confidence: sure

## Dictionary segmentation retains every language tag seen for the process lifetime
- where: packages/text/src/layout/lineBreak/wordBreaks.ts:21 (wordSegmenter)
- scenario: A document service repeatedly lays out imported Thai content with distinct language tags, including valid private-use variants. Each raw tag gets a permanent Segmenter entry even when the locale resolves identically and the document has been discarded.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unbounded process-wide segmenter cache
- confidence: sure

## Justification shifts later text off its tab stops
- where: packages/text/src/layout/layoutLines.ts:318 (placeLine)
- scenario: A justified wrapped line contains a word gap followed by a tab and another word, as in "one two\tthree four" when the final word wraps. The tab advance is fixed before the earlier gap is widened, so the word after the tab moves by the gap's added width and no longer starts at the stop specified by tabSize.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: tab advances computed before justification
- confidence: sure

## An atlas can ignore positioning-only OpenType features
- where: packages/text/src/layout/shapedRuns.ts:107 (isPlain)
- scenario: Set proportional figures in a font whose default figures are tabular and whose pnum feature adjusts their advances without substituting glyph IDs or moving their origins. A corresponding atlas run discards the shaped slots and keeps the default advances. The same face on the outline tier uses the adjusted advances.
- evidence: read
- severity: medium
- fix: packages/text/src/layout/layoutEntries.ts
- size: design
- cause: plain-glyph shortcut ignores shaped advance
- confidence: likely

## A discretionary hyphen changes line metrics when it falls back to another face
- where: packages/text/src/layout/layoutLines.ts:155 (breakLines)
- scenario: Wrap a word at a soft hyphen in a face that has neither hyphen glyph, with a fallback face supplying one and having a higher ascent. Hyphenation replaces the entry's metrics before the line ascent is computed, so the invisible marker and the visible fallback hyphen give the surrounding word different baselines. The line should take its inline strut from the run and position the fallback glyph on that baseline.
- evidence: read
- severity: low
- fix: packages/text/src/layout/layoutEntries.ts
- size: design
- cause: glyph metrics also used as inline strut metrics
- confidence: likely

## A nested layout from a custom bidi engine overwrites the outer text
- where: packages/text/src/layout/layoutRuns.ts:250 (layoutRuns)
- scenario: A consumer's opts.bidi implementation lays out a diagnostic label with a different engine from its analyze callback. The nested layout refills ENTRIES and CPS while the outer layout still needs them. The outer call then wraps and places the diagnostic label's entries or indexes them against the wrong paragraph.
- evidence: read
- severity: low
- fix: packages/text/src/layout/layoutEntries.ts, packages/text/src/layout/layoutLines.ts
- size: design
- cause: shared mutable scratch across consumer callbacks
- confidence: sure

## Rejoining an earlier paint group changes overlap order
- where: packages/text/src/layout/paintGroups.ts:54 (groupFor)
- scenario: Paint three successive glyphs in red, blue and red with enough negative tracking for them to overlap. The third glyph rejoins the first group and is drawn before the blue glyph. The blue glyph then covers part of the third glyph, reversing the visual traversal's paint order at the overlap.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: batching merges nonconsecutive glyphs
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

<!-- done: 9 findings, files read: 33 -->
