## A fully transparent patch can erase an opaque boundary texel
- where: packages/renderer/src/meshPaint/patchRaster.ts:51 (SplitTexels.paint)
- scenario: Bake an opaque rectangle spanning x=0..1 and another spanning x=1.5..2 at size 33, then append a fully transparent rectangle spanning x=1..2 at the same height. The bake box stays the same. At x=1, texel column 16 initially shows the left rectangle's opaque side. The clear patch leaves every side's RGBA unchanged, but changes the displayed side to the empty right side, so the last opaque column disappears and filtering pulls the edge inward. Source-over with zero alpha should leave the existing color bake intact.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: zero-alpha layer changes the displayed side
- confidence: sure

## Drawing again with released paint resources creates a cache that teardown cannot clear
- where: packages/renderer/src/meshPaint/meshPaint.ts:233 (cacheFor)
- scenario: Repeat the bind-after-release sequence in packages/core/src/core/paint/meshKind.test.ts with the same PaintResources and retain that context. Its onRelease runs immediately because release already happened, clearing the empty cache before cacheFor inserts it into CACHES. ensureBake then adds textures, and releasing the same resources again never frees them. A released lifetime should never acquire a persistent cache.
- evidence: read
- severity: medium
- fix: packages/core/src/core/paint/meshKind.test.ts
- size: design
- cause: cache installed after synchronous release callback
- confidence: sure

## Collapsed mesh patches introduce colors during conversion to a stop gradient
- where: packages/renderer/src/meshPaint/meshPaint.ts:181 (meshStops)
- scenario: Use an opaque blue patch beside an opaque red one and drag the red patch flat, with all of its points on the same horizontal line. meshBounds and bakeMesh exclude that patch through hasArea, but meshStops still reads its two top-corner colors because isValidPatch checks structure only. Switching the paint to a linear gradient with withPaintKind gives the collapsed patch's red a visible span again.
- evidence: read
- severity: medium
- fix: packages/renderer/src/meshPaint/bake.ts
- size: function
- cause: stop extraction and baking use different eligibility checks
- confidence: sure

## A fully covered patch colors the gradient extracted from a mesh
- where: packages/renderer/src/meshPaint/meshPaint.ts:197 (meshStops)
- scenario: Stack an opaque flat blue square patch over an opaque flat red square patch with identical geometry, as supported by the mesh's ordered patch compositing. The visible top edge is blue throughout. meshStops emits red then blue at both offsets 0 and 1, so withPaintKind produces a gradient blending from blue toward red across the box. The extracted ramp should follow the visible blue edge.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: extraction ignores patch overlap and paint order
- confidence: sure

## The mesh type guard promises a patch list even when it is missing
- where: packages/renderer/src/meshPaint/meshPaint.ts:51 (isMeshGradientPaint)
- scenario: Pass the imported mesh shape without a patch list that packages/paint-kinds/src/meshKind.test.ts already exercises. In the guard's true branch, a consumer can read `fill.patches.length` without an optional check and TypeScript accepts it. The guard returns true on the kind alone, so the read throws even though this document shape is supported elsewhere as an empty mesh.
- evidence: read
- severity: low
- fix: packages/ui-canvas/src/components/SceneGradientHandles/SceneGradientHandles.tsx
- size: design
- cause: discriminator check narrows an unchecked required field
- confidence: sure

## Files read

packages/renderer/src/meshPaint/bakeCache.ts
packages/renderer/src/meshPaint/handles.ts
packages/renderer/src/meshPaint/index.ts
packages/renderer/src/meshPaint/meshPaint.ts
packages/renderer/src/meshPaint/meshShader.ts
packages/renderer/src/meshPaint/patchRaster.ts
packages/renderer/src/meshPaint/surface.ts

<!-- done: 5 findings, files read: 7 -->
