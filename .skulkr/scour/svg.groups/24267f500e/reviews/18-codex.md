## UTF-16 SVG without a byte-order mark is decoded as UTF-8
- where: packages/svg/src/fileText.ts:19 (encodingOf)
- scenario: Import a file saved as UTF-16LE without a BOM or MIME charset whose XML declaration names UTF-16LE. The declaration scan sees NULs between its letters and misses the encoding, leaving NULs in the decoded markup. Detect the UTF-16 XML opening-byte pattern so the declaration and markup can be read.
- evidence: read
- severity: low
- size: function
- cause: declaration scan assumes an ASCII-compatible byte layout
- confidence: sure

## Framed text recognition silently drops metadata attached to its parts
- where: packages/svg/src/framedText.ts:50 (isPlainPart)
- scenario: Add metadata to the background path of a marked text frame. The frame still collapses to one text draft because the part predicate ignores metadata, even though the frame contract calls for an edited frame with per-part metadata to remain a group.
- evidence: read
- severity: medium
- size: line
- cause: incomplete part eligibility check
- confidence: likely

## Sampled gradient export loses hard stops at the ends of the ramp
- where: packages/svg/src/gradientStops.ts:109 (sampledStops)
- scenario: Export a ramp with an eased span crossing offset 0, followed by a red stop and a blue stop both at offset 1. Sampling retains the approach to red and skips the zero-width red-to-blue span. The emitted gradient is red at and beyond its end, where the final stop should make it blue.
- evidence: read
- severity: medium
- size: function
- cause: discards coincident endpoint stops
- confidence: likely

## Gradient references accept non-gradient elements as templates
- where: packages/svg/src/gradientChain.ts:14 (hrefTarget)
- scenario: A linear gradient references an ID naming a line with x1 and x2 and has local stops but no endpoints. Its endpoints come from the unrelated line. The invalid template should leave the gradient's default endpoints in effect.
- evidence: read
- severity: low
- size: function
- cause: template target kind unchecked
- confidence: sure

## Framed text replaces an edited clip with the text box
- where: packages/svg/src/framedText.ts:85 (framedTextDraft)
- scenario: Change the rectangular clip of an exported text frame to a circle. Import recognizes the frame by its children alone and translates the clip to the text node's rectangular overflow clip. The edited frame should stay a group with the circular clip.
- evidence: read
- severity: medium
- size: function
- cause: tests clip presence without checking its geometry
- confidence: sure

## An edited painted group loses its background path geometry and visibility
- where: packages/svg/src/groupBox.ts:29 (groupBoxParts)
- scenario: Replace the rectangle inside a marked group box with a circle, or set its background path to display none and parse with keepHidden. Import consumes the path as a group box anyway. It paints a rectangular background, even in the hidden-path case. The edited path should remain a child with its own geometry and visibility.
- evidence: read
- severity: medium
- size: function
- cause: box recognition only checks child kinds and content wrapper
- confidence: sure

## Exported copies repeat the original SVG IDs
- where: packages/svg/src/fromKit.ts:201 (svgNodesFromKit)
- scenario: Export a group with copiesFromPose and a child mark using documentSvgNodes, whose stamp callback names the child after its scene ID. The callback stamps the same ID on the original and each copy, and serialization emits them all in the same scope. Every copy needs a distinct ID or an unnamed drawing so fragment references identify one element.
- evidence: read
- severity: medium
- size: design
- cause: copied children are stamped as originals
- confidence: sure

## Explicit CSS auto leaves the outer SVG sized by the overridden attribute
- where: packages/svg/src/lengths.ts:104 (outerSide)
- scenario: Parse an SVG with width="600", height="150", style="width:auto", no viewBox, and a rect with width="50%". Inline auto wins and leaves the width to the default sizing rule, but the importer uses 600 and makes the rectangle 300 units wide. The same mistake changes which width media queries match.
- evidence: read
- severity: medium
- size: line
- cause: CSS-wide and auto values fall back to the presentation attribute
- confidence: sure

