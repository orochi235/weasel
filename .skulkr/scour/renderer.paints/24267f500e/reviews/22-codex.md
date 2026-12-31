## Invalid WGSL can leave a shader registered after its paint kind registration fails
- where: packages/renderer/src/paintKinds.ts:48 (holdPrograms)
- scenario: Register a draw kind with two fresh program ids, a valid shader first and a WGSL whole module with a separate vertex source second. The preflight skips assembly for both fresh ids. The second assembly throws after the first id was registered, and rollback only drops the kind. The first shader remains visible and can block another registration under that id.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: shader assembly interleaved with registry writes
- confidence: sure

## A conflicting fallback can throw on disposal and become the live kind without its shader
- where: packages/renderer/src/paintKinds.ts:93 (registerPaintDrawKind)
- scenario: Register kind A, register a fallback for A declaring shader P, then register another kind B with a different shader P. The fallback skips validation while covered, and B can acquire P. Disposing the first A exposes the fallback before checking P, so disposal throws and leaves the live A drawing with B's source under the same id.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: deferred conflict checks after publishing fallback
- confidence: sure

## A loader rejection without a reason resolves warmPaintKinds
- where: packages/renderer/src/paintKinds.ts:286 (waitForKinds)
- scenario: Register a loader returning Promise.reject() and await warmPaintKinds for its id. The loader logs failure and the warmup fulfills because its rejection reason is undefined. The next render still has no draw kind.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: undefined used as success sentinel
- confidence: sure

## Registered WGSL paints are treated as reading raw fragment position even when they never read it
- where: packages/renderer/src/paintedBounds.ts:173 (paintReadsRawPosition)
- scenario: Register a paint with a WGSL fragment function that only reads in.world, such as the mesh-gradient kind, then draw it inside a retained group. Lookup returns the assembled module. Its generated fragment entry takes PaintVaryings, which always declares a position builtin. The raw-position check uses that declaration as evidence of a read, so the group bypasses retention. WebGPU text using the same paint also takes the scratch path that allocates up to the text's position in the target instead of only its glyph region.
- evidence: read
- severity: medium
- fix: packages/renderer/src/paintKinds.ts
- size: design
- cause: assembled wrapper loses authored fragment classification
- confidence: sure

## Path culling ignores vertex shaders that move a registered paint's geometry
- where: packages/renderer/src/paintedBounds.ts:272 (paintedBox)
- scenario: Register a paint whose own vertex stage adds 200 CSS pixels to the model-space X coordinate before projection. Draw a rectangle just to the left of the viewport, so its shader places it fully inside. Culling drops the command by its unshifted path box before the shader runs, and retained group bounds likewise exclude the shifted coverage.
- evidence: read
- severity: medium
- fix: packages/renderer/src/cullDrawCommands.ts
- size: design
- cause: path bounds assume a fixed vertex transform
- confidence: sure

## Completed warmups accumulate callbacks on a loader that never settles
- where: packages/renderer/src/paintKinds.ts:299 (waitForKinds)
- scenario: Start a loader whose import remains pending. Repeatedly warm its id while opening a scene, register the kind directly to complete the warmup, then dispose the direct registration when closing the scene. Each warmup attaches new handlers to the same pending promise. Completion removes the registry listeners but each promise handler still holds its wait state and watched ids, so repeated opens grow memory until the original import settles.
- evidence: read
- severity: low
- fix: 
- size: design
- cause: uncancellable per-wait promise reactions
- confidence: sure

## Files read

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

<!-- done: 6 findings, files read: 11 -->
