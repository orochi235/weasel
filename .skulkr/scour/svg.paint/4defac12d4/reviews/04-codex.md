## Text import discards markers when the shaft has no paint
- where: packages/svg/src/paint/readPaint.ts:174 (coreStroke)
- scenario: Import a text element with `stroke="none"` and a marker in the supported private `wzl:marker-end` attribute. The text readers pass the privately marked stroke through `withOutlinedStroke` and then `coreStroke`. With a shaft paint of none, `coreStroke` returns undefined before copying the marker reference. The same none-plus-marker combination is deliberately retained by `readStroke`.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: dropping the stroke based only on shaft paint
- confidence: sure

## Mirrored children inherit the unmirrored bounding-box gradient
- where: packages/svg/src/paint/groupPaint.ts:52 (inheritsFrom)
- scenario: Import a group with a left-to-right objectBoundingBox linear gradient and a rectangle beneath it with `transform="translate(100 0) scale(-1 1)"`. The leaf bake flips the gradient's x fractions, but `moved` only recognizes world/local paints, so the leaf is marked as inheriting and takes the group's unflipped ramp. Its left and right colors are reversed from the SVG.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: inheritance check skips remapped bounds-relative paints
- confidence: sure

## Stroke-dependent marker definitions conflate different fill rules
- where: packages/svg/src/paint/paintServers.ts:124 (markerId)
- scenario: A registered marker returns the same nested contours for all strokes but uses evenodd for round caps and nonzero for butt caps. Two paths using that marker with those cap settings get the same def because `pathToD` encodes the same geometry for both. The first def's fill rule wins, so one marker's hole draws incorrectly.
- evidence: read
- severity: low
- fix:
- size: line
- cause: marker deduplication key omits fill rule
- confidence: sure

## Malformed gradient stop offsets become valid numeric offsets
- where: packages/svg/src/paint/gradientStops.ts:16 (parseRatio)
- scenario: Import a gradient whose first stop says `offset="20px"` and whose second stop says `offset="100%"`. A length unit is invalid for a stop offset, which should use its default of zero. The parser reads 20, clamps the first stop to 1, and collapses the entire transition to the right edge.
- evidence: read
- severity: low
- fix:
- size: function
- cause: prefix-only numeric parsing
- confidence: sure

## Exporting an out-of-range stop with a CSS variable aborts the document
- where: packages/svg/src/paint/gradientStops.ts:85 (writtenRamp)
- scenario: Serialize a gradient with `var(--accent)` at offset -0.5 and white at 1, with the variable defined in the export's CSS. An in-range stop can be written verbatim, and the paint package's preview and ramp tests both use variable-valued stops. Clipping this ramp invokes the numeric sampler, whose color parser throws on the variable, so serialization returns no SVG. An unresolved color needs an export path that can preserve the token or report the approximation without aborting.
- evidence: read
- severity: medium
- fix: packages/svg/src/paint/gradients.ts
- size: function
- cause: clipping assumes every CSS color can be evaluated numerically
- confidence: sure

## Group and element fades leave registered marker colors opaque
- where: packages/svg/src/paint/fadePaint.ts:34 (markerTo)
- scenario: Register `app-red-head` with a solid red fill, then import a path with `marker-end="url(#app-red-head)"` and `opacity=".25"` into kit drafts. Marker ingestion preserves a registry reference, but the fade only scales paints in an inline drawing. The shaft becomes translucent while the registered head keeps its original alpha.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: fade resolves inline marker paint only
- confidence: sure

## A radial gradient with a negative radius remains a drawable paint
- where: packages/svg/src/paint/readGradients.ts:231 (readRadialGradient)
- scenario: Import a rect filled with `url(#g) red` where `g` is a radial gradient with `r="-10"` and opaque blue stops. A negative radius invalidates the paint server, so the fallback red should paint. The gradient is added to the table and wins over the fallback, and the renderer substitutes its tiny positive radius.
- evidence: read
- severity: low
- fix:
- size: line
- cause: no rejection of negative SVG radius
- confidence: sure

## A framed gradient bypasses the registered SVG serializer
- where: packages/svg/src/paint/paintServers.ts:228 (paintServerXml)
- scenario: Override the built-in linear-gradient kind with a custom `toSvg` and export the paint on a framed path that holds it in document space. An unframed path invokes the registered serializer. The framed path takes the early held branch and emits the built-in linear-gradient XML instead, silently discarding the override even though the reference code still classifies the paint as custom.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: held transform handling precedes the paint kind hook
- confidence: sure

## Stroke-dependent marker variants collapse to one drawing on import
- where: packages/svg/src/paint/paintServers.ts:121 (markerId)
- scenario: Register a marker that draws different paths for round and butt caps and export two strokes that use it, with `idPrefix: "art-"`. The registry emits separate SVG defs, but both scoped defs signal the same original kit marker key. Import the file in a session without that registration. Marker ingestion caches keyed drawings by the kit key, so the first imported drawing replaces the other even though both geometries are present in the file.
- evidence: read
- severity: medium
- fix: packages/svg/src/references/readMarkers.ts
- size: function
- cause: shared logical key used as the identity of distinct serialized drawings
- confidence: sure

## A gradient can acquire another definition's held transform
- where: packages/svg/src/paint/readPaint.ts:42 (readPaint)
- scenario: A file contains a normal gradient with id `a%20b` and a held gradient with id `a b`. A fill of `url(#a%20b)` selects the literal id's paint under the repository's literal-first rule. Its transform lookup misses the literal id in the held map, then finds the decoded id's map and moves the unrelated paint. The paint and its map should come from the same resolved definition.
- evidence: read
- severity: low
- fix:
- size: line
- cause: separate fragment resolution for paint and map
- confidence: sure

## An external paint URL drops its explicit fallback
- where: packages/svg/src/paint/readPaint.ts:35 (readPaint)
- scenario: Import a rect with `fill="url(palette.svg#brand) red"` and `fill-opacity=".5"`, with no external paint server available. The local-fragment-only parser does not recognize the reference. The failure branch returns opaque initial black instead of the specified half-opacity red fallback.
- evidence: read
- severity: medium
- fix: packages/svg/src/properties/color.ts, packages/svg/src/properties/propertyPaint.ts
- size: function
- cause: unsupported reference syntax discards the paint fallback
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

<!-- done: 11 findings, files read: 11 -->