## Text padding without paint or clipping loses the editable outer box
- where: packages/svg/src/kitLeaf.ts:119 (svgLeafFromKit)
- scenario: Round-trip a text leaf with padding 12, visible overflow and no background using svgLeafFromKit and svgNodesToKitDrafts. Export places the text in the inset box but drops the outer box, so reimport yields the smaller pose and no padding. Painting at first can look the same, but resizing or adding a background then uses the wrong box.
- evidence: read
- severity: medium
- size: function
- cause: wrapper eligibility omits padding
- confidence: sure

## Marker clipping discards intersecting strokes on the basis of an undersized ink box
- where: packages/svg/src/markerViewport.ts:72 (partsWithin)
- scenario: A stroked diagonal line with round caps can use a half-width margin, but the imported marker's outline uses round joins and caps while SVG's input can specify square caps or miter joins. A square cap on a diagonal can reach more than half a stroke width past a path bound. When the geometry sits just outside the viewport, the importer drops it before reporting an outlined overrun even though the source paints inside the viewport.
- evidence: read
- severity: low
- size: function
- cause: ink rejection assumes round-stroke extents for source SVG
- confidence: likely

## Media query comments prevent otherwise valid conditions from matching
- where: packages/svg/src/media.ts:261 (evaluateMediaQuery)
- scenario: Call the public evaluator with screen /* note */ and (min-width: 200px) and the default environment. The typed-query regex rejects the comment where CSS permits it. The query should match as it does with whitespace in the comment's place.
- evidence: read
- severity: low
- size: line
- cause: splits around comments without removing them before parsing
- confidence: sure

## SVG export loses justification at Ethiopic word separators
- where: packages/svg/src/laidLines.ts:40 (wordStarts)
- scenario: Export a measured, justified Amharic paragraph with U+1361 between words and a soft-wrapped line containing multiple words. The text layout stretches those separators, but the SVG writer only starts positioned chunks after JavaScript whitespace, which excludes U+1361. The exported line loses the extra spacing.
- evidence: read
- severity: low
- fix: packages/text/src/layout/layoutLines.ts
- size: function
- cause: exporter and layout disagree on word separators
- confidence: sure

## Root media queries and percentage lengths use different viewport widths
- where: packages/svg/src/lengths.ts:44 (viewportFrom)
- scenario: Parse an SVG with width="20em", no viewBox, and a stylesheet setting the root font size to 20px. The media environment calculates a 320px viewport before reading the stylesheet. Percentage geometry later recomputes the viewport against the cascade and resolves 50% to 200 units. The fixed viewport described by the media environment should be used consistently.
- evidence: read
- severity: medium
- fix: packages/svg/src/media.ts
- size: design
- cause: viewport recomputed using a different font-size source
- confidence: sure

## Files read

packages/svg/src/fadePaint.ts
packages/svg/src/fileText.ts
packages/svg/src/fillPaint.ts
packages/svg/src/fontSize.ts
packages/svg/src/fragment.ts
packages/svg/src/framedPath.ts
packages/svg/src/framedText.ts
packages/svg/src/framedWrite.ts
packages/svg/src/fromKit.ts
packages/svg/src/givenPainters.ts
packages/svg/src/glyphRises.ts
packages/svg/src/glyphShifts.ts
packages/svg/src/glyphTurns.ts
packages/svg/src/gradientChain.ts
packages/svg/src/gradientStops.ts
packages/svg/src/gradients.ts
packages/svg/src/groupBox.ts
packages/svg/src/groupPaint.ts
packages/svg/src/groupPaintXml.ts
packages/svg/src/hardBreaks.ts
packages/svg/src/hiddenElement.ts
packages/svg/src/hugeStrokeBounds.bench.ts
packages/svg/src/idPrefix.ts
packages/svg/src/index.ts
packages/svg/src/internal.ts
packages/svg/src/kitInherits.ts
packages/svg/src/kitLeaf.ts
packages/svg/src/kitPaint.ts
packages/svg/src/laidLines.ts
packages/svg/src/lengthUnits.ts
packages/svg/src/lengths.ts
packages/svg/src/lowerLeaf.ts
packages/svg/src/markerAttrs.ts
packages/svg/src/markerDefs.ts
packages/svg/src/markerViewport.ts
packages/svg/src/media.ts
packages/svg/src/mediaFeatures.ts
packages/svg/src/mergeMeta.ts

<!-- done: 12 findings, files read: 38 -->
