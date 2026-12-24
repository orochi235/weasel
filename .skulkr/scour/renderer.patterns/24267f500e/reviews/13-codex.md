## A texture-registry subscriber can recursively rebuild the tile being published
- where: packages/renderer/src/patterns/resolveSpec.ts:129 (build)
- scenario: A consumer subscribes to the exported textureRegistry to redraw a texture preview, and the redraw resolves the same hatch spec. The first registration synchronously calls the subscriber before the tile enters the memo. The redraw rasterizes and registers it again, recursively notifying the same subscriber until the stack overflows. Unwinding replaces earlier bitmaps without closing them.
- evidence: read
- severity: medium
- fix: packages/renderer/src/patterns/resolveSpec.ts, packages/renderer/src/textures/registerTexture.ts
- size: function
- cause: synchronous publication before memo insertion
- confidence: sure

## Drawing a tile on a shared Canvas 2D context destroys the caller's current path
- where: packages/renderer/src/patterns/tileGeometry.ts:197 (drawTileShapes)
- scenario: A swatch painter begins a rectangular outline on an existing context, draws the dots or hatch tile with drawTileShapes, then strokes its outline. The helper replaces the current path with its last primitive, and save/restore does not restore the current path, so the stroke traces the tile primitive instead of the outline.
- evidence: read
- severity: low
- fix: packages/renderer/src/patterns/test-utils/fakeOffscreenCanvas.ts
- size: function
- cause: drawing through the shared current path
- confidence: sure

## The fake Canvas 2D context leaks style changes past restore
- where: packages/renderer/src/patterns/test-utils/fakeOffscreenCanvas.ts:39 (makeOffCtx)
- scenario: A test draws a hatch through drawTileShapes and then draws a second mark on the same fake canvas with its original line width and color. The hatch width and color and its butt cap remain set after restore, although the real context restores all three. Tests of sequential drawing therefore observe the wrong state.
- evidence: read
- severity: low
- fix: packages/renderer/src/patterns/test-utils/fakeOffscreenCanvas.ts
- size: function
- cause: save and restore only record calls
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
<!-- done: 3 findings, files read: 9 -->
