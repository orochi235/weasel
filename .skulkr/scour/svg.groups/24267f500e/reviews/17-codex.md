## BOM-less UTF-16LE SVG files lose their encoding declaration
- where: packages/svg/src/fileText.ts:19 (encodingOf)
- scenario: Drop a File with MIME type image/svg+xml containing a BOM-less UTF-16LE SVG whose XML declaration names UTF-16LE. The interleaved zero bytes prevent the declaration regex from matching, so UTF-8 decoding leaves zero bytes in the markup and XML parsing fails.
- evidence: read
- severity: low
- fix: packages/svg/src/fileText.ts
- size: function
- cause: XML declaration sniffed only as single-byte text
- confidence: sure

## A gradient can take coordinates from a referenced rectangle
- where: packages/svg/src/gradientChain.ts:14 (hrefTarget)
- scenario: A radialGradient with its own stops but no cx references a rect with id="template" and cx="0" as an extra attribute. Import takes cx from the rectangle even though only a gradient can supply template attributes and the gradient should use its default center.
- evidence: read
- severity: low
- fix: packages/svg/src/gradientChain.ts
- size: function
- cause: gradient template target type unchecked
- confidence: sure

## Cropping an eased ramp removes a hard stop at the upper endpoint
- where: packages/svg/src/gradientStops.ts:109 (sampledStops)
- scenario: Export a ramp with an eased span from -0.5 to 0.5, then red and blue stops both at 1. The cropped eased span selects sampledStops for the entire ramp. The red-to-blue span has zero length and is skipped, leaving the exported gradient red at and beyond 1 where the final blue stop should take over.
- evidence: read
- severity: medium
- fix: packages/svg/src/gradientStops.ts
- size: function
- cause: zero-width spans discarded during sampling
- confidence: sure

## An edited group-box path is collapsed even when it has its own opacity
- where: packages/svg/src/groupBox.ts:32 (groupBoxParts)
- scenario: Add opacity="0.5" to the first path inside an exported painted group. Import still collapses that path into the group background, and draftWalk passes only the enclosing fade to boxPaint. The background becomes opaque instead of preserving the edited half-opacity path.
- evidence: read
- severity: medium
- fix: packages/svg/src/groupBox.ts
- size: function
- cause: box checked only by node kind
- confidence: sure

## An inherited translucent fill also fades the separately drawn stroke
- where: packages/svg/src/groupPaintXml.ts:82 (fitLeafXml)
- scenario: Export a child path with inherits.fill under a group with fill-opacity 0.3. Give the child an opaque stroke that is written as a separate outline, such as a variable-width stroke. The outline states its own fill color but omits fill-opacity. The dropped set suppresses the reset on that sibling too, so the browser paints the outline at 0.3 opacity.
- evidence: read
- severity: medium
- fix: packages/svg/src/groupPaintXml.ts
- size: line
- cause: first-element inheritance exemption applied to sibling elements
- confidence: sure

## Text export reduces padding on both axes when only one axis is constrained
- where: packages/svg/src/kitLeaf.ts:206 (svgTextFromKit)
- scenario: Export a 100 by 12 text node with padding 10. The canvas's textBoxOf gives it an x inset of 10 and a width of 80, but SVG chooses 6 for both axes and writes an x inset of 6 and a width of 88. This moves left-aligned text and can change wrapping.
- evidence: read
- severity: medium
- fix: packages/svg/src/kitLeaf.ts, packages/svg/src/framedText.ts
- size: function
- cause: shared clamp across independent axes
- confidence: sure

## Editing the background path's stroke can silently discard it on text import
- where: packages/svg/src/framedText.ts:45 (framedTextParts)
- scenario: Add stroke="red" and stroke-width="2" to the background path of an exported text frame. Its shape still passes the framed-text detector. Import uses the path's box and fill and drops the added red stroke, even though the edited group is supposed to retain its parts.
- evidence: read
- severity: medium
- fix: packages/svg/src/framedText.ts
- size: function
- cause: frame box accepted with independently authored drawing
- confidence: sure

## A rotated painted group loses its box rotation in a plain SVG round trip
- where: packages/svg/src/groupBox.ts:34 (groupBoxParts)
- scenario: Round-trip a rectangular group with a solid background and a 30-degree pose rotation through svgNodesFromKit, serializeSvg, parseSvg, and svgNodesToKitDrafts. With no custom scene metadata, the background path carries the turn, but the collapse hands draftWalk only that path's unrotated bounds for the group pose. The background paints axis-aligned while the children keep their rendered positions.
- evidence: read
- severity: medium
- fix: packages/svg/src/groupBox.ts, packages/svg/src/draftWalk.ts
- size: function
- cause: collapsed group pose drops the box path's frame
- confidence: sure

