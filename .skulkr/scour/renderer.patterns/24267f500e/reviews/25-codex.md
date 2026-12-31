## Prototype-backed tile specs lose their fields during resolution

- where: packages/renderer/src/patterns/resolveSpec.ts:109 (resolvePatternSpec)
- scenario: Pass a tile preset class with readonly instance fields `kind = 'hatch' as const` and `color = 'red'` and a pure prototype getter `get lineWidth() { return 3; }`. This conforms to `TilePatternSpec`. The vector geometry reader draws width 3, but the renderer flattens the preset through `tileSpecOf`, losing the getter, and resolves it to the same bitmap as a default width-1 hatch.
- evidence: read
- severity: low
- fix: packages/paint/src/patternPaint.ts
- size: function
- cause: enumerable own-property copy of a structural input
- confidence: sure

## Mild shears can change a linear gradient across its entire ramp

- where: packages/renderer/src/placedPaintThrough.ts:36 (placedPaintThrough)
- scenario: Transform a user-space gradient from (0,0) to (1,0) on tall artwork with SVG `matrix(1 0 0.0001 1 0 0)`. The point (0.25,10000) moves to (1.25,10000) and should still sample offset 0.25. The similarity tolerance classifies this matrix as uniform, so the mapped gradient stays horizontal and the point samples past the last stop instead.
- evidence: read
- severity: medium
- size: line
- cause: approximate similarity test bypasses the inverse transpose
- confidence: sure

## Image-ready callbacks can redraw before the pattern is ready for a retained group

- where: packages/renderer/src/patterns/resolveImage.ts:41 (sync)
- scenario: An on-demand renderer subscribes with `subscribeImageReady(() => renderer.render(commands))` before its first draw. That draw caches an empty retained group while a URL pattern loads and installs the pattern listener behind the application listener. On decode, the application's synchronous redraw reuses the empty group because the texture registry version has yet to move. The pattern listener registers the bitmap afterward, with no second image-ready notification. The pattern stays blank until another frame is requested.
- evidence: read
- severity: medium
- fix: packages/renderer/src/images/imageCache.ts, packages/renderer/src/images/imageReady.ts
- size: design
- cause: registry synchronization runs as an ordinary readiness subscriber
- confidence: sure

## The polygon arbitrary loses implicit starts when an origin is present

- where: packages/renderer/src/pbt.fixture.ts:108 (polygonPath)
- scenario: Generate a polygon with `implicitStart: true` and a nonzero origin such as (100, 50). The fixture sets the origin before calling `lineTo`, and `PathBuilder.reopen` inserts an explicit move to (0, 0). Properties using this arbitrary never exercise an origin-bearing path whose command stream actually starts with a line, despite the fixture selecting those two axes independently.
- evidence: read
- severity: low
- size: function
- cause: the builder normalizes the command form under test
- confidence: sure

## Opaque wide-gamut hatches can show translucent seams

- where: packages/renderer/src/patterns/tileGeometry.ts:183 (diagonals)
- scenario: Draw a hatch with size 4, line width `4 / Math.SQRT2`, and CSS color `color(display-p3 1 0 0)` on a browser that supports it. The strokes meet exactly and cover the tile. The paint parser cannot read Display P3, so the code skips the opaque rectangle it uses for an equivalent sRGB hatch. At the shared antialiased edges, separate source-over strokes combine two partial coverages into a partially transparent pixel.
- evidence: read
- severity: low
- fix: packages/paint/src/color.ts
- size: function
- cause: an unsupported color space also hides the color's opacity
- confidence: likely

## Custom tile rasterization can return pixels the renderer cannot upload

- where: packages/renderer/src/patterns/rasterizeTile.ts:39 (tryRasterizeTile)
- scenario: Use the documented image-drawing callback after decoding a cross-origin HTML image loaded without CORS. Canvas2D allows `drawImage` and marks the canvas origin-unclean. `transferToImageBitmap` carries that flag into the bitmap, so `createTilePattern` returns a texture handle even though WebGL and WebGPU reject upload of its source. Drawing then fails at upload instead of tile creation reporting unavailable pixels.
- evidence: read
- severity: medium
- size: function
- cause: bitmap transfer succeeds without checking whether its pixels can be uploaded
- confidence: sure

## The offscreen fake throws when a drawing callback reads the line dash

- where: packages/renderer/src/patterns/test-utils/fakeOffscreenCanvas.ts:45 (makeOffCtx)
- scenario: Test a tile callback that calls `setLineDash([2, 3])`, saves, temporarily clears the dashes, restores, and uses `getLineDash()` to position the next motif. The context passed by the fake is typed as a 2D context but has no `getLineDash` and stores no dash state, so the callback throws with the fake while reading `[2, 3]` on a real context.
- evidence: read
- severity: low
- size: function
- cause: line dash is recorded as a call without modeling its state
- confidence: sure

## Reset can leave a pattern bitmap rebuilt by a registry subscriber

- where: packages/renderer/src/patterns/resolveSpec.ts:92 (_resetPatternSpecCacheForTests)
- scenario: Resolve a hatch and keep a registry subscriber that calls `getTexture(handle.id)` whenever that id disappears, as the cache eviction tests do. Reset the cache before removing the subscriber. `evict` deletes the old cache entry and synchronously notifies during unregistration. The subscriber rebuilds the hatch. Reset closes only the old bitmap and finishes with the rebuilt bitmap still registered and cached.
- evidence: read
- severity: low
- size: function
- cause: reset allows synchronous revival during eviction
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

<!-- done: 8 findings, files read: 10 -->
