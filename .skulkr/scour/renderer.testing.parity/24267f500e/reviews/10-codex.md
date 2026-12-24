## The fake device retains every canvas context it has opened
- where: packages/renderer/src/testing/fakeGpuDevice.ts:155 (fakeContexts)
- scenario: Reuse one fake device while mounting and disposing renderers on newly created canvases, as the WebGPU device tests do with contextOf. Unconfiguring drops the texture but leaves its drop callback in presents. The callbacks accumulate and every later submission walks them, even after callers release those contexts.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: permanent presentation callback registration
- confidence: sure

## An unconfigured fake canvas still produces a current texture
- where: packages/renderer/src/testing/fakeGpuDevice.ts:167 (fakeContexts)
- scenario: Dispose a renderer and ask its fake canvas context for a texture to verify teardown. The fake allocates one even after unconfigure, whereas a real context throws InvalidStateError. The fake's own per-frame texture test also successfully acquires a texture before configuring.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/fakeGpuDevice.test.ts
- size: line
- cause: texture acquisition ignores configuration state
- confidence: sure

## The fake canvas ignores its configured format and texture usage
- where: packages/renderer/src/testing/fakeGpuDevice.ts:123 (fakeGpuDevice)
- scenario: Configure a context with the renderer's configureCanvas, which requests render attachment and copy usage, and inspect its current texture record. The recorded descriptor says usage 0 regardless of configuration. Tests using the fake cannot distinguish a correct copy-capable setup from one missing the copy flags.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: configure discards the texture descriptor inputs
- confidence: sure

## The GL recorder returns a boolean for the active-uniform count
- where: packages/renderer/src/testing/glRecorder.ts:260 (createGLRecorder)
- scenario: A recorder-based test asks how many uniforms a newly linked shader with no uniforms has. ACTIVE_UNIFORMS returns true instead of the numeric count 0. GlProgram has to bypass introspection when it sees the nonnumeric result, and a test comparing the count to 0 fails.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: every program parameter shares the success-status response
- confidence: sure

## A destroyed fake buffer can still be mapped
- where: packages/renderer/src/testing/fakeGpuDevice.ts:67 (fakeGpuDevice)
- scenario: Save a staging buffer, destroy it as the parity readback does in its finally block, then attempt to map it again while the device is healthy. The fake resolves mapAsync and exposes the same backing bytes. A real buffer rejects the map after destruction.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: mapAsync ignores buffer destruction
- confidence: sure

## A parity comparison can pass and consume a GPU validation error
- where: packages/renderer/src/testing/parityHarness.ts:298 (report)
- scenario: A frame triggers validation on an extra GPU operation while drawing the expected pixels. report drains the queued error into a diagnostic string, and parity.browser.test.ts only asserts that the pixel mismatch count is zero. The test passes and the error is gone from takeErrors.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/parity.browser.test.ts
- size: function
- cause: comparison assertions only gate on pixel mismatches
- confidence: sure

## A nested validation scope on the same device hangs
- where: packages/renderer/src/testing/parityHarness.ts:117 (scoped)
- scenario: Wrap a renderEach call in scoped to label a larger operation. renderEach queues its own scope behind the outer scope, which awaits renderEach. Neither scope settles and later renderer calls on that device wait behind both.
- evidence: read
- severity: medium
- fix: 
- size: design
- cause: reentrant work queues behind its own completion
- confidence: sure

## Closing backends misses an opening that is still in flight
- where: packages/renderer/src/testing/parityHarness.ts:183 (closeBackends)
- scenario: Start opening a backend pair while another parity scope holds the shared device, then call closeBackends during timeout cleanup. The pending pair has not reached opened.push. When the queue advances it can build and retain two renderers and contexts after cleanup has already run.
- evidence: read
- severity: medium
- fix: 
- size: design
- cause: teardown tracks only completed opens
- confidence: sure

## Parity readback acquires an invalid WebGPU texture on a zero-area canvas
- where: packages/renderer/src/testing/parityHarness.ts:213 (readGpu)
- scenario: When both backends report matching zero-area drawing buffers, the size check admits the frame. The WebGPU canvas target explicitly skips its presentation copy for this size, but the harness still gets a current texture, allocates a zero-byte readback buffer, and encodes a texture copy. It should return empty readbacks or reject zero area explicitly before issuing those operations.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: readback omits the zero-area guard used by presentation
- confidence: likely

## Files read

packages/renderer/src/testing/batch.ts
packages/renderer/src/testing/fakeGpuDevice.ts
packages/renderer/src/testing/glRecorder.ts
packages/renderer/src/testing/ownDrawPaint.ts
packages/renderer/src/testing/parityHarness.ts

<!-- done: 9 findings, files read: 5 -->
