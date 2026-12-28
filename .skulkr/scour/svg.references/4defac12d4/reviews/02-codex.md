## A zero-width or zero-height marker viewBox still draws a head
- where: packages/svg/src/references/markerViewport.ts:24 (fitMarker)
- scenario: Import an SVG line with a marker sized 6 × 6 whose viewBox is "0 0 0 10" and whose child is a 2 × 2 rectangle. SVG disables rendering for the zero-sized viewBox. The importer treats it as absent, fits the rectangle at unit scale, and attaches a visible marker.
- evidence: read
- severity: medium
- fix: packages/svg/src/references/readMarkers.ts
- size: line
- cause: zero-sized and absent viewBoxes share a fallback
- confidence: sure

## A marker with an invalid overflow value escapes its default clip
- where: packages/svg/src/references/markerViewport.ts:37 (clipsOverflow)
- scenario: Import a marker 3 units wide containing an 8-unit rectangle with overflow="none". SVG ignores the invalid value and applies the marker's default hidden overflow. The declaration is present but ownOf returns undefined, so the importer draws the full rectangle.
- evidence: read
- severity: low
- fix: packages/svg/src/cascade/own.ts
- size: function
- cause: declaration presence bypasses the default before value validation
- confidence: sure

## An explicit default pattern content unit drops a supported bitmap tile
- where: packages/svg/src/references/patterns.ts:164 (readImagePattern)
- scenario: Import a user-space 10 × 10 pattern containing one 10 × 10 image with preserveAspectRatio="none". Adding patternContentUnits="userSpaceOnUse" is equivalent to omitting the attribute in SVG, but the importer rejects the pattern and loses the fill.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: content-unit presence check ignores the default value
- confidence: sure

## Bitmap pattern images with intrinsic dimensions are treated as tile-sized
- where: packages/svg/src/references/patterns.ts:170 (readImagePattern)
- scenario: A 20 × 20 user-space tile contains a 10 × 10 PNG whose image element gives neither width nor height. SVG uses the image's intrinsic dimensions for auto sizing. The importer supplies 20 for both missing dimensions, passes the full-tile check, and stretches the picture over the entire tile.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: image dimensions default to pattern dimensions
- confidence: sure

## An origin written as pattern x and y moves the tile boundary without moving its artwork
- where: packages/svg/src/references/patterns.ts:92 (patternBoxAttrs)
- scenario: Export a 20 × 20 bitmap pattern with origin (10, 0) and no linear transform. Its SVG tile begins at x=10, but with default user-space content units and no viewBox its image still starts at x=0. The shifted tile clips part of the image and repeats that incomplete cell. The origin should translate both the tile and its contents, as the patternTransform branch does.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: tile offset used in place of content translation
- confidence: likely

