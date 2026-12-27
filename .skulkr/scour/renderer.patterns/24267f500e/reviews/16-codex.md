## Invalid tiles can strand a retained group drawn during a temporary canvas failure
- where: packages/renderer/src/patterns/resolveSpec.ts:141 (build)
- scenario: Resolve a valid hatch while the 2D context is temporarily unavailable, then draw its command into a retained group. Resolve 256 distinct tiles with size 0 while the context is unavailable. Those permanent failures evict the hatch's pending retry without changing the texture registry. When the context recovers, the frame-start retry has lost the hatch and the retained group can keep compositing its blank surface without looking up the hatch again. The existing command should gain its texture after recovery.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: permanent failures evict pending retries that retained surfaces depend on
- confidence: sure

## Tile resolution discards declared fields exposed by a prototype
- where: packages/renderer/src/patterns/resolveSpec.ts:91 (resolvePatternSpec)
- scenario: Pass a config adapter with own `kind = 'hatch' as const` and `color = 'red'`, and a side-effect-free prototype getter that returns `size = 12`. This typechecks as a TilePatternSpec. Reading size directly through tileSize yields 12, but resolvePatternSpec first strips placement through tileSpecOf, whose rest spread drops the getter. The texture has the default 5-pixel period.
- evidence: read
- severity: low
- fix: packages/paint/src/patternPaint.ts
- size: function
- cause: own-enumerable copy substitutes for reading declared tile fields
- confidence: sure

## A transient bitmap export failure escapes the tile retry path
- where: packages/renderer/src/patterns/rasterizeTile.ts:27 (tryRasterizeTile)
- scenario: Resolve a 2048-pixel tile under graphics memory pressure. The canvas and 2D context can be constructed before drawing, but exporting the raster can still fail when the browser cannot produce an ImageBitmap. The exception escapes resolvePatternSpec, so the painter gets neither a command nor a pending retry. A transient raster export failure should yield the same deferred handle as a temporarily unavailable 2D context.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: temporary-failure handling covers canvas construction but stops before bitmap export
- confidence: likely

## An affine transform can send a conic gradient's start ray to the wrong side
- where: packages/renderer/src/placedPaintThrough.ts:44 (placedPaintThrough)
- scenario: Take a local conic gradient starting at 45 degrees through a horizontal mirror, as when creating outlines from mirrored geometry. The seam ray maps to 135 degrees, but adding the transformed x-axis angle returns 225 degrees. The warning can account for keeping the original sweep direction. The start ray itself is representable and should still follow the geometry.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: heading of the transformed x-axis substitutes for transforming the gradient's own start direction
- confidence: sure

## Files read

packages/renderer/src/patterns/rasterizeTile.ts
packages/renderer/src/patterns/resolveImage.ts
packages/renderer/src/patterns/resolveSpec.ts
packages/renderer/src/patterns/test-utils/fakeOffscreenCanvas.ts
packages/renderer/src/patterns/tileGeometry.ts
packages/renderer/src/pbt.fixture.ts
packages/renderer/src/placedPaintThrough.ts
packages/renderer/src/readPixels.ts
packages/renderer/src/rendererParts.ts
packages/renderer/src/rendererTypes.ts

<!-- done: 4 findings, files read: 10 -->
