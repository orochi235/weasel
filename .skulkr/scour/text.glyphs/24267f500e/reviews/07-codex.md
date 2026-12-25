## Outline loading returns early for a whitespace-only run whose atlas is pending
- where: packages/text/src/glyphOutlines.ts:144 (assertRunsOutlinable)
- scenario: Export a run of underived spaces or tabs while its registered atlas is loading. The validator checks the pending atlas and throws with instructions to await loadTextOutlines. That helper returns immediately for whitespace-only runs because runNeedsFace is false, so the prescribed retry can still throw while the atlas is pending.
- evidence: read
- severity: low
- fix: packages/text/src/textToPath.ts
- size: function
- cause: Validation and loading use different predicates for whitespace
- confidence: sure

## Nonbreaking spaces require outline registration even when the font draws no ink
- where: packages/text/src/glyphOutlines.ts:85 (canInk)
- scenario: Export text whose main face has outlines and whose separately styled U+00A0 run uses an atlas-only face. The preflight throws no-outlines before layout even if that face's nonbreaking space has advance and zero ink. An ordinary space with those same glyph properties can contribute its advance without requiring outlines.
- evidence: read
- severity: low
- fix: packages/text/src/glyphOutlines.ts
- size: function
- cause: The run preflight recognizes only ASCII spaces and tabs as blank spacing
- confidence: sure

## Rotating Arabic clusters disconnects letters the layout measured as joined
- where: packages/text/src/markdownRenderer.ts:56 (paintTracked)
- scenario: Render an Arabic run such as سلام with a small nonzero rotate value. The layout measures the word together, while the rotation branch draws each grapheme with a separate fillText call. The browser draws isolated forms and loses contextual shaping, so glyph shapes and spacing diverge from the measured word.
- evidence: read
- severity: medium
- fix: packages/text/src/markdownRenderer.ts
- size: design
- cause: Rotation splits the input before browser shaping
- confidence: sure

## Negative tracking can move a merged caret cell's reported edges inward
- where: packages/text/src/hitTest.ts:24 (caretCells)
- scenario: Uppercase ß and apply tracking tight enough that both resulting S cells advance leftward. When the cells merge into one source character, the lower bound uses only their pens and the upper bound uses only their ends. For pens at 0 and -2 with advances of -2 each, the merged interval collapses to -2, losing the actual caret span from -4 to 0.
- evidence: read
- severity: low
- fix: packages/text/src/hitTest.ts
- size: function
- cause: The merge assumes that each nonzero advance points right
- confidence: sure

## Canvas line widths used for wrapping can disagree with painted tab stops in RTL text
- where: packages/text/src/markdownLines.ts:62 (createLineSetter)
- scenario: With bidi registered, use an RTL paragraph with unequal Hebrew spans separated by a tab. The wrap probe advances the tab from the first logical span, while setLine advances it from the first visual span. For logical span widths 30 and 10 and a tab interval of 40, the probe returns 50 and the visual line returns 70. A 60-unit wrap width can therefore admit a line the painter lays out 70 units wide.
- evidence: read
- severity: medium
- fix: packages/text/src/markdownText.ts
- size: design
- cause: Tab position is resolved in different orders during fitting and placement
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
