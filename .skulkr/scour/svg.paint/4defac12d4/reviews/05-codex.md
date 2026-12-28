## A mirrored child inherits its group's unmirrored gradient
- where: packages/svg/src/paint/groupPaint.ts:52 (inheritsFrom)
- scenario: Parse a group filled by a default bounding-box linear gradient from red at the left to blue at the right. Give one rectangular child transform="translate(100 0) scale(-1 1)". The importer bakes the reflection and flips the child's stored gradient fractions, then marks its fill inherited because the gradient uses bounds units. Serializing that tree omits the child's flipped gradient, leaving red on the left, where the source shows blue.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the inheritance check only considers coordinate-space paints
- confidence: sure

## Gradient stop offsets accept invalid numeric prefixes
- where: packages/svg/src/paint/gradientStops.ts:16 (parseRatio)
- scenario: Import a first stop written as offset="50px" and a second at offset="100%". The first offset is invalid because stops take only numbers or percentages. It should use its initial zero. The reader treats the numeric prefix as 50 and clamps it to 1, eliminating the visible gradient span.
- evidence: read
- severity: low
- fix:
- size: line
- cause: parseFloat permits invalid suffixes
- confidence: sure

## A stroke-dependent marker can reuse a definition with the wrong fill rule
- where: packages/svg/src/paint/paintServers.ts:124 (markerId)
- scenario: Register a marker callback that returns the same two nested closed contours with evenodd for a narrow stroke and nonzero for a wider stroke. Use the same sized marker reference on both strokes. The paths have identical d strings, so both uses get the first definition's fill-rule and one marker's center is painted incorrectly.
- evidence: read
- severity: low
- fix:
- size: line
- cause: marker identity omits the fill rule
- confidence: sure

## An opaque run can take the enclosing group's fill opacity
- where: packages/svg/src/paint/groupPaintXml.ts:66 (fitLeafXml)
- scenario: Serialize a group with red fill at opacity 0.25, containing a typed SvgTextNode with inherits.fill true and no local fill. Give one run an opaque blue fill. The writer emits the blue fill on its tspan but sees no text-local opacity to reset, and fitLeafXml visits only the outer text tag. The blue run therefore inherits 0.25 from the group instead of drawing opaque.
- evidence: read
- severity: medium
- fix: packages/svg/src/text/serializeText.ts, packages/svg/src/write/serialize.ts
- size: function
- cause: run resets only see the text node's declared paints
- confidence: sure

## Fading a registry marker leaves its independently painted parts opaque
- where: packages/svg/src/paint/fadePaint.ts:37 (markerTo)
- scenario: Register a marker with a solid red fill and use its key as a stroke's markerEnd. When a whole-element fade reaches zero, strokeTo fades the shaft, but markerTo finds no drawing on the string reference and returns it. The renderer still resolves the red fill directly from the registry and displays the marker. A reference carrying the same drawing inline fades correctly.
- evidence: read
- severity: medium
- fix: packages/svg/src/unpack/draftLeaf.ts, packages/svg/src/binder/smilFades.ts
- size: design
- cause: whole-element fading only reaches inline marker paints
- confidence: sure

## A template's private interpolation overrides a derived gradient's explicit SVG interpolation
- where: packages/svg/src/paint/readGradients.ts:29 (readInterpolate)
- scenario: Export a linear-light gradient, which writes both wzl:interpolate="srgb-linear" and color-interpolation="linearRGB". In an SVG editor, add a derived linearGradient referencing it with href and set color-interpolation="sRGB" on the derived gradient. SVG viewers use sRGB on the derived gradient. Reimport still gives it linear-light interpolation because the importer searches the whole private-attribute chain before checking the local SVG declaration.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: attribute family precedence is checked before template proximity
- confidence: sure

## A held mesh gradient exports with a dangling paint reference
- where: packages/svg/src/paint/paintServers.ts:228 (paintServerXml)
- scenario: Pass serializeSvg a framed SvgPathNode whose fill is a registered mesh-gradient and whose SvgPaint holds the identity map in held. The same paint without held is written through its registered toSvg. With held, the registry still writes url(#grad0) and a fallback, but calls the built-in gradient writer before checking the registered writer. That writer returns an empty string for mesh, so even weasel's own reader can only recover the flat fallback.
- evidence: read
- severity: medium
- fix: packages/svg/src/paint/readGradients.ts, packages/paint-kinds/src/meshKind.ts
- size: design
- cause: held definitions bypass registered serializers
- confidence: sure

## Files read

packages/svg/src/paint/bitmapHref.ts
packages/svg/src/paint/fadePaint.ts
packages/svg/src/paint/fillPaint.ts
packages/svg/src/paint/gradientChain.ts
packages/svg/src/paint/gradientStops.ts
packages/svg/src/paint/gradients.ts
packages/svg/src/paint/groupPaint.ts
packages/svg/src/paint/groupPaintXml.ts
packages/svg/src/paint/paintServers.ts
packages/svg/src/paint/readGradients.ts
packages/svg/src/paint/readPaint.ts

<!-- done: 7 findings, files read: 11 -->
