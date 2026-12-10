## inTopLayer loses `:modal` and `:fullscreen` in any browser that lacks one of the three pseudo-classes
- where: packages/labkit/src/surface/clip.ts:107 (inTopLayer)
- scenario: The three pseudo-classes share one `matches` list. If a browser fails to parse any selector in the list, the whole call throws. Browsers without `:popover-open` include Safari before 17 and Firefox before 125, and both support `:modal`. In those browsers a tile inside a `showModal()` dialog, or inside a fullscreen element, is not seen as being in the top layer. `clipToAncestors` then keeps climbing past the dialog and cuts the tile by ancestors whose overflow cannot reach it, so its `visible` rect can come back shrunk or zero-sized and the tile is not drawn. Each pseudo-class should be tried in its own `try`, so that one the browser lacks reads as false on its own.
- evidence: read
- severity: low
- fix: packages/labkit/src/surface/clip.ts
- size: function
- cause: one selector list, all-or-nothing parse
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

<!-- done: 1 findings, files read: 12 -->
