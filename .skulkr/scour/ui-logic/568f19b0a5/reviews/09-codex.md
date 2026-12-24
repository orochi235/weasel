## Moving a duplicated cut creates an extra boundary
- where: packages/ui-logic/src/cuts.ts:109 (withCutMoved)
- scenario: With rows a, b, c and cuts [b, b], the list shows one boundary before b because cutPlacesIn counts a repeated name once. Drag that boundary one gap down and the edit returns [c, b], so the original boundary remains and a second appears before c. Moving the visible boundary should leave one boundary before c.
- evidence: read
- severity: medium
- size: function
- cause: move updates only the first occurrence of a deduplicated cut
- confidence: sure

## Blank empty-state text adds a line box and a text baseline
- where: packages/ui-logic/src/rowList.ts:218 (measureEmpty)
- scenario: Pass an empty ItemList with empty="" or a string containing only spaces, for example to suppress the placeholder while loading. The DOM's empty container contributes its padding and no text line. Measurement collapses the string to empty, then wrapWords returns [''], so the box gains an extra line height and exposes a synthetic text baseline instead of its bottom edge.
- evidence: read
- severity: medium
- size: function
- cause: empty normalized text is counted as a line
- confidence: sure

## Group heads and empty messages miss ordinary non-space line breaks
- where: packages/ui-logic/src/rowListParts.ts:100 (wrapWords)
- scenario: Give a narrow vertical ItemList a Japanese group title such as 新しいレイヤーを追加. The DOM head wraps between characters at ordinary line-break opportunities. Measurement treats the whole title as one word, reserves one line, and places the next row too high. The empty placeholder takes the same wrapping path.
- evidence: read
- severity: medium
- size: function
- cause: wrapping considers ASCII spaces alone
- confidence: sure

## A group heading above the first row is skipped when deciding the list baseline
- where: packages/ui-logic/src/rowList.ts:271 (measureRowList)
- scenario: Measure a vertical ItemList with renderGroup returning 'Layers' for the first group. The heading is the first flex item with a text baseline, so baseline alignment uses the heading. Measurement returns the first row label's baseline, shifted down by the full heading and the row gap.
- evidence: read
- severity: medium
- fix: packages/ui-logic/src/rowList.test.ts
- size: function
- cause: baseline is taken unconditionally from the first row
- confidence: likely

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
