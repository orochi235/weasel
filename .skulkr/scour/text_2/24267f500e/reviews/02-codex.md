## Markdown tracking counts clusters split across styled runs twice
- where: packages/text/src/markdownText.ts:179 (layoutCanvasRuns, pieceWidth)
- scenario: Pass separate runs for a base `e` and its combining acute accent, with 2px tracking on both. Measuring each piece's clusters independently charges 4px for the single cluster, which can force an extra wrap. The GL layout checks cluster ends across run boundaries and charges 2px.
- evidence: read
- severity: medium
- fix: packages/text/src/markdownRenderer.ts
- size: design
- cause: grapheme boundaries calculated separately per run
- confidence: sure

## Synthesized markdown small caps separate combining accents from their letters
- where: packages/text/src/markdownText.ts:118 (segmentsOf)
- scenario: A small-caps run containing decomposed `e\u0301` in a face without native small caps emits a small `E` piece and a separate full-size accent piece. The accent is measured and painted at a different pen position and cannot attach to the E. With tracking enabled the single cluster also gets two spacing increments. The composed spelling `é` stays together.
- evidence: read
- severity: medium
- fix: packages/text/src/runs/smallCaps.ts
- size: function
- cause: synthesized size changes split grapheme clusters
- confidence: sure

## Canvas context tracking is included on top of the requested tracking
- where: packages/text/src/measure/measureText.ts:38 (measuredWidth)
- scenario: Reuse a context with its font correctly set and `ctx.letterSpacing = '2px'`, then measure with a style whose tracking is 2px. Native measurement includes the context's spacing, and the helper adds the style's spacing again. A line can wrap earlier, and a tab stop also incorporates the context spacing through the separate space measurement.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: glyph measurement inherits native canvas letter spacing
- confidence: sure

## Line-box measurement discards painted text with zero or negative net advance
- where: packages/text/src/measure/lineBoxes.ts:42 (textLineBoxes)
- scenario: Use a registered face where `A` advances 23 units, then lay out a pose containing `A` with letterSpacing of -23. The glyph still paints at its original size but its line's end equals its start. The default call drops the line before applying even an explicit picking padding. With more negative tracking, includeEmpty can produce an inverted rectangle.
- evidence: read
- severity: medium
- fix: packages/text/src/layout/layoutLines.ts
- size: design
- cause: net pen advance doubles as visibility and spatial extent
- confidence: sure

## Markdown places right-to-left styled runs in left-to-right order
- where: packages/text/src/markdownText.ts:205 (layoutCanvasRuns, commitLine)
- scenario: Render Hebrew `שלום עולם` with the first word bold and the second plain on a canvas with RTL direction. Canvas orders glyphs within each fillText call, but layout has already assigned the first run the leftmost x and the second run the rightmost x. The styled words therefore read in reverse order, even though a single unstyled run reads correctly.
- evidence: read
- severity: medium
- fix: packages/text/src/markdownRenderer.ts
- size: design
- cause: visual placement walks logical run order
- confidence: sure

## Wrapping a long markdown line repeatedly rebuilds and measures its entire prefix
- where: packages/text/src/markdownText.ts:227 (layoutCanvasRuns, flatWidth)
- scenario: Lay out a long space-separated transcript with a finite box wide enough to accommodate most of it on one line. At each word boundary, the wrapper requests the width from the line start, and piecesOf walks and allocates across every code point seen so far. Doubling the line length quadruples this work even with a constant-time measurement callback, so long imported text can stall an interactive layout.
- evidence: read
- severity: medium
- fix: packages/text/src/layout/lineBreak/wrapLines.ts
- size: design
- cause: whole-prefix reconstruction at every opportunity
- confidence: sure

## Drawing a label replaces the caller's pending canvas path
- where: packages/text/src/renderLabel.ts:50 (renderLabel)
- scenario: A caller builds a line with beginPath, moveTo and lineTo, draws a label, then calls stroke on its line. The helper resets the current path and leaves its pill in that path. Canvas save and restore exclude the current path, so stroke outlines the pill and the caller's line is lost.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pill uses the shared current path
- confidence: sure

## An exception from a label text renderer leaks canvas state
- where: packages/text/src/renderLabel.ts:56 (renderLabel)
- scenario: Supply a renderText callback that throws when its font data is unavailable and recover in the caller to continue drawing. The helper skips restore, leaving its own save on the stack and its font, baseline, alignment and fill active. Subsequent drawing uses the leaked state and a later restore can pop the wrong frame.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: restore only runs on the success path
- confidence: sure

## Negative tracking can give a markdown block a negative width
- where: packages/text/src/markdownText.ts:245 (layoutCanvasRuns)
- scenario: Set tracking to -8px and measure a single `i` with a 3px glyph advance. The visible glyph draws at the line origin, but the reported block width is -5px. That width can invert a tightly sized background or shift the glyph to the right of a centered label's anchor.
- evidence: read
- severity: medium
- fix: packages/text/src/markdownRenderer.ts
- size: design
- cause: signed final pen position reported as block width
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
<!-- done: 9 findings, files read: 9 -->
