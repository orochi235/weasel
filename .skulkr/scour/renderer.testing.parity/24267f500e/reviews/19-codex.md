## Zero-area triangles contribute phantom coverage edges
- where: packages/renderer/src/testing/coverageEdges.ts:72 (coverageEdges)
- scenario: Pass a collinear triangle such as [0, 0, 5, 0, 10, 0] alongside the stroke triangles sent through the parity geometry comparison. The triangle is rejected as a cover, but its segments are still tested and emitted when uncovered on both sides. The zero-area primitive covers no pixels and should contribute no boundary.
- evidence: read
- severity: low
- fix:
- size: function
- cause: polygon rejection applies only to the cover list
- confidence: sure

## Fragment shader compile failure does not invalidate a fake pipeline
- where: packages/renderer/src/testing/fakeGpuDevice.ts:131 (fakeGpuDevice)
- scenario: Create a working vertex shader, turn on failModules, then create a fragment shader and use both in a render pipeline inside a validation scope. Compilation reports the fragment error but pipeline creation leaves the scope empty. A pipeline using either broken module should raise a validation error.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: pipeline validation only inspects the vertex stage
- confidence: sure

## Buffer writes vanish from fake mapped reads
- where: packages/renderer/src/testing/fakeGpuDevice.ts:117 (fakeGpuDevice)
- scenario: Write a four-byte value through queue.writeBuffer into a MAP_READ | COPY_DST buffer, then map and read the range. The fake returns four zeros because it only updates its buffer storage through mapped writes. A readback test sees the wrong bytes even without any drawing.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/fakeMapping.ts
- size: function
- cause: writeBuffer is disconnected from the fake buffer backing store
- confidence: sure

## Recorded passes can change when a texture view descriptor is reused
- where: packages/renderer/src/testing/fakeGpuDevice.ts:94 (fakeGpuDevice)
- scenario: Create a view with baseMipLevel 0, begin a pass with it, then change the descriptor to baseMipLevel 1 to create another view for the next pass. The first pass still holds the original view, but its desc now says mip 1. Each view should retain the descriptor it was created with.
- evidence: read
- severity: low
- fix:
- size: line
- cause: texture views retain the caller's descriptor by reference
- confidence: sure

## Recorder still reports a live context after a loss event
- where: packages/renderer/src/testing/glRecorder.ts:362 (createGLRecorder)
- scenario: Dispatch webglcontextlost on the recorder canvas before constructing a renderer. The recorder drops its bindings but gl.isContextLost() still returns undefined, so WebGLDevice.isContextLost() reports false and WeaselRenderer misses the initial loss. Dispatching the event after construction takes the separate renderer event-listener path.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: context-loss listeners clear bindings without tracking loss status
- confidence: sure

## Recorder retains attribute and uniform tables across context loss
- where: packages/renderer/src/testing/glRecorder.ts:283 (createGLRecorder)
- scenario: Link a program and look up an attribute and a uniform, then lose and restore the context. The old program still resolves to its pre-loss locations and both strong tables retain it. Repeating restoration while dropping old handles leaves those tables growing for the lifetime of the recorder.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/recordedProgramState.ts
- size: function
- cause: program lookup tables are omitted from context-loss cleanup
- confidence: sure

## An inactive uniform gets a usable location in the recorder
- where: packages/renderer/src/testing/glRecorder.ts:330 (createGLRecorder)
- scenario: Supply activeUniforms for a linked program and request a location for an optimized-away uniform. GlProgram.lookupUniforms only skips null, but the recorder mints a location regardless of the supplied reflection list. A uniform-upload test can consequently observe an upload that real WebGL skips.
- evidence: read
- severity: low
- fix:
- size: function
- cause: location lookup is independent of supplied active uniform metadata
- confidence: sure

## An in-flight frame can pass after its backend pair is closed
- where: packages/renderer/src/testing/parityHarness.ts:327 (renderFrame)
- scenario: Start renderEach, then call closeBackends while the luminance-independent RGBA readback is waiting for mapAsync. The copy buffer belongs to readGpu and survives renderer disposal, so the earlier call can still return a successful frame. Its completion also takes the shared error queue, which can now hold errors from the next case. The closed-pair check needs to cover completion as well as entry.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: closed status is checked only before asynchronous frame work
- confidence: sure

## Overwritten uploads inherit the layout of an unrelated later draw
- where: packages/renderer/src/testing/pendingUploads.ts:78 (consume)
- scenario: Upload floats before configuring pointers, replace the entire buffer with bufferData, then configure pointers and draw the replacement. The original upload has no surviving bytes but remains pending because its stride was undefined when overwritten. It receives the replacement draw's stride and vertexUploads can report the discarded payload as matching that stride. Repeated staging uploads before setting up the layout also retain all discarded payloads until draw or reset.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: superseded unresolved uploads remain eligible for later stride inference
- confidence: sure

## A draw consumes uploads from untouched ranges of its vertex buffer
- where: packages/renderer/src/testing/pendingUploads.ts:74 (consume)
- scenario: Stage two disjoint sets of vertices in one buffer, point at that buffer, and draw the sets separately with drawArrays first/count. The first draw receives both uploads in its recorded metadata and the second receives neither. A stagedVertices assertion can attribute vertices to the wrong draw even when each range was uploaded once and read once.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/recordedVertices.ts
- size: design
- cause: consumption tracks buffer identity and stride without the range read
- confidence: sure

## Files read

packages/renderer/src/testing/batch.ts
packages/renderer/src/testing/coverageEdges.ts
packages/renderer/src/testing/fakeGpuDevice.ts
packages/renderer/src/testing/fakeMapping.ts
packages/renderer/src/testing/glRecorder.ts
packages/renderer/src/testing/ownDrawPaint.ts
packages/renderer/src/testing/parityHarness.ts
packages/renderer/src/testing/pendingUploads.ts

<!-- done: 10 findings, files read: 8 -->
