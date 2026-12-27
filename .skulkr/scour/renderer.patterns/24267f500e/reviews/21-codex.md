## An image pattern can retain an obsolete natural size when its bitmap is re-adopted
- where: packages/renderer/src/patterns/resolveImage.ts:51 (place)
- scenario: A custom loader resolves a foreign bitmap name to a 100 × 100 preview with a declared natural size of 200 × 200. Draw the image as a pattern with omitted extent, then adopt the same bitmap under that name using adoptBitmapSrc. The cache now declares 100 × 100, but place returns on bitmap identity and the pattern retains a 200 × 200 period, even on subsequent lookups.
- evidence: read
- severity: low
- size: line
- cause: registry equality ignores natural-size metadata
- confidence: sure

## Animated tile edits can leave gigabytes of inactive bitmaps in the tile cache
- where: packages/renderer/src/patterns/resolveSpec.ts:149 (build)
- scenario: Repeatedly change the radius or color of one 2048-pixel dots tile, such as in a live paint editor. Each distinct value retains a separate 16 MiB RGBA bitmap even though only the latest is drawn. The entry limit allows roughly 4 GiB of raster storage before eviction, with no byte budget or cleanup when the scene closes.
- evidence: read
- severity: medium
- size: design
- cause: entry-count limit on bitmaps with widely varying sizes
- confidence: sure

## A failed tile can lose its retry while a retained surface still needs it
- where: packages/renderer/src/patterns/resolveSpec.ts:141 (build)
- scenario: A retained group draws a hatch while the 2D context is temporarily unavailable. During its backoff, a large pattern gallery resolves 256 other tile specs that also fail. This evicts the hatch's failure record without changing the texture registry. When the context recovers, frame-start retries no longer know about the hatch. If the other entries are permanent failures, such as tiles rounded below one pixel by a size control, their records never publish a texture that would invalidate the retained surface. The group keeps compositing the blank surface and never looks up its hatch handle.
- evidence: read
- severity: low
- fix: packages/renderer/src/retain/retainStamp.ts
- size: design
- cause: retry eviction silently drops the only recovery path for a retained dependency
- confidence: sure

## A deferred tile never wakes a canvas that draws on demand
- where: packages/renderer/src/patterns/resolveSpec.ts:140 (build)
- scenario: A static SceneCanvas draws a hatch while 2D context acquisition is refused. The command keeps the handle and paints no hatch. When the backoff expires, no callback requests a redraw. Core's late-content subscription listens for images, glyphs, paint-kind registration and node shapes, while the tile is retried only on a texture lookup or a later render. An idle canvas can therefore keep the hatch blank until unrelated input causes a frame.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/lateContent.ts
- size: design
- cause: retry deadline is polled only during rendering
- confidence: sure

## Applying a geometry transform also moves screen-fixed paints
- where: packages/renderer/src/placedPaintThrough.ts:24 (placedPaintThrough)
- scenario: Call the exported helper to bake a translation of 3 units into geometry carrying a screen-unit dots paint with a 6-unit period. The tile moves 3 units as well, although screen-unit paint is defined to stay fixed as geometry moves and the helper describes mapping world- or local-unit placement. The same issue affects screen gradients and unstated units, which default to screen.
- evidence: read
- severity: low
- size: function
- cause: the public Paint parameter accepts all units and the implementation never checks them
- confidence: sure

## The documented on-screen shader snapshot changes after an intervening ID pass
- where: packages/renderer/src/rendererTypes.ts:40 (RenderIdsOptions.drawnPrograms)
- scenario: On WebGL, render a tagged shader using source A, re-register it with source B that discards pixels A covers, then call renderIds with the default options for an off-screen query. That ID pass updates the shared program registry to B while the color canvas still shows A. A subsequent renderIds with drawnPrograms true skips refresh but uses B, so it misses pixels visibly painted on the canvas.
- evidence: read
- severity: medium
- fix: packages/renderer/src/WeaselRenderer.ts, packages/renderer/src/shaders/CustomPrograms.ts
- size: design
- cause: the current compiled registry is used as a snapshot of the last color frame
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

<!-- done: 6 findings, files read: 10 -->