## A percent-escaped clip reference creates a false cycle through its unused fallback
- where: packages/svg/src/references/readClips.ts:65 (clipsNamedBy)
- scenario: Define clip a first, with its own clip-path set to url(#m%2D1), then define nonempty m%2D1 and define m-1 with clip-path="url(#a)". Resolution correctly chooses the literal m%2D1 for a, but dependency discovery records both spellings and visits m-1 before a settles. The m-1 lookup of a sees a false cycle and collapses m-1 to an empty clip. The actual dependency chain m-1 → a → m%2D1 is acyclic, so using m-1 should retain the intersected geometry.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: dependency discovery evaluates a fallback after the literal ID succeeds
- confidence: sure

## Fixed-angle markers ignore rotations baked into the referencing path
- where: packages/svg/src/references/readMarkers.ts:207 (drawnMarkerFrom)
- scenario: Import a line in a group rotated 90 degrees with an asymmetric marker defined as orient="0". SVG rotates the head with the group, so it points down. The importer bakes the rotation into the line, hands only the stroke's scalar scale to marker ingestion, and leaves the head pointing right.
- evidence: read
- severity: medium
- fix: packages/svg/src/geometry/userScale.ts, packages/svg/src/geometry/metricScale.ts
- size: design
- cause: marker ingestion retains scale without the transform's direction
- confidence: sure

## A marker's second keyed definition can inherit the geometry of its first
- where: packages/svg/src/references/readMarkers.ts:96 (ingestMarkers)
- scenario: Register a marker named grad1 whose path uses ctx.stroke.cap to choose between two shapes, with reads listing cap. Export a butt-cap stroke and a round-cap stroke using it, then reopen the SVG without the registration. The serializer reserves grad1 for paint servers, so both marker definitions use derived IDs and carry wzl:key="grad1". Import caches the first definition under that key and gives its geometry to both strokes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: inline marker cache keys only on the registry key
- confidence: sure

## Merging separate marker shapes can cut holes where SVG paints both
- where: packages/svg/src/references/readMarkers.ts:251 (drawnMarkerFrom)
- scenario: Import a marker containing two overlapping rectangles of the same color with fill-rule="evenodd" inherited from the marker. SVG fills each rectangle separately and paints their overlap. Joining their contours under one even-odd fill clears the overlap, with no warning because the parts have the same style.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: contour concatenation substitutes parity for separate fills
- confidence: sure

## A referenced symbol loses its own x and y positioning
- where: packages/svg/src/references/use.ts:98 (drawSymbol)
- scenario: Import a symbol with x="12" and y="8", containing a small rectangle starting at zero, and instantiate it with a use at x="20". Under SVG 2 the symbol establishes its viewport at its own x/y inside the use, so the rectangle appears at (32, 8). The symbol path applies only its transform and draws the rectangle at (20, 0).
- evidence: read
- severity: low
- fix: packages/svg/src/references/contentOffset.ts
- size: function
- cause: symbol viewport origin omitted
- confidence: likely

## A fully transparent marker stroke disables viewport clipping of its visible fill
- where: packages/svg/src/references/markerViewport.ts:85 (partsWithin)
- scenario: Import a default-clipped 3 × 3 marker containing an 8 × 3 red rectangle with stroke="black" and stroke-opacity="0". The transparent outline counts as a stroke, so the importer takes its outlined-overrun branch and preserves the entire rectangle. Only the visible 3 × 3 slice should remain.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: outline detection ignores its paint opacity
- confidence: sure

## Imported marker outlines replace butt caps and miter joins with round ones
- where: packages/svg/src/references/markerViewport.ts:49 (partOutline)
- scenario: Import an open V arrow with fill="none", a thick outline, and stroke-linecap="butt" and stroke-linejoin="miter". The clip bounds account for those settings, but the drawing retains only width and paint. The renderer uses round caps and joins, rounding the arrow tip and extending its ends without a warning.
- evidence: read
- severity: medium
- fix: packages/svg/src/references/readMarkers.ts, packages/stroke/src/strokeMarkers.ts, packages/renderer/src/markerCommands.ts
- size: design
- cause: marker outline drops cap and join geometry
- confidence: sure

## Marker import loses SVG's implicit fill closure for callers using openFill none
- where: packages/svg/src/references/readMarkers.ts:268 (drawnMarkerFrom)
- scenario: A caller configures setDefaultOpenFill('none') before importing SVG, as in the SVG open-subpath tests. Import an overflow-visible marker with a filled open triangle, d="M0 0L4 2L0 4". Lowering sets openFill="close" to preserve SVG behavior, but the marker drawing retains only the d string. The reconstructed marker inherits the caller's global default and loses its fill.
- evidence: read
- severity: medium
- fix: packages/stroke/src/strokeMarkers.ts
- size: function
- cause: marker drawing reconstruction drops implicit SVG fill closure
- confidence: sure

## Marker export fills open contours whose kit fill is disabled
- where: packages/svg/src/references/markerDefs.ts:118 (markerDefXml)
- scenario: Register a marker returning an open V polygon with openFill="none", using red fill and a black outline. The kit draws the V outline alone. The serializer puts the unfiltered path and red fill on the same SVG element, so the browser fills the closed triangle implicit in the V. Its fill geometry should omit the open contour while the stroke keeps it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: marker serialization passes the same contours to SVG fill and stroke
- confidence: sure

## Files read

packages/svg/src/references/contentOffset.ts
packages/svg/src/references/elements.ts
packages/svg/src/references/fragment.ts
packages/svg/src/references/markerAttrs.ts
packages/svg/src/references/markerDefs.ts
packages/svg/src/references/markerViewport.ts
packages/svg/src/references/patterns.ts
packages/svg/src/references/readClips.ts
packages/svg/src/references/readMarkers.ts
packages/svg/src/references/use.ts

<!-- done: 14 findings, files read: 10 -->
