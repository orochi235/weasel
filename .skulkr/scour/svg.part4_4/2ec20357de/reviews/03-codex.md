## Fit-clamping oversized imported text frames leaves shadow, edge, and minimum dimensions at source size
- where: packages/svg/src/unpackFiles.ts:34 (scaleDraftData)
- scenario: Drop a Weasel SVG with a framed text node large enough to be shrunk to half size. The pose, font, and padding halve, but the frame's shadow offsets and blur, edge width, and minimum size from sceneLeafData stay at their original lengths. The frame effects should shrink with the frame and the resize minimum should follow the imported scale.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: frame metadata omitted from metric scaling
- confidence: sure

## An animation cannot start from a fill or stroke set to currentColor
- where: packages/svg/src/underlyingValue.ts:26 (underlyingValueOf)
- scenario: A red group contains a rect with fill="currentColor" and an animate element specifying only to="blue" for fill. Static parsing resolves the red, but the animation's base reader receives the literal currentColor and cannot parse it as a color. The animation should interpolate from the rect's effective red.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unresolved currentColor in animation base
- confidence: sure

## A referenced symbol loses its opacity
- where: packages/svg/src/use.ts:74 (parseUse)
- scenario: A symbol at opacity="0.5" contains two overlapping opaque shapes and is instantiated with use. The importer emits both children fully opaque because it only forwards inherited properties. The symbol instance should composite its children together at half opacity.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: symbol lowered without its compositing group
- confidence: sure

## A symbol's own transform is dropped when instantiated
- where: packages/svg/src/use.ts:75 (parseUse)
- scenario: A symbol with transform="scale(2)" and no viewBox contains a 10-unit rect. Its use instance imports the rect at 10 units because children are drawn directly in the use matrix, so they miss the symbol's scale.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: symbol transform bypassed
- confidence: sure

## Imported document markers persist after their scenes and drafts are gone
- where: packages/svg/src/unpack.ts:132 (svgNodesToKitDrafts)
- scenario: Import a succession of diagrams with different custom arrowheads, then undo the imports or close their scenes. The global registry still retains each distinct marker geometry and paint, so memory grows with the number of distinct imported markers even when no corresponding nodes survive. Drafting a document that fails insertion also leaves its markers registered.
- evidence: read
- severity: medium
- fix: packages/svg/src/unpackFiles.ts, packages/stroke/src/strokeMarkers.ts
- size: design
- cause: global registration with no ownership or release
- confidence: sure

## Namespaced metadata loses sibling order across a round trip
- where: packages/svg/src/types.ts:32 (NamespaceMeta)
- scenario: A declared metadata vocabulary uses the child sequence <m:step/><m:pause/><m:step/>. Its pass-through model stores both steps in one bucket and the pause in another. Serialization emits both steps together, changing the ordering the vocabulary's consumer reads. The same problem occurs with the nested children map.
- evidence: read
- severity: medium
- fix: packages/svg/src/readMeta.ts, packages/svg/src/metaXml.ts
- size: design
- cause: grouping child elements by name without preserving sequence
- confidence: sure

## The namespaced metadata model discards text surrounding child elements
- where: packages/svg/src/types.ts:40 (NamespacedElement)
- scenario: A declared metadata namespace carries <m:label>Press <m:key>Enter</m:key> to continue</m:label>. The parser retains the key alone because the metadata shape models text only on elements with no children, and serialization cannot restore either surrounding text segment.
- evidence: read
- severity: medium
- fix: packages/svg/src/readMeta.ts, packages/svg/src/metaXml.ts
- size: design
- cause: mixed XML content has no ordered representation
- confidence: sure

## Referenced symbols bypass conditional processing on the symbol itself
- where: packages/svg/src/use.ts:55 (parseUse)
- scenario: A symbol declares requiredExtensions for an extension the parser does not support and contains ordinary paths. A use referencing it still emits the paths because the symbol is bypassed and only its children pass through the conditional checks. An instance of that symbol should draw nothing.
- evidence: read
- severity: low
- fix:
- size: line
- cause: symbol target bypasses readChild's conditional check
- confidence: sure

## A use instance resolves its target's percentage geometry against the definition's viewport
- where: packages/svg/src/use.ts:72 (parseUse)
- scenario: An outer SVG 400 units wide defines a rect with width="50%" in defs. A nested SVG 100 units wide instantiates the rect using use. The cloned rect imports at width 200 because length resolution walks the target's original DOM ancestors, though the instance's current viewport gives width 50.
- evidence: read
- severity: medium
- fix: packages/svg/src/lengths.ts
- size: design
- cause: instance viewport omitted from reference expansion context
- confidence: sure

## Animations lose a font-relative underlying stroke width
- where: packages/svg/src/underlyingValue.ts:26 (underlyingValueOf)
- scenario: A path rendered with stroke-width="0.125em" at font-size="16px" has a to-only SMIL stroke-width animation to 4. Static style computes width 2, but the base-value lookup hands raw 0.125em to a numeric animation reader and the track is dropped. It should animate from the rendered width.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: raw stroke metric returned in place of computed value
- confidence: sure

## Outline font load failures bypass warmSvg's diagnostic callback
- where: packages/svg/src/warm.ts:78 (warmSvg)
- scenario: Request outline export for a registered outline face whose byte loader fails, with a RenderDiagnosticSink supplied to warmSvg. The underlying outline loader resolves with a failed status and loadTextOutlines discards it. warmSvg only reports rejected promises, so the callback gets no export diagnostic when that outline fails to load.
- evidence: read
- severity: medium
- fix: packages/text/src/textToPath.ts
- size: function
- cause: outline failure status lost before rejection-based reporting
- confidence: sure

## Outline export warms a text paint that the outlined document never writes
- where: packages/svg/src/warm.ts:24 (svgNeeds)
- scenario: A text node has a node-wide fill of a lazy paint kind but every run overrides it with a solid fill. Under text="outline", the serializer outlines only the solid glyph paths and never writes the node-wide paint. warmSvg still loads that kind from the original text node, so a failing loader can reject an export that needs none of its paint.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: registry pre-pass runs before text is lowered to outlines
- confidence: sure

## SVG file ingestion ignores the XML declaration's character encoding
- where: packages/svg/src/unpackFiles.ts:23 (readFileText)
- scenario: Drop a valid ISO-8859-1 SVG whose XML declaration specifies that encoding and whose text says Café. A File typed image/svg+xml with no charset is decoded as UTF-8 before DOMParser sees it, so the accented character becomes a replacement character even though an XML reader consuming the bytes can decode it correctly.
- evidence: read
- severity: low
- fix:
- size: function
- cause: default text decoding before XML encoding detection
- confidence: sure

## Files read
packages/svg/src/types.ts
packages/svg/src/underlyingValue.ts
packages/svg/src/unpack.ts
packages/svg/src/unpackFiles.ts
packages/svg/src/use.ts
packages/svg/src/userScale.ts
packages/svg/src/viewBox.ts
packages/svg/src/viewportUnits.ts
packages/svg/src/warm.ts

<!-- done: 13 findings, files read: 9 -->
