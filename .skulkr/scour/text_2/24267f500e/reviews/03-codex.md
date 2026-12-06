## Canvas rich text tracks a grapheme twice when a style boundary splits it
- where: packages/text/src/markdownText.ts:179 (layoutCanvasRuns)
- scenario: A styled run ends with `e` and the next begins with U+0301, with 4 px tracking on both. Canvas adds 8 px of tracking and offsets the accent run by the base's tracking. GL's joined grapheme boundaries add 4 px only after the accent. The extra gap can also change wrapping.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: grapheme segmentation restarts at each styled piece
- confidence: sure

## The Canvas rich-text layout's documented single-line mode still produces multiple lines
- where: packages/text/src/markdownText.ts:131 (layoutCanvasRuns)
- scenario: A caller passes Infinity as documented to lay out `A\nB` on one line. The function still emits two lines because wrapLines always honors hard breaks. The documentation should describe Infinity as disabling width-based wrapping.
- evidence: read
- severity: low
- fix:
- size: line
- cause: incorrect Infinity contract in documentation
- confidence: sure

## Canvas rich-text lines lose their font height when their only large run is whitespace
- where: packages/text/src/markdownText.ts:238 (layoutCanvasRuns)
- scenario: With a 16 px base size, put a newline in a 40 px run before a 16 px run containing "Next". The first line is 16 × lineHeight tall because its break produces no piece. GL uses the 40 px break entry to size that blank line. A large trailing space run likewise contributes no height on Canvas after hanging whitespace is removed, while GL preserves the run's vertical metrics.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: line height is derived only from paintable pieces
- confidence: sure

## Existing Canvas letter spacing is counted again during 2D text measurement
- where: packages/text/src/measure/measureText.ts:38 (measuredWidth)
- scenario: Measure tracked text on a context already configured with `ctx.letterSpacing = '4px'` for painting, with `style.letterSpacing = 4`. Canvas measureText already accounts for context spacing, then measuredWidth adds another 4 px per grapheme. Words can wrap prematurely, and the tab stops are also too wide because the space measurement at line 81 includes the context spacing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: canvas measurements assume native tracking is zero
- confidence: sure

## Soft-hyphen fitting can use a different shaping context from its painted span
- where: packages/text/src/measure/measureText.ts:87 (measureText)
- scenario: Measure `a\tb\u00adcd` with a font whose normalized space plus suffix has a contextual position adjustment when U+2010 appears. The discretionary hyphen delta measures from the start of the line across the tab, although the fit width and the draw spans shape `b‐` independently. Near the wrap threshold, the full-line delta can accept a break that does not fit or reject one that does.
- evidence: read
- severity: low
- fix:
- size: function
- cause: hyphen delta ignores the last tab boundary
- confidence: likely

## Visible text can lose its line box under negative tracking
- where: packages/text/src/measure/lineBoxes.ts:43 (textLineBoxes)
- scenario: Set a one-letter label in a font with a 10-unit glyph advance and letterSpacing of -10. The glyph still paints, but the laid-out pen ends where it starts. The default emptiness test discards the line, so consumers of the boxes cannot pick it. With even more negative tracking, includeEmpty can return a negative-width rectangle for the same visible glyph.
- evidence: read
- severity: medium
- fix: packages/text/src/layout/layoutLines.ts
- size: design
- cause: net pen advance is used as the emptiness and extent test
- confidence: sure

## A label erases the caller's current Canvas path
- where: packages/text/src/renderLabel.ts:50 (renderLabel)
- scenario: A caller starts a path, adds a polyline, draws a label, then calls stroke to finish its polyline. beginPath discards the polyline and roundRect leaves the pill as the current path, so the stroke outlines the pill. Canvas save and restore do not preserve the current path.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: pill construction mutates the context's current path
- confidence: sure

## A throwing label renderer leaves Canvas state saved and changed
- where: packages/text/src/renderLabel.ts:56 (renderLabel)
- scenario: A custom renderText throws while resolving its label and the caller catches the error to continue drawing. The saved state stays on the stack and subsequent drawing gets the label's font, alignment, baseline and fill. Negative cornerRadius also throws before restore.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: restore is skipped when label rendering throws
- confidence: sure

## Rich-text Canvas layout reverses the reading order across Hebrew style runs
- where: packages/text/src/markdownText.ts:205 (layoutCanvasRuns)
- scenario: Lay out Hebrew text as a regular run containing "שלום " followed by a bold run containing "עולם". The regular run occupies the left side and the bold run the right. Canvas can reorder letters inside each individual draw call, but the first word in the RTL paragraph belongs on the right. Setting the Canvas direction to RTL does not change the positions returned by this layout.
- evidence: read
- severity: medium
- fix: packages/text/src/markdownRenderer.ts
- size: design
- cause: styled pieces are positioned in logical order
- confidence: sure

## Whitespace-only rows are reported as occupied text line boxes
- where: packages/text/src/measure/lineBoxes.ts:42 (textLineBoxes)
- scenario: With the default options, lay out an unadorned text pose containing `Hello\n   \nWorld`. The middle row gets a pickable rectangle because GL keeps advances for the three trailing spaces for caret placement. The blank row has no visible text and should be omitted under the default includeEmpty behavior.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: caret advance is used to detect blank rows
- confidence: sure

## Overlapping property-font setup calls can leave the fetch and image mocks installed
- where: packages/text/src/pbt.fixture.ts:135 (registerPropertyFont)
- scenario: Two suites in one test worker invoke the helper concurrently, for example via Promise.all. The second call saves the first call's mocks as its originals. When the first returns before the second, the second's finally restores the mocks, and later tests see stubbed fetch and image decoding.
- evidence: read
- severity: low
- fix:
- size: function
- cause: concurrent calls snapshot and replace shared globals independently
- confidence: sure

## Files read

packages/text/src/markdownText.ts
packages/text/src/measure/graphemes.ts
packages/text/src/measure/lineBoxes.ts
packages/text/src/measure/measureText.ts
packages/text/src/measure/measureTextBounds.ts
packages/text/src/measure/verticalAlign.ts
packages/text/src/pbt.fixture.ts
packages/text/src/pose.ts
packages/text/src/renderLabel.ts

<!-- done: 11 findings, files read: 9 -->
