## Moving a duplicated cut leaves a cut at its original gap
- where: packages/ui-logic/src/cuts.ts:102 (withCutMoved)
- scenario: With rows A, B, C and cuts ['B', 'B'], rendering shows one cut above B because duplicate names count once. Moving it above C changes the array to ['C', 'B'], making two visible cuts and leaving the old group boundary in place. The single visible cut should move to C.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: movement rewrites one slot while visibility deduplicates by name
- confidence: sure

## Group headings and empty messages fail to wrap ordinary Japanese or Chinese text
- where: packages/ui-logic/src/rowListParts.ts:97 (wrapWords)
- scenario: Put a Japanese group heading or empty-state message without spaces into a narrow fixed-width list. The DOM's normal line breaking can wrap between ideographs, but the shared measurer treats the whole message as one word, returns one line, and understates the height. In the HUD list the result can be ellipsized instead of continuing to the next line.
- evidence: read
- severity: medium
- fix: packages/ui-logic/src/rowList.ts
- size: function
- cause: only ASCII spaces provide wrap opportunities
- confidence: sure

## An explicitly blank empty state still takes up a full text line
- where: packages/ui-logic/src/rowList.ts:218 (measureEmpty)
- scenario: An empty list with empty set to '' or ordinary spaces has no text in the DOM, so the block has only its padding. Measurement gets [''] back from wrapWords, adds a full line height, and returns a text baseline. The measured height should match the padded empty block and its baseline should be the bottom edge.
- evidence: read
- severity: low
- fix:
- size: function
- cause: empty wrapped line treated as rendered text
- confidence: sure

## A textual group head is skipped when measuring the list's first baseline
- where: packages/ui-logic/src/rowList.ts:271 (measureRowList)
- scenario: Measure a column whose first group is headed "Layers" above a row labeled "Background". The reported baseline is inside the Background row, below the entire heading. A parent lining up the first text baselines uses the wrong offset because the first line belongs to Layers.
- evidence: read
- severity: low
- fix:
- size: function
- cause: first baseline obtained from the row array instead of the first textual part
- confidence: sure

## Files read
packages/ui-logic/src/button.ts
packages/ui-logic/src/controlSize.ts
packages/ui-logic/src/cuts.ts
packages/ui-logic/src/focus.ts
packages/ui-logic/src/hold.ts
packages/ui-logic/src/index.ts
packages/ui-logic/src/measure.ts
packages/ui-logic/src/menuPanel.ts
packages/ui-logic/src/pbt.fixture.ts
packages/ui-logic/src/rowList.ts
packages/ui-logic/src/rowListParts.ts

<!-- done: 4 findings, files read: 11 -->
