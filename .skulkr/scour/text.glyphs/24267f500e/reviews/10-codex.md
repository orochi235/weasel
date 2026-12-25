## Outline conversion requires outlines for nonbreaking spaces
- where: packages/text/src/glyphOutlines.ts:83 (canInk)
- scenario: Convert a rich-text run containing only a nonbreaking space (U+00A0), with an atlas-only face for that run and outline-capable faces for the surrounding words. The space contributes advance and has no ink, but the preflight demands outlines for its face and rejects the entire conversion. An ordinary space in the same situation only needs metrics.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: ink eligibility inferred from a short whitespace allowlist
- confidence: sure

## Rotating Arabic text breaks joining in the canvas painter
- where: packages/text/src/markdownRenderer.ts:60 (paintTracked)
- scenario: Paint a styled run containing the Arabic word سلام with a nonzero glyph rotation. Each grapheme is passed to its own fillText or strokeText call, so the browser shapes its letters in isolation even though layout measured the joined word. The zero-rotation manual tracking path already groups joining letters.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: each rotated grapheme is shaped in a separate canvas call
- confidence: sure

## Canvas wrap measures tabs in a different order than it paints them
- where: packages/text/src/markdownLines.ts:64 (createLineSetter)
- scenario: With bidi registered, lay out a right-to-left line containing two differently sized words separated by a tab. The logical leading word determines the tab advance during wrapping, but the visual leading word determines it during setLine. For example, with word widths 30 and 50 and a 40-unit tab interval, the two totals are 90 and 110. A 100-unit limit can admit a line the painter sets at 110.
- evidence: read
- severity: medium
- fix: packages/text/src/markdownText.ts
- size: design
- cause: logical-order wrap measurement and visual-order tab placement
- confidence: sure

## Rotated canvas painting measures a split combining mark in isolation
- where: packages/text/src/markdownRenderer.ts:84 (clusterPens)
- scenario: Lay out "e" in one styled run and "\u0301B" in the next, with nonzero tracking and rotation in the second run. Layout counts the grapheme ending at the acute and budgets tracking for it. Rotated painting segments the second piece in isolation and measures the mark as a separate glyph, so the mark can acquire a dotted circle and an advance and push B away from the position the layout budgeted.
- evidence: read
- severity: medium
- fix: packages/text/src/markdownLines.ts, packages/text/src/markdownSequence.ts
- size: design
- cause: grapheme boundaries lost between layout and paint
- confidence: likely

## A backward advance can make the final caret offset unreachable
- where: packages/text/src/hitTest.ts:99 (caretIndexAt)
- scenario: Lay out two LTR letters with mixed sizes and tight negative tracking so their successive pen positions are 0, 10, and 4. The first cell spans 0–10 and captures every click in that range. The second spans 4–10 and maps its left edge to offset 2, but the sweep never reaches that edge. The right-edge fallback also returns offset 1, so there is no horizontal click on the line that reaches offset 2.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: first matching interval masks caret stops inside overlapping cells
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

<!-- done: 5 findings, files read: 13 -->
