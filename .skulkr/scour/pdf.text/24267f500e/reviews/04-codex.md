## Outlined strokes paint custom marker silhouettes in the shaft color
- where: packages/pdf/src/strokeOps.ts:115 (writeStroke)
- scenario: Give a gradient stroke an end marker whose fill is a translucent solid red, or give an outlined stroke a marker with a line-colored translucent fill and its own outline. strokeToPath unions the marker's fill and outline into the shaft silhouette regardless of their paints. The separate marker command then paints over the shaft-colored copy, changing the marker's color or opacity. The renderer paints the shaft and marker using their own paints once.
- evidence: read
- severity: medium
- fix: packages/stroke/src/strokeToPath.ts
- size: function
- cause: geometry union includes separately painted markers
- confidence: sure

## Dash density is decided before subtracting marker insets
- where: packages/pdf/src/strokeOps.ts:66 (writeNative)
- scenario: Give a straight solid-colored line large inset-bearing arrowheads and choose a dash period whose run count falls just above MAX_DASH_RUNS for the full line and below it for the shaft. PDF switches the shaft to solid. The renderer compares the inset-cut shaft length and keeps the dash pattern. An explicit trim still needs the untrimmed length after marker insets, as windowRibbon does.
- evidence: read
- severity: low
- fix: packages/stroke/src/tessellate/ribbonWindow.ts
- size: function
- cause: dash cutoff measures authored path instead of inset shaft
- confidence: sure

## A nonfinite dash offset erases the phase of a trimmed path
- where: packages/pdf/src/strokeOps.ts:42 (strokeStyleOps)
- scenario: Export a length-10 straight line with dash [4, 2], trim.start 0.2 and dashOffset NaN. The renderer normalizes the offset to zero and starts two points into the dash. PDF adds NaN to the trim phase and dashPhase returns zero, restarting the dash at the cut.
- evidence: read
- severity: low
- fix:
- size: line
- cause: offset normalized after adding trim phase
- confidence: sure

## A positive stroke that rounds to zero becomes a PDF hairline
- where: packages/pdf/src/strokeOps.ts:28 (strokeStyleOps)
- scenario: Export a 0.00001-point native stroke at identity scale. The width passes the positive-width gate and is written as 0 w, which asks the PDF viewer to draw a device hairline. Its displayed thickness can be much larger than the requested stroke and similar widths behave discontinuously across the rounding threshold.
- evidence: read
- severity: low
- fix:
- size: line
- cause: rounded zero has special PDF stroke semantics
- confidence: sure

## Native PDF text ignores stroke trim
- where: packages/pdf/src/textSegment.ts:258 (writeSegment)
- scenario: Export a solid centered stroke-only TrueType “O” with trim { start: 0.25, end: 0.25 }. The renderer draws none of its glyph stroke. PDF still emits text rendering mode 1 and strokes the entire glyph. A partial trim likewise produces a full contour.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the native text stroke gate accepts trim
- confidence: sure

## A long glyph makes every shorter glyph in its text segment lose valid dashes
- where: packages/pdf/src/textSegment.ts:284 (writeSegment)
- scenario: Export an embedded run containing “Wi” with dash lengths chosen so W exceeds the dash-run cap and i stays below it. The renderer tests the outlines separately and keeps i dashed. The PDF writer uses the maximum outline length for the whole text object and paints both solid.
- evidence: read
- severity: low
- fix:
- size: function
- cause: one dash-cap decision shared by different outlines
- confidence: sure

## Spacing characters used as word separators are dropped from selectable text
- where: packages/pdf/src/textOps.ts:110 (writeText)
- scenario: Export embedded French text with a narrow no-break space before a colon or inside “10 000”, using a face that maps U+202F. Layout reserves the width, but PDF skips the glyph through BLANK and carries only its visual gap in TJ. Unicode extraction has no mapping for the actual separator and can omit it or infer a regular space. U+0020 and U+00A0 are written as glyphs.
- evidence: read
- severity: medium
- fix: packages/pdf/src/textOutlines.ts
- size: function
- cause: blank filter discards semantic spacing characters
- confidence: sure

## Outline fallback can reverse the paint order within a text run
- where: packages/pdf/src/textOps.ts:128 (writeText)
- scenario: Use an outline face and a PdfFontSource that offers embedded glyphs for the first and third characters but only an outline for the middle character. All three resolve to the same layout face and overlap with negative tracking. The third character joins the first segment across the middle character's path item. PDF paints first, third, then middle, changing the result when the stroke and fill overlap. The middle character belongs between the two draws.
- evidence: read
- severity: low
- fix:
- size: line
- cause: pending text segment survives insertion of an outline
- confidence: sure

## Dropped text can change the inferred document language
- where: packages/pdf/src/textOps.ts:141 (writeText)
- scenario: Export a valid English text command and a French one with an infinite x coordinate, leaving the document language unset. The French segment adds its tag before its text matrix throws. writeOne rolls back the French stream operators and reports the skip, but the surviving English-only PDF loses its catalog /Lang because the set still holds French.
- evidence: read
- severity: low
- fix: packages/pdf/src/drawCommands.ts
- size: function
- cause: language tracking survives command rollback
- confidence: sure

