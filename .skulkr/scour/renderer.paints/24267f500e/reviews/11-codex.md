## Disposing a paint override can throw and leave the restored kind drawing with the override's shader
- where: packages/renderer/src/paintKinds.ts:102 (registerPaintDrawKind)
- scenario: Register a kind with program P and source A, override that kind with P and source B, then register P with source B through registerProgram. The last registration can share the live source. Disposing the kind override exposes the original kind and drops the override's hold, but the external B hold remains. Reacquiring A throws after the kind has already changed, leaving its bind pointed at B.
- evidence: read
- severity: medium
- fix: packages/renderer/src/shaders/registerProgram.ts
- size: design
- cause: conflict checks do not reserve displaced sources against outside holders
- confidence: likely

## Warming a paint can stay pending after it becomes available
- where: packages/renderer/src/paintKinds.ts:265 (waitForKind)
- scenario: Warm a kind whose loader awaits a deferred plugin import, then install its draw half directly with registerPaintDrawKind. The kind is ready and can draw, but warmPaintKinds stays pending until the import settles because the waiter only observes loader changes. If the import never settles the waiter and subscription remain.
- evidence: read
- severity: medium
- fix: packages/renderer/src/paintKinds.ts
- size: function
- cause: waiter subscribes to the loader registry alone
- confidence: sure

## A paint using an independently registered shader bypasses fragment-origin detection
- where: packages/renderer/src/paintedBounds.ts:159 (paintReadsRawPosition)
- scenario: Register a GLSL program that bands by gl_FragCoord.x and return its id from a custom paint's bind without repeating the program in the kind's optional programs field. The kind can draw with that registered program, but raw-position detection returns false. In atlas text the scratch pass then puts the glyph rectangle at x=0, so the bands sample different device coordinates than the same paint on a path.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/scratchPass.ts, packages/renderer/src/paintKindTypes.ts
- size: design
- cause: source scan only sees inline program declarations
- confidence: sure

## The mesh patch type accepts point lists that its public evaluator cannot read
- where: packages/renderer/src/meshPaint/surface.ts:31 (MeshPatch)
- scenario: A caller assembling a patch from a dynamic array can omit the two closing edge controls and pass the resulting ten-point MeshPatch to evalPatch or patchBounds. Both calls typecheck, but their Coons evaluation reads the missing controls and throws. The declared patch shape should enforce the documented twelve- or sixteen-point contract, or the evaluators should check it before use.
- evidence: read
- severity: low
- fix: packages/renderer/src/meshPaint/surface.ts
- size: design
- cause: unbounded point array in a fixed-layout type
- confidence: sure

## A narrow mesh patch disappears even when it spans several output pixels
- where: packages/renderer/src/meshPaint/patchRaster.ts:141 (fillTriangle)
- scenario: Bake a mesh with an underlying 2047-unit-wide rectangle and a contrasting straight patch from x=100.25 to x=100.75 across it. The 2048-texel bake samples at integer paint-space x coordinates, so the narrow patch never claims a texel. At 8× zoom its four-device-pixel stripe is entirely absent, since the bake is capped at 2048 texels.
- evidence: read
- severity: medium
- fix: packages/renderer/src/meshPaint/bake.ts
- size: design
- cause: center-only sampling of a resolution-capped mesh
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

<!-- done: 5 findings, files read: 14 -->
