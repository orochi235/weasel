## Released baked tiles remain visible inside cached retained groups
- where: packages/renderer/src/retain/TileTextures.ts:95 (release)
- scenario: Render a retained group containing a baked tile, release that tile, and render again with the same child array. Ordinary tile dispatch now skips the released tile because textureOf returns null, but the retained lookup still hits and composites the old pixels. Both paths should drop the released tile.
- evidence: read
- severity: medium
- fix: packages/renderer/src/WeaselRenderer.ts, packages/renderer/src/retain/retainedKey.ts
- size: design
- cause: tile release has no retained-cache invalidation
- confidence: sure

## A failed tile resolve leaks the destination texture
- where: packages/renderer/src/retain/TileTextures.ts:77 (keep)
- scenario: A GPU backend throws while resolving a bake, for example while allocating its intermediate single-sampled target. The destination has already been removed from the pool or allocated, and never enters live. Even releasing all tiles cannot free it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: destination ownership is lost on resolve failure
- confidence: sure

## A failed finish leaves the incremental bake's scratch buffer owned
- where: packages/renderer/src/retain/bakeTile.ts:129 (finish)
- scenario: Finish a multi-call bake when the backend throws while creating or resolving its destination. The call skips cancel, so the bake that finish promises to end still owns its scratch buffer and still accepts draw calls. A caller that drops the failed bake leaves its scratch allocated until renderer teardown.
- evidence: read
- severity: low
- fix:
- size: line
- cause: cleanup runs only after a successful keep
- confidence: sure

## Retained bounds can cut off content on fractionally sized canvases
- where: packages/renderer/src/retain/contentBounds.ts:34 (snapOut)
- scenario: Resize to 100.49 × 1000.51 CSS pixels at DPR 1. The projection maps Y using 1001 / 1000.51, but retained bounds use the X ratio, 100 / 100.49, for both axes. A retained rectangle spanning y=990 through 992 gets a surface ending at device y=989, above the rectangle it is meant to contain. The same scale mismatch can cause retained tile culling to skip a command.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/retained.ts, packages/renderer/src/retain/tileCull.ts, packages/renderer/src/draw/groupEffects.ts
- size: design
- cause: one device scale is used for independently rounded axes
- confidence: sure

## A fractional vertical pan can reuse a surface at the wrong pixel phase
- where: packages/renderer/src/retain/RetainedSurfaces.ts:196 (lookup)
- scenario: At 100 × 100.4 CSS pixels and DPR 1, the viewport is 100 × 100 device pixels. With a retained shape away from the viewport edges, pan vertically by one CSS pixel. Lookup treats the shift as exactly one device pixel and reuses the old coverage, although the projection shifts the shape by 100 / 100.4 device pixels. The mismatch grows over a longer pan, and a fresh draw can choose different samples at the edge.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/retained.ts
- size: function
- cause: vertical reuse tests the horizontal device scale
- confidence: sure

## Panning can request a retained texture larger than the device supports
- where: packages/renderer/src/retain/RetainedSurfaces.ts:232 (reserve)
- scenario: On a GPU with an 8192-pixel texture-side limit, display an 8192 × 256 viewport containing a wide retained background. Pan far enough to expose an uncached strip. The margin asks for a 10240-pixel-wide surface, which fits the byte budget but fails texture allocation. Tiling only limits the scratch target. The renderer should cut back to the viewport or draw the group directly.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: retained allocation checks bytes without checking the texture-side limit
- confidence: sure

## Editing a retained group's uniform-free effect in place leaves the old effect visible
- where: packages/renderer/src/retain/retainedKey.ts:44 (keepKey)
- scenario: Keep the same retained group children and swap the program on the group's own Effect object, which has no uniforms. Both programs are already registered. The saved key shares that Effect object, so sameEffects compares the new program to itself and keeps the old pixels. Replacing the Effect object would redraw the group for the same program change.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: saved keys alias mutable effects without uniforms
- confidence: sure

## Local-unit custom paints can be incorrectly reused through a pan
- where: packages/renderer/src/retain/movesWithView.ts:56 (paintMoves)
- scenario: Register a paint kind with local-unit uniforms whose WGSL fragment also uses PaintVaryings.screen for a screen-fixed stripe mask. Put it on a retained path and pan by an odd whole device pixel with the path still inside the viewport. The cached mask moves with the path, whereas a fresh draw leaves the stripe phase anchored to the screen.
- evidence: read
- severity: low
- fix: packages/renderer/src/paintKinds.ts
- size: design
- cause: custom paint units are treated as a guarantee about every shader input
- confidence: sure

## Retained images and sprites can outlive closed bitmaps
- where: packages/renderer/src/retain/retainedKey.ts:55 (sameKey)
- scenario: Draw a retained group containing an ImageBitmap, then close the bitmap and render the same command list again. Direct image and sprite dispatch explicitly skip closed bitmaps, but the cached surface still displays them, even on a later whole-pixel pan. The bitmap's dimensions or liveness need to participate in retained validation.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/retained.ts
- size: design
- cause: the key ignores image-resource liveness
- confidence: sure

## Bakes without canvas renders accumulate text-layer GPU buffers
- where: packages/renderer/src/retain/bakeTile.ts:90 (bake)
- scenario: Use a renderer to produce tiles with text-layer commands, with a fresh texts array per tile, and release each tile after use. Without an ordinary render, no bake advances TextLayers.endFrame. Its strong map keeps every texts array and its instance buffers, even after the tiles are released. The incremental bake draw path has the same omission.
- evidence: read
- severity: medium
- fix: packages/renderer/src/WeaselRenderer.ts, packages/renderer/src/draw/textLayer.ts
- size: function
- cause: bake frame teardown skips text-layer cache aging
- confidence: sure

## Bakes without canvas renders accumulate effect targets of unused sizes
- where: packages/renderer/src/retain/bakeTile.ts:90 (bake)
- scenario: Bake and release tiles of changing sizes with isolated or blurred groups, without rendering the canvas. The effect pool retains targets of each size, and only ordinary render calls reclaim to prune it. A bake that throws inside an effects group also strands its checked-out target until a canvas render or disposal.
- evidence: read
- severity: medium
- fix: packages/renderer/src/WeaselRenderer.ts
- size: function
- cause: bake frame setup skips effect target reclamation
- confidence: sure

## Tile context setup can leave an open GPU pass on failure
- where: packages/renderer/src/retain/bakeTile.ts:31 (drawTile)
- scenario: Bake a tile when a lazy built-in program fails to initialize while the draw context is spread. The pass has already opened, but setup sits outside the try/finally that ends it. During begin, recovery also frees the scratch target with the pass still open.
- evidence: read
- severity: low
- fix:
- size: line
- cause: pass cleanup begins after fallible context setup
- confidence: sure

## Files read

packages/renderer/src/retain/RetainedSurfaces.ts
packages/renderer/src/retain/TileTextures.ts
packages/renderer/src/retain/bakeTile.ts
packages/renderer/src/retain/contentBounds.ts
packages/renderer/src/retain/movesWithView.ts
packages/renderer/src/retain/retainedKey.ts

<!-- done: 12 findings, files read: 6 -->
