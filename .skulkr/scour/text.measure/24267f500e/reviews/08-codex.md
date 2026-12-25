## Markdown wrapping measures tabs in a different order from placement
- where: packages/text/src/markdownText.ts:171 (layoutCanvasRuns)
- scenario: Register a bidi engine and lay out an RTL run containing "א\tב גד" with 10-unit letters and spaces, tabSize 4, and maxWidth 85. The unbroken candidate measures 80 in logical order (10, tab to 40, then 40), so it fits. In visual order the 40-unit stretch precedes the tab, which then goes to 80, and the final letter ends at 90. The line can break at the space and should fit the limit.
- evidence: read
- severity: medium
- fix: packages/text/src/markdownLines.ts
- size: design
- cause: logical-order tab stops during wrapping and visual-order tab stops during placement
- confidence: sure

## Cheap text bounds can plot a line box narrower than its glyph advances
- where: packages/text/src/measure/lineBounds.ts:29 (textLineBounds)
- scenario: Register a BMFont for a lettering face with 32-unit em, A and B at 16-unit advances, and 24 units of positive A-to-B kerning. At fontSize 32, unwrapped "AB" reaches x=56 in the actual line box. The cheap right edge is x=51.2 (32 × 1.1 + 16), so picking can reject the final 4.8 units before testing the actual box.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: fixed shaping and kerning margin used as an upper bound
- confidence: sure

## The advance cache retains every requested font family until registry generation changes
- where: packages/text/src/measure/lineBounds.ts:55 (advancesOf)
- scenario: A long-lived editor loads and closes documents with different authored font family names while its installed font set stays stable. Each requested family, including a missing name served by the same fallback face, leaves a dedicated 592-entry Float64Array and character map behind. Closing the document cannot reclaim the entry.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unbounded cache keyed on requested family
- confidence: sure

## Measuring tab-delimited multiline text repeatedly scans earlier rows' tabs
- where: packages/text/src/measure/measureText.ts:102 (measureText)
- scenario: Measure pasted TSV with 20,000 rows and one tab per row, even at Infinity. While constructing the spans, widthWithTabs starts at the first tab each time and skips every preceding row's tab. This performs roughly 200 million redundant tab visits in addition to measuring the spans. Each row only needs tabs in its own range.
- evidence: read
- severity: medium
- fix: packages/text/src/layout/tabStops.ts
- size: function
- cause: tab search starts from zero for every span
- confidence: sure

## Files read

packages/text/src/markdownText.ts
packages/text/src/measure/graphemes.ts
packages/text/src/measure/lineBounds.ts
packages/text/src/measure/lineBoxes.ts
packages/text/src/measure/measureText.ts
packages/text/src/measure/measureTextBounds.ts
packages/text/src/measure/verticalAlign.ts
packages/text/src/pbt.fixture.ts
packages/text/src/pose.ts
packages/text/src/renderLabel.ts

<!-- done: 4 findings, files read: 10 -->
