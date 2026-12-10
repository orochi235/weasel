# labkit.surface findings

## clipMarginEdges throws where the browser has no `overflow-clip-margin`, and stops the surface from painting
- where: packages/labkit/src/surface/clip.ts:54 (clipMarginEdges)
- scenario: Safari, which does not implement `overflow-clip-margin`, gives `style.overflowClipMargin === undefined`. Any tile with an ancestor that has `overflow: clip`, `contain: paint|content|strict` or `content-visibility: auto` reaches `clipMarginEdges`, and `undefined.split` throws a TypeError. The throw comes from `measureTiles` inside `TiledSurface.remeasure`, which has already set `stale = false`, so it escapes `step` in the rAF callback. Every later `invalidateRects` throws the same way, so the surface never delivers a frame and no tile paints. It should treat a missing property as `padding-box` with no margin (`style.overflowClipMargin ?? ''`).
- evidence: read
- severity: high
- fix: packages/labkit/src/surface/clip.ts
- size: line
- cause: unguarded read of a CSS property that not every browser has
- confidence: likely

## A painter registered after its tile's last frame is never called until something else dirties the tile
- where: packages/labkit/src/surface/tiledSurface.ts:202 (TiledSurface.holdPainter), packages/labkit/src/surface/useTiledSurface.ts:117 (registerPainter)
- scenario: `registerTile` runs from a ref callback or effect and schedules a frame. `registerPainter` marks nothing dirty and asks for no frame. When the tile's frame runs before the painter's effect, or a painter mounts later for a tile that is already placed (for example an overlay pane toggled on), `paintTiles` skips the id because no painter exists yet, and `dirty` is cleared. The surface measures once more, finds nothing moved, and goes idle. `useOverlayPlacement` (annotations/overlayPlacement.ts:38) and `useLensTile` (loupe/lens/LensOverlay.tsx:193) both get their placement or size only from the painter, so they stay `null` until an unrelated resize or scroll happens. Holding a painter should dirty its id and schedule a frame.
- evidence: read
- severity: medium
- fix: packages/labkit/src/surface/tiledSurface.ts, packages/labkit/src/surface/useTiledSurface.ts
- size: function
- cause: registering a painter does not invalidate its tile
- confidence: likely

## One element watched under two keys loses its ResizeObserver when either key stops
- where: packages/labkit/src/surface/useElementWatch.ts:28 (stop)
- scenario: The `watch` map is keyed by key, but the ResizeObserver is keyed by element. Suppose a host registers the container element itself as a tile, or the same element under two tile ids. Then `watch('tile:x', null)` calls `observer.unobserve(el)` while `watch('container', el)` still holds it. Container resizes then stop triggering a re-measure, and tiles keep stale rects until a scroll or some other trigger. `stop` should unobserve only when no other entry holds the same element.
- evidence: read
- severity: low
- fix: packages/labkit/src/surface/useElementWatch.ts
- size: function
- cause: observer membership is not reference-counted per element
- confidence: likely

## placeTile(id, null) on an id nothing holds reports a change and emits a scope change
- where: packages/labkit/src/surface/tiledSurface.ts:169 (TiledSurface.placeTile)
- scenario: When `known` is `undefined` and `el` is `null`, the check `known === el` is false, so the call goes ahead. It sets `stale` and emits `scopeChanged` when a scope is set, then returns true. Through `registerTile` it also schedules a frame. The doc says the method "returns whether that changed anything". A ref callback detaching after its id was already released wakes every `useTileInScope` subscriber and runs a frame for nothing. The guard should be `if (known === (el ?? undefined)) return false`.
- evidence: read
- severity: low
- size: line
- cause: `undefined` vs `null` compared with `===`
- confidence: sure

## inTopLayer treats a modal dialog or fullscreen element as not in the top layer in browsers without `:popover-open`
- where: packages/labkit/src/surface/clip.ts:107 (inTopLayer)
- scenario: The three selectors are matched in one `matches` call. In a browser that knows `:modal` and `:fullscreen` but not `:popover-open` (Safari before 17), the whole call throws and comes back false. A tile inside a modal `<dialog>` is then clipped by the ancestors the dialog escapes, so its `visible` rect can come out zero-sized. Each pseudo-class should be tried on its own.
- evidence: read
- severity: low
- size: function
- cause: one try/catch around three independent selectors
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

<!-- done: 5 findings, files read: 12 -->
