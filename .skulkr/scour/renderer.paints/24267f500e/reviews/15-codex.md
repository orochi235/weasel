## A transparent neighboring mesh patch erases the shared edge texels
- where: packages/renderer/src/meshPaint/patchRaster.ts:47 (SplitTexels.paint)
- scenario: Two adjacent rectangular patches share an edge aligned to texel centers. Paint the opaque rectangle first and the fully transparent rectangle second. The second patch covers the opposite sides and switches the published side to one containing zero alpha, even though source-over with transparent paint should preserve the first rectangle's edge contribution.
- evidence: read
- severity: medium
- size: function
- cause: published side follows the last patch even when it contributes no color
- confidence: sure

## Disposing a paint override can leave the restored kind bound to the override shader
- where: packages/renderer/src/paintKinds.ts:101 (registerPaintDrawKind disposer)
- scenario: Register a paint kind with program P using GLSL A, override the same kind with P using GLSL B, then use registerProgram to share P with identical GLSL B in a shader command. The matching registration takes a second hold on B. Disposing the paint override restores the original kind first, then throws a shader conflict while trying to restore A. The live kind now binds P with A's expectations while P still resolves to B.
- evidence: read
- severity: medium
- size: design
- cause: only the active source is checked when an external owner shares a program, and restoration mutates the kind before checking the program
- confidence: sure

## Warming a kind can hang after another registration makes it ready
- where: packages/renderer/src/paintKinds.ts:257 (waitForKind)
- scenario: Warm a kind whose lazy import is still pending, then register its draw half directly for immediate use. Rendering now finds the kind, but the warm promise still waits for the lazy import or a loader-stack change. A stalled import can leave startup awaiting the promise even though the kind is registered and ready.
- evidence: read
- severity: low
- size: function
- cause: wait subscribes to loader identity and ignores draw-kind readiness changes
- confidence: sure

## A GLSL macro can conceal an uncorrected fragment-position read
- where: packages/renderer/src/paintedBounds.ts:101 (readsRawPosition)
- scenario: A fragment defines `#define X gl_FragCoord.x - u_fragOrigin.x` and uses `2.0 * X` for its stripe phase. The scanner approves the subtraction in the macro definition. GLSL expands the use to twice the local coordinate minus the origin once, so the stripe phase changes when the draw moves into an offset effects buffer that the scanner approved.
- evidence: read
- severity: low
- size: function
- cause: position operands are checked before macro expansion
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
