## A malformed gradient offset is read as a valid numeric prefix
- where: packages/svg/src/paint/gradientStops.ts:16 (parseRatio)
- scenario: A middle stop with offset="50px" is read as offset 1 and forces following offsets up to 1. An offset accepts a number or percentage, so this invalid length should take the initial offset 0 and only be raised to the preceding stop's offset.
- evidence: read
- severity: low
- fix:
- size: line
- cause: prefix parsing without validating the unit
- confidence: sure

## Native sRGB gradients import with Oklab interpolation
- where: packages/svg/src/paint/readGradients.ts:29 (readInterpolate)
- scenario: Import a red-to-blue linear gradient with color-interpolation="sRGB", or export and reimport one with interpolate: 'rgb'. The SVG writer omits a blend attribute for 'rgb' and the reader returns undefined for both inputs. The paint ramp defaults undefined to Oklab, changing the midpoint and the blend on subsequent export.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: kit default used for SVG's sRGB default
- confidence: sure

## Mirrored children lose their reflected box-relative gradients on inheritance
- where: packages/svg/src/paint/groupPaint.ts:52 (inheritsFrom)
- scenario: A group supplies a left-to-right objectBoundingBox gradient to a rect with transform="translate(100 0) scale(-1 1)". Parsing bakes the mirror into the rect and flips the gradient's box fractions. The leaf is still flagged as inheriting the group's unmirrored paint, so conversion to kit drafts or serialization discards the flipped gradient.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: transform override test excludes box-relative paints
- confidence: sure

## Marker definition reuse drops stroke-dependent fill rules
- where: packages/svg/src/paint/paintServers.ts:124 (markerId)
- scenario: Register a marker whose path uses the same nested closed contours for two stroke widths, with fillRule 'evenodd' at one width and 'nonzero' at the other. Give those widths to two paths using the marker. The registry compares only path data and both references reuse the first def, although its fill rule makes the center draw differently.
- evidence: read
- severity: low
- fix:
- size: line
- cause: marker drawing key omits fill rule
- confidence: sure

## Zero-length kit linear gradients change from the first stop to the last on export
- where: packages/svg/src/paint/gradients.ts:60 (gradientXml)
- scenario: Export a linear-gradient with from and to both {x: 0, y: 0} and a red stop at 0 and blue at 1. The kit renderer samples ramp position 0 everywhere. The emitted SVG has identical endpoints and paints blue by SVG's last-stop rule. Reimport also produces a blue ramp through lastStopThroughout.
- evidence: read
- severity: low
- fix:
- size: function
- cause: divergent degenerate-gradient sampling rules
- confidence: sure

## A held gradient bypasses the registered serializer for its kind
- where: packages/svg/src/paint/paintServers.ts:228 (paintServerXml)
- scenario: Register an override of linear-gradient with a custom toSvg, then export the same world gradient on an untransformed path and on a rotated path that keeps the gradient held in document space. The untransformed path uses the override and the held path writes the built-in gradient, despite the registry using the override's SVG capabilities for both references.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: held branch returns before paint-kind dispatch
- confidence: sure

## Unsupported external paint references discard their explicit fallback colors
- where: packages/svg/src/paint/readPaint.ts:35 (readPaint)
- scenario: Import a rect with fill="url(missing.svg#shade) red". The cascade retains the functional value, but the paint parser recognizes only same-document references, so readPaint returns initial black. A caller supplying the fallback expects red when the external paint server is unavailable.
- evidence: read
- severity: medium
- fix: packages/svg/src/properties/color.ts, packages/svg/src/properties/propertyPaint.ts
- size: function
- cause: fallback handling requires a parsed local reference
- confidence: sure


## An out-of-range stop makes SVG export throw on CSS variable colors elsewhere in the ramp
- where: packages/svg/src/paint/gradientStops.ts:85 (writtenRamp)
- scenario: Serialize a linear gradient with red stops at -0.2 and 0.3 and a stop using var(--accent) at 1. The exporter only needs red at the new offset 0, but calls sampleColorRamp on the entire ramp, which parses the CSS variable as a concrete color and throws. The remaining CSS variable stop can be written verbatim, as the writer already does for a ramp entirely inside 0–1.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: endpoint sampling eagerly parses unrelated stops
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

<!-- done: 8 findings, files read: 11 -->
