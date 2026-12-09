## Clicking below text ending in a newline places the caret before the newline
- where: packages/text/src/hitTest.ts:86 (caretIndexAt)
- scenario: Click below the rendered line of "A\n" → the last layout line ends at offset 1 because the hard break is excluded and the terminal empty line is omitted, so the click returns 1. The documented below-block clamp should return 2.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: last line end used as document end
- confidence: sure

## Fitting both axes omits the final empty line from the box height
- where: packages/text/src/fitBoxToText.ts:36 (fitBoxToText)
- scenario: Fit "A\n" with axis "both" → the shared layout emits one line and the returned height is the same as for "A". The helper documents height from the newline-split line count, which is two for this input.
- evidence: read
- severity: medium
- fix: packages/text/src/layout/lineBreak/wrapLines.ts, packages/text/src/layout/layoutLines.ts
- size: function
- cause: terminal empty line omitted by layout
- confidence: sure

## Outline conversion silently drops a fallback glyph while its atlas bake is pending
- where: packages/text/src/glyphOutlines.ts:137 (placedGlyphOutline)
- scenario: Convert bold text containing an em dash when bold resolves to a regular atlas with registered outlines, the atlas lacks the dash, and the dash falls back to a canvas bold face without outlines. While the fallback glyph has page -1, conversion returns a partial path. Once the same glyph bakes, conversion throws. Missing outline geometry should cause the same error in both states.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: outline failure gated on atlas quad readiness
- confidence: sure

## Joining runs lose the shaping effect of a joiner attached to a right-joining letter
- where: packages/text/src/joiningRuns.ts:42 (joiningRuns)
- scenario: Segment Arabic alef + U+200D ZERO WIDTH JOINER + beh into graphemes and place the resulting runs along a curve. The joiner is in the alef grapheme, so its joining ability is ignored and beh is shaped in a separate span. The joiner can connect to beh and should be shaped with it, even though alef cannot join to its following character.
- evidence: read
- severity: low
- fix:
- size: function
- cause: joining type read only from first code point
- confidence: sure

## Canvas measurement and per-cluster painting disagree on kerning
- where: packages/text/src/markdownRenderer.ts:64 (paintTracked)
- scenario: Render a rotated "AV" in a font with an AV kerning pair, or render tracked "AV" on a context without native letterSpacing. Layout measures the whole pair with kerning, but painting advances to V using the isolated A width. This misplaces V and can narrow the intended gap to the next run or make the pair exceed its reported width.
- evidence: read
- severity: medium
- fix: packages/text/src/markdownText.ts
- size: function
- cause: whole-run measurement paired with isolated cluster advances
- confidence: sure

## Canvas start and end alignment ignore inherited right-to-left direction
- where: packages/text/src/markdownRenderer.ts:102 (alignShare)
- scenario: Render a label with textAlign set to "start" on a canvas inside an RTL element and leave direction at its default "inherit". The renderer treats the anchor as the left edge and then forces left alignment for painting. The context's effective direction makes the start anchor the right edge.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: direction check ignores inherited direction
- confidence: sure

## Styled right-to-left Canvas text places runs in logical order
- where: packages/text/src/markdownRenderer.ts:150 (walk)
- scenario: Render two Hebrew words with the second bold on a context with direction "rtl". Canvas orders the characters inside each fillText call, but the renderer positions the first word to the left of the second, reversing the words in reading order. The line should resolve visual order across the style boundary.
- evidence: read
- severity: medium
- fix: packages/text/src/markdownText.ts
- size: design
- cause: visual ordering confined to individual Canvas calls
- confidence: sure

## Canvas fill pass ignores the ink specified by styled runs
- where: packages/text/src/markdownRenderer.ts:183 (renderer)
- scenario: Pass a run with a red solid fill and a run with fill set to null and a stroke, with no global color override. The fill renderer paints both runs white and uses white for their decoration rules. The first run should paint red and the second should omit its fill and fill rules.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fallback color selected without reading run fill
- confidence: sure

## Files read

packages/text/src/bakeTextFit.ts
packages/text/src/fitBoxToText.ts
packages/text/src/glyphOutlines.ts
packages/text/src/glyphTurn.ts
packages/text/src/hitTest.ts
packages/text/src/index.ts
packages/text/src/isTextData.ts
packages/text/src/joiningRuns.ts
packages/text/src/joiningTypes.gen.ts
packages/text/src/markdownRenderer.ts

<!-- done: 8 findings, files read: 10 -->
