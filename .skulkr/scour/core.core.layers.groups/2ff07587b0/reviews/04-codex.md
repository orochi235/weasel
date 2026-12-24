## Tiled layers evaluate the effects callback twice on the live fallback
- where: packages/core/src/core/layers/render.ts:303 (drawTiledLayer)
- scenario: A tiled layer supplies an animated effects callback. Once it returns an active effect, the tile path discards that result and the live path samples the callback again. A time-dependent callback can cross a transition between the two calls and paint without the effect that selected the fallback. A callback that throws only on its first invocation can also escape reporting entirely. One evaluation should supply both the tiling decision and the live effects.
- evidence: read
- severity: medium
- fix: packages/core/src/core/layers/render.ts
- size: function
- cause: live fallback resolves effects again
- confidence: sure

## Restoring deps can resurrect commands cached before an uncached interval
- where: packages/core/src/core/layers/render.ts:386 (layerCommands)
- scenario: A layer initially caches its static drawing with deps returning an empty list. The caller keeps the layer id and removes deps while editing the drawing, so the next frame draws the edits live. The caller restores the empty deps list to cache the finished drawing, and the cache serves the pre-edit commands indefinitely. The first frame after restoring deps should draw the finished content and cache it.
- evidence: read
- severity: medium
- fix: packages/core/src/core/layers/render.ts
- size: line
- cause: uncached draws leave the old cache entry intact
- confidence: sure

## Gating a class-based layer can drop its rendering options
- where: packages/core/src/core/layers/gateLayer.ts:23 (gateLayer)
- scenario: A class implementing RenderLayer exposes its fixed coordinate space through a prototype getter returning the literal 'screen'. Passing the instance through gateLayer with a true predicate drops the getter via object spread. Its CSS-pixel commands now receive the world transform and pan or zoom with the scene. The visible wrapper should preserve the layer's declared coordinate space.
- evidence: read
- severity: medium
- fix: packages/core/src/core/layers/gateLayer.ts
- size: function
- cause: object spread omits inherited layer properties
- confidence: sure

## A group member excluded by layerOrder suppresses the missing-member warning
- where: packages/core/src/core/layers/render.ts:225 (drawLayers)
- scenario: A group names 'decorations' and the canvas supplies that layer, but its explicit layerOrder lists only 'scene'. The group matches nothing in the ordered frame and silently does nothing because membership checks the full registered stack. The LayerGroup contract calls for a warning when the name matches no layer being drawn.
- evidence: read
- severity: low
- fix: packages/core/src/core/layers/render.ts
- size: function
- cause: membership validation precedes render-stack filtering
- confidence: sure

## Standalone layer drawing silently accepts unsupported screen-space tiling
- where: packages/core/src/core/layers/render.ts:339 (drawOneLayer)
- scenario: A screen-space layer declares tiles and is drawn through layerStackCommands, such as in an inset viewport or a layer raster export. The same layer warns in drawLayers even without a tile host, but drawOneLayer short-circuits the validation when no host is supplied. Both paths should warn about screen-space tiling and draw live.
- evidence: read
- severity: low
- fix: packages/core/src/core/layers/render.ts
- size: line
- cause: host check short-circuits layer validation
- confidence: sure

## Files read
packages/core/src/core/layers/backgroundFill.ts
packages/core/src/core/layers/children.ts
packages/core/src/core/layers/dims.ts
packages/core/src/core/layers/gateLayer.ts
packages/core/src/core/layers/layerGroup.ts
packages/core/src/core/layers/layerStack.ts
packages/core/src/core/layers/layerVisibility.ts
packages/core/src/core/layers/redrawSource.ts
packages/core/src/core/layers/render.ts

<!-- done: 5 findings, files read: 9 -->
