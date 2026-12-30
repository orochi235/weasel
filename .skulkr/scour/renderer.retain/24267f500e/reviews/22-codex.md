## Disabling retention leaves previously cached empty groups active
- where: packages/renderer/src/retain/RetainedSurfaces.ts:128 (setBudget)
- scenario: Render a retained layer whose children are all offscreen, then call `setRetainBudget(0)` and render the same frame again. The old empty surface costs zero bytes, so it survives the budget change and lookup keeps returning it and counting it as composited indefinitely. The public budget option says zero retains nothing, and a renderer constructed with zero declines this same group.
- evidence: read
- severity: low
- size: line
- cause: budget reduction only checks pixel bytes
- confidence: sure

## A finite-reach effect can restart its pattern at retained tile boundaries
- where: packages/renderer/src/retain/tileCull.ts:19 (whole)
- scenario: Give a retained rectangle wider than 1024 device pixels a registered pointwise effect with `reach: 0` and `screenAnchored: true` that colors every third column using GLSL `gl_FragCoord.x`. The culler keeps the whole effect command, but dispatch runs it separately per tile. `effectsWindow` intersects the effect buffer with each tile, so the shader sees its fragment x restart at the next tile and the stripe phase shifts at the seam. Drawing the same group straight through evaluates the effect once across its effect window.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/retained.ts, packages/renderer/src/draw/groupEffects.ts
- size: design
- cause: effect command preservation does not preserve its evaluation window
- confidence: sure

## A retained text layer can pan with an obsolete verdict after its paint converter changes
- where: packages/renderer/src/retain/movesWithView.ts:27 (movesWithView)
- scenario: Retain text whose registered bounds-paint converter produces a local paint. Replace the converter so it produces a local paint of a registered `screenAnchored` kind. On the first frame after replacement, `movesWithView` reads the old resolved runs and saves a movable verdict under the new registry version. The redraw then refreshes those runs through `laidOutText` and paints the new screen-anchored fill, without recording a text refill. On the next whole-pixel pan the matching memo lets the retained texture slide, moving the fill across the screen instead of repainting it.
- evidence: read
- severity: medium
- fix: packages/renderer/src/textPaints.ts, packages/renderer/src/textLayout.ts
- size: function
- cause: movement memo precedes in-place paint refresh
- confidence: sure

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
