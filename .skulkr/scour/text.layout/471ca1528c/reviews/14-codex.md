## Invisible soft hyphens change the spacing of kerned pairs
- where: packages/text/src/layout/layoutLines.ts:332 (placeLine)
- scenario: Lay out left-to-right `A\u00adB` on one line in the Inter fixture, which kerns AB by −1. The measurement reads through the unused soft hyphen and records the adjustment on B, but the pen only applies kerning between consecutive logical indices. B lands at x = 23 where the existing cell test expects x = 22. Without a bidi engine the width still includes the adjustment. With the bidi engine the adjacency check strips it before placement. The unbroken pair should retain its kerning in both paths.
- evidence: read
- severity: medium
- fix: packages/text/src/layout/bidiKerning.ts, packages/text/src/layout/layoutLines.ts
- size: function
- cause: adjacency follows code points instead of kerning partners
- confidence: sure

## The paint test helper ignores the requested ink mask
- where: packages/text/src/layout/testing/layoutAndPaint.ts:14 (layoutAndPaint)
- scenario: Call the helper with two visible glyphs and `inkCells: [[0, 1]]`. The declared options accept the mask, but the helper forwards only the outline threshold to painting and returns both glyphs. The layout should retain both cells and the painting should contain the first glyph only.
- evidence: read
- severity: low
- size: line
- cause: paint options are only partially forwarded
- confidence: sure

## Shrinking text leaves per-anchor stroke widths at their original size
- where: packages/text/src/layout/textFit.ts:63 (scaledStroke)
- scenario: Give a fitted text run a tapered stroke with `width: 4` and `vertexWidths: [4, 2]` and shrink it to half size. The fallback width becomes 2 while the explicit anchor widths remain 4 and 2, so the stroke weight changes abruptly at the fallback anchors. Both kinds of width should scale with the run.
- evidence: read
- severity: medium
- size: function
- cause: explicit vertex widths bypass stroke scaling
- confidence: sure

## Fast-path wrapping accepts a first soft-hyphen boundary without checking the visible hyphen
- where: packages/text/src/layout/lineBreak/wrapLines.ts:138 (wrapAt)
- scenario: Use a face with 10-unit letters and a 5-unit hyphen, and wrap `aa\u00adbb` at 22 units. The first chunk gets recorded as a fitting end without being measured. When the full word overflows, the first line ends there and draws a 25-unit `aa-`. The 22-unit box should not accept that discretionary break as fitting.
- evidence: read
- severity: medium
- size: function
- cause: first chunk skips discretionary hyphen fit check
- confidence: sure

## Dictionary tailoring enables a line break between the Thai baht sign and its word
- where: packages/text/src/layout/lineBreak/wordBreaks.ts:62 (tailorWordBreaks)
- scenario: Wrap Thai text containing `฿บาท`. Word segmentation puts a boundary after the baht symbol. The Unicode line-break pass forbids the break there because the currency prefix precedes a letter, but the tailoring overwrites that decision. A narrow box can leave the currency sign alone at the end of a line.
- evidence: read
- severity: low
- size: function
- cause: block membership lets word boundaries override punctuation rules
- confidence: likely

## Shaped outlines lose pair kerning at a paint-only run boundary
- where: packages/text/src/layout/layoutEntries.ts:236 (measureInto)
- scenario: With an outline face that kerns AV and a shaper registered, put A and V in separate runs of the same font and size to give them different fills. Each run is shaped separately, so neither shaping includes the AV adjustment. The shaped branch clears the previous entry and does not apply the computed pair adjustment when it emits a shaped entry. Changing V's color changes the pair's spacing even though measurement promises kerning across run boundaries.
- evidence: read
- severity: medium
- size: function
- cause: shaped entries bypass run-edge kerning
- confidence: sure

## A paint-only run boundary can split a joined emoji into separate pictures
- where: packages/text/src/layout/layoutEntries.ts:176 (measureInto)
- scenario: Give the two emoji in a woman-technologist sequence different run styles, cutting the runs before the laptop. Layout computes a single grapheme boundary across the runs, yet asks the color tier to resolve each run's partial cluster independently. A canvas font that supports the joined emoji can draw the woman and laptop separately and allocate two advances instead of drawing the whole cluster once.
- evidence: read
- severity: medium
- size: design
- cause: color cluster resolution uses run-local segmentation
- confidence: sure

## An unbroken trailing soft hyphen makes the preceding space count toward alignment
- where: packages/text/src/layout/layoutLines.ts:237 (hungWidth)
- scenario: Right-align `A \u00ad` in a fixed-width box with an underline. The soft hyphen has zero width and draws nothing at end of text, but it stops the scan for hanging spaces. The A shifts left by one space and the decoration pass also treats the invisible soft hyphen as the last non-space, extending the underline under that space. The invisible suffix should leave alignment and decoration at A's visible edge.
- evidence: read
- severity: low
- fix: packages/text/src/layout/layoutLines.ts, packages/text/src/layout/decorationMetrics.ts
- size: function
- cause: trailing-space scans treat invisible discretionary characters as ink
- confidence: sure

## Units in a run with no metrics inherit the preceding cell's ink flag
- where: packages/text/src/layout/inkCells.ts:55 (inkedUnits)
- scenario: With font fallback disabled, follow a visible, inked A with a B in an unregistered family. Canvas layout emits no B cell. The SVG text-command exporter calls `inkedUnits`, which still marks B true using A's flag, allowing it to export B with paint and a browser fallback font to show it. The absent cell should contribute no ink flag for B.
- evidence: read
- severity: low
- size: function
- cause: runs without cells reuse the previous ink state
- confidence: sure

