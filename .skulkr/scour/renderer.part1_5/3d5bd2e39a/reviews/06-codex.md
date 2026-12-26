## PDF paints a marker's own fill over its line-painted outline
- where: packages/renderer/src/markerCommands.ts:125 (placedMarkerCommands)
- scenario: Export an arrow with its own opaque solid fill, a default line-painted outline, and a gradient shaft to PDF. The gradient forces the outline-based PDF path. The extracted shaft includes the marker outline, then the own-paint commands draw the head fill over its inner half. The renderer draws the fill first and the full outline on top.
- evidence: read
- severity: medium
- fix: packages/pdf/src/strokeOps.ts
- size: design
- cause: splitting marker draws by paint frame changes their paint order
- confidence: sure

## A mesh bake can erase a gradient band that covers a visible pixel
- where: packages/renderer/src/meshPaint/bake.ts:113 (bakeMesh)
- scenario: Convert a horizontal white ramp with a solid red hard-stop band from 49% to 51% using meshFromStops, and draw it on a 31-device-pixel-wide rectangle at an integer position. The middle screen pixel samples 50% and should show red. The 32-texel bake instead tests the adjacent interior columns at 15/31 and 16/31. Both sit outside the red patch, so the entire red band disappears and the shader samples white.
- evidence: read
- severity: medium
- fix: packages/renderer/src/meshPaint/patchRaster.ts, packages/renderer/src/meshPaint/meshShader.ts
- size: design
- cause: center-only raster coverage on a grid offset from the screen's samples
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
