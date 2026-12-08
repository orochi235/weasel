## Image patterns pin runtime bitmaps that the image cache holds weakly
- where: packages/renderer/src/patterns/resolveImage.ts:34 (sync)
- scenario: Use bitmapSrc to make a new pattern from each video frame and drop the previous frame's bitmap reference when it leaves the scene. Local bitmap names are weakly held and bypass the image cache budget, but sync registers each bitmap strongly. Even after the renderer is disposed, the module-level registry keeps all of those frames alive unless the caller explicitly releases every name.
- evidence: read
- severity: medium
- fix: packages/renderer/src/textures/registerTexture.ts
- size: design
- cause: strong texture registration defeats weak bitmap ownership
- confidence: sure

## Tile cache reset abandons its registered bitmaps
- where: packages/renderer/src/patterns/resolveSpec.ts:68 (_resetPatternSpecCacheForTests)
- scenario: A test resolves a tile, then resets the pattern cache. The texture registry still resolves the old entry and its bitmap remains open. Even when the test also clears the texture registry, neither reset closes the bitmap. Reset should release each tile owned by the cache.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: cache clear bypasses eviction
- confidence: sure

## Large translucent dots lose their overlap when they cover the tile
- where: packages/renderer/src/patterns/tileGeometry.ts:77 (tileGeometry)
- scenario: Use a size-6 dot tile with radius 4.25 and color rgba(0,0,0,0.5). At the tile corner four neighboring dots overlap, so drawing the circles gives about 94% opacity. The full-coverage shortcut substitutes a flat 50%-opaque rectangle. The overlap should remain visible as the radius crosses the coverage threshold.
- evidence: read
- severity: medium
- fix: same file
- size: design
- cause: full geometric coverage is treated as uniform composited color
- confidence: sure

## Wide translucent hatches omit overlapping diagonals from farther tiles
- where: packages/renderer/src/patterns/tileGeometry.ts:141 (forwardDiagonals)
- scenario: Use a size-5 hatch with lineWidth 10 and color rgba(0,0,0,0.5). At y=1, just right of x=0, the stroke on x+y=-5 should contribute, but only x+y=0, 5, and 10 are emitted. The left edge consequently gets two strokes while the neighboring tile's right edge gets three. Backward diagonals in crosshatch have the same fixed-three-line problem.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: fixed neighbor count independent of stroke width
- confidence: sure

## A supported tile drawing callback can throw on the context's canvas
- where: packages/renderer/src/patterns/rasterizeTile.ts:21 (rasterizeTile)
- scenario: A TypeScript consumer reuses a CanvasRenderingContext2D drawing routine that reads ctx.canvas.style to select a color. TilePatternOptions accepts the routine, but the actual canvas is an OffscreenCanvas whose style is undefined. The callback's declared type should describe the context it receives.
- evidence: read
- severity: low
- fix: packages/renderer/src/patterns/index.ts, packages/renderer/src/patterns/tileGeometry.ts
- size: design
- cause: offscreen context cast to a DOM context
- confidence: sure

## An invalid negative chunk tile size still triggers a full scatter loop
- where: packages/renderer/src/patterns/tileGeometry.ts:88 (tileGeometry)
- scenario: Change a chunks swatch's size to -4096 and call the chunks factory or export it to SVG. Squaring the negative size yields a positive area and allocates 262144 rectangles with negative dimensions. The factory then drops the tile at rasterization and SVG receives an invalid extent. A tile with no drawable extent should resolve before scattering.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: invalid edge length converted to positive area
- confidence: sure

## Extra application fields can break resolution of a valid tile paint
- where: packages/renderer/src/patterns/resolveSpec.ts:52 (specId)
- scenario: Pass a hatch paint variable with an additional owner field pointing back to the object that owns the paint. The variable satisfies the structurally typed paint contract, and the extra field has no effect on rasterization, but the cache key serializes that circular object and throws before drawing. Use the tile fields that determine the raster to form the key.
- evidence: read
- severity: low
- fix: packages/paint/src/patternPaint.ts
- size: function
- cause: cache key includes unrelated enumerable properties
- confidence: sure

## The fake canvas mixes calls from old and current contexts
- where: packages/renderer/src/patterns/test-utils/fakeOffscreenCanvas.ts:61 (FakeOffscreenCanvas constructor)
- scenario: A tile callback holds its context and creates a second tile before finishing the first. Later calls made to the first context appear in state.calls beside the second canvas's calls even though state.last refers to the second canvas. Each context needs its own log so assertions on the latest canvas see only its calls.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: all contexts append to one shared array
- confidence: sure

## Files read

packages/renderer/src/patterns/rasterizeTile.ts
packages/renderer/src/patterns/resolveImage.ts
packages/renderer/src/patterns/resolveSpec.ts
packages/renderer/src/patterns/test-utils/fakeOffscreenCanvas.ts
packages/renderer/src/patterns/tileGeometry.ts
packages/renderer/src/pbt.fixture.ts
packages/renderer/src/readPixels.ts
packages/renderer/src/rendererParts.ts
packages/renderer/src/rendererTypes.ts

<!-- done: 8 findings, files read: 9 -->
