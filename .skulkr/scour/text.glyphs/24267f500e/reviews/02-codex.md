## Clicking below text ending in a newline cannot reach the end of the text
- where: packages/text/src/hitTest.ts:86 (caretIndexAt)
- scenario: Click below the last drawn line of "Hello\n". The caret lands at offset 5, before the newline, although clicking below the last line is documented to return the end, offset 6. The missing terminal empty line also leaves fitBoxToText one line short for this input.
- evidence: read
- severity: medium
- fix: packages/text/src/layout/lineBreak/wrapLines.ts, packages/text/src/layout/layoutLines.ts
- size: design
- cause: layout omits the terminal empty line and the caret clamp uses the last emitted source end
- confidence: sure

## Path conversion misreports registered fallback outlines as unregistered
- where: packages/text/src/glyphOutlines.ts:137 (placedGlyphOutline)
- scenario: Convert text containing a character drawn from a fallback atlas whose outline source is registered but loading or failed. The fallback glyph has a quad, but faceOutlineD returns null. Conversion reports no-outlines and asks the caller to register the face, even though the registered source is loading or failed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: per-glyph outline error ignores registry state
- confidence: sure

## Joining runs split off an Arabic letter that joins to a preceding ZWJ
- where: packages/text/src/joiningRuns.ts:39 (joiningRuns)
- scenario: A curved label contains an alef followed by ZWJ and beh, segmented as ["ا\u200d", "ب"]. The first grapheme is classified by its alef, which cannot join forward, so the beh goes into its own span and takes its isolated form. Keeping it with the ZWJ preserves the joining form selected by the full string.
- evidence: read
- severity: low
- fix:
- size: function
- cause: joining type taken from the first code point at both grapheme edges
- confidence: sure

## Rotated runs are painted with different advances from the widths used for wrapping
- where: packages/text/src/markdownRenderer.ts:63 (paintTracked)
- scenario: Set "AV" in a kerned font with a nonzero rotation and follow it with another styled run. Layout measures the kerned pair as a whole, while paint puts V at the unkerned advance of A. The following run, decoration endpoint and wrap still use the narrower kerned width, so the rotated V can overlap the next run. The cluster-by-cluster tracking fallback has the same mismatch.
- evidence: read
- severity: medium
- fix: packages/text/src/markdownText.ts
- size: function
- cause: whole-run measurement and isolated-cluster painting
- confidence: sure

## The canvas markdown fill pass ignores a styled run's fill
- where: packages/text/src/markdownRenderer.ts:183 (createMarkdownRenderer)
- scenario: Pass a run with a red solid fill and an underline, or a stroke-only run with fill:null, without setting the all-runs color override. The first paints white text and a white rule, and the second paints white glyph interiors. The authored fill is available on the positioned run but is never read.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: markdown default color applied unconditionally when the global override is absent
- confidence: sure

## Canvas start and end alignment use the wrong anchor in an inherited RTL context
- where: packages/text/src/markdownRenderer.ts:102 (alignShare)
- scenario: Render with a canvas in an RTL container, ctx.direction set to its default "inherit", and textAlign set to "start". The painter computes a left anchor and then draws left-aligned, so the label extends right of x. Native start alignment in that context anchors its right edge at x. End alignment is reversed in the same way.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: inherited canvas direction treated as LTR
- confidence: sure

## Clicking past tightly tracked text can return an interior caret stop
- where: packages/text/src/hitTest.ts:110 (caretIndexAt)
- scenario: Use a left-to-right run "WiW" with base advances 20, 5 and 20, no pair kerning and letterSpacing -8. The cell starts are 0, 12 and 9, while the final W reaches 21. Clicking to the right of every cell selects the trailing offset of i, offset 2, because its start is rightmost. The right edge of the line belongs to the final W and should give offset 3.
- evidence: read
- severity: low
- fix:
- size: function
- cause: trailing cell chosen by its start instead of its outer edge
- confidence: sure

## Styled RTL canvas text places its runs in left-to-right order
- where: packages/text/src/markdownRenderer.ts:149 (createMarkdownRenderer, walk)
- scenario: Paint "שלום **עולם**" with ctx.direction set to "rtl". Canvas orders the Hebrew glyphs inside each fillText call, but layout gives the second run a larger x and the painter uses that position directly. The first word lands on the left and the second on the right, reversing the reading order of the words. The same words in one unstyled run read in the expected order.
- evidence: read
- severity: medium
- fix: packages/text/src/markdownText.ts
- size: design
- cause: logical run positions passed directly to separate canvas draws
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
