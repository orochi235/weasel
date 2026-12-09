## Clicking below text that ends in a newline misses the end of the text
- where: packages/text/src/hitTest.ts:86 (caretIndexAt)
- scenario: For `"A\n"`, click below the drawn line. The wrap engine emits no final empty line, so the last line's source end is 1 and the caret lands before the newline. The documented clamp is to offset 2. The same issue affects CRLF and multiple trailing newlines.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: last laid-out line used as the source length
- confidence: sure

## Joining runs split Arabic after a right-joining letter with a ZWJ
- where: packages/text/src/joiningRuns.ts:42 (joiningRuns)
- scenario: Segment `"ا‍ب"` into graphemes and pass them to `joiningRuns`, as CurvedLabel does. The first grapheme is alef plus ZWJ. Its first code point is right-joining, so the boundary is split and beh is drawn without the join-causing ZWJ. The second grapheme must be shaped with the first so beh gets its joined form.
- evidence: read
- severity: low
- fix:
- size: function
- cause: joining type sampled only at the start of a grapheme
- confidence: sure

## Outline conversion silently drops an unbaked fallback glyph
- where: packages/text/src/glyphOutlines.ts:137 (placedGlyphOutline)
- scenario: Convert a run with registered outlines containing a character covered only by a dynamic fallback face without outlines. On the first conversion while the fallback tile is queued, `faceOutlineD` returns null and `hasGlyphQuad` is false because its page is negative. Conversion silently omits the character. Once the tile lands, converting the same text throws the missing-outlines error. The converter should report the missing outline in both states.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: outline failure gated on atlas tile readiness
- confidence: likely

## Cluster-by-cluster canvas painting uses different widths from layout
- where: packages/text/src/markdownRenderer.ts:65 (paintTracked)
- scenario: Paint a rotated `"AVA"` run followed by another run in a font that kerns A–V and V–A. Layout measures the whole string with kerning and places the next run at that width. The rotated painter advances by isolated cluster widths, losing both kerns and potentially overlapping the next run. The same mismatch occurs for nonzero tracking on contexts without native letter spacing. Wrapping, alignment and decoration lengths should use the advances the painter uses.
- evidence: read
- severity: medium
- fix: packages/text/src/markdownText.ts
- size: design
- cause: whole-run measurement paired with isolated-cluster drawing
- confidence: sure

## Markdown rendering ignores an explicit run fill
- where: packages/text/src/markdownRenderer.ts:183 (renderer)
- scenario: Pass two styled runs with red and blue solid fills and omit the global color override. Both runs and their decoration rules paint white. A run with an explicit null fill also paints white. The fill pass should use the run's fill when supplied.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fill chosen solely from global color and emphasis flags
- confidence: sure

## Start and end alignment resolve inherited RTL direction as LTR
- where: packages/text/src/markdownRenderer.ts:102 (alignShare)
- scenario: Put a canvas in an RTL element with its context's default `direction: 'inherit'` and `textAlign: 'start'`. Native canvas anchors the right edge at x. Markdown rendering treats the direction as LTR, switches the context to left alignment and anchors the left edge at x, shifting each line to the right by its width.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: inherited direction treated as explicit LTR
- confidence: sure

## A negative-width caret cell selects the wrong side of its midpoint
- where: packages/text/src/hitTest.ts:107 (caretIndexAt)
- scenario: Use a narrow Latin glyph with advance 4 and tracking −6, so its cell runs from x=0 back to x=−2. Click on the cell between x=−1 and x=0, with the box aligned so that interval is inside the pose. The right-half condition tests x against −2 and can never match within that half. A single-glyph line then falls through to the logical end, even though the click is closer to the leading caret at 0.
- evidence: read
- severity: low
- fix:
- size: function
- cause: hit-test inequalities assume nonnegative advances
- confidence: sure

## Styled RTL text reverses letters within runs but keeps runs in logical order
- where: packages/text/src/markdownRenderer.ts:148 (walk)
- scenario: On a context with explicit RTL direction, render Hebrew alef in one styled run and bet in a second styled run. The canvas sees each run separately, and the renderer puts alef on the left of bet because it always adds the logical run's x offset from the line's left edge. An unsplit Hebrew string paints alef on the right. Changing a run's style should preserve the line's visual reading order.
- evidence: read
- severity: medium
- fix: packages/text/src/markdownText.ts
- size: design
- cause: bidi reordering confined to each canvas draw call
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
