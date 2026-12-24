## A late paint-kind loader never starts for an already-retained group
- where: packages/renderer/src/retain/retainStamp.ts:15 (retainStampFor)
- scenario: Render a retained path using an extension paint before its plugin registers the draw-kind loader, so the surface keeps blank pixels for that path. Register the loader with registerPaintDrawKindLoader and render the same commands again. Registration changes the loader registry alone, so the retained stamp still matches and the renderer never looks up the paint to start the load. The same path outside a retained group starts the load on the next draw.
- evidence: read
- severity: medium
- fix: packages/renderer/src/paintKinds.ts
- size: function
- cause: missing loader registry generation in the retained stamp
- confidence: sure

## A failed pan redraw can keep obsolete surfaces blocking the retention budget indefinitely
- where: packages/renderer/src/retain/RetainedSurfaces.ts:192 (lookup)
- scenario: Start with a retained rectangle mostly offscreen and a budget just large enough for its visible pixels. Pan it into the viewport by a whole device-pixel shift and stop. Its newly visible rect exceeds the budget even after the margin is stripped, so the group draws straight through. Each stationary lookup still marks the obsolete surface as used and leaves it ineligible for eviction, preventing a newly visible small group that would fit in the budget from retaining.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unsuccessful redraw refreshes the old surface without making it reclaimable
- confidence: sure

## Files read

packages/renderer/src/retain/RetainedSurfaces.ts
packages/renderer/src/retain/TileTextures.ts
packages/renderer/src/retain/bakeTile.ts
packages/renderer/src/retain/contentBounds.ts
packages/renderer/src/retain/movesWithView.ts
packages/renderer/src/retain/retainScratches.ts
packages/renderer/src/retain/retainStamp.ts
packages/renderer/src/retain/retainedKey.ts

<!-- done: 2 findings, files read: 8 -->
