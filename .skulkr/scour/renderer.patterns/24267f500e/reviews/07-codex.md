## Released image-pattern IDs stay in memory until an unrelated image event
- where: packages/renderer/src/patterns/resolveImage.ts:39 (sync)
- scenario: An editor draws a succession of user-supplied pictures adopted through `adoptBitmapSrc`, then calls `releaseImage` as each picture is removed. In particular, after adopting a batch and then drawing and releasing each of its sources, every pattern ID stays in the module-level `seen` set even though the cache and texture registry dropped them. Release emits no image-ready event, and no renderer teardown prunes the set, so arbitrarily many dead IDs can remain for the lifetime of the page.
- evidence: read
- severity: medium
- fix: packages/renderer/src/images/imageCache.ts
- size: design
- cause: tracking is pruned only during image-ready notifications
- confidence: sure

## An image pattern drawn before delayed adoption can stay blank in a retained group
- where: packages/renderer/src/patterns/resolveImage.ts:60 (onImageReady)
- scenario: A worker draws a retained group whose image-pattern source is a bitmap name minted by the page. Its initial load is abandoned with `releaseImage` while the bitmap transfer is pending. Another image finishes before the transfer, so the listener removes the idle pattern from `seen`. When the worker receives the bitmap and calls `adoptBitmapSrc`, the listener skips that pattern and never registers its texture. A subsequent render of the same group can reuse its blank retained pixels because adoption did not change the texture registry version. The transferred picture should appear on that render.
- evidence: read
- severity: medium
- fix: packages/renderer/src/retain/retainStamp.ts, packages/renderer/src/images/imageCache.ts
- size: design
- cause: readiness tracking forgets retained consumers when a source is idle
- confidence: sure

## Tile hatch lines inherit an unrelated dash pattern from the canvas
- where: packages/renderer/src/patterns/tileGeometry.ts:186 (drawTileShapes)
- scenario: A swatch picker draws a dashed selection outline with `ctx.setLineDash([2, 2])` and then uses the exported `drawTileShapes(ctx, tileGeometry({ kind: 'hatch', color: 'black', size: 12 }))` on the same 2D context. The hatch lines come out dashed because the helper sets stroke color and width but never sets the dash state. The same tile rendered on its dedicated offscreen canvas or exported as SVG has continuous lines.
- evidence: read
- severity: low
- fix: packages/renderer/src/patterns/test-utils/fakeOffscreenCanvas.ts
- size: function
- cause: ambient stroke dash state leaks into tile primitives
- confidence: sure

## Renderer options permit a constructor call with no rendering surface
- where: packages/renderer/src/rendererTypes.ts:92 (WeaselRendererOptions)
- scenario: A caller builds reusable size options `{ width: 640, height: 480, dpr: 1 }` and passes them directly to the constructor. The call typechecks even though there is no possible backend for it, and `openWebGL` throws before drawing. The options type can enforce the documented requirement to supply at least one of `gpu`, `gl`, or `canvas`.
- evidence: read
- severity: low
- size: design
- cause: all three alternative surface fields are independently optional
- confidence: sure

## The documented canvas mismatch check misses WebGL contexts from another realm
- where: packages/renderer/src/rendererTypes.ts:99 (WeaselRendererOptions.gl)
- scenario: A parent window passes a WebGL2 context opened by a same-origin iframe and accidentally pairs it with a different canvas in the parent. The documented mismatch exception never happens because the context's iframe canvas fails the parent realm's `instanceof HTMLCanvasElement` check in `openWebGL`. Construction sizes the parent canvas while rendering into the iframe canvas.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgl/openWebGL.ts
- size: function
- cause: realm-sensitive canvas check guards identity validation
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

<!-- done: 5 findings, files read: 9 -->
