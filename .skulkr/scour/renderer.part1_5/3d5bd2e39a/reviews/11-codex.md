## Replaying a screen-sized marker can snap its line-painted outline a second time
- where: packages/renderer/src/markerCommands.ts:146 (placedDraw)
- scenario: Resolve a 20 px open marker with a line-painted outline one twentieth of its size under a group scaled by 3 horizontally and 2 vertically, using the default quantization. Render the stroke directly and the outline is a numeric width in the marker's frame. Replay the commands from `placedMarkerCommands` under the same group and the outline is a new `{ px: 1 }` stroke. The renderer snaps that 1 px width on its own, coarser scale grid, so it no longer matches the directly rendered outline.
- evidence: read
- severity: low
- fix:
- size: function
- cause: a resolved outline is emitted as an unresolved screen width
- confidence: sure

## A one-device-pixel mesh band can disappear completely
- where: packages/renderer/src/meshPaint/bake.ts:113 (bakeMesh)
- scenario: Use `meshFromStops` with hard stops making a red band from 15.5/32 to 16.5/32 on an otherwise white mesh, then draw it 32 device pixels wide starting at device x = 0.5. The 32-texel bake places the neighboring sample centers at 15/31 and 16/31, both outside the red band. The rasterizer claims no texel for that patch, so even the device pixel centered at x = 16.5, wholly inside the band, is white.
- evidence: read
- severity: medium
- fix: packages/renderer/src/meshPaint/patchRaster.ts
- size: design
- cause: center-only rasterization can miss an entire patch at the chosen bake resolution
- confidence: sure

## Files read

packages/renderer/src/index.ts
packages/renderer/src/internal.ts
packages/renderer/src/markerCommands.ts
packages/renderer/src/markerStrokes.bench.ts
packages/renderer/src/math/patternSpace.ts
packages/renderer/src/mesh.ts
packages/renderer/src/meshPaint/bake.ts

<!-- done: 2 findings, files read: 7 -->
