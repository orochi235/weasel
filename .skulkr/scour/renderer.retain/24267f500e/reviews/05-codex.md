## A pan margin can make a retained surface exceed the GPU texture limit
- where: packages/renderer/src/retain/RetainedSurfaces.ts:233 (reserve)
- scenario: On a device with an 8192-pixel texture limit, retain a full-width group in a 7680-by-500 buffer and pan it until the original surface no longer covers the viewport. The 9600-pixel padded surface fits the byte budget, so reserve attempts an invalid allocation and the group can disappear. It should fall back to the valid unpadded surface.
- evidence: read
- severity: medium
- fix: packages/renderer/src/retain/RetainedSurfaces.ts
- size: function
- cause: budget check omits maximum texture dimensions
- confidence: sure

## A failed tile resolve loses ownership of its destination texture
- where: packages/renderer/src/retain/TileTextures.ts:79 (keep)
- scenario: If a caller-supplied GPU device throws from resolve after keep has acquired a destination, the destination has already left the pool or just been allocated, and it has yet to enter live. Even releaseAll cannot delete it. The failure path should delete or recover the destination.
- evidence: read
- severity: low
- fix: packages/renderer/src/retain/TileTextures.ts
- size: function
- cause: ownership transfer has no failure cleanup
- confidence: sure

## Finishing a multi-call bake can leave its scratch buffer allocated on failure
- where: packages/renderer/src/retain/bakeTile.ts:129 (BakedTiles.begin)
- scenario: If finish throws while allocating or resolving the destination, the call skips cancel and the renderer keeps the owned scratch buffer. A caller that discards the failed bake retains its GPU allocation until renderer teardown. Ending the bake should release the scratch even if it cannot return a tile.
- evidence: read
- severity: low
- fix: packages/renderer/src/retain/bakeTile.ts
- size: function
- cause: finish cleanup runs only on success
- confidence: sure

## Retained vertical pans use the horizontal device scale
- where: packages/renderer/src/retain/RetainedSurfaces.ts:196 (lookup)
- scenario: A renderer sized 800 by 100.5 CSS pixels at DPR 1 has an 800-by-101 device viewport. Move a fully visible retained group down 20 CSS pixels. It reuses the old texture shifted by 20 device pixels, while the ordinary projection moves the geometry by about 20.10 device pixels. Subpixel edges should be drawn at the new position.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/retained.ts
- size: function
- cause: one axis scale used for both translation components
- confidence: sure

## Device bounds can cut off the bottom of a retained group
- where: packages/renderer/src/retain/contentBounds.ts:34 (snapOut)
- scenario: At DPR 1, a 15.3-by-900 CSS viewport rounds to 15 by 900 device pixels. A retained rectangle spanning CSS y=800 to y=820 is boxed around device y=783 to y=805 because the bounds use 15/15.3 on both axes. The ordinary viewport projection places it at y=800 to y=820, so the retained rectangle is clipped. Bounds and tile culling should use the actual vertical projection scale.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/retained.ts, packages/renderer/src/retain/tileCull.ts, packages/renderer/src/draw/groupEffects.ts
- size: design
- cause: device bounds assume identical axis scales after viewport rounding
- confidence: sure

## Reordering overlapping effect uniform writes reuses stale pixels
- where: packages/renderer/src/retain/retainedKey.ts:112 (sameUniforms)
- scenario: An effect declares a float array u_weights. Draw it with uniforms inserted as u_weights=[0.2, 0.4] then u_weights[0]=0.8. Next frame reverse the insertion order with the same values. The uploader applies the writes in entry order, changing the final slot zero from 0.8 to 0.2, but the retained key considers the maps equal and shows the old output.
- evidence: read
- severity: low
- fix: packages/renderer/src/retain/retainedKey.ts
- size: function
- cause: key comparison ignores the order of overlapping writes
- confidence: sure

## An in-place change to a uniform-free effect also changes the saved key
- where: packages/renderer/src/retain/retainedKey.ts:44 (keepKey)
- scenario: Render a retained group with an effect object that has no uniforms. Replace that effect object's program with a second registered program while reusing the unchanged child array. The old key aliases the effect, so it now names the new program too and the group continues showing the old program's result.
- evidence: read
- severity: medium
- fix: packages/renderer/src/retain/retainedKey.ts
- size: line
- cause: uniform-free effect descriptors are retained by reference
- confidence: sure

## Released tiles can continue to appear inside a retained group
- where: packages/renderer/src/retain/TileTextures.ts:95 (release)
- scenario: Draw a retained group containing a tile, release that tile, then render the same command list. Direct tile dispatch would skip the released handle because textureOf returns null, but the retained group's key and resource stamp still match, so the cached composite displays the released tile.
- evidence: read
- severity: medium
- fix: packages/renderer/src/WeaselRenderer.ts
- size: function
- cause: tile release does not invalidate retained pixels that sampled it
- confidence: sure

## Tile drawing can leave the GPU pass open if context setup throws
- where: packages/renderer/src/retain/bakeTile.ts:31 (drawTile)
- scenario: A backend throws while a draw-context getter initializes a GPU program. The scratch pass is already open, but drawTile has not entered its try block and skips endPass. A multi-call bake's setup failure can then hand back the target with the pass still open. Context setup should be covered by the same pass cleanup as dispatch.
- evidence: read
- severity: low
- fix: packages/renderer/src/retain/bakeTile.ts
- size: line
- cause: pass cleanup starts after context construction
- confidence: sure

## Retention breaks shaders that read raw fragment coordinates on a tiled surface
- where: packages/renderer/src/retain/RetainedSurfaces.ts:262 (reserve)
- scenario: On a 2048-by-512 canvas, retain a full-width shader quad whose fragment color is red for gl_FragCoord.x below 1024 and blue otherwise. The bounds logic recognizes the raw coordinate read and includes the whole buffer. Reserve still splits the surface into 1024-pixel tiles drawn at the scratch origin, so the right half also turns red. The group needs a draw path that preserves the original fragment coordinates.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/retained.ts, packages/renderer/src/paintedBounds.ts
- size: design
- cause: an unbounded shader is tiled into a scratch-local fragment coordinate system
- confidence: sure

## Files read

packages/renderer/src/retain/RetainedSurfaces.ts
packages/renderer/src/retain/TileTextures.ts
packages/renderer/src/retain/bakeTile.ts
packages/renderer/src/retain/contentBounds.ts
packages/renderer/src/retain/movesWithView.ts
packages/renderer/src/retain/retainedKey.ts

<!-- done: 10 findings, files read: 6 -->
