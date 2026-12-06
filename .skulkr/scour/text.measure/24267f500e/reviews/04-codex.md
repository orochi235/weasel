## Canvas small caps separate combining marks from their base letter
- where: packages/text/src/markdownText.ts:118 (segmentsOf)
- scenario: Lay out a small-caps run containing decomposed French `"e\u0301"` in a face without native small caps. The capital E becomes a reduced-size piece and the acute becomes a separate full-size canvas draw starting after E's advance. The accent should shape with E as one grapheme at the reduced size. Tracking also counts two clusters instead of one.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: small-caps pieces split at code-point size changes inside graphemes
- confidence: sure

## Blank lines lose the size of their styled newline
- where: packages/text/src/markdownText.ts:216 (layoutCanvasRuns, commitLine)
- scenario: Lay out runs `[{ text: 'A\n' }, { text: '\n', fontSize: 40 }, { text: 'B' }]` at base size 10. The middle line is 13 px high at the default line-height multiplier and B starts too high. The only style on that empty line is its 40 px newline, which holds a 52 px line in the GL layout.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: line sizing only sees pieces that are painted
- confidence: sure

## Styled RTL runs are placed in left-to-right order
- where: packages/text/src/markdownText.ts:201 (layoutCanvasRuns, commitLine)
- scenario: Render a Hebrew sentence with its first word bold and its second word plain on a Canvas context whose direction is RTL. Shaping can reverse the letters within each separate Canvas draw, but the layout positions the first word on the left and the second on the right. The two runs should keep the same reading order as the sentence without the bold boundary.
- evidence: read
- severity: medium
- fix: packages/text/src/markdownRenderer.ts
- size: design
- cause: visual placement uses logical run order and the layout receives no paragraph direction
- confidence: sure

## Canvas measurement counts native letter spacing on top of style tracking
- where: packages/text/src/measure/measureText.ts:38 (measuredWidth)
- scenario: Paint with a Canvas context that has `letterSpacing = '2px'`, and call `measureText` using a resolved style with 2 px tracking. Canvas already includes its tracking in `ctx.measureText`, then the helper adds another 2 px per cluster. Text can wrap early and spans after tabs can start at the wrong stop. The glyph-only measure should be taken with native tracking disabled, then the style's tracking applied once.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: native Canvas spacing is assumed to be zero for text and tab-space measurement
- confidence: sure

## The soft-hyphen fit check measures across tabs that layout splits
- where: packages/text/src/measure/measureText.ts:87 (measureText)
- scenario: Measure a line that ends at a candidate soft hyphen immediately after an internal tab, with a font that kerns a space and a hyphen. The tabbed width measures the suffix on its own at the next stop. The hyphen delta instead measures the entire string through the tab, which Canvas normalizes to a space, and can include space-to-hyphen kerning absent from the painted suffix. At a width between those results the fit check makes the wrong break decision.
- evidence: read
- severity: low
- fix:
- size: function
- cause: hyphen delta uses the whole line instead of the last tab-delimited span
- confidence: likely

## Tight negative tracking can make visible lines disappear from picking
- where: packages/text/src/measure/lineBoxes.ts:42 (textLineBoxes)
- scenario: Set a label containing a narrow glyph such as `i` to negative letter spacing equal to its advance. The painter still draws the glyph at the original pen position, but the line's final pen equals its start and `textLineBoxes` discards the line even when picking requests positive padding. Stronger negative spacing can also return a negative-width rectangle with `includeEmpty` enabled. The line box should account for the occupied span of a line whose pen stalls or moves backward.
- evidence: read
- severity: medium
- fix: packages/text/src/layout/layoutLines.ts
- size: function
- cause: final pen displacement is used as the occupied horizontal extent
- confidence: sure

## Drawing a label destroys the caller's current Canvas path
- where: packages/text/src/renderLabel.ts:50 (renderLabel)
- scenario: Start a Canvas path, add a segment, call `renderLabel`, then add another segment and stroke the original path. `beginPath` clears the first segment and the pill path remains in the current path because Canvas save and restore do not preserve paths. Drawing the label should leave the caller's path intact.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: pill geometry is drawn into the context's current path
- confidence: sure

## A throwing label renderer leaves Canvas state pushed and modified
- where: packages/text/src/renderLabel.ts:56 (renderLabel)
- scenario: Supply a custom `renderText` callback that throws and catch the error outside `renderLabel` to continue painting. The saved Canvas state remains on the stack and the label's font, alignment, baseline and fill style remain active. Retrying repeats the leaked save. The wrapper should restore its saved state when painting fails.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: context restore only runs on successful return
- confidence: sure

## Authored run boundaries can add tracking inside a single grapheme
- where: packages/text/src/markdownText.ts:182 (layoutCanvasRuns, pieceWidth)
- scenario: Lay out `[{ text: 'e' }, { text: '\u0301x', underline: true }]` with 3 px tracking. The base, the leading mark on the next run, and x count as three tracking slots, so the base gets a gap before its combining mark. There are two clusters in the joined text, and the GL path adds no tracking until the mark has been reached. This also affects stored formatting ranges that split a cluster without changing its font.
- evidence: read
- severity: medium
- fix: packages/text/src/markdownRenderer.ts
- size: design
- cause: tracking segments each styled piece in isolation
- confidence: sure

## The property font helper creates a global it claims to restore
- where: packages/text/src/pbt.fixture.ts:135 (registerPropertyFont)
- scenario: In a Node or jsdom test environment with no `createImageBitmap` property, await `registerPropertyFont()`. The final assignment leaves an own property with value undefined, so a later feature check using `'createImageBitmap' in globalThis` changes from false to true. Restore property absence along with the property's value.
- evidence: read
- severity: low
- fix:
- size: function
- cause: global stubs save values without preserving property presence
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

<!-- done: 10 findings, files read: 9 -->
