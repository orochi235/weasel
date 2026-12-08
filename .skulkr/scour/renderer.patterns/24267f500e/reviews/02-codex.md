## An image pattern can stay blank in a retained group after decoding
- where: packages/renderer/src/patterns/resolveImage.ts:27 (sync)
- scenario: Render a retained group whose stable children include a path filled with a cold image pattern. The texture lookup starts decoding and the retained surface stores the blank fill. After the decode finishes, render the same commands again. The decode did not change the texture registry version, and the retained surface bypasses the lookup that would register the decoded bitmap. The fill stays blank until something else invalidates the surface.
- evidence: read
- severity: medium
- fix: packages/renderer/src/images/imageCache.ts, packages/renderer/src/WeaselRenderer.ts
- size: design
- cause: image readiness is invisible to the retained cache until texture lookup
- confidence: sure

## Wide translucent hatches omit lines that reach into the tile
- where: packages/renderer/src/patterns/tileGeometry.ts:141 (forwardDiagonals)
- scenario: A hatch with size 5, lineWidth 10 and rgba(0,0,0,0.5) draws only the diagonals at x+y = 0, 5 and 10. The periodic diagonal at x+y = -5 is within the stroke radius of points near the top-left corner, and the one at x+y = 15 reaches the bottom-right corner. Both contributions disappear at the tile boundaries, changing opacity at the seams. The backward family in crosshatch has the same fixed-copy limit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fixed number of periodic stroke copies
- confidence: sure

## Increasing a translucent dot radius can make the tile lighter
- where: packages/renderer/src/patterns/tileGeometry.ts:77 (tileGeometry)
- scenario: With size 6 and color rgba(0,0,0,0.5), a radius of 4 draws overlapping dots. At tile coordinate (0.5, 3), two circles contribute alpha 0.75. Increasing the radius to 4.3 takes the rectangle shortcut and reduces the same point to alpha 0.5 even though both circles still cover it. The shortcut preserves coverage but drops the opacity of overlaps.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: full-coverage shortcut assumes opaque dots
- confidence: sure

## Tile drawing callbacks are typed as receiving an HTML canvas context
- where: packages/renderer/src/patterns/rasterizeTile.ts:21 (rasterizeTile)
- scenario: A createTilePattern callback calls ctx.canvas.toDataURL() to snapshot its drawing. The callback type accepts this call, but the actual canvas is an OffscreenCanvas, which exposes convertToBlob() instead, so the call throws. The type should expose the context the callback actually receives.
- evidence: read
- severity: medium
- fix: packages/renderer/src/patterns/index.ts, packages/renderer/src/patterns/tileGeometry.ts, packages/renderer/src/patterns/resolveSpec.ts
- size: design
- cause: incompatible 2D context cast
- confidence: sure

## A tile spec's extra toJSON hook can make unrelated fills share one texture
- where: packages/renderer/src/patterns/resolveSpec.ts:54 (specId)
- scenario: Reuse tile paint objects from a model that carries an own toJSON method, such as an object with kind, color and toJSON: () => ({ preset: 'hatch' }). Resolving a red hatch first and a blue hatch with the same hook returns the red texture for both. After eviction, the id cannot even rebuild the red hatch because the hook removed its kind.
- evidence: read
- severity: low
- fix:
- size: function
- cause: JSON serialization invokes caller-supplied hooks on the cache key
- confidence: sure

## Calls on an old fake canvas appear in the newest canvas's log
- where: packages/renderer/src/patterns/test-utils/fakeOffscreenCanvas.ts:62 (FakeOffscreenCanvas constructor)
- scenario: Create one fake canvas, keep its context, then create another under the same installation. Call fillRect on the first context. The latest canvas's state.calls now reports that draw despite its own context having received no calls. Tests that keep and draw to multiple canvases can assert against the wrong canvas.
- evidence: read
- severity: low
- fix:
- size: function
- cause: all fake contexts retain the same mutable call array
- confidence: sure

## The text outline option misstates how raster export handles small text
- where: packages/renderer/src/rendererTypes.ts:145 (WeaselRendererOptions.textOutlineMinScreenSize)
- scenario: A caller relies on the documented headless behavior to export a 24 px glyph from a face with registered outlines. The raster session constructs WeaselRenderer without textOutlineMinScreenSize, so the default 48 px threshold applies and the glyph uses the SDF tier. The comment says the headless path uses 0 and would use the outline at that size.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/renderSceneToPixels.ts
- size: line
- cause: documented export override absent from renderer construction
- confidence: sure

## Resetting the pattern spec cache abandons its owned bitmaps
- where: packages/renderer/src/patterns/resolveSpec.ts:68 (_resetPatternSpecCacheForTests)
- scenario: Resolve a hatch using a real OffscreenCanvas, reset the spec cache, then resolve the same hatch again. The reset leaves the first bitmap registered but drops the cache's record of it. Rebuilding replaces the registry entry without closing the first bitmap. Tests that also reset the registry lose both references without closing the bitmap either.
- evidence: read
- severity: low
- fix:
- size: line
- cause: test reset clears records without evicting owned resources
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
