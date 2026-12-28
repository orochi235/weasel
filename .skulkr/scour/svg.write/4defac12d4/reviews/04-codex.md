## A name on the SVG root can collide with a minted paint or clip ID
- where: packages/svg/src/write/serialize.ts:55 (serializeSvg)
- scenario: Serialize a gradient-filled shape with namespaces set to { xml: 'http://www.w3.org/XML/1998/namespace' } and documentMeta set to { xml: { attrs: { id: 'grad0' } } }. The root gets xml:id="grad0" and the first gradient gets id="grad0", leaving the paint reference ambiguous. The writer should reserve the root's existing ID before minting definitions, just as it does for IDs on metadata children.
- evidence: read
- severity: medium
- fix: packages/svg/src/meta/metaXml.ts
- size: function
- cause: ID collection skips metadata attributes on the owning element
- confidence: sure

## Copied group decorations can cascade into children that own their paint
- where: packages/svg/src/write/serialize.ts:297 (groupXml)
- scenario: A copied group has copyOf="source", an opaque green child, and decoration callbacks that supply fill-opacity="0.25" and paintedOf=["fill-opacity"] for the source only. The copy gets the source attribute through nodeXml, but the child does not get a fill-opacity reset because groupXml asks paintedOf only for the copy ID. The child should stay opaque.
- evidence: read
- severity: medium
- fix: packages/svg/src/write/serializeOptions.ts
- size: function
- cause: inconsistent copy fallback for decoration callbacks
- confidence: sure

## Bounds include open subpaths that export deliberately leaves undrawn
- where: packages/svg/src/write/serializeBounds.ts:53 (leafBox)
- scenario: Export a filled polygon with a closed square around the origin, plus an open subpath 1000 units away, configured to fill only closed subpaths and with no stroke. pathAsSvgDraws writes only the square, but the automatic viewBox includes the distant open subpath, shrinking the square when the SVG fits a viewport.
- evidence: read
- severity: medium
- fix: packages/svg/src/write/serialize.ts
- size: design
- cause: bounds measure authored geometry before closure-based drawing splits
- confidence: sure

## Non-scaling stroke bounds can crop exports with an explicit viewport size
- where: packages/svg/src/write/serialize.ts:65 (serializeSvg)
- scenario: Serialize a 100-unit square with a centered 10 px non-scaling stroke, width and height both set to 55, and no viewBox. The fallback viewBox is 110 units across, so at 0.5 px per unit it leaves 2.5 px between the square edge and viewport edge. The SVG paints 5 px of stroke outside the square and clips the excess. Automatic framing should account for the output size when it measures screen strokes.
- evidence: read
- severity: medium
- fix: packages/svg/src/write/serializeBounds.ts
- size: design
- cause: screen lengths measured at a fixed one-to-one scale
- confidence: sure

## A comment can move a group's decoration onto its child
- where: packages/svg/src/write/decorateXml.ts:30 (closeOf)
- scenario: Decorate a child group with the valid XML comment `<!-- closes with </g> -->` and its parent group with `<animate attributeName="opacity"/>`. When it scans the parent's markup, closeOf counts the comment's literal closing tag as the child's closing tag and then treats the child's real end tag as the parent's. The parent's animation is inserted inside the child group and changes the child's opacity instead of the parent's.
- evidence: read
- severity: medium
- fix: packages/svg/src/write/prettyXml.ts
- size: function
- cause: tag scanner matches markup-like content inside comments and CDATA
- confidence: sure

## A caller's namespace binding can silently break Weasel's stroke round trip
- where: packages/svg/src/write/serialize.ts:79 (serializeSvg)
- scenario: Serialize an inner-aligned stroke while declaring a caller metadata namespace as wzl: 'urn:example:metadata'. The writer puts its own stroke-group, stroke-width, and stroke-align attributes under that URI. The reader checks the namespace URI and does not recognize the attributes, so the outline comes back as separate geometry and the original stroke settings are lost. The serializer should keep the two namespaces distinct or reject the conflicting binding.
- evidence: read
- severity: medium
- fix: packages/svg/src/write/serializeOptions.ts
- size: design
- cause: caller bindings override the private namespace declaration
- confidence: sure

## Warming misses lazy paints used only by outlined marker heads
- where: packages/svg/src/write/warm.ts:27 (svgNeeds)
- scenario: Register a lazy paint kind with a vector exporter and use it as the fill of a registered arrow marker. Attach the marker to a solid open path with per-vertex stroke widths so the writer outlines the stroke. warmSvg sees only the shaft's paint and skips the marker paint loader. During export strokeOutlineXml writes a separate head path referencing that paint, but its definition is missing. Warming should load this paint just as it loads the shaft's paint.
- evidence: read
- severity: medium
- fix: packages/svg/src/write/serialize.ts, packages/svg/src/stroke/strokeOutlineSvg.ts
- size: function
- cause: paint discovery does not visit generated marker parts
- confidence: sure

## Rotating a diagonal path to horizontal leaves a large empty viewBox
- where: packages/svg/src/write/serializeBounds.ts:55 (leafBox)
- scenario: Export a filled, thin diagonal polygon from near (0, 0) to (100, 100) under a group rotated by minus 45 degrees. The drawn polygon is a thin horizontal strip, but the writer transforms the corners of its roughly 100 by 100 local bounding box and gets a roughly 141 by 141 viewBox. The fallback should frame the transformed strip, so the same geometry exported after baking the rotation gets the same framing.
- evidence: read
- severity: medium
- fix: packages/svg/src/write/serialize.ts
- size: design
- cause: axis-aligned bounds computed before transforming the ink
- confidence: sure

## Text loses the retained width and dash of a stroke with no paint
- where: packages/svg/src/write/strokeAttrs.ts:79 (coreStrokeAttrs)
- scenario: Save live text whose stroke is { width: 6, dash: [4, 2] } after turning its stroke paint off. The Stroke type documents retaining these settings for the next paint, and TEXT_STROKE_COVERAGE marks them kept. The writer emits no stroke attributes, so reopening and turning on the paint loses the settings.
- evidence: read
- severity: medium
- fix: packages/svg/src/textRead/readText.ts, packages/svg/src/textRead/readRuns.ts, packages/svg/src/paint/readPaint.ts
- size: design
- cause: paint absence discards the entire stroke record
- confidence: sure

## Files read

packages/svg/src/write/coverage.ts
packages/svg/src/write/decorateXml.ts
packages/svg/src/write/idPrefix.ts
packages/svg/src/write/pathForm.ts
packages/svg/src/write/prettyXml.ts
packages/svg/src/write/serialize.ts
packages/svg/src/write/serializeBounds.ts
packages/svg/src/write/serializeOptions.ts
packages/svg/src/write/strokeAttrs.ts
packages/svg/src/write/warm.ts

<!-- done: 9 findings, files read: 10 -->
