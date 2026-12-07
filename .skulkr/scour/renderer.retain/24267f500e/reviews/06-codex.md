## Tile-bake setup can leave a GPU pass open
- where: packages/renderer/src/retain/bakeTile.ts:32 (drawTile)
- scenario: Begin a tile bake when constructing the draw context throws, such as a renderer program getter failing on first use. The scratch pass has already started, but execution never enters the try/finally that ends it. The opening bake then frees its scratch while the pass still refers to it. Setup failure should close the pass before scratch cleanup.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: context construction outside pass cleanup
- confidence: sure

## A failed tile resolve loses the destination texture
- where: packages/renderer/src/retain/TileTextures.ts:79 (keep)
- scenario: A GPU backend throws while resolving a bake after the destination was allocated or taken from the pool. The destination is now in neither the pool nor the live map. Even releasing all tiles cannot find it. The destination should be released or returned to the pool on failure.
- evidence: read
- severity: low
- fix:
- size: function
- cause: destination ownership transferred only after resolve
- confidence: sure

## Finishing a failed incremental bake leaves its scratch allocated
- where: packages/renderer/src/retain/bakeTile.ts:130 (BakedTiles.begin, finish)
- scenario: An incremental bake draws successfully, then destination allocation or resolve throws in finish. The advertised terminal operation skips cancel, so abandoning the failed job keeps its owned multisampled scratch until renderer teardown. Finish should release the scratch on failure as well as success.
- evidence: read
- severity: low
- fix:
- size: line
- cause: scratch cleanup runs only after successful keep
- confidence: sure

## Retained groups keep showing released tiles
- where: packages/renderer/src/retain/TileTextures.ts:95 (release)
- scenario: Render a retained group containing a baked tile, release the tile, then render the same command list. Ordinary tile drawing now skips that handle because textureOf returns null, while retained lookup still returns the old pixels. Tile release leaves generation unchanged and the renderer's retention stamp has no per-release invalidation.
- evidence: read
- severity: medium
- fix: packages/renderer/src/WeaselRenderer.ts
- size: function
- cause: tile release omitted from retained pixel invalidation
- confidence: sure

## Retained tiles reset raw fragment coordinates at every scratch tile
- where: packages/renderer/src/retain/RetainedSurfaces.ts:263 (reserve)
- scenario: On a 1500-pixel-wide canvas, retain a custom shader spanning the canvas whose red channel reads gl_FragCoord.x / 1500 without u_fragOrigin. Bounds conservatively cover the full canvas, but reserve still splits it at x=1024 and drawInto draws the second tile into the scratch buffer's bottom-left. The ramp starts over at x=1024 instead of continuing across the canvas.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/retained.ts, packages/renderer/src/paintedBounds.ts
- size: design
- cause: unbounded shader classification does not prevent fragment-coordinate rebasing
- confidence: sure

## A pan margin can exceed the GPU's maximum texture side
- where: packages/renderer/src/retain/RetainedSurfaces.ts:232 (reserve)
- scenario: On a backend with an 8192-pixel texture limit, retain a wide scrolling layer across an 8192×1024 viewport. A horizontal pan revealing new content asks for a 10240-pixel-wide retained target. The default byte budget admits it, and the 1024-pixel scratch cap does not cap the destination. The GPU rejects the texture and the layer can disappear. Reserve should fall back to a legal surface or draw through.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reservation checks bytes but no destination dimension limit
- confidence: sure

## Retained bounds and pan offsets use the horizontal scale for vertical pixels
- where: packages/renderer/src/retain/contentBounds.ts:30 (contentBox)
- scenario: At DPR 1 a 10.4 CSS-pixel-wide, 1000-pixel-tall viewport rounds to 10×1000 device pixels. An ordinary draw maps y=900 to device y=900. Retention applies 10/10.4 on y as well and allocates the surface around device y=865, discarding a small rect at y=900. The same scale also makes lookup classify a one-pixel vertical pan as fractional.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/retained.ts, packages/renderer/src/retain/RetainedSurfaces.ts, packages/renderer/src/draw/effects.ts, packages/renderer/src/draw/groupEffects.ts, packages/renderer/src/retain/tileCull.ts
- size: design
- cause: one axis's ratio used after independent viewport rounding
- confidence: sure

## Screen-space paints on stroke markers are reused during pans
- where: packages/renderer/src/retain/movesWithView.ts:38 (commandMoves)
- scenario: Retain a line with a solid stroke and a registered end marker filled with a screen-space linear gradient. Pan by one device pixel with coverage to spare. The line passes the movement check based on its own stroke paint, so the marker shifts its old colors with the cached pixels. Redrawing the marker samples the fixed gradient at its new position.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: marker fill and outline omitted from paint movement check
- confidence: sure

## Large pan tolerance accepts visibly different clip movement
- where: packages/renderer/src/retain/retainedKey.ts:95 (near)
- scenario: At DPR 1, start with a rect spanning x=-1,000,000 to -999,999.5 and an enclosing clip starting at x=-999,999. The cached surface is empty. Move the group right by 1,000,000 CSS pixels and the clip right by 999,999. The rect and clip now overlap on screen, but the tolerance accepts their shifts as equal, and the empty cached surface counts as covering every required pixel.
- evidence: read
- severity: low
- fix: packages/renderer/src/retain/RetainedSurfaces.ts
- size: function
- cause: relative translation tolerance grows with pan distance
- confidence: sure

## Tile-only bakes leave effect targets pooled across indefinitely many bakes
- where: packages/renderer/src/retain/bakeTile.ts:90 (BakedTiles.bake)
- scenario: Use the renderer to bake tiles of groups with effects, release each finished tile, and call idle between batches without rendering a canvas frame. Vary the tile or painted size enough to produce different rounded effect-window sizes. Only normal render calls reclaim the effects pool, so every size stays allocated and idle frees only the shared tile scratch. Repeated failed bakes inside effect groups can also strand borrowed targets even at a single size.
- evidence: read
- severity: medium
- fix: packages/renderer/src/WeaselRenderer.ts
- size: function
- cause: tile-bake lifecycle omits effect pool reclamation
- confidence: sure

## Adding uniforms to a retained group's existing effect leaves the old pixels
- where: packages/renderer/src/retain/retainedKey.ts:44 (keepKey)
- scenario: Draw a retained group with an effect object that has no uniforms. Then assign a uniforms map to that same effect object, for example setting an effect strength that previously defaulted to zero. The retained key still references the effect object, so its snapshot gains the same uniforms and comparison treats the old pixels as current. The unchanged children are valid here because this is the retaining group's own effect.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: effect snapshot aliases entries with initially absent uniforms
- confidence: sure

## Overriding a registered marker leaves retained copies showing the old head
- where: packages/renderer/src/retain/RetainedSurfaces.ts:161 (lookup)
- scenario: Render a retained path using a registered end marker, then override that marker with a different shape or color and render the same commands. Normal marker drawing observes markerGeneration, but retained lookup hits the old surface and never invokes marker drawing. Disposing the override has the same problem for a surface baked under the override.
- evidence: read
- severity: low
- fix: packages/renderer/src/WeaselRenderer.ts
- size: line
- cause: marker registry generation omitted from retained stamp
- confidence: sure

## Files read
packages/renderer/src/retain/RetainedSurfaces.ts
packages/renderer/src/retain/TileTextures.ts
packages/renderer/src/retain/bakeTile.ts
packages/renderer/src/retain/contentBounds.ts
packages/renderer/src/retain/movesWithView.ts
packages/renderer/src/retain/retainedKey.ts

<!-- done: 12 findings, files read: 6 -->
