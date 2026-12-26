## An edited painted-group box can lose its visibility or opacity
- where: packages/svg/src/groupBox.ts:29 (groupBoxParts)
- scenario: Edit an exported painted group's box path to have display="none" and import with keepHidden enabled → the recognizer accepts the hidden path as the group's background, so its paint reappears. Likewise, editing only the box to opacity="0.5" restores an opaque background and border. Both edits should affect the box alone.
- evidence: read
- severity: medium
- fix: packages/svg/src/groupBox.ts, packages/svg/src/draftLeaf.ts
- size: function
- cause: the recognizer validates the content group but accepts decorated box paths
- confidence: sure

## Sampled gradient export can erase the final color at a hard stop
- where: packages/svg/src/gradientStops.ts:109 (sampledStops)
- scenario: Export a ramp with an eased span from -0.5 to 0.5, a red stop at 1, and a blue stop also at 1 → the out-of-range eased span triggers sampling and the last zero-length span is skipped. The SVG pads in red beyond the end, where the ramp pads in blue.
- evidence: read
- severity: medium
- size: function
- cause: zero-length spans are discarded before their boundary colors are recorded
- confidence: sure

## A gradient stop with an invalid color loses its independent opacity
- where: packages/svg/src/gradientStops.ts:38 (readStops)
- scenario: Import a stop with stop-color="nonesuch" and stop-opacity="0.25" → the invalid color falls back to black, but the resulting stop is opaque. The black fallback should still use the valid quarter opacity.
- evidence: read
- severity: low
- size: line
- cause: stop opacity only applies on the successful color parse branch
- confidence: sure

## A visible shadow can be lost when its edited text frame is collapsed
- where: packages/svg/src/framedText.ts:34 (framedTextParts)
- scenario: Take an exported text frame with a shadow and give one shadow layer a custom supported opacity without updating scene metadata → the frame still matches, and the draft discards the layers and restores the old shadow from metadata or no shadow if metadata is absent. The edited layers should remain as drawn content when they cannot be represented by the recovered shadow.
- evidence: read
- severity: medium
- fix: packages/svg/src/framedText.ts, packages/svg/src/draftWalk.ts
- size: design
- cause: shape-only recognition accepts edited shadow layers whose drawing the draft discards
- confidence: sure

## Text-frame recognition flattens an edited clip to the box
- where: packages/svg/src/framedText.ts:85 (framedTextDraft)
- scenario: Replace an exported text frame's rectangular clip with a narrower rectangle that hides half the text → the marked group is still collapsed and the draft clips at the full box, making previously clipped glyphs visible.
- evidence: read
- severity: medium
- size: function
- cause: the draft recovers overflow from clip presence alone
- confidence: sure

## Replacing an inherited paint in a custom leaf can be undone by export
- where: packages/svg/src/fromKit.ts:185 (svgNodesFromKit)
- scenario: Export a child with data.fill set to inherit a red group paint, and return a blue SvgPathNode for that child from the leaf override → markInherits marks the blue output as inherited and serialization drops its fill, so the child renders red.
- evidence: read
- severity: medium
- fix: packages/svg/src/fromKit.ts, packages/svg/src/kitInherits.ts
- size: function
- cause: inheritance is marked from the input data without checking the override's output paint
- confidence: sure

## A document-space radial gradient stretches with a framed stroke
- where: packages/svg/src/kitLeaf.ts:164 (leafOnOutline)
- scenario: Export a path with a normal stroke, a world-space radial fill, and a 2-by-1 pose scale → the exporter keeps a frame for the stroke and inverse-maps the fill using only a scalar radius. SVG then stretches the fill's circle with the stroke. The world-space gradient should remain circular and fixed in the document.
- evidence: read
- severity: medium
- fix: packages/svg/src/kitLeaf.ts, packages/svg/src/framedWrite.ts
- size: design
- cause: the inverse non-uniform gradient transform is reduced to a scalar radius
- confidence: sure

## An RTL leading dx is discarded when no font can measure the run
- where: packages/svg/src/glyphShifts.ts:169 (placeRun)
- scenario: Parse a bare right-to-left text with dx="12" and a font face that has not loaded → the RTL check can discard the move along with per-glyph spacing. A leading move on a first run with no prior glyph is a translation of the line and can be applied without measuring glyphs.
- evidence: read
- severity: medium
- size: function
- cause: line translation shares the bidirectional measurement gate for per-glyph advances
- confidence: likely

