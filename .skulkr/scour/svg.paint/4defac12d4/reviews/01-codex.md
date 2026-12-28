## A linear gradient follows a mesh as if it were a valid template
- where: packages/svg/src/paint/gradientChain.ts:15 (hrefTarget)
- scenario: A stopless linear gradient refers to a mesh with an x2 attribute and a further href to a linear gradient. The reader takes x2 from the mesh and walks through it to import the further gradient's stops, producing a visible gradient through an invalid template.
- evidence: read
- severity: low
- fix: packages/svg/src/paint/readGradients.ts
- size: function
- cause: template lookup accepts every indexed paint tag
- confidence: likely

## An unrecognized private blend suppresses a supported SVG blend
- where: packages/svg/src/paint/readGradients.ts:31 (readInterpolate)
- scenario: Import a black-to-white gradient with color-interpolation="linearRGB" and a wzl:interpolate value from a newer exporter that this reader does not recognize. The reader returns undefined as soon as it sees the private attribute and blends in sRGB, even though it understands the file's native linearRGB fallback.
- evidence: read
- severity: low
- size: line
- cause: presence of an unsupported private value blocks native fallback
- confidence: sure

## A mirrored child can lose its mirrored bounds gradient
- where: packages/svg/src/paint/groupPaint.ts:52 (inheritsFrom)
- scenario: A group sets a red-to-blue objectBoundingBox gradient and its rectangle applies scale(-1 1). Import bakes the mirror into the rectangle and flips its gradient fractions. The rectangle is still marked as inheriting the group's unchanged gradient because bounds paints fail the coordinate-space check. Serialization drops the rectangle's flipped fill, reversing the SVG's intended color order.
- evidence: read
- severity: medium
- size: function
- cause: inheritance ignores changed box fractions
- confidence: sure

## An opaque text run can inherit its group's translucent fill
- where: packages/svg/src/paint/groupPaintXml.ts:66 (START_TAG)
- scenario: Serialize a group with a half-opacity red fill and a text child with inherits.fill=true, no local fill, and a run overriding its fill to opaque blue. The run writer sees no local text fill opacity to reset, and group reconciliation skips the tspan. The exported blue run inherits fill-opacity=".5" and is translucent.
- evidence: read
- severity: medium
- fix: packages/svg/src/text/serializeText.ts, packages/svg/src/write/serialize.ts
- size: function
- cause: run resets use the stored text fill before group inheritance is applied
- confidence: sure

## A marker draw's winding rule is lost when the same path data was already registered
- where: packages/svg/src/paint/paintServers.ts:124 (markerId)
- scenario: A registered marker varies its polygon's fillRule according to the stroke, returning identical contours with evenodd for one stroke and nonzero for another. Both generate the same SVG path data. The second marker reuses the first def even though markerDefXml writes a separate fill-rule attribute, so one head draws its overlapping contours incorrectly.
- evidence: read
- severity: low
- size: line
- cause: marker definition key omits fill rule
- confidence: sure

## Whole-element opacity leaves registered markers' own paints visible
- where: packages/svg/src/paint/fadePaint.ts:35 (markerTo)
- scenario: Register a marker with its own red fill, then import a path with opacity="0" and a marker-end reference to that key without a local marker def. Marker ingestion retains the registered key. Fading zeros the line paint, but markerTo only checks inline drawings, so the red head can remain visible even as the entire path should disappear.
- evidence: read
- severity: medium
- size: design
- cause: marker fade only resolves inline drawings
- confidence: sure

## Held gradients bypass the registered SVG writer
- where: packages/svg/src/paint/paintServers.ts:228 (paintServerXml)
- scenario: Register an override for linear-gradient with its own toSvg. Serialize one path with the normal paint and another framed path holding the same world paint with SvgPaint.held. The normal path invokes the override. The held path skips it and emits the original linearGradient even though the registry classifies the paint as using the override.
- evidence: read
- severity: medium
- size: design
- cause: held paint serialization skips the registered kind
- confidence: sure

## Clipping a perceptual ramp can change the visible blend in a plain span
- where: packages/svg/src/paint/gradientStops.ts:83 (writtenRamp)
- scenario: Export a shorter-hue OKLCH gradient whose red stop is at -1 and blue stop at 1. The magenta part of that interpolation runs outside sRGB. The writer clamps and quantizes its color at 0 to hex, then writes a plain span from the altered color to blue. Reimport interpolates from the altered hue and chroma across the visible interval. Sampling the clipped span would preserve the original path through color space more closely.
- evidence: read
- severity: medium
- size: function
- cause: clipping a span assumes its gamut-mapped boundary color can replace the original interpolation endpoint
- confidence: likely

## A native SVG ramp can darken a transparent fade on export
- where: packages/svg/src/paint/gradients.ts:58 (gradientXml)
- scenario: Export a default RGB gradient from opaque red to transparent black. Weasel's premultiplied blend holds the red channel while alpha falls. SVG interpolates stop-color and stop-opacity independently, so writing the two stops directly fades both red and alpha and produces a visibly darker middle.
- evidence: read
- severity: medium
- fix: packages/svg/src/paint/gradientStops.ts
- size: design
- cause: native serialization assumes matching alpha interpolation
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

<!-- done: 9 findings, files read: 11 -->
