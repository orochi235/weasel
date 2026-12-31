## Retained tiling changes the window uniforms seen by a group's effects
- where: packages/renderer/src/draw/retained.ts:171 (drawInto)
- scenario: Apply a reach-0 effect to a 1,600-device-pixel-wide filled rectangle, with ample room around it. Have the effect multiply the source color by a value derived from u_windowOrigin.x, a uniform the renderer exposes and tests in windowOrigin.browser.test.ts. The direct draw runs the effect over one window. Adding retain makes the synthesized effect group run against each 1,024-pixel tile's window. effectsWindow clamps its input to that tile before rounding the buffer size, so u_windowOrigin and u_resolution change and the second tile can have a different color. Retaining the group should preserve the effect's window and output.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/groupEffects.ts
- size: design
- cause: retained tile window used as the effect's parent window
- confidence: sure

## Retained images lose their measured draw size on cache hits
- where: packages/renderer/src/draw/retained.ts:102 (drawRetainedGroup)
- scenario: Build up a large SVG raster floor by alternating large and small views, then keep rendering the small view from a retained group. drawImage supplies its finite draw size when the group is rasterized. On every retained hit the bitmap is recorded as an unsized draw, which GLImageCache represents as Infinity. vectorRaster.floorIdle treats that as demand for the large raster, so the small view can prevent the raster floor from expiring and keep the large raster resident. Direct rendering of the same small image records the finite size.
- evidence: read
- severity: low
- fix: packages/renderer/src/retain/RetainedSources.ts, packages/renderer/src/draw/uploadTexture.ts
- size: design
- cause: retained source records omit the measured size
- confidence: sure

## Image patterns with measured small tiles still count as unsized SVG draws
- where: packages/renderer/src/draw/patternBatch.ts:113 (stagePattern)
- scenario: Draw the same SVG as a repeated image pattern at alternating sizes until it acquires a large raster floor. Then draw only small tiles in two renderers that alternate frames. noteTileDrawnAt computes each small tile's size for raster lookup, but uploadRegistered marks the bitmap as drawn without that size via GLTextureCache's callback. Each request sees the other renderer's latest Infinity draw record. vectorRaster.floorIdle treats both views as needing the large raster, so it can keep that raster resident. The direct pattern binder has the same upload behavior.
- evidence: read
- severity: low
- fix: packages/renderer/src/draw/paintBind.ts, packages/renderer/src/draw/uploadTexture.ts, packages/renderer/src/cache/GLTextureCache.ts, packages/renderer/src/contextResources.ts
- size: design
- cause: pattern sizing and texture draw recording use different data
- confidence: sure

## Files read

packages/renderer/src/draw/image.ts
packages/renderer/src/draw/mesh.ts
packages/renderer/src/draw/modelScale.ts
packages/renderer/src/draw/paintBind.ts
packages/renderer/src/draw/pathPaint.ts
packages/renderer/src/draw/patternBatch.ts
packages/renderer/src/draw/quad.ts
packages/renderer/src/draw/retained.ts
packages/renderer/src/draw/scratchPass.ts
packages/renderer/src/draw/stencil.ts

<!-- done: 3 findings, files read: 10 -->
