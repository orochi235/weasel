## A deferred fallback can become the live kind with no shader
- where: packages/renderer/src/paintKinds.ts:107 (registerPaintDrawKind disposer)
- scenario: Register a kind override, then its fallback with a shader id the override does not use. Register a second kind that uses the fallback's shader id with different source. Disposing the override publishes the fallback before checking its shader ownership. The disposer throws, and subsequent lookup returns the fallback even though its program still belongs to the second kind.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: deferred program conflicts checked after publishing the fallback
- confidence: sure

## A shader source hidden by a paint override can admit a conflicting external owner
- where: packages/renderer/src/paintKinds.ts:44 (holdPrograms)
- scenario: Register a paint kind with shader A, then independently register the identical GLSL source under the same program id. A same-kind override with shader B is correctly rejected while A is live. In the reverse sequence, register the kind with A and its override with B first, then register B independently while it is live. Disposing the override exposes the original kind while the external owner still holds B, so restoring A throws and the original kind binds B.
- evidence: read
- severity: medium
- fix: packages/renderer/src/shaders/registerProgram.ts
- size: design
- cause: shader ownership checked against live source only
- confidence: likely

## WebGPU treats every inline paint using the paint prelude as reading raw fragment coordinates
- where: packages/renderer/src/paintedBounds.ts:172 (paintReadsRawPosition)
- scenario: Register a WGSL paint whose fragment returns a color sampled from its corrected position or local geometry, then put it in a retained group. Registration wraps the fragment in a full WGSL module whose entry always takes PaintVaryings, which declares builtin position. The bounds check reads the assembled module through lookup and treats the presence of the input as a raw read even if the original function never reads it. The same paint loses retained rendering and takes the raw scratch placement path on WebGPU.
- evidence: read
- severity: medium
- fix: packages/renderer/src/paintKinds.ts, packages/renderer/src/gpu/webgpu/wgsl/paintPrelude.ts
- size: design
- cause: generated fragment interface hides actual reads from the position classifier
- confidence: sure

## A rejected paint-kind registration can leave its first shader permanently registered
- where: packages/renderer/src/paintKinds.ts:50 (holdPrograms)
- scenario: Register a kind with two fresh program ids. Give the first valid shader source and the second a complete WGSL module plus a separate vertex source. The preflight skips shader assembly for both fresh ids. The registration loop publishes the first shader and then throws on assembling the second. The kind is removed, but the first shader stays registered and can block another kind from using its id.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: shader assembly can throw after the first registry write
- confidence: sure

## A loader that rejects without a reason makes warmPaintKinds report success
- where: packages/renderer/src/paintKinds.ts:286 (waitForKinds)
- scenario: A loader backed by a cancellable promise rejects via reject() before registering its kind. The wait receives undefined as the failure reason and resolves. A caller awaiting warmPaintKinds then starts its first frame with the kind still missing, and subsequent lookups keep the same rejected load.
- evidence: read
- severity: low
- fix:
- size: function
- cause: undefined serves as both a rejection reason and the success sentinel
- confidence: sure

## A paint vertex shader can move a path into view after its command was culled
- where: packages/renderer/src/paintedBounds.ts:272 (paintedBox)
- scenario: Use the registered paint API's custom GLSL vertex stage to offset a filled rectangle by 30 screen pixels. Place the source rectangle just outside the viewport so the vertex stage would move it in. Path culling looks only at the source geometry and drops the command. The same bound also crops shifted paint in an offscreen group.
- evidence: read
- severity: medium
- fix: packages/renderer/src/cullDrawCommands.ts
- size: function
- cause: path bounds ignore paint programs with custom vertex placement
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
