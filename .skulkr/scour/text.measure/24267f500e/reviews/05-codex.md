## Markdown tab runs can show a font's visible space glyph
- where: packages/text/src/markdownText.ts:209 (layoutCanvasRuns)
- scenario: Render 'a\tb' with tabSize: 0 in a font whose space glyph is visible, such as an editor font that marks whitespace. The tab is allocated zero width but its positioned text still reaches fillText, which converts it to a space and paints a glyph at the same x as 'b'. The tab should contribute only its calculated advance and any decoration over that advance.
- evidence: read
- severity: low
- fix: packages/text/src/markdownRenderer.ts
- size: line
- cause: tab advance and drawable text share one run
- confidence: sure

## Measuring with native canvas letter spacing counts tracking twice
- where: packages/text/src/measure/measureText.ts:38 (measuredWidth)
- scenario: Set ctx.letterSpacing to '2px' and measure 'abc' with a resolved style whose letterSpacing is 2. The native glyph width already includes tracking and measuredWidth adds another 6 units, which can wrap a line early. The direct measureText(' ') at line 81 has the same problem for tab stops. Measurement should add the style's tracking once.
- evidence: read
- severity: medium
- size: function
- cause: canvas width assumed to exclude tracking
- confidence: sure

## Rendering a label discards the caller's unfinished canvas path
- where: packages/text/src/renderLabel.ts:51 (renderLabel)
- scenario: Build a polyline, call renderLabel, then call ctx.stroke() to finish drawing the polyline. The stroke draws the pill path instead because beginPath discards the polyline and canvas save/restore does not preserve the current path.
- evidence: read
- severity: medium
- size: line
- cause: pill built in the caller's current path
- confidence: sure

## A throwing label renderer leaves the canvas state stack unbalanced
- where: packages/text/src/renderLabel.ts:56 (renderLabel)
- scenario: A custom renderText callback throws and the scene catches the error to continue painting. The saved frame stays on the stack and the next draw inherits the label's font, alignment, baseline and paint. The label should restore the state even when painting fails.
- evidence: read
- severity: low
- size: function
- cause: restore runs only on successful paint
- confidence: sure

## Styling half of a grapheme adds a second tracking gap to markdown layout
- where: packages/text/src/markdownText.ts:182 (layoutCanvasRuns)
- scenario: Give a rich-text editor's runs { text: 'e', letterSpacing: 4 } and { text: '\u0301x', bold: true, letterSpacing: 4 } to the markdown layout. It counts three clusters and adds 12px. The displayed sequence has two clusters and should add 8px, as the GL layout does by finding the cluster ends across runs. The inflated width can wrap early.
- evidence: read
- severity: medium
- size: function
- cause: grapheme segmentation resets at every piece
- confidence: sure

## Markdown ignores the size of the newline that creates an empty line
- where: packages/text/src/markdownText.ts:241 (layoutCanvasRuns)
- scenario: Lay out [{ text: '\n\nTitle', fontSize: 32 }] with a base size of 16. Both blank lines are measured at 16 times the line-height factor, so the title starts too high. Each should take the 32px size of its closing newline, as the GL layout does.
- evidence: read
- severity: medium
- size: function
- cause: blank lines discard their closing run's metrics
- confidence: sure

## Text line rectangles include hanging spaces and tabs
- where: packages/text/src/measure/lineBoxes.ts:42 (textLineBoxes)
- scenario: Center a text pose containing 'Title\t' or 'Title   '. Layout centers the visible text but line.x1 still includes the trailing advances. Picking or clipping with the returned rectangle includes the empty tail, potentially several spaces wide. A line of only spaces can also produce a rectangle with includeEmpty omitted.
- evidence: read
- severity: medium
- fix: packages/text/src/layout/layoutLines.ts, packages/text/src/layout/layoutColumns.ts
- size: design
- cause: caret extents reused as visible line extents
- confidence: sure

