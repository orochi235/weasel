## A zero-dimension marker viewBox still renders a marker
- where: packages/svg/src/references/markerViewport.ts:24 (fitMarker)
- scenario: Import a marker with positive markerWidth and markerHeight, viewBox="0 0 0 10", and a small rectangle inside its viewport. parseViewBoxAttr accepts the zero width, and fitMarker falls back to identity and retains the rectangle. A zero viewBox dimension disables rendering.
- evidence: read
- severity: medium
- fix: packages/svg/src/references/readMarkers.ts
- size: line
- cause: disabled and absent view boxes share the same fallback
- confidence: sure

## Explicit default pattern content units cause an image tile to be dropped
- where: packages/svg/src/references/patterns.ts:164 (readImagePattern)
- scenario: Add patternContentUnits="userSpaceOnUse" to an otherwise accepted single-image pattern with patternUnits="userSpaceOnUse". The new attribute merely makes the default explicit, but the importer rejects the pattern and drops the paint.
- evidence: read
- severity: medium
- size: line
- cause: presence check on a supported units value
- confidence: sure

## Hidden clip shapes can create false dependency cycles
- where: packages/svg/src/references/readClips.ts:68 (clipsNamedBy)
- scenario: Declare clip A first with one visible rectangle and a display:none rectangle whose clip-path references B. Declare clip B with one visible rectangle whose clip-path references A. The hidden rectangle adds an A-to-B dependency, so B is lowered while A is unsettled and is intersected with the no-area cycle sentinel. A lowers normally, but B should intersect its rectangle with A's visible rectangle.
- evidence: read
- severity: medium
- size: line
- cause: dependency walk includes nondrawing shapes
- confidence: sure

## A decoded fallback can introduce a clip cycle even when the raw ID resolves
- where: packages/svg/src/references/readClips.ts:65 (clipsNamedBy)
- scenario: Declare A first with clip-path="url(#caf%C3%A9)", followed by a valid clip with the literal ID caf%C3%A9 and another valid clip with ID café that references A. All three have overlapping rectangles. A correctly resolves to the literal ID, but dependency collection also enters café before A settles. The café clip intersects with the cycle sentinel and becomes empty even though the actual reference graph has no cycle.
- evidence: read
- severity: low
- size: function
- cause: dependency collection records both fragment spellings
- confidence: sure

## Bitmap pattern references ignore inherited tile settings
- where: packages/svg/src/references/patterns.ts:159 (readImagePattern)
- scenario: Define a base pattern with patternUnits="userSpaceOnUse", width="20", and height="20". Define a second pattern with href="#base" and its own matching tile-filling image. The SVG tile gets its dimensions and units from the base, but the importer sees no local patternUnits and drops the entire paint.
- evidence: read
- severity: medium
- size: function
- cause: pattern attributes are read only from the referenced element
- confidence: sure

## Distinct exported marker drawings collapse when their registry entry is absent
- where: packages/svg/src/references/readMarkers.ts:97 (ingestMarkers)
- scenario: Use the app-cap-reader pattern from markerSerialize.test.ts on two strokes with different caps, giving both references size 3. Export writes two defs with the same wzl:key and different geometry. After disposing the app marker, import reads the first def and uses its drawing for both strokes. Each reference should fall back to its own def's geometry.
- evidence: read
- severity: medium
- size: function
- cause: keyed marker fallback cache keyed only by registry key
- confidence: sure

## Separate even-odd marker shapes erase their overlap after import
- where: packages/svg/src/references/readMarkers.ts:251 (drawnMarkerFrom)
- scenario: Give a marker two overlapping red rectangles with inherited fill-rule="evenodd" and a viewport containing both. SVG fills both rectangles completely. The importer concatenates their commands into one even-odd path, so the overlap becomes a hole without a warning.
- evidence: read
- severity: medium
- size: function
- cause: compound-path fill used for separate painted silhouettes
- confidence: sure

## Imported marker outlines draw round caps and joins regardless of the SVG style
- where: packages/svg/src/references/markerViewport.ts:49 (partOutline)
- scenario: Import a marker with a single unfilled V inside a roomy viewport, stroke-width="2", stroke-linecap="butt", and stroke-linejoin="miter". The viewport code uses those values for ink bounds, but the marker drawing retains only width and paint. The renderer draws round ends and a round point, shortening the V's corner and extending its ends.
- evidence: read
- severity: medium
- fix: packages/paint/src/markerRef.ts, packages/stroke/src/strokeMarkers.ts, packages/renderer/src/markerCommands.ts, packages/svg/src/references/markerDefs.ts
- size: design
- cause: marker outline carries no cap or join style
- confidence: sure

## Marker export fills open subpaths whose kit fill is disabled
- where: packages/svg/src/references/markerDefs.ts:116 (markerDefXml)
- scenario: Register a filled marker whose polygon Path has openFill="none", a closed contour, and an open three-point subpath that only draws its outline. The serializer gives all commands to one filled SVG path. SVG implicitly closes and fills the three-point subpath. Export should fill only the closed contour and preserve the outline along both.
- evidence: read
- severity: medium
- size: function
- cause: fill and outline use the same SVG path for mixed closure
- confidence: sure

## Counting use instances repeatedly walks skipped definition subtrees
- where: packages/svg/src/references/use.ts:117 (drawnCount)
- scenario: Scale up the existing use.test.ts fixture for a symbol with a large defs subtree and one visible rectangle. Every instance creates an array of all descendants and scans the skipped defs subtree again to find its length. Work grows with the product of definition size and instance count while the drawing budget charges only two elements per reference.
- evidence: read
- severity: medium
- size: function
- cause: descendant enumeration before pruning
- confidence: sure

## An invisible stroke prevents a marker's visible fill from being clipped
- where: packages/svg/src/references/markerViewport.ts:54 (partOutline)
- scenario: Put an 8-unit-wide red rectangle in the default 3-unit marker viewport and give it stroke="black" stroke-opacity="0". markerPaint returns a solid stroke at zero opacity and partOutline reports an outline. partsWithin takes the outlined-shape fallback and keeps the whole 8-unit fill. The invisible stroke should leave the fill clipped at 3 units.
- evidence: read
- severity: medium
- fix: packages/svg/src/references/markerAttrs.ts
- size: function
- cause: zero-alpha solid strokes treated as visible outlines
- confidence: sure

## A raw clip ID can resolve to a different clip when its own definition is unsupported
- where: packages/svg/src/references/readClips.ts:156 (namedClip)
- scenario: Define clip ID caf%C3%A9 with two visible shapes and clip ID café with one tiny rectangle, then apply url(#caf%C3%A9). The literal ID exists and is the intended match under the raw-first rule, but the lowered clip table omits that unsupported definition. The lookup decodes the fragment and applies the unrelated tiny rectangle instead of using the documented unsupported-clip behavior of leaving the target whole.
- evidence: read
- severity: low
- size: design
- cause: resolved geometry table conflates unsupported definitions with absent IDs
- confidence: sure

## The sized marker IDs documented in the SVG README do not match export
- where: packages/svg/src/references/markerDefs.ts:75 (markerDefOf)
- scenario: Serialize a stroke using the README's { key: 'arrow', size: 3 } example with no ID prefix. The README lists arrow-s3, but the output uses arrow--s3, or adds --tip for an unseated reference of an inset marker. A reader looking up the documented def ID finds nothing. The same separator mismatch affects the documented pixel-size example.
- evidence: read
- severity: low
- fix: packages/svg/README.md
- size: line
- cause: README examples predate the reserved derived-ID separator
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
