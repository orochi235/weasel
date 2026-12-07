## Outlined strokes paint custom marker heads in the shaft color before painting them again
- where: packages/pdf/src/strokeOps.ts:115 (writeStroke)
- scenario: Give a gradient shaft a custom arrow with a 50% opaque red fill. The PDF first fills the arrow with the shaft gradient because strokeToPath unions every painted head into its geometry. It then draws the red arrow over that gradient. The renderer uses the red fill for the head, so the overlapping shaft-colored copy changes the color and opacity.
- evidence: read
- severity: medium
- fix: packages/stroke/src/strokeToPath.ts
- size: function
- cause: marker coverage unioned without regard to paint
- confidence: sure

## Outlined strokes double-paint inherited marker outlines
- where: packages/pdf/src/strokeOps.ts:115 (writeStroke)
- scenario: Give a gradient with opacity 0.5 an open arrow whose outline inherits the shaft paint. strokeToPath includes the head outline in the first fill, and the head survives the filter because it has a stroke. Its outline is painted a second time, producing excess opacity.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: deduplication checks marker fills only
- confidence: sure

## Outline fallbacks can paint on top of glyphs that follow them
- where: packages/pdf/src/textOps.ts:128 (writeText)
- scenario: In a run with three overlapping glyphs of one face, let the middle glyph lack an embedding mapping but have an outline. The existing segment is left open while its outline is queued. The last glyph joins the first glyph's segment, so the middle outline is painted after both and can cover the last glyph's stroke.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: segment retained across a queued outline
- confidence: sure

## Native dashed strokes ignore the part of the shaft removed for marker insets when choosing solid versus dashed
- where: packages/pdf/src/strokeOps.ts:66 (writeNative)
- scenario: A short line with a large arrowhead can leave a shaft much shorter than the authored line. Pick a fine dash that exceeds MAX_DASH_RUNS along the whole line and fits on the shaft. The PDF switches to solid while the renderer counts runs after the marker insets and still dashes the shaft. This also applies with a trim window, where the renderer measures the unwindowed shaft after its insets.
- evidence: read
- severity: low
- fix:
- size: function
- cause: dash cap measured on the authored centerline
- confidence: sure

## A non-finite dash offset resets the phase of a trimmed shaft
- where: packages/pdf/src/strokeOps.ts:42 (strokeStyleOps)
- scenario: Stroke a 100-point line with dash [10, 10], trim starting at 0.15 and dashOffset Infinity. The PDF adds Infinity to the trim's 15-point phase and wraps the result to zero, starting with ink at x=15. The renderer treats the invalid offset as zero before adding the trim phase, starting with a gap until x=20.
- evidence: read
- severity: low
- fix:
- size: line
- cause: offset normalized after adding the trim phase
- confidence: sure

## Native text strokes ignore trim windows
- where: packages/pdf/src/textSegment.ts:264 (writeSegment)
- scenario: Give an outlined letter a centered solid stroke with trim { end: 0.5 }. The renderer strokes part of its outline. The PDF classifies the stroke as native and sets line style and text rendering mode, so it strokes the entire outline. Changing the same stroke to a non-solid paint goes through outline geometry and honors the trim.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: text stroke routing omits trim
- confidence: sure

## A stroke that needs outlines can make an embeddable glyph's solid fill disappear
- where: packages/pdf/src/textSegment.ts:264 (writeSegment)
- scenario: Use a font source that supplies a TrueType embedding and returns null for outlines, with black filled text and an inner-aligned stroke. The PDF emits invisible text and then skips the glyph because there is no outline, even though it could paint the black fill from the embedded glyph.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fill and stroke are both routed through outline fallback
- confidence: sure

## Unicode spacing characters other than ordinary space and NBSP lose their text mapping
- where: packages/pdf/src/textOps.ts:110 (writeText)
- scenario: Export a French number with a narrow no-break space (U+202F), using an embedded face that maps it. The layout keeps its width but BLANK filters it before the font is consulted. Readers get only a positioning gap and can infer a regular space or no space, losing the original no-break separator.
- evidence: read
- severity: medium
- fix: packages/pdf/src/textOutlines.ts
- size: function
- cause: whitespace filter only exempts two code points
- confidence: sure

## A rolled-back text command can change the document language
- where: packages/pdf/src/textOps.ts:141 (writeText)
- scenario: Export a valid English text command and a French text command with x set to Infinity, with no explicit document language. The French command adds its language before Tm rejects the coordinate. The stream rolls the command back, but its language still prevents the writer from inferring English for the text that actually appears.
- evidence: read
- severity: low
- fix: packages/pdf/src/drawCommands.ts
- size: function
- cause: language metadata survives content rollback
- confidence: sure

## Native stroke trimming erases covered round-capped dots
- where: packages/pdf/src/strokeOps.ts:57 (writeNative)
- scenario: Build a path with a 100-point line and a separate zero-length line at (50, 50). With a round cap, the second subpath is a dot. Adding trim {} should leave both subpaths, as it does for the renderer. The PDF's trimmedPath call discards the zero-length run and the dot disappears.
- evidence: read
- severity: medium
- fix: packages/stroke/src/trim/trimmedPath.ts
- size: function
- cause: trim drops degenerate runs before cap painting
- confidence: sure

## Explicit pixel-sized markers stretch under nonuniform scaling
- where: packages/pdf/src/strokeOps.ts:51 (resolveStroke)
- scenario: Draw a world-width line with a 12px arrowhead inside a group scaled 4× horizontally and 1× vertically. The renderer builds the arrow in the screen metric, while the PDF keeps the scalar size and discards the marker's resolved space. The resulting head is stretched 4:1 even though its size was specified in pixels independently of the shaft width.
- evidence: read
- severity: medium
- fix: packages/renderer/src/markerCommands.ts
- size: design
- cause: resolved marker metric discarded
- confidence: sure

## A positive width rounded to zero becomes a visible PDF hairline
- where: packages/pdf/src/strokeOps.ts:28 (strokeStyleOps)
- scenario: A solid path with width 0.00004 in page units passes the positive width check. The writer rounds it to 0 w, which PDF renders as a device-width hairline. A geometrically subpixel line then appears at normal viewing scale at effectively full pixel width.
- evidence: read
- severity: low
- fix:
- size: line
- cause: serialized zero has hairline semantics
- confidence: sure

## The documented page size floor differs from the validator
- where: packages/pdf/src/writePdf.ts:74 (hasArea)
- scenario: A page side of 0.00006 points is accepted because it rounds to 0.0001, despite the API comment and error specifying that input widths and heights must be at least 0.0001.
- evidence: read
- severity: low
- fix:
- size: line
- cause: rounded size checked against zero instead of checking the documented minimum
- confidence: sure

## A long glyph can turn off dashes on shorter neighbors
- where: packages/pdf/src/textSegment.ts:285 (writeSegment)
- scenario: Put an I and a W in the same solid-stroked segment and choose a fine dash whose run count is under the cap for the I outline and over it for the longer W outline. The PDF sets one solid line style for both, while the renderer strokes the I with dashes and only the W solid.
- evidence: read
- severity: low
- fix:
- size: function
- cause: segment-wide dash decision uses the longest outline
- confidence: sure

## Files read

packages/pdf/src/strokeOps.ts
packages/pdf/src/testing/noFonts.ts
packages/pdf/src/textOps.ts
packages/pdf/src/textOutlines.ts
packages/pdf/src/textSegment.ts
packages/pdf/src/writePdf.ts

<!-- done: 14 findings, files read: 6 -->