## Case variants of a shared language prevent catalog language inference
- where: packages/pdf/src/writePdf.ts:142 (writePages)
- scenario: Export two embedded runs with en-US and en-us from separate sources and omit opts.lang. Both denote the same BCP 47 language, and span logic already compares tags case-insensitively against an explicit document language. The inference counts two set entries and leaves the catalog without /Lang.
- evidence: read
- severity: low
- fix: packages/pdf/src/textOps.ts
- size: line
- cause: inferred language tags are deduplicated case-sensitively
- confidence: sure

## Page dimensions below the documented minimum can pass validation
- where: packages/pdf/src/writePdf.ts:74 (hasArea)
- scenario: Call writePdf with width 0.00008 and height 100. The width rounds up to 0.0001, passes validation and is written rounded up in the media box, although the API and validation error both specify an input minimum of 0.0001.
- evidence: read
- severity: low
- fix:
- size: line
- cause: validates rounded nonzero width instead of input minimum
- confidence: sure

## Rotated markers lose their own gradient frame
- where: packages/pdf/src/strokeOps.ts:110 (writeStroke)
- scenario: Register an arrow with its own shape-relative gradient from tail to tip and use it at the end of a vertical line. The renderer resolves the gradient on the unplaced shape and rotates it with the arrow. PDF resolves the marker's own paint against the already placed head, so the gradient axis remains in the line's frame and the colors run across the arrow.
- evidence: read
- severity: medium
- fix: packages/renderer/src/markerCommands.ts
- size: function
- cause: marker paint resolved after placement
- confidence: sure

## Screen-sized markers stretch with anisotropic transforms
- where: packages/pdf/src/strokeOps.ts:51 (resolveStroke)
- scenario: Draw a solid world-width line with a circular marker sized at { px: 12 }, inside a group scaled 3× horizontally and 1× vertically. The renderer uses the marker's screen metric to keep the circle round. PDF retains only the scalar resolved size and then stretches the marker to an ellipse through the group matrix.
- evidence: read
- severity: medium
- fix: packages/renderer/src/markerCommands.ts
- size: design
- cause: resolveStrokeLengths screen metrics discarded
- confidence: sure

## A NaN stroke width silently bypasses command validation
- where: packages/pdf/src/strokeOps.ts:107 (writeStroke)
- scenario: Export a path with a valid opaque fill and a painted stroke whose numeric width is NaN. The fill has already been emitted when writeStroke returns from its positive-width test. The result contains the fill and no skipped entry, though the PDF package documents dropping and reporting commands that hold NaN.
- evidence: read
- severity: low
- fix:
- size: line
- cause: nonfinite width treated as no stroke
- confidence: sure

## Outline fallback strokes synthetic italic glyphs in the wrong frame
- where: packages/pdf/src/textOutlines.ts:65 (outlineCommand)
- scenario: Render synthetic italic text with a world-unit outer stroke. The renderer tessellates the glyph's ribbon before applying the synthetic shear and then shears the entire result. PDF first shears the glyph with glyphOutlineAt and then attaches the stroke in the final path frame. The ribbon's width and, for dashed strokes, the placement of dashes differ on slanted edges.
- evidence: read
- severity: low
- fix:
- size: function
- cause: stroke geometry is built after applying synthetic shear
- confidence: sure

## A zero-size glyph drops visible text in the same command
- where: packages/pdf/src/textSegment.ts:181 (textObject)
- scenario: Export a text command with a normal embedded run and an embedded “X” run at an explicitly resolved fontSize of 0. The zero-size segment divides its first pen offset by zero, then num rejects the NaN adjustment. writeOne rolls back the entire text command, including the normal run. The zero-size run has no visible ink and should leave the other run intact.
- evidence: read
- severity: medium
- fix: packages/pdf/src/textOps.ts
- size: line
- cause: zero text scale reaches division in TJ positioning
- confidence: sure

## Skipping a color keycap can leave a stray ASCII digit
- where: packages/pdf/src/textOps.ts:112 (writeText)
- scenario: Write “1️⃣” with an embeddable outline base face and registered color emoji fallback. Layout puts the color glyph on the cluster's last code point and leaves the first slot ink-free. PDF's empty-slot check exempts outline faces, so it embeds the first slot's ASCII “1” while dropping the color emoji. The renderer uses drawsInk to avoid painting any of the keycap's component slots individually.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: PDF ignores layout ink flags on outline slots
- confidence: sure

## A gradient clips glyph ink outside the estimated text rectangle
- where: packages/pdf/src/textSegment.ts:60 (inkBox)
- scenario: Export a gradient-filled run in an embedded display face with a swash glyph whose right outline extends more than one em beyond its advance. The glyph clip contains the swash, but the gradient fill is also clipped to a rectangle ending one em past the last advance. Part of the glyph disappears, although the same glyph's solid fill draws the full outline.
- evidence: read
- severity: low
- fix:
- size: function
- cause: assumed ink bounds derived only from pen positions and advances
- confidence: sure

## Files read

packages/pdf/src/strokeOps.ts
packages/pdf/src/testing/noFonts.ts
packages/pdf/src/textOps.ts
packages/pdf/src/textOutlines.ts
packages/pdf/src/textSegment.ts
packages/pdf/src/writePdf.ts

<!-- done: 18 findings, files read: 6 -->