## Shrink-to-fit can skip a larger scale that fits mixed-size text
- where: packages/text/src/layout/textFit.ts:116 (search)
- scenario: Use four words with unscaled advances 55, 47, 47, 55, small outer words with 10-unit line boxes and large inner words with 100-unit line boxes in the same face. Separate the words with 1-unit advances and use a 90-by-112 wrap box. At original size each word is on its own line. Around scale 0.92 the two large words share a line and the small words sit on separate lines, taking about 110 units of height. Around 0.75 each large word shares a line with a small word, taking 150 units. The whole-size height gives a starting guess near 0.51, so the next probe is near 0.75. Its failure discards the larger range that contains the fitting 0.92 layout.
- evidence: read
- severity: medium
- size: design
- cause: binary search assumes wrapped height increases monotonically
- confidence: sure

## A nested paint from an outline provider overwrites the outer painting
- where: packages/text/src/layout/paintRuns.ts:283 (paintRunsInto)
- scenario: A custom registered outline provider paints another label while it supplies a glyph outline, for example while composing a custom glyph. If an outer label already emitted a glyph before it requests that outline, the nested paint resets the module-wide group list and overwrites the shared glyph cursor. The outer paint loses its first group and resumes with the nested paint's glyph fields. Both calls should keep their own groups and current glyph.
- evidence: read
- severity: low
- fix: packages/text/src/layout/paintRuns.ts, packages/text/src/layout/paintGroups.ts, packages/text/src/layout/placedBoxes.ts
- size: design
- cause: painting scratch is shared across reentrant calls
- confidence: sure

## A partial ink mask breaks a ligature during SVG export
- where: packages/text/src/layout/inkCells.ts:49 (inkedUnits)
- scenario: Shape `fi` as a ligature and apply the mask `[[0, 1]]`. The paint path draws the full ligature from the first cell as specified by the mask contract. The SVG text-command exporter uses `inkedUnits`, which marks only the f unit and makes the i a separate unpainted run. SVG can render an isolated f rather than the selected ligature.
- evidence: read
- severity: medium
- fix: packages/text/src/layout/inkCells.ts, packages/svg/src/export/commandLeaves.ts
- size: design
- cause: unit mask reconstruction ignores glyph coverage
- confidence: sure

## Overriding the shaper can reuse the outline from a different shaper
- where: packages/text/src/layout/paintRuns.ts:164 (glyphOutlineD)
- scenario: Use two per-layout `TextShaper` implementations on the same face. Both return the same glyph index and placement, but supply different path data from `glyphD`, for example a shaper that preprocesses the contours alongside one that exposes the original outlines. The layouts are distinct, but painting gives their geometry the same key. The outline mesh cache and the dynamic shaped-glyph bake can then serve the first shaper's geometry for the second. Per-layout overrides do not advance the registered-engine generation.
- evidence: read
- severity: low
- fix: packages/text/src/layout/paintRuns.ts, packages/text/src/layout/shapedRuns.ts
- size: function
- cause: shaped geometry keys omit per-layout shaper identity
- confidence: sure

## Wrapping can split the cells of a shaped glyph across lines
- where: packages/text/src/layout/layoutLines.ts:173 (breakLines)
- scenario: Lay out two Han characters in a font or shaper that turns that pair into one ligature. The shape is stored on the opening cell and its advance is shared across both cells. With a box between one share and the full width, the Unicode break opportunity between the ideographs is accepted. The full outline draws on the first line and the second line only carries an empty cell and its share of the width. If the pair is broken, each line needs its own glyphs.
- evidence: read
- severity: medium
- fix: packages/text/src/layout/layoutLines.ts, packages/text/src/layout/layoutEntries.ts, packages/text/src/layout/shapedRuns.ts
- size: design
- cause: wrapping has no shaped-cluster boundaries
- confidence: sure

## Files read

packages/text/src/layout/arrayPool.ts
packages/text/src/layout/bidiKerning.ts
packages/text/src/layout/bidiLines.ts
packages/text/src/layout/bidiRegistry.ts
packages/text/src/layout/bidiSeam.ts
packages/text/src/layout/decorationMetrics.ts
packages/text/src/layout/engineGeneration.ts
packages/text/src/layout/engineSlot.ts
packages/text/src/layout/glyphQuads.ts
packages/text/src/layout/inkBox.ts
packages/text/src/layout/inkCells.ts
packages/text/src/layout/inkReach.ts
packages/text/src/layout/layoutCache.ts
packages/text/src/layout/layoutColumns.ts
packages/text/src/layout/layoutEntries.ts
packages/text/src/layout/layoutLines.ts
packages/text/src/layout/layoutOpts.ts
packages/text/src/layout/layoutRuns.ts
packages/text/src/layout/lineBreak/lineBreakTable.ts
packages/text/src/layout/lineBreak/lineBreaks.ts
packages/text/src/layout/lineBreak/wordBreaks.ts
packages/text/src/layout/lineBreak/wrapLines.ts
packages/text/src/layout/mirrorEntries.ts
packages/text/src/layout/outlineBox.ts
packages/text/src/layout/paintCache.ts
packages/text/src/layout/paintGroups.ts
packages/text/src/layout/paintRuns.ts
packages/text/src/layout/placedBoxes.ts
packages/text/src/layout/runsEntries.ts
packages/text/src/layout/runsKey.ts
packages/text/src/layout/shapedRuns.ts
packages/text/src/layout/shaperRegistry.ts
packages/text/src/layout/shaperSeam.ts
packages/text/src/layout/tabStops.ts
packages/text/src/layout/testing/fontFixtures.ts
packages/text/src/layout/testing/layoutAndPaint.ts
packages/text/src/layout/textFit.ts
packages/text/src/layout/textPoseLayout.ts

<!-- done: 14 findings, files read: 38 -->
