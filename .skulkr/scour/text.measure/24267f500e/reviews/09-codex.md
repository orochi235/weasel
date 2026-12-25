## Cheap bounds use the original size of shrink-to-fit text
- where: packages/text/src/measure/lineBounds.ts:235 (textLineBounds)
- scenario: Set a long, unwrapped headline in a small box with fit 'shrink'. textLineBoxes lays it out at the fitted size, but textLineBounds returns the original headline's much larger extent. textPainter uses that extent for overflow, so a fitted headline can be treated as overflowing far outside its box.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: fit mode ignored
- confidence: sure

## Cheap bounds count CRLF as two hard breaks
- where: packages/text/src/measure/lineBounds.ts:181 (addText)
- scenario: Paste a Windows address with CRLF between its three lines. The bounds tally five lines where layout produces three. Bottom alignment extends the reported extent two line heights above the actual block. A CR and LF in neighboring styled runs are also counted twice.
- evidence: read
- severity: low
- fix:
- size: function
- cause: hard breaks counted by code point
- confidence: sure

## Cheap bounds retain every requested font variant until font registration changes
- where: packages/text/src/measure/lineBounds.ts:67 (advancesOf)
- scenario: A long-lived document viewer opens documents with user-supplied font family names that resolve to the same registered fallback. Each distinct name used to compute a text bound keeps a separate 592-slot Float64Array and character map after that document closes. The entries accumulate while the registered fonts stay stable.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unbounded cache keyed by requested face
- confidence: sure

## Canvas rich text wraps using tab widths from the opposite order to painting
- where: packages/text/src/markdownText.ts:171 (layoutCanvasRuns)
- scenario: With registered bidi, a monospace measure of one unit per character, an eight-space tab and a width of nine, lay out Hebrew `אב\tג` in one run. Wrapping measures two characters, a tab to x=8 and one final character, so the line fits. The visual order starts with the single character, takes the tab to x=8 and sets the two-character run after it, returning a ten-unit line. Wrapping and placement should agree on the line width.
- evidence: read
- severity: medium
- fix: packages/text/src/markdownLines.ts
- size: design
- cause: logical tab positions used for visual wrap
- confidence: sure

## A styled newline inflates the preceding nonblank Canvas line
- where: packages/text/src/markdownText.ts:180 (layoutCanvasRuns)
- scenario: Lay out a 16 px run containing `A`, a 48 px run containing only a newline, then a 16 px run containing `B`. The first Canvas line is 48 px times the line-height multiplier because its sizing range extends to the next line's start and includes the newline. GL sizes the nonblank first line from `A` alone. Both count the break's size when it closes a blank line.
- evidence: read
- severity: medium
- fix: packages/text/src/markdownLines.ts
- size: function
- cause: hard break included in nonblank line sizing
- confidence: sure

## Measuring pasted tabular text repeatedly scans tabs on earlier lines
- where: packages/text/src/measure/measureText.ts:123 (measureText)
- scenario: Measure a tab-separated spreadsheet export with one tab per row and infinite wrap width. To produce each row's paint spans, widthWithTabs starts at the first tab in the entire input and skips all preceding rows' tabs. Ten thousand rows require about fifty million skipped-tab checks even without soft wrapping.
- evidence: read
- severity: medium
- fix: packages/text/src/layout/tabStops.ts
- size: function
- cause: tab enumeration restarts at the document beginning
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
