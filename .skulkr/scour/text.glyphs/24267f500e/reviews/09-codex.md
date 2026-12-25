## Outline conversion requires outlines for a blank nonbreaking space
- where: packages/text/src/glyphOutlines.ts:85 (canInk)
- scenario: Convert a standalone unstyled U+00A0 in an atlas-backed font without registered outlines. The run is classified as potentially inked and conversion throws no-outlines even when the space glyph is blank. An ordinary blank space in the same font can produce empty geometry.
- evidence: read
- severity: low
- fix: packages/text/src/glyphOutlines.ts
- size: function
- cause: run preflight equates spacing outside ASCII with ink
- confidence: sure

## A merged caret cell truncates backward advances
- where: packages/text/src/hitTest.ts:24 (caretCells)
- scenario: Uppercase ß to SS under negative tracking tighter than the S advance. When the two cells merge, the calculation takes the minimum of the pens and the maximum of the ends, ignoring the extreme end to the left and the extreme pen to the right. The clickable span contracts and its caret offsets can reverse relative to the constituent backward cells.
- evidence: read
- severity: low
- fix: packages/text/src/hitTest.ts
- size: function
- cause: merged bounds assume forward advances
- confidence: sure

## RTL tabbed lines wrap using a different width from the width they paint
- where: packages/text/src/markdownLines.ts:60 (createLineSetter)
- scenario: With a bidi engine and RTL Hebrew text containing an internal tab, the width probe advances the tab after the logical prefix, while setLine advances it after the visual prefix. For a measure that assigns 10 units per character and a 40-unit tab interval, אבג followed by a tab and ד measures 50 in logical order and is set at 70 in visual order. A box of width 55 accepts the line and the resulting layout overflows.
- evidence: read
- severity: medium
- fix: packages/text/src/markdownText.ts
- size: design
- cause: tab stops resolved in different orders
- confidence: sure

## Rotating Arabic text in Canvas2D breaks contextual shaping
- where: packages/text/src/markdownRenderer.ts:60 (paintTracked)
- scenario: Render a StyledRun containing سلام with rotate set. Layout measures the joined word, but the painter calls fillText separately for each grapheme. Arabic letters take isolated forms and lose ligatures, so their painted positions and combined advance can also differ from the measured word.
- evidence: read
- severity: medium
- fix: packages/text/src/markdownRenderer.ts
- size: design
- cause: independent grapheme draws discard shaping context
- confidence: sure

## Pairwise Canvas2D measurement loses ligature advances in rotated Latin text
- where: packages/text/src/markdownRenderer.ts:107 (clusterPens)
- scenario: Rotate the letters of office in a face with an ffi ligature. Layout measures the full shaped word. The painter can measure ff and fi in isolation but never sees ffi, then draws isolated glyphs at the resulting pens. Subsequent letters need not land at the offsets used for the line width or decorations.
- evidence: read
- severity: low
- fix: packages/text/src/markdownLines.ts
- size: design
- cause: pairwise pen reconstruction cannot account for longer shaping context
- confidence: sure

## Canvas applies tracking inside a styled grapheme
- where: packages/text/src/markdownRenderer.ts:69 (paintTracked)
- scenario: Supply separate runs for e and its combining acute accent, with a visible style change and nonzero tracking on the e run. sequenceOf counts the two code points together and places the combining-mark piece without a tracking step after e. The painter gives Canvas each fragment as independent text with its own letterSpacing, or independently segments the fragment in its manual path. The mark has no base to attach to and the paint path no longer follows the layout's cluster treatment.
- evidence: read
- severity: medium
- fix: packages/text/src/markdownLines.ts, packages/text/src/markdownSequence.ts
- size: design
- cause: layout segments joined text while painting shapes independent pieces
- confidence: sure

## Files read

packages/text/src/bakeTextFit.ts
packages/text/src/fitBoxToText.ts
packages/text/src/glyphOutlines.ts
packages/text/src/glyphTurn.ts
packages/text/src/hitTest.ts
packages/text/src/index.ts
packages/text/src/isTextData.ts
packages/text/src/joiningRuns.ts
packages/text/src/joiningTypes.gen.ts
packages/text/src/line-break.entry.ts
packages/text/src/markdownLines.ts
packages/text/src/markdownRenderer.ts
packages/text/src/markdownSequence.ts

<!-- done: 6 findings, files read: 13 -->
