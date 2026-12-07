# renderer.part2_3 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. The static pass checked retained lookup and invalidation, tile allocation and baking, content bounds, and reuse through a pan.

## Findings

- **A vertical pan can reuse a retained surface at the wrong pixel alignment** (medium). `packages/renderer/src/retain/RetainedSurfaces.ts:196` uses one scale to convert both components of a pan, then treats the result as reusable when both are whole device pixels. `packages/renderer/src/draw/retained.ts:86` supplies device width divided by CSS width as that scale. Device height and width are rounded independently, and the normal in-buffer projection scales y by device height over CSS height. With fractional dimensions the reuse check can accept a vertical translation that would rasterize at a fractional pixel offset in a fresh draw, shifting edges or changing their antialiasing.