## Text bounds use the wrap width to justify even when the rendered command uses a different box width
- where: packages/text/src/measure/measureTextBounds.ts:38 (measureTextBounds)
- scenario: Render justified text with a command maxWidth of 100 and width of 200, choosing words so the first wrapped line has two words and a gap. The renderer spreads that line to 200. The measurement can take maxWidth of 100 but has no alignment-width option, so the corresponding justified line measures 100.
- evidence: read
- severity: low
- size: function
- cause: separate alignment width missing from measurement options
- confidence: sure

## Overlapping property-font setup leaves global canvas and network mocks installed
- where: packages/text/src/pbt.fixture.ts:135 (registerPropertyFont)
- scenario: Start two registerPropertyFont calls together, such as in concurrent test setup. The second saves the first call's mocks. If the first settles before the second, the first restores the originals and the second subsequently restores the first call's mocks, leaving later tests with stubbed fetch and image decoding.
- evidence: read
- severity: low
- size: function
- cause: asynchronous global mocks restored independently
- confidence: sure

## Rotated markdown runs are measured with kerning but painted with unkerned pen positions
- where: packages/text/src/markdownText.ts:182 (layoutCanvasRuns)
- scenario: Render a rotated 'AV' run followed by a differently styled 'B' in a font that kerns AV. The layout measures AV as a pair and places B using the kerned width. The rotation path places V using the standalone advance of A, so the glyphs lose their normal positions and the gap before B is too small. Rotating a glyph should keep its pen position.
- evidence: read
- severity: medium
- fix: packages/text/src/markdownRenderer.ts
- size: function
- cause: whole-run shaping for layout and isolated clusters for rotation
- confidence: sure

## Invisible discretionary hyphens add tracking to 2D wrap widths
- where: packages/text/src/measure/measureText.ts:39 (measuredWidth)
- scenario: Measure 'co\u00adoperate' with 4px tracking and enough width to leave the word intact. Even if the font gives the soft hyphen zero advance, the width includes an additional 4px compared with 'cooperate'. The same count in markdown can cause an earlier wrap or put a following run 4px farther away. An unbroken discretionary hyphen is documented to take no room.
- evidence: read
- severity: low
- fix: packages/text/src/markdownText.ts, packages/text/src/layout/layoutEntries.ts
- size: function
- cause: invisible soft hyphen counted as a tracked grapheme
- confidence: sure

## Text picking drops painted lines with zero or negative net advance
- where: packages/text/src/measure/lineBoxes.ts:42 (textLineBoxes)
- scenario: Use the Inter fixture at size 32 and set a single 'A' to letterSpacing: -23, cancelling the glyph's 23-unit advance. The glyph still draws its 22-unit ink quad, but line.x1 equals line.x0 and textLineBoxes skips it even when the caller supplies picking padding. The line should remain pickable.
- evidence: read
- severity: low
- size: design
- cause: nonpositive pen advance treated as an empty line
- confidence: sure

## Plain canvas measurement wraps the source case instead of the requested display case
- where: packages/text/src/measure/measureText.ts:78 (measureText)
- scenario: Measure 'straße heute' with textTransform: 'uppercase' and a width between the advances of the original and 'STRASSE HEUTE' in the chosen font. The code measures and returns the lowercase source as one line, while the transformed display wraps. The paint spans and widths need to use the transformed text while lineStarts still reports source offsets.
- evidence: read
- severity: medium
- size: function
- cause: raw source slices passed directly to measuring and paint spans
- confidence: sure

## Styled right-to-left markdown runs are positioned in logical order
- where: packages/text/src/markdownText.ts:205 (layoutCanvasRuns)
- scenario: Render two Hebrew words as separate runs, with the first bold, using a right-to-left canvas. Canvas reorders characters within each fillText call, but the layout places the first word at the smaller x and the second to its right. The first word should occupy the right-hand position.
- evidence: read
- severity: medium
- fix: packages/text/src/markdownRenderer.ts
- size: design
- cause: run placement has no paragraph bidi ordering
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

<!-- done: 14 findings, files read: 9 -->
