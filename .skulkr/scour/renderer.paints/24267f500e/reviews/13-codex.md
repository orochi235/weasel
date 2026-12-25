## A manually registered paint kind cannot unblock an in-flight warmup
- where: packages/renderer/src/paintKinds.ts:259 (waitForKind)
- scenario: Start warming a custom paint whose lazy loader is waiting on a deferred import, then register that same draw kind explicitly. Lookups can draw the kind immediately, but warmPaintKinds stays pending until the old import settles, potentially forever. It should complete when the requested kind is available.
- evidence: read
- severity: medium
- size: function
- cause: waits for loader changes and completion without observing draw-kind registration
- confidence: sure

## A paint bound to an independently registered shader loses fragment coordinates in scratch draws
- where: packages/renderer/src/paintedBounds.ts:157 (paintReadsRawPosition)
- scenario: Register a GLSL program through registerProgram whose fragment stripes depend on gl_FragCoord.x. Register a paint whose bind returns that program ID and omits the optional programs map. An atlas glyph at x=101 renders its paint into an origin-zero scratch region and the stripe phase restarts there, while the same paint on a path uses drawing-buffer coordinates. The retained group check also misses that dependency.
- evidence: read
- severity: medium
- fix: packages/renderer/src/paintKindTypes.ts, packages/renderer/src/draw/scratchPass.ts
- size: design
- cause: classification inspects declared sources while bind may select other registered programs
- confidence: sure

## An abutting mesh patch bleeds its color into its neighbor at an exact texel-center seam
- where: packages/renderer/src/meshPaint/patchRaster.ts:48 (SplitTexels.paint)
- scenario: Bake two flat patches side by side, opaque red on the left and opaque blue on the right, with their shared edge at one quarter of the width on a 257-side bake. The seam lies on a texel center. On the last patch's write the entire seam texel becomes blue, despite the two sides being stored separately. Bilinear sampling then blends blue into the red side across one whole texel interval. Reversing patch order puts the bleed on the blue side even though the interiors are disjoint.
- evidence: read
- severity: low
- fix: packages/renderer/src/meshPaint/meshShader.ts, packages/renderer/src/meshPaint/bake.ts
- size: design
- cause: one side represents a split texel for all sample positions
- confidence: sure

## Disposing a paint override can restore its predecessor with the override's shader
- where: packages/renderer/src/paintKinds.ts:103 (registerPaintDrawKind disposer)
- scenario: Register a kind with program P and source A, override the same kind with P and source B, then independently register P with the same source B through registerProgram. That identical registration succeeds and keeps B alive. Disposing the override first uncovers the original kind and then throws when trying to restore A. The original bind is now active against B, which can draw a different color or expect a different uniform layout.
- evidence: read
- severity: medium
- fix: packages/renderer/src/shaders/registerProgram.ts, packages/registry/src/extensionRegistry.ts
- size: design
- cause: independent holders can pin an override's source before the predecessor is restored
- confidence: sure

## Files read

packages/renderer/src/meshPaint/meshShader.ts
packages/renderer/src/meshPaint/patchRaster.ts
packages/renderer/src/meshPaint/surface.ts
packages/renderer/src/paintKindTypes.ts
packages/renderer/src/paintKinds.ts
packages/renderer/src/paintResources.ts
packages/renderer/src/paintScratch.ts
packages/renderer/src/paintToLocalUnits.ts
packages/renderer/src/paintedBounds.ts
packages/renderer/src/patterns-builtin.ts
packages/renderer/src/patterns/commandPaint.ts
packages/renderer/src/patterns/imagePatternId.ts
packages/renderer/src/patterns/index.ts
packages/renderer/src/patterns/patterns-builtin.ts

<!-- done: 4 findings, files read: 14 -->
