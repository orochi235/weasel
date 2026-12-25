## Cheap line bounds retain every font family queried in a stable font generation
- where: packages/text/src/measure/lineBounds.ts:67 (advancesOf)
- scenario: A long-lived editor previews imported text with distinct font-family lists, including unavailable names with the same fallback. Each list adds a separate face entry and a 592-element advance table, even after the documents close. A stable registry leaves the cache growing with every new family list.
- evidence: read
- severity: medium
- size: function
- cause: unbounded cache keyed by authored family
- confidence: sure

## A soft hyphen can make painted text wider than the cheap picking bounds
- where: packages/text/src/measure/lineBounds.ts:84 (measure)
- scenario: An imported display face supplies a wide ASCII hyphen and relies on font fallback for a narrow U+2010. Wrap a word at a soft hyphen near the right edge. The primary face's ASCII hyphen is drawn by `hyphenFor` in layoutEntries.ts, but the cheap bound counts the fallback U+2010 instead. With a large enough difference the line box protrudes from the candidate bounds and picking can reject it.
- evidence: read
- severity: medium
- size: function
- cause: different glyph fallback precedence from layout
- confidence: sure

## Fixed shaping allowance can exclude text from its own picking bounds
- where: packages/text/src/measure/lineBounds.ts:142 (addText)
- scenario: Register a display BMFont whose 32-unit atlas gives A and B advances of 16 and gives the A→B pair +8 kerning. The unwrapped label `ABABABABABABABAB` advances 320 units at size 32. The cheap bound, with left alignment and no tracking, is only 297.6 units wide. The final glyphs can fall outside the picking candidate box.
- evidence: read
- severity: medium
- size: design
- cause: empirical shaping allowance used as a guaranteed bound
- confidence: sure

## CRLF pastes inflate cheap line bounds by a row per newline
- where: packages/text/src/measure/lineBounds.ts:180 (addText)
- scenario: Paste a multiline Windows text snippet into a top-aligned node. A two-line `A\r\nB` produces three rows of cheap bounds, and every additional CRLF adds another surplus row. The spatial index receives the oversized box even though layout recognizes CRLF as a single break.
- evidence: read
- severity: low
- size: function
- cause: hard breaks counted by code point
- confidence: sure

## RTL markdown wraps using different tab advances from the ones it paints
- where: packages/text/src/markdownText.ts:171 (layoutCanvasRuns)
- scenario: With a bidi engine registered, use RTL text `א\tב ג` and a measure callback with 6-unit Alef, 3-unit Bet, 1-unit Gimel, 1-unit space and 10-unit tab stops. At a 15.5-unit wrap width, the logical measure is 15, so the layout keeps one line. In visual order Gimel, space and Bet precede the tab, which carries their 5-unit pen to 10 before the 6-unit Alef. The returned line is 16 units wide despite a break opportunity at the space.
- evidence: read
- severity: medium
- fix: packages/text/src/markdownLines.ts
- size: design
- cause: tab advance recalculated after visual reordering
- confidence: sure

## Measuring consecutive tabbed lines rescans earlier lines' tabs
- where: packages/text/src/measure/measureText.ts:103 (measureText)
- scenario: Measure a pasted TSV with thousands of short rows, even at infinite width. Every row's span emission calls `widthWithTabs` with the entire document's tab list, and that helper walks all earlier tabs before the first tab on this row. Doubling the row count roughly quadruples the aggregate scan, delaying measurement on the UI thread.
- evidence: read
- severity: medium
- fix: packages/text/src/layout/tabStops.ts
- size: function
- cause: per-line tab iteration restarts at document start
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

<!-- done: 6 findings, files read: 10 -->
