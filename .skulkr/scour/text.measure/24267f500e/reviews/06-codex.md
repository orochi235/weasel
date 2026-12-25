## A face's cheap bounds can retain every requested font weight
- where: packages/text/src/measure/lineBounds.ts:60 (advancesOf)
- scenario: A variable-font editor previews fractional weights while a text node is in the scene. Each distinct numeric weight allocates and retains another roughly 4.6 KiB Latin advance table, even when the requests resolve to the same registered face. Removing the node leaves the tables reachable until the process-wide font generation changes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unbounded cache keyed by requested face
- confidence: sure

## Cheap bounds can underestimate positive kerning
- where: packages/text/src/measure/lineBounds.ts:239 (textLineBounds)
- scenario: Register a BMFont with half-em advances and a quarter-em positive kern on a pair such as A–B. A label containing six repetitions of AB has at least 7.5 em of advance in the exact layout, while the cheap bound allows 7.1 em. The right end can be excluded from the broad-phase hit test in the text painter. BMFont pair adjustments are used directly by layoutEntries, with no ceiling corresponding to the cheap bound's margin.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: fixed heuristic margin in place of a kerning bound
- confidence: sure

## Cheap bounds can measure a different discretionary hyphen from the one painted
- where: packages/text/src/measure/lineBounds.ts:83 (measure)
- scenario: Wrap 'Sil\u00adbe' at 1.8 em with half-em letters, a 1.2 em baked ASCII hyphen, no baked U+2010, and a 0.2 em fallback U+2010. The first line ends at the soft hyphen and extends to 2.7 em with the baked glyph. The cheap bound uses the fallback glyph and estimates 2.37 em for the longest word.
- evidence: read
- severity: low
- fix: packages/text/src/layout/layoutEntries.ts
- size: function
- cause: different native-versus-fallback glyph priority
- confidence: sure

## RTL Markdown tabs can overflow a line that passed wrapping
- where: packages/text/src/markdownText.ts:171 (layoutCanvasRuns)
- scenario: With a bidi engine, lay out 'אבגדהו\tזח' at 110 px with 10 px letters and spaces and an eight-space tab stop. The logical-order width test fits both words at 100 px. In visual order, the two-letter word goes first, the tab advances to 80 px, and the six-letter word ends at 140 px. There is a valid break after the tab, so this overflow is avoidable.
- evidence: read
- severity: medium
- fix: packages/text/src/markdownLines.ts
- size: function
- cause: tab widths computed in different orders for wrapping and placement
- confidence: sure

## A pill's default dimensions can disagree with its custom text renderer
- where: packages/text/src/renderLabel.ts:44 (renderLabel)
- scenario: Pass the renderer from createMarkdownRenderer for a two-line label such as 'Name\nValue', without overriding the pill's height. The renderer paints two lines, but the pill uses one font size for its content height, so the second line falls outside the background.
- evidence: read
- severity: low
- fix:
- size: design
- cause: drawing callback supplies no dimensions to automatic background sizing
- confidence: sure

## A separately styled newline changes the height of preceding Markdown text
- where: packages/text/src/markdownText.ts:180 (layoutCanvasRuns)
- scenario: Lay out runs [{ text: 'First' }, { text: '\n', fontSize: 48 }, { text: 'Second' }] at the inherited size 16. The Markdown path includes the 48 px break in the first nonempty line's height and pushes the second line down. GL uses the break's size only for an empty line and holds the first line at 16 px. The same styled content gets different line spacing.
- evidence: read
- severity: medium
- fix: packages/text/src/markdownLines.ts
- size: function
- cause: line-height span includes the terminating hard break on nonempty lines
- confidence: sure

## Standalone zero-width break markers receive tracking in 2D measurement
- where: packages/text/src/measure/measureText.ts:40 (measuredWidth)
- scenario: Measure a string such as 'a\u200bb' with positive tracking and a face with no glyph for the zero-width space. Canvas gives the marker zero glyph advance, but the count adds a tracking unit for it. GL leaves the missing glyph's slot untracked. The difference can push the following text to another line at the marker in 2D while GL keeps it on the first line.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: tracking is charged for a breakpoint with no glyph advance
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

<!-- done: 7 findings, files read: 10 -->
