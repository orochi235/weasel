## Image patterns with an unsized image are treated as full tiles
- where: packages/svg/src/references/patterns.ts:175 (readImagePattern)
- scenario: Import a 32 by 32 user-space pattern containing an image with intrinsic dimensions 16 by 16, preserveAspectRatio="none", and neither width nor height declared on the image. SVG uses the image's intrinsic dimensions, but the importer substitutes the tile dimensions for the missing image dimensions and stretches the image to fill the tile.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missing image dimensions default to tile dimensions
- confidence: sure

## A zero-sized marker viewBox still draws a marker
- where: packages/svg/src/references/markerViewport.ts:24 (fitMarker)
- scenario: Set viewBox="0 0 0 10" on a marker with a 3 by 3 viewport and a filled 2 by 2 child rectangle. SVG disables rendering for the zero-width viewBox. Import substitutes the same fit as an absent viewBox and retains the rectangle.
- evidence: read
- severity: low
- fix: packages/svg/src/references/readMarkers.ts
- size: line
- cause: zero and missing viewBoxes share the identity fit
- confidence: sure

## Clip dependency sorting visits a fallback fragment even when the literal target exists
- where: packages/svg/src/references/readClips.ts:65 (clipsNamedBy)
- scenario: In document order define A clipped by url(#%42), a literal id="%42" holding a full rectangle, and id="B" clipped by url(#A). The actual graph is B → A → %42. The dependency scan also walks the decoded B while A is unsettled, so B gets an empty clip. A resolves correctly to %42, but a shape clipped by B disappears.
- evidence: read
- severity: low
- fix:
- size: function
- cause: dependency enumeration ignores successful literal lookup
- confidence: sure

## A hidden clip child can redirect the order in which visible clip dependencies are resolved
- where: packages/svg/src/references/readClips.ts:68 (clipsNamedBy)
- scenario: Define clip A first with a visible rectangle and a display="none" rectangle clipped by B. Define B with a visible rectangle clipped by A. A has no effective dependency on B, but the dependency walk visits B while A is unsettled. B becomes empty and hides shapes clipped by it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: dependency scan includes children that soleShape excludes
- confidence: sure

## An explicit default content unit makes a supported bitmap tile disappear
- where: packages/svg/src/references/patterns.ts:164 (readImagePattern)
- scenario: Take a userSpaceOnUse bitmap tile whose only image explicitly fills it and add patternContentUnits="userSpaceOnUse", SVG's default content units. The document renders identically in SVG, but the parser now drops the pattern and a fill without fallback paint disappears.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: rejects attribute presence instead of the unsupported unit value
- confidence: sure

## A bitmap tile ignores the coordinate system inherited from its pattern template
- where: packages/svg/src/references/patterns.ts:164 (readImagePattern)
- scenario: A userSpaceOnUse bitmap pattern has its own 32 by 32 tile and full-size image, plus href="#template" pointing to a pattern that declares patternTransform="rotate(45)". SVG inherits the transform despite the referencing pattern providing its own content. Import accepts the pattern as supported and silently draws axis-aligned tiles.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: supported-pattern checks and placement only inspect local attributes
- confidence: sure

## Percentage tile dimensions are resolved in the definition's viewport for every consumer
- where: packages/svg/src/references/patterns.ts:167 (readImagePattern)
- scenario: Define a userSpaceOnUse image tile with width="25%" and an image width="25%" in a 400-unit root viewport. Use it on rectangles inside nested SVG viewports 100 and 200 units wide. The percentage tile widths should be 25 and 50 in the referencing user spaces, but the shared paint stores a width of 100 for both.
- evidence: read
- severity: medium
- fix: packages/svg/src/read/parse.ts, packages/svg/src/paint/readPaint.ts
- size: design
- cause: percentage tile lengths are computed once at the definition
- confidence: likely

## Independent even-odd marker shapes cancel each other when they overlap
- where: packages/svg/src/references/readMarkers.ts:251 (drawnMarkerFrom)
- scenario: Use two overlapping solid rectangles with the same fill, no stroke, and a shared fill-rule="evenodd" in one marker. SVG paints each rectangle and their overlap stays filled. Import joins the outlines into one even-odd path and cuts a hole in the overlap without a warning.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: combines independently filled shapes as subpaths under one fill rule
- confidence: sure

## Marker import reuses the first drawing across separately exported variants of one key
- where: packages/svg/src/references/readMarkers.ts:97 (ingestMarkers)
- scenario: Register a custom marker whose path depends on stroke width. Export two different-width strokes referencing it with the same explicit marker size. The writer creates distinct defs, both carrying the same wzl:key and wzl:size. On import without the custom registration, both defs share the first minted drawing and the second stroke gets the wrong shape.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: drawing cache identifies keyed defs by registry key alone
- confidence: sure

## A symbol instance with a zero-sized viewport still draws its children
- where: packages/svg/src/references/use.ts:83 (parseUse)
- scenario: Reference a symbol containing a fixed 10 by 10 rectangle with a use that explicitly sets width="0" and height="20". SVG disables rendering of the symbol's zero-width viewport. The parser walks the children and draws the rectangle because it only uses the instance dimensions when resolving percentage lengths.
- evidence: read
- severity: medium
- fix: packages/svg/src/properties/lengths.ts
- size: function
- cause: symbol drawing omits the viewport size check
- confidence: sure

## Marker export fills open subpaths explicitly excluded from the fill
- where: packages/svg/src/references/markerDefs.ts:116 (markerDefXml)
- scenario: Register a marker whose polygon path includes a closed filled body and an open V-shaped accent, sets openFill: 'none', and has both fill and outline. SVG export writes both subpaths in one filled path. An SVG viewer implicitly closes and fills the V, whereas the kit only outlines it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fill and outline both use the full path regardless of openFill
- confidence: sure

## Marker parts with different transformed stroke widths silently acquire one outline width
- where: packages/svg/src/references/readMarkers.ts:246 (drawnMarkerFrom)
- scenario: Use two stroke-only paths with the same style in a marker with visible overflow. Scale one path by two. SVG doubles the second outline width. The importer computes only the first part's outline for the joined drawing, and its warning compares styles and alpha without comparing transformed widths.
- evidence: read
- severity: medium
- fix: packages/svg/src/references/markerViewport.ts
- size: function
- cause: merging uses the first transformed outline and ignores the rest
- confidence: sure

## Clip fragment lookup falls through to a decoded clip after finding a literal element of the wrong type
- where: packages/svg/src/references/readClips.ts:156 (namedClip)
- scenario: A document contains a rect with id="%63" and a clipPath with id="c". A shape names url(#%63). Under the repository's literal-first rule, the reference selects the rect and cannot supply a clip. The clip table excludes rects, so its lookup misses the existing literal element and applies the decoded clip instead.
- evidence: read
- severity: low
- fix: packages/svg/src/references/elements.ts, packages/svg/src/references/fragment.ts
- size: design
- cause: fragment resolution searches only acceptable definitions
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

<!-- done: 13 findings, files read: 10 -->
