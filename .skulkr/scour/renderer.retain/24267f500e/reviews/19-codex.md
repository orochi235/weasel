## A failed incremental bake allocation skips canvas state restoration
- where: packages/renderer/src/retain/bakeTile.ts:118 (BakedTiles.begin)
- scenario: Two renderers share a WebGL context. After the second renders its sub-rect, the first starts an incremental bake of a supported size, but attachment allocation fails under GPU memory pressure. The caller catches the incomplete-framebuffer error and the viewport and scissor remain set to the second renderer's rect. The first renderer's bake should restore its canvas state on this error path as it does after a failed opening draw or a failed one-shot bake.
- evidence: read
- severity: low
- fix: packages/renderer/src/retain/bakeTile.test.ts
- size: function
- cause: scratch allocation precedes the restoration guard
- confidence: sure

## A reused surface reports thumbnail bitmaps as drawn at infinite size
- where: packages/renderer/src/retain/RetainedSources.ts:14 (addBitmap)
- scenario: Show the same SVG in a large view and a small retained preview. After the SVG has shrunk and regrown, it has a raster floor. Close the large view and leave an infrequently refreshed thumbnail alongside an active renderer. The thumbnail's initial draw reports its actual device size, but a retained hit only replays the source identity, so GLImageCache.noteDrawn defaults to infinite size. The small view can then hold the raster floor at its last frame count indefinitely, keeping a large raster allocated even though no view needs it. A retained hit should replay the recorded size so the floor can expire as it would for a direct thumbnail draw.
- evidence: read
- severity: low
- fix: packages/renderer/src/draw/uploadTexture.ts, packages/renderer/src/draw/retained.ts
- size: design
- cause: retained dependency records discard bitmap draw sizes
- confidence: sure

## A bake can report success when WebGL loses its context during the draw
- where: packages/renderer/src/retain/bakeTile.ts:105 (BakedTiles.bake), packages/renderer/src/retain/bakeTile.ts:141 (TileBake.draw)
- scenario: Start a bake while WebGL is usable, then lose the context during command submission. WebGL can return from those calls without throwing, and the context-loss event that clears the tile store arrives later. A one-shot bake can therefore return a TileTexture with no usable pixels, and an incremental draw can return true even though its scratch pixels are gone. The API promises null for a lost context on bake and false on incremental draw.
- evidence: read
- severity: low
- fix: packages/renderer/src/retain/bakeTile.test.ts
- size: function
- cause: context validity is checked before the operation and only for canvas restoration afterward
- confidence: likely

## Files read

packages/renderer/src/retain/RetainedSources.ts
packages/renderer/src/retain/RetainedSurfaces.ts
packages/renderer/src/retain/TileTextures.ts
packages/renderer/src/retain/bakeTile.ts
packages/renderer/src/retain/contentBounds.ts
packages/renderer/src/retain/movesWithView.ts
packages/renderer/src/retain/retainScratches.ts
packages/renderer/src/retain/retainStamp.ts
packages/renderer/src/retain/retainedKey.ts
packages/renderer/src/retain/tileCull.ts

<!-- done: 3 findings, files read: 10 -->
