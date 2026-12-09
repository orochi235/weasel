## Clicking below text that ends in a newline lands before the newline
- where: packages/text/src/hitTest.ts:86 (caretIndexAt)
- scenario: Click below the last visible line of `"Hello\n"`. The wrapper emits the line containing Hello and omits the terminal empty line. The hit test returns that line's srcEnd, 5, whereas its documented below-text clamp is 6. A caller inserting at the returned offset inserts before the newline.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: visible line end used as source text end
- confidence: sure

## A joiner attached to a right-joining Arabic letter loses its effect on the following letter
- where: packages/text/src/joiningRuns.ts:42 (joiningRuns)
- scenario: For the graphemes `['ا\u200d', 'ب']`, the alef's right-joining type prevents merging across the boundary. The trailing ZWJ is join-causing and should connect to the following beh even though alef itself cannot connect forward. In CurvedLabel the split puts beh in its own span, where it loses the connection.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: first code point used for both edges of the grapheme
- confidence: sure

## Rotated Canvas runs lose kerning and can overlap the next run
- where: packages/text/src/markdownRenderer.ts:65 (paintTracked)
- scenario: Draw a rotated `AV` run followed by another run using a font with AV kerning. Layout measures the pair with kerning but painting advances from the isolated A width, placing V too far right. The following run and decoration endpoints still use the kerned width.
- evidence: read
- severity: medium
- fix: packages/text/src/markdownText.ts
- size: function
- cause: whole-run measurement paired with isolated grapheme advances
- confidence: sure

## Tracking on older Canvas contexts splits Arabic joining across letters
- where: packages/text/src/markdownRenderer.ts:78 (paintTracked)
- scenario: Render Arabic `سلام` with nonzero letterSpacing on a Canvas context without native letterSpacing. It measures the joined word and paints each grapheme individually in logical order from left to right, producing isolated letter forms and the wrong visual order.
- evidence: read
- severity: medium
- fix: packages/text/src/markdownText.ts
- size: design
- cause: tracking fallback bypasses shaping and bidi
- confidence: sure

## Canvas start and end alignment use the wrong edge when direction is inherited RTL
- where: packages/text/src/markdownRenderer.ts:102 (alignShare)
- scenario: On a canvas in an RTL element, leave the default context direction as `inherit` and textAlign as `start`. The renderer treats it as LTR, places the run to the right of the supplied x, and overrides alignment to left. Canvas start resolves to the right edge in this context, so the run should end at x.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: inherited canvas direction treated as LTR
- confidence: sure

## Canvas rich-text fill ignores the run's paint and explicit no-fill
- where: packages/text/src/markdownRenderer.ts:183 (createMarkdownRenderer)
- scenario: Pass styled runs with a red solid fill on one and `fill: null` on another without the global color override. The fill pass paints both white and uses white for their decorations. StyledRun specifies that the red run has its own ink and the no-fill run leaves glyphs to the stroke pass.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: fill pass only checks renderer color and emphasis
- confidence: sure

## Outline conversion silently drops a fallback glyph while its atlas bake is pending
- where: packages/text/src/glyphOutlines.ts:137 (placedGlyphOutline)
- scenario: Export text in a face with outlines that lacks a curly quote, with Canvas fallback enabled and the dynamic atlas's immediate bake budget exhausted. The fallback quote has a pending record and no outline, so hasGlyphQuad is false and textToPath returns a partial path. Once the same glyph bakes, the same export throws no-outlines. Outline availability should be independent of the fallback's atlas bake.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: quad readiness used to detect missing outline geometry
- confidence: sure

## A failed outline-only registration can be misreported as a missing registration
- where: packages/text/src/glyphOutlines.ts:71 (assertOutlinable)
- scenario: Under substitute policy, register broken outline bytes for the requested family and use a default family with an atlas but no outlines. After loading fails, the requested slot is failed, but the resolved fallback slot is null. Conversion throws no-outlines and tells the caller to register the fallback instead of reporting the failed bytes the caller supplied.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: requested failure status discarded during fallback
- confidence: sure

## Canvas paints styled RTL runs in logical run order from left to right
- where: packages/text/src/markdownRenderer.ts:150 (createMarkdownRenderer)
- scenario: Render two Arabic words in separate styled runs on a context with direction set to rtl. Canvas shapes and orders the characters inside each fillText call, but the walk places the first logical word to the left of the second. A reader going right to left sees the words in reverse order.
- evidence: read
- severity: medium
- fix: packages/text/src/markdownText.ts
- size: design
- cause: run placement follows logical order without line bidi reordering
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

<!-- done: 9 findings, files read: 10 -->