## A same-document URL can resolve to the literal escape spelling instead of its target
- where: packages/svg/src/fragment.ts:15 (atFragment)
- scenario: An SVG contains elements with IDs "café" and "caf%C3%A9", and a use references "#caf%C3%A9" → the importer chooses the percent-spelled ID first. The encoded fragment denotes "café". A link to the percent-spelled ID can encode its percent characters as "%25".
- evidence: read
- severity: low
- size: line
- cause: literal lookup precedes URL fragment decoding
- confidence: sure

## An explicitly endian-tagged UTF-16 SVG without a BOM is decoded as UTF-8
- where: packages/svg/src/fileText.ts:19 (encodingOf)
- scenario: Drop a UTF-16LE SVG with no charset in its MIME type, no BOM, and an XML declaration naming UTF-16LE → byte-wise scanning misses the declaration because of the intervening zero bytes. The UTF-8 fallback exposes zero bytes in the markup and the SVG fails to parse.
- evidence: read
- severity: low
- size: function
- cause: XML declaration sniffing assumes an ASCII-compatible byte layout
- confidence: sure

## Inherited fill opacity leaks into a text stroke's mask
- where: packages/svg/src/groupPaintXml.ts:82 (fitLeafXml)
- scenario: Serialize text that takes its fill from a group with fill-opacity="0.4" and has an outer-aligned stroke. The generated mask's white rectangle and black glyphs both omit fill-opacity. fitLeafXml excludes the property from resets on all tags because the primary text inherits it, so the mask attenuates the outer stroke too.
- evidence: read
- severity: medium
- size: function
- cause: the primary element's inheritance exceptions also suppress resets on generated mask elements
- confidence: sure

## Laid-out SVG text drops the visible hyphen at a discretionary break
- where: packages/svg/src/laidLines.ts:49 (rangeXml)
- scenario: Export wrapped text such as "extra\u00adordinary" with a loaded face and a box that wraps at the soft hyphen → the layout replaces that cell with a visible hyphen, but the SVG emits the source soft hyphen in an explicitly positioned tspan with no native wrap. The exported line loses the hyphen visible on the canvas.
- evidence: read
- severity: medium
- size: design
- cause: positioned output slices source text without accounting for a substituted break glyph
- confidence: likely

## Document metadata merge can restore deliberately omitted elements
- where: packages/svg/src/mergeMeta.ts:79 (mergeMeta)
- scenario: Pass whole-document export a custom namespace bucket containing an element and content: [] to omit it from the serialized order → merging with the scene metadata drops the empty list. The serializer falls back to writing every element in that bucket, including the omitted one.
- evidence: read
- severity: low
- size: function
- cause: an explicit empty order becomes an absent order
- confidence: sure

## Linear RGB gradients are exported with an sRGB midpoint in SVG viewers
- where: packages/svg/src/gradients.ts:23 (rampAttrs)
- scenario: Export a black-to-white gradient with interpolate: 'srgb-linear' → the writer emits only wzl:interpolate, so a browser uses sRGB and draws a darker midpoint. Native SVG can express this blend with color-interpolation="linearRGB" alongside the existing round-trip metadata.
- evidence: read
- severity: medium
- size: line
- cause: a native SVG interpolation mode is encoded only as private metadata
- confidence: sure

## Deduplicating supplied painters by ID can remove a painter that would claim another node
- where: packages/svg/src/givenPainters.ts:19 (withGivenPainters)
- scenario: Supply export painters for two node variants with the same ID and disjoint predicates → the first painter declines the second variant, but the second painter was removed before any node was tested. The export falls back to a different painter or produces no drawing for that variant.
- evidence: read
- severity: low
- size: design
- cause: identical registration IDs are treated as identical claim predicates
- confidence: sure

## Export loses the receiver of a pose composition method
- where: packages/svg/src/fromKit.ts:111 (svgNodesFromKit)
- scenario: A tree supplies a composition object whose compose method reads its own coordinate conversion settings through this. Export a child stored in a container's frame → the method is called as a detached function and throws when it accesses those settings. Calling through the composition object preserves the receiver.
- evidence: read
- severity: medium
- size: line
- cause: a method is extracted and then invoked without its owner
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
