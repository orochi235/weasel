## Retained patterns can stay blank after the 2D context recovers
- where: packages/renderer/src/patterns/resolveSpec.ts:141 (build)
- scenario: Build a hatch while the OffscreenCanvas constructor exists but getContext returns null, and render it into a retained group. Resolve 256 other distinct specs with size 0, for example an imported palette of disabled tiles with different colors. The hatch's retry entry is evicted and only permanent failures remain. When the context recovers, none of those entries can register a texture and invalidate the retained group, so the same command keeps reusing the blank surface.
- evidence: read
- severity: medium
- fix: packages/renderer/src/retain/retainStamp.ts
- size: design
- cause: retry eligibility is tied to a bounded global cache instead of live retained dependencies
- confidence: sure

## A document translation moves the stops of a bounds-relative gradient
- where: packages/renderer/src/placedPaintThrough.ts:18 (placedPaintThrough)
- scenario: A caller baking a translated path passes its ordinary bounds-relative linear gradient (from 0,0 to 1,0) to this public helper with a translation of 100 on x. The returned gradient still uses bounds units but now runs from 100 to 101 box widths, so the shape loses its gradient. The helper should leave this paint alone or require the caller to resolve it into coordinate units first, as turnedPaintOnBox already does for outline creation.
- evidence: read
- severity: low
- fix: packages/svg/src/geometry/paintThroughMatrix.ts, packages/path-tools/src/outlines/partPaint.ts
- size: design
- cause: the input type admits coordinate spaces the matrix cannot map directly
- confidence: sure

## Async tile callbacks silently register an incomplete tile
- where: packages/renderer/src/patterns/rasterizeTile.ts:26 (tryRasterizeTile)
- scenario: A createTilePattern caller supplies an async draw callback that awaits a bitmap decode before calling drawImage. The declared void callback type accepts it. The bitmap is transferred and registered before the first awaited draw, which then paints into the replacement backing store and never updates the texture. A synchronous tile API needs a callback contract that rejects this usage.
- evidence: read
- severity: low
- fix: packages/renderer/src/patterns/index.ts
- size: design
- cause: the void callback type accepts promises that rasterization ignores
- confidence: sure

## Files read

packages/renderer/src/patterns/rasterizeTile.ts
packages/renderer/src/patterns/resolveImage.ts
packages/renderer/src/patterns/resolveSpec.ts
packages/renderer/src/patterns/test-utils/fakeOffscreenCanvas.ts
packages/renderer/src/patterns/tileGeometry.ts
packages/renderer/src/pbt.fixture.ts
packages/renderer/src/placedPaintThrough.ts
packages/renderer/src/readPixels.ts
packages/renderer/src/rendererParts.ts
packages/renderer/src/rendererTypes.ts
<!-- done: 3 findings, files read: 10 -->
