## A marker clips both axes even when CSS only clips one
- where: packages/svg/src/references/markerViewport.ts:37 (clipsOverflow)
- scenario: A marker has `overflow: clip visible` and filled geometry crossing the viewport's top edge while staying within its horizontal extent. The overflow reader reduces the two values to hidden, then the viewport clips in both directions, cutting off geometry that should remain visible vertically.
- evidence: read
- severity: low
- fix: packages/svg/src/properties/propertyText.ts, packages/svg/src/references/readMarkers.ts
- size: design
- cause: two overflow axes collapsed to one flag
- confidence: likely

## Gradient marker paint is replaced by the shaft's paint on SVG export
- where: packages/svg/src/references/markerDefs.ts:161 (markerPaintAttrs)
- scenario: Import a marker with a linear-gradient fill on a black line, then export the parsed drawing. Marker import retains the gradient as its own paint, but export writes context-stroke, so the arrow turns black on reopening and in SVG viewers.
- evidence: read
- severity: medium
- fix: packages/svg/src/paint/paintServers.ts
- size: design
- cause: marker serializers cannot register their paint servers
- confidence: sure

## A hidden clip child can erase an unrelated clip by creating a false dependency cycle
- where: packages/svg/src/references/readClips.ts:68 (clipsNamedBy)
- scenario: Define clip A first with a visible 10×10 rect and a second rect marked `display="none" clip-path="url(#B)"`. Define B with a visible 5×5 rect and `clip-path="url(#A)"`. The dependency scan follows the hidden rect's reference, so B is lowered while A is unsettled and gets an empty intersection. A shape clipped by B disappears instead of showing through the 5×5 area.
- evidence: read
- severity: medium
- size: function
- cause: dependency scan ignores which child contributes geometry
- confidence: sure

## Overlapping even-odd marker parts cancel each other's fill
- where: packages/svg/src/references/readMarkers.ts:251 (drawnMarkerFrom)
- scenario: A marker contains two overlapping rectangles with the same opaque fill and both inherit `fill-rule="evenodd"`. SVG fills each rectangle separately, so the overlap is filled. Import concatenates the rectangles into one even-odd path, making a transparent hole in that overlap without a warning.
- evidence: read
- severity: medium
- size: function
- cause: combining independent fills by concatenating contours
- confidence: sure

## A zero-area marker viewBox still renders a marker
- where: packages/svg/src/references/readMarkers.ts:189 (drawnMarkerFrom)
- scenario: A marker with `viewBox="0 0 0 10"` contains a 2×2 filled rect. SVG disables rendering for the zero-width viewBox. The parser accepts the viewBox and fitMarker falls back to an unscaled 3×3 viewport, which admits the rectangle and leaves a visible head.
- evidence: read
- severity: low
- size: line
- cause: zero viewport size is checked but zero viewBox size is treated as absent
- confidence: sure

## Reopening exported stroke-dependent markers reuses the first stroke's geometry
- where: packages/svg/src/references/readMarkers.ts:97 (ingestMarkers)
- scenario: Register `app--head` with a path that draws a triangle for round shaft caps and a rectangle for butt caps. Export two strokes using that key, with the same marker size and different caps, and reopen in a session without the registration. The export writes distinct defs with sanitized ids and the same `wzl:key`. Import caches their fallback drawing by that key alone, so both strokes take the first shape.
- evidence: read
- severity: medium
- size: design
- cause: distinct serialized drawings share a fallback cache key
- confidence: sure

## An explicit user-space content unit disables an otherwise supported image pattern
- where: packages/svg/src/references/patterns.ts:164 (readImagePattern)
- scenario: A 20×10 pattern with `patternUnits="userSpaceOnUse"` contains a 20×10 image at the tile origin. Adding `patternContentUnits="userSpaceOnUse"` states the default and leaves the SVG rendering identical, but causes the importer to drop the pattern and take the fill fallback.
- evidence: read
- severity: medium
- size: line
- cause: rejecting the attribute's presence rather than its value
- confidence: sure

## A pattern with explicit auto image sizing is stretched to the tile size
- where: packages/svg/src/references/patterns.ts:171 (readImagePattern)
- scenario: A 100×100 user-space tile contains a 40×40 bitmap with `width="auto" height="auto" preserveAspectRatio="none"`. The image's auto dimensions use its intrinsic size. readLength falls back to 100 for both dimensions, the tile-fit test passes, and import stretches the bitmap over the full tile.
- evidence: read
- severity: medium
- size: function
- cause: unproven image dimensions default to the dimensions being tested
- confidence: sure

## The use budget rescans every descendant of a subtree it skips
- where: packages/svg/src/references/use.ts:117 (drawnCount)
- scenario: A reusable group contains a large `defs` library and one visible rect. Thousands of `use` elements reference the group. Each copy costs only two elements under the budget, yet counting each one materializes the entire descendant list, including every library entry, and queries the skipped subtree's size again. A reusable library with thousands of definitions thus incurs millions of unnecessary visits even though the budget is far from exhausted and the actual draw skips the defs immediately.
- evidence: read
- severity: medium
- size: function
- cause: flattening the subtree before applying skip rules
- confidence: sure

## A marker's open stroke loses its butt caps and sharp joins on import
- where: packages/svg/src/references/markerViewport.ts:49 (partOutline)
- scenario: Import a V-shaped marker made from an open path with `fill="none"`, a thick stroke, and the default butt caps and miter join. The viewport check computes its ink with those cap and join rules, but the imported outline only carries width and paint. The drawn and re-exported arrow has round ends and a rounded apex, changing its silhouette.
- evidence: read
- severity: medium
- fix: packages/svg/src/references/readMarkers.ts, packages/svg/src/references/markerDefs.ts, packages/stroke/src/strokeMarkers.ts, packages/stroke/src/markerHeads.ts
- size: design
- cause: marker drawing omits cap and join data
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

<!-- done: 10 findings, files read: 10 -->
