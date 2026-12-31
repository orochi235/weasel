## A retry pass republishes a tile that a subscriber already recovered
- where: packages/renderer/src/patterns/resolveSpec.ts:135 (retryFailedTiles)
- scenario: A and B both have due retries after the 2D context becomes available. A lands first and a texture-registry subscriber looks up B, which revives and publishes it. The outer pass then reaches B in its snapshot. With B removed from `failed`, `failedHere` is false and `revive` republishes B's cached bitmap. Subscribers receive a second texture change for the same recovery, and the extra registry version change invalidates retained texture consumers again.
- evidence: read
- severity: low
- size: line
- cause: retry snapshot does not check current membership
- confidence: sure

## Reset leaves tiles rebuilt by active texture subscribers registered
- where: packages/renderer/src/patterns/resolveSpec.ts:91 (_resetPatternSpecCacheForTests)
- scenario: Use the lookup-on-notification subscriber exercised by resolveSpec.test.ts and reset the pattern cache while it is subscribed. When reset unregisters the one held tile, the subscriber calls `getTexture` and rebuilds it under the same id. Reset closes the original bitmap and finishes with the replacement still cached and registered. A test calling this reset to start with no tiles inherits the replacement.
- evidence: read
- severity: low
- size: function
- cause: removal notifications can reenter the cache during reset
- confidence: sure

## Wide opaque hatches can show seams with Display P3 colors
- where: packages/renderer/src/patterns/tileGeometry.ts:183 (diagonals)
- scenario: Use an opaque `color(display-p3 1 0 0)` hatch in a browser whose 2D canvas accepts Display P3 colors, with size 8 and line width `8 * Math.SQRT1_2` so adjacent strips meet. The tile's opacity test consults the paint parser, which cannot parse Display P3. The 2D renderer then draws the separate antialiased strips, which can leave partially transparent pixels at their shared edges. At this width the hatch covers the plane and should fill it continuously, as it does for an opaque sRGB color.
- evidence: read
- severity: low
- size: design
- cause: opacity test recognizes fewer color spaces than the rasterizer
- confidence: likely

## The renderer options omit a WebGL context requirement that can make construction throw
- where: packages/renderer/src/rendererTypes.ts:104 (RendererSettings.gl)
- scenario: A caller integrating a WebGL2 context created with `{ stencil: true, alpha: true, premultipliedAlpha: false }` meets the documented requirements for `gl`. Passing it to `WeaselRenderer` still throws in `openWebGL`. The options documentation should state that a context with an alpha channel requires premultiplied alpha so callers can set it when creating the context.
- evidence: read
- severity: low
- size: line
- cause: public context contract omits the alpha-mode requirement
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
