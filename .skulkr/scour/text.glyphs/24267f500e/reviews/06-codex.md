## Wrapping measures RTL tabs from the opposite side of the line from painting
- where: packages/text/src/markdownLines.ts:62 (createLineSetter)
- scenario: With bidi enabled, lay out RTL text `אב\tגדהוז` using 10 px per letter and space and eight-space tabs. The logical-order width probe puts the tab after two letters and returns 130 px. Visual placement puts it after five letters and returns 100 px. A wrap width of 110 px can thus split a line whose positioned runs fit.
- evidence: read
- severity: medium
- fix: packages/text/src/markdownText.ts
- size: design
- cause: wrap probes use logical pieces while tabs in setLine use the visual pen
- confidence: sure

## Rotating Arabic text breaks cursive joining
- where: packages/text/src/markdownRenderer.ts:60 (paintTracked)
- scenario: Render a run containing `سلام` with a nonzero rotate and bidi enabled. The rotation path passes each grapheme to a separate Canvas draw call, so Canvas shapes isolated letters and loses the lam–alef ligature even though layout measured the shaped word. The painted forms and their positions should come from the shaped text.
- evidence: read
- severity: medium
- fix: packages/text/src/markdownRenderer.ts
- size: design
- cause: rotation divides text into graphemes before the canvas shapes it
- confidence: sure

## Per-piece painting loses the layout's grapheme boundaries
- where: packages/text/src/markdownRenderer.ts:101 (clusterPens)
- scenario: A styled run ends with regional indicator U+1F1FA and the next tracked, rotated run starts with U+1F1F8 U+1F1E8 followed by a letter. Layout segments the joined text, where the first two indicators pair and U+1F1E8 is separate. The rotation path instead draws U+1F1F8 U+1F1E8 as one flag at one pen and advances past only one tracked cluster in that piece. The following letter is then drawn at a different pen from the layout.
- evidence: read
- severity: low
- fix: packages/text/src/markdownLines.ts, packages/text/src/markdownText.ts
- size: design
- cause: paint recomputes grapheme boundaries without the surrounding run text
- confidence: likely

## A standalone soft hyphen requires outlines even though it cannot draw
- where: packages/text/src/glyphOutlines.ts:85 (canInk)
- scenario: Convert a text node containing just U+00AD, such as an extracted selection from a hyphenated word, with an atlas-only face. Layout only draws this character when a soft wrap inserts a visible hyphen, which cannot occur here. The preflight throws `no-outlines` before layout instead of returning empty geometry.
- evidence: read
- severity: low
- fix: packages/text/src/textToPath.ts
- size: function
- cause: the preflight classifies discretionary hyphens as unconditional ink
- confidence: sure

## A separately styled hard break can disappear from textClusters
- where: packages/text/src/glyphOutlines.ts:153 (assertRunsMeasurable)
- scenario: Pass three runs to `textClusters`: `A` in a loaded outline face, a newline in a face that is still loading or unavailable, and `B` in the loaded face. The preflight stops when the newline run begins. Layout drops the run because its face cannot measure, and the API returns both letters as clusters of the first line. The second line should stay out of the result, or the call should report that the break's face is needed.
- evidence: read
- severity: medium
- fix: packages/text/src/textClusters.ts
- size: function
- cause: the metrics check excludes the run carrying the hard break that terminates the first line
- confidence: sure

## Clicking above text can skip the leading source text
- where: packages/text/src/hitTest.ts:85 (caretIndexAt)
- scenario: Set the first word of a mixed-style text node in a face that is loading and the second in an available face. Layout omits the leading run until its metrics arrive. A point above the first laid line returns the second word's source offset, though this API documents a clamp to 0.
- evidence: read
- severity: low
- fix: packages/text/src/hitTest.ts
- size: line
- cause: the top clamp uses the first visible cell's source index
- confidence: sure

## Merging a case-expanded caret cell can discard its leftward extent
- where: packages/text/src/hitTest.ts:25 (caretCells)
- scenario: Uppercase `ß` in a small display font with tracking tighter than the advance of either S, as the text tool permits. For two successive advances of −5 with pens at 0 and −5, merging the two cells yields a zero-width cell at −5. The source character's caret should span the actual interval [−10, 0] with logical start toward the right.
- evidence: read
- severity: low
- fix: packages/text/src/hitTest.ts
- size: function
- cause: merged extents assume the pen is each cell's left edge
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

<!-- done: 7 findings, files read: 13 -->
