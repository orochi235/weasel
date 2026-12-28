## Reopening distinct marker defs under the same key reuses the first drawing
- where: packages/svg/src/references/readMarkers.ts:97 (ingestMarkers)
- scenario: Register a custom marker whose path varies with size, export strokes using the same key at sizes 3 and 6, then reopen without that registration. Both defs have the same wzl:key. The second stroke keeps its size but receives the first def's normalized drawing, so scaling it cannot recover geometry chosen specifically for size 6. The same loss occurs for distinct per-stroke drawings when the exporter records the same wzl:key on multiple renamed defs.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: keyed drawings cached by registry key alone
- confidence: sure

## An unused decoded clip dependency can erase an otherwise valid clip
- where: packages/svg/src/references/readClips.ts:65 (clipsNamedBy)
- scenario: Define clip A first with clip-path="url(#%42)", define %42 as a plain rectangular clip, and define B with clip-path="url(#A)". The literal %42 wins the reference, so A and B have no cycle. Dependency discovery nonetheless pushes B too, which lowers while A is unsettled and inherits an empty clip. A later element clipped by B disappears.
- evidence: read
- severity: low
- fix:
- size: function
- cause: clip dependency discovery follows both fragment spellings
- confidence: sure

## A hidden clip child can create a false dependency cycle
- where: packages/svg/src/references/readClips.ts:68 (clipsNamedBy)
- scenario: Define A first with a visible rect and a display="none" rect whose clip-path names B. Define B with a visible rect and clip-path="url(#A)". A's silhouette uses only the visible rect, so B should intersect with it. Dependency discovery lowers B while A is unsettled and gives B an empty clip.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: clip dependency discovery includes hidden shapes
- confidence: sure

## Explicit default content units reject valid bitmap patterns
- where: packages/svg/src/references/patterns.ts:164 (readImagePattern)
- scenario: Add patternContentUnits="userSpaceOnUse" to a supported user-space bitmap pattern whose sole image exactly fills its tile. This spells out the SVG default and leaves the appearance unchanged in a browser. Import rejects the entire pattern because the attribute is present.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: attribute presence tested instead of its value
- confidence: sure

## Bitmap pattern variants lose an inherited tile transform
- where: packages/svg/src/references/patterns.ts:202 (readPlacement)
- scenario: Define a user-space bitmap pattern with explicit tile dimensions and its own image, and give it href="#base", where base supplies patternTransform="rotate(45)". SVG takes the transform from base. Import accepts the bitmap and leaves its tile axis-aligned without warning because placement reads only the local attribute.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pattern placement ignores the template chain
- confidence: sure

## A zero-sized marker viewBox still draws the marker
- where: packages/svg/src/references/readMarkers.ts:190 (drawnMarkerFrom)
- scenario: A path references a marker with markerWidth="3", markerHeight="3", viewBox="0 0 0 10", and a unit rect inside it. A zero viewBox side disables rendering. Import instead treats the viewBox as if it were absent, and the rect fits the 3 × 3 viewport and survives.
- evidence: read
- severity: low
- fix:
- size: line
- cause: zero viewBox dimensions fall through to the absent-viewBox fit
- confidence: sure

## Intersecting even-odd marker parts cut holes in each other
- where: packages/svg/src/references/readMarkers.ts:251 (drawnMarkerFrom)
- scenario: Draw two overlapping opaque rectangles inside a marker with fill-rule="evenodd" inherited from the marker and overflow="visible". SVG fills each rectangle separately and paints their overlap. Import joins both contours into one even-odd drawing, so their overlap becomes transparent even though both parts have identical style and opacity.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: independently painted contours combined under one fill rule
- confidence: sure

## Marker outlines lose SVG caps and joins on import
- where: packages/svg/src/references/readMarkers.ts:246 (drawnMarkerFrom)
- scenario: Import a marker consisting of a fill="none" open path with a thick stroke, butt caps, and a sharp miter corner. The viewport check sees its SVG caps and joins, but the drawing keeps only outline width and paint. The renderer draws round caps and joins, changing both the ends and the corner.
- evidence: read
- severity: medium
- fix: packages/svg/src/references/markerViewport.ts, packages/svg/src/references/markerDefs.ts, packages/stroke/src/strokeMarkers.ts, packages/renderer/src/markerCommands.ts
- size: design
- cause: marker outline representation drops cap and join
- confidence: sure

## User-space markers are imported with stroke-relative sizing
- where: packages/svg/src/references/readMarkers.ts:197 (drawnMarkerFrom)
- scenario: Import a line with vector-effect="non-scaling-stroke" and an explicitly filled marker using markerUnits="userSpaceOnUse". The imported unsized MarkerRef takes its size and scale space from the screen-fixed stroke. Its head stays the same screen size when the scene zooms, although its user-space size should scale with the scene. With stroke-width="0", the same conversion cannot preserve the marker's independent size and the renderer drops it.
- evidence: read
- severity: medium
- fix: packages/renderer/src/markerCommands.ts
- size: design
- cause: a fixed-size marker is represented as stroke-relative
- confidence: sure

## Imported open marker fills depend on the kit's global fill policy
- where: packages/svg/src/references/readMarkers.ts:268 (drawnMarkerFrom)
- scenario: A host calls setDefaultOpenFill('none') and imports an SVG marker whose filled path is an open triangle. SVG closes it for fill. The regular leaf reader explicitly records that, but the marker serializes only d and its reconstructed path falls back to the host policy, making the triangle disappear.
- evidence: read
- severity: low
- fix: packages/stroke/src/strokeMarkers.ts
- size: design
- cause: marker drawing drops the SVG open-subpath fill rule
- confidence: sure

## Repeated use instances repeatedly enumerate descendants that cost no budget
- where: packages/svg/src/references/use.ts:117 (drawnCount)
- scenario: Reference a reusable group with a small visible shape and a large defs subtree thousands of times. Each copy counts only the group and shape, but drawnCount materializes a flat list of all the definitions for every instance and queries their subtree size again to skip them. Thousands of copies of a group with thousands of definitions can allocate and visit tens of millions of entries while remaining well under the expansion budget.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: eager descendant enumeration before pruning
- confidence: sure

## A reused symbol resolves gradient percentages against the outer viewport
- where: packages/svg/src/references/use.ts:103 (drawSymbol)
- scenario: A 200 × 200 SVG has a user-space gradient whose x2 is 100%, and a symbol with a 100%-wide rectangle filled by it. Instantiate the symbol using a use element 50 units wide. The rect resolves against the 50-unit symbol viewport, but the unchanged gradient table leaves x2 at 200, so only the first quarter of the ramp shows. A nested SVG of the same size already rereads the gradient for its viewport.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: symbol drawing does not rebind viewport-dependent gradients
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
<!-- done: 12 findings, files read: 10 -->