## Comments in a style element's media query make its rules fail to match
- where: packages/svg/src/media.ts:261 (evaluateMediaQuery)
- scenario: Parse a style element with media="screen /* desktop */ and (min-width: 100px)" at the default width. Its rules are skipped because the regex sees the comment where it expects and. The same condition in an @media rule works because the stylesheet path strips comments first.
- evidence: read
- severity: low
- fix: packages/svg/src/media.ts
- size: line
- cause: media entry point skips CSS comment normalization
- confidence: sure

## Laid-out text drops the visible hyphen at a soft-hyphen wrap
- where: packages/svg/src/laidLines.ts:58 (rangeXml)
- scenario: Export laid-out text with a word such as "co\u00adoperate" wrapped at the soft hyphen. The layout substitutes a visible hyphen glyph on the first line, but the SVG tspan receives the original discretionary character and is then followed by an explicitly positioned tspan. An SVG viewer does no wrapping there and the visible hyphen is missing.
- evidence: read
- severity: medium
- fix: packages/svg/src/laidLines.ts, packages/svg/src/readRuns.ts
- size: function
- cause: laid-out glyph substitution ignored when writing text
- confidence: sure

## Merging namespace metadata can bring back elements excluded from export
- where: packages/svg/src/mergeMeta.ts:79 (mergeMeta)
- scenario: Supply a namespace bucket with an element in elements and an explicit empty content list to omit it from output. Merge an export option that adds an attribute to that bucket. The merge drops the empty list, so metaElementsXml falls back to writing the element that the list previously excluded.
- evidence: read
- severity: low
- fix: packages/svg/src/mergeMeta.ts
- size: line
- cause: empty explicit export order treated as absent
- confidence: sure

## Exporting symmetry copies repeats the original nodes' XML IDs
- where: packages/svg/src/fromKit.ts:201 (svgNodesFromKit)
- scenario: Export a document containing a symmetry group with a named child. The copy walk applies the document's stamp callback to the child again, so the authored element and its transformed copy have the same SVG id. ID lookups and fragment references cannot distinguish them.
- evidence: read
- severity: medium
- fix: packages/svg/src/fromKit.ts, packages/svg/src/documentSvgNodes.ts
- size: design
- cause: copied branches reuse the authored identity scope
- confidence: sure

## Exported even-odd marker drawings fill their holes
- where: packages/svg/src/markerDefs.ts:129 (markerDefXml)
- scenario: Export a stroke with a custom or imported even-odd marker path consisting of two same-direction concentric contours. The canvas leaves the inner contour hollow. The exported marker path omits fill-rule and SVG fills the hole using nonzero winding.
- evidence: read
- severity: medium
- fix: packages/svg/src/markerDefs.ts
- size: line
- cause: marker path fill rule omitted
- confidence: sure

## Marker geometry callbacks see a fabricated stroke during export
- where: packages/svg/src/markerDefs.ts:102 (markerDefXml)
- scenario: Register a marker whose path reads the documented ctx.stroke.cap field to choose one of two shapes, then use it on round- and square-capped lines. The canvas gives the callback each line's stroke. SVG calls it with a black paint and no cap, so neither referencing stroke can determine its marker's exported shape.
- evidence: read
- severity: medium
- fix: packages/svg/src/markerDefs.ts, packages/svg/src/paintServers.ts, packages/svg/src/strokeAttrs.ts
- size: design
- cause: marker definitions omit the referencing stroke context
- confidence: sure

## Horizontal glyph shifts go to the wrong visual side inside left-to-right mixed text
- where: packages/svg/src/glyphShifts.ts:168 (placeRun)
- scenario: Read an explicitly LTR text run containing Aאב with a nonzero dx on the third character and a loaded bidi face. The code adds that move to the tracking of א, which follows ב visually. It changes the advance after א and fails to move ב as requested. The paragraph-level check only verifies glyph direction for RTL paragraphs.
- evidence: read
- severity: medium
- fix: packages/svg/src/glyphShifts.ts
- size: function
- cause: logical predecessor assumed to be the visual predecessor
- confidence: sure

## Inline auto sizing fails to override the SVG root's presentation dimensions
- where: packages/svg/src/lengths.ts:105 (outerSide)
- scenario: Parse an SVG with width="600", height="100", viewBox="0 0 200 100", and style="width:auto". The inline declaration should leave the width to the 2:1 intrinsic ratio and the specified height, but the importer reuses 600 for the media viewport, so a min-width rule at 400px applies.
- evidence: read
- severity: medium
- fix: packages/svg/src/lengths.ts
- size: line
- cause: winning CSS auto treated as an absent declaration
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

<!-- done: 16 findings, files read: 38 -->
