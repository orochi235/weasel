## An edited stroke on a framed text background is discarded
- where: packages/svg/src/framedText.ts:45 (framedTextParts)
- scenario: Add a visible stroke directly to the background path of a marked text frame. The shape check still accepts the group, and the draft recovers the background fill but drops the added stroke. The edited frame should remain a group so the stroke survives.
- evidence: read
- severity: medium
- size: line
- cause: background path stroke omitted from the frame shape check
- confidence: sure

## Gradient templates can inherit stops from a group
- where: packages/svg/src/gradientChain.ts:14 (hrefTarget)
- scenario: A linear gradient with no stops references the ID of a group that contains a stop. Import takes the group's stop and paints with it. The target is outside the gradient template vocabulary and should supply no stops or attributes.
- evidence: read
- severity: low
- size: line
- cause: untyped fragment lookup
- confidence: sure

## Ramp sampling loses the last of two stops at the endpoint
- where: packages/svg/src/gradientStops.ts:108 (sampledStops)
- scenario: Export a ramp with an eased span crossing zero and two different stops at offset 1. Sampling writes the color approached at 1, skips the zero-width span at 1, and never writes the final stop's color. The endpoint and the color extending beyond it should come from the final stop.
- evidence: read
- severity: medium
- size: function
- cause: zero-width spans dropped during sampling
- confidence: likely

## Hiding a painted group's box loses the box's hidden state on import
- where: packages/svg/src/groupBox.ts:29 (groupBoxParts)
- scenario: Set display="none" on the box path of a marked painted group and import with keepHidden enabled. The box is extracted and becomes the group's visible background or border because the outer group's hidden state controls the draft and the box only supplies geometry and paint. The import should preserve the hidden box.
- evidence: read
- severity: medium
- size: line
- cause: box state excluded from the group shape check
- confidence: sure

## Per-glyph dx is applied across a reversed run in left-to-right text
- where: packages/svg/src/glyphShifts.ts:168 (placeRun)
- scenario: With bidi and the text faces loaded, import an LTR text node containing Latin followed by Hebrew and a dx list moving the second Hebrew character toward positive x. Import adds positive spacing to the preceding logical Hebrew character, whose visual advance runs in the opposite direction. The opposite-direction cells should be accounted for or the unsupported placement should be reported, as on the RTL path.
- evidence: read
- severity: medium
- size: function
- cause: bidi validation only runs for RTL paragraphs
- confidence: likely

## Linear-light gradients export with sRGB interpolation in SVG viewers
- where: packages/svg/src/gradients.ts:23 (rampAttrs)
- scenario: Export a black-to-white linear gradient with interpolate set to srgb-linear. The writer emits only wzl:interpolate, so an SVG viewer draws an sRGB midpoint near #808080 instead of the linear-light midpoint near #bcbcbc. SVG can represent this blend with color-interpolation="linearRGB".
- evidence: read
- severity: medium
- fix: packages/svg/src/gradients.ts, packages/svg/src/readGradients.ts
- size: function
- cause: native linear-light interpolation omitted from the gradient attributes
- confidence: sure

## A document-space radial fill stretches when the path's stroke needs a frame
- where: packages/svg/src/kitLeaf.ts:164 (leafOnOutline)
- scenario: Export a rect with a world-space radial fill, a normal numeric-width stroke, and pose scale of 2 horizontally and 1 vertically. The stroke forces a frame. Mapping the fill back changes only the center and scalar radius, then serialization draws the resulting circle under the nonuniform frame. The fill becomes elliptical although the canvas's world-space fill stays circular.
- evidence: read
- severity: medium
- size: design
- cause: a scalar-radius paint cannot compensate for the stroke's affine frame
- confidence: sure

## CSS auto on the outer SVG revives an overridden size attribute
- where: packages/svg/src/lengths.ts:104 (outerSide)
- scenario: Parse an SVG with width="600", height="200", and style="width:auto" without a viewBox. The inline declaration is treated as absent and the old width still controls child percentages and media queries. The effective auto width should use the unsized viewport default.
- evidence: read
- severity: medium
- size: line
- cause: CSS sizing keywords fall back to the presentation attribute
- confidence: sure

## Marker definitions drop the even-odd fill rule
- where: packages/svg/src/markerDefs.ts:129 (markerDefXml)
- scenario: Import a filled SVG marker containing nested, same-direction contours and fill-rule="evenodd", then export it. The marker drawing retains the even-odd rule, but the exported path has only d and paint attributes. SVG defaults to nonzero and fills the hole.
- evidence: read
- severity: medium
- size: line
- cause: path fill rule omitted from marker markup
- confidence: sure

## Merging ordered metadata can emit elements an explicit content list excluded
- where: packages/svg/src/mergeMeta.ts:79 (mergeMeta)
- scenario: Supply a document metadata bucket with an elements map and an explicit empty content list. Its elements serialize to nothing on their own. When document export merges it with generated page metadata, the empty list is dropped, so metaElementsXml falls back to writing every element in the bucket.
- evidence: read
- severity: low
- size: function
- cause: empty ordering list conflated with absent ordering list
- confidence: sure

## Comments make the public media evaluator reject matching queries
- where: packages/svg/src/media.ts:261 (evaluateMediaQuery)
- scenario: Call evaluateMediaQuery with "screen /* desktop */ and (min-width: 600px)" against a screen environment 800 pixels wide. The CSS comment should act as whitespace, but the query reaches the typed-query regex with the comment intact and returns false.
- evidence: read
- severity: low
- size: line
- cause: public query parser does not strip CSS comments
- confidence: sure

## Document export emits duplicate SVG IDs for copied children
- where: packages/svg/src/fromKit.ts:201 (copied)
- scenario: Export a document with one container that draws a translated copy of a child mark. Each copy calls content and runs the document export's stamp callback again with the original child's ID. The transformed copy and original get the same XML ID, making references to the copied element ambiguous. Each emitted instance needs a unique ID wherever it carries one.
- evidence: read
- severity: medium
- size: design
- cause: authored child IDs reused during copy traversal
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
