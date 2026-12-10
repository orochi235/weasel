# labkit.surface findings

## clipMarginEdges throws where the engine has no `overflow-clip-margin` (Safari), killing the frame loop
- where: packages/labkit/src/surface/clip.ts:54 (clipMarginEdges)
- scenario: in a browser that implements `overflow: clip` / `contain: paint` but not `overflow-clip-margin` (WebKit), `getComputedStyle(a).overflowClipMargin` is `undefined`, so `.split(/\s+/)` throws a TypeError for any tile under an ancestor with `overflow: clip`, `contain: paint|content|strict` or `content-visibility: auto`. The throw escapes `measureTiles` → `TiledSurface.remeasure` → `step` inside the rAF callback, so no tile on the surface paints again. It should treat a missing property as the default (`padding-box`, 0).
- evidence: read
- severity: medium
- fix: packages/labkit/src/surface/clip.ts
- size: line
- cause: unguarded read of a CSS property not every engine exposes
- confidence: likely

## inTopLayer's one selector list fails whole on an engine missing `:popover-open`, so modal dialogs and fullscreen elements are not seen either
- where: packages/labkit/src/surface/clip.ts:111 (inTopLayer)
- scenario: `el.matches(':popover-open, :modal, :fullscreen')` throws a SyntaxError if any one pseudo-class is unknown (e.g. browsers before popover support). The catch returns false, so a tile inside an open modal `<dialog>` or fullscreen element still has ancestors outside the top layer (e.g. an `overflow: hidden` container that holds the dialog) cut its visible rect, often to zero, and it stops drawing and taking input. Each pseudo-class should be tried on its own.
- evidence: read
- severity: low
- fix: packages/labkit/src/surface/clip.ts
- size: function
- cause: one try around a selector list of optional pseudo-classes
- confidence: sure

## registerPainter does not dirty its tile, so a painter registered or replaced after the tile's first frame paints nothing until an unrelated invalidation
- where: packages/labkit/src/surface/useTiledSurface.ts:122 (createSurfaceHandle registerPainter), packages/labkit/src/surface/tiledSurface.ts:183 (holdPainter)
- scenario: tenants register painters in effects whose deps change, e.g. `useEffect(() => surface.registerPainter(id, …), [surface, canvas])` (LabLightbox/LensOverlay tests, overlayPlacement). The tile is measured and painted on the first frame while `canvas` is still null (painter returns early). When the canvas mounts, the effect re-registers with a closure that would draw, but `holdPainter` neither adds `id` to `dirty` nor schedules a frame, so the tile stays blank (or keeps its stale placement) until something else invalidates it. Registering should invalidate `id` and schedule.
- evidence: read
- severity: medium
- fix: packages/labkit/src/surface/tiledSurface.ts
- size: line
- cause: painter registration records but never requests a paint
- confidence: likely

## Files read
packages/labkit/src/surface/SurfaceContext.ts
packages/labkit/src/surface/clip.ts
packages/labkit/src/surface/composeRects.ts
packages/labkit/src/surface/deviceRect.ts
packages/labkit/src/surface/index.ts
packages/labkit/src/surface/measureTiles.ts
packages/labkit/src/surface/rect.ts
packages/labkit/src/surface/shadowScrolls.ts
packages/labkit/src/surface/tiledSurface.ts
packages/labkit/src/surface/useElementWatch.ts
packages/labkit/src/surface/useSurfaceTile.ts
packages/labkit/src/surface/useTiledSurface.ts

<!-- done: 3 findings, files read: 12 -->
