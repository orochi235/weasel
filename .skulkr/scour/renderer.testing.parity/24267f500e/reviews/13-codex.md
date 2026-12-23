## The fake device cannot supply the adapter information the parity harness reads
- where: packages/renderer/src/testing/fakeGpuDevice.ts:99 (fakeGpuDevice)
- scenario: Use the fake-backed navigator and recorded GL context already used by parityHarness.test.ts to exercise rasterizers or requireGpu. The harness gets a device successfully, then throws reading vendor from undefined adapterInfo, before it can decide whether to skip.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing device metadata
- confidence: sure

## Fake buffer readback ignores mapped subranges
- where: packages/renderer/src/testing/fakeGpuDevice.ts:69 (fakeGpuDevice)
- scenario: Use the fake for a padded staging buffer and read its first pixel with getMappedRange(0, 4), as mipmaps.browser.test.ts does. The fake returns the entire padded allocation, so copying that range produces extra bytes and a test can pass despite incorrect range handling.
- evidence: read
- severity: low
- fix:
- size: function
- cause: mapping and range arguments discarded
- confidence: sure

## The GL recorder keeps old textures valid after a simulated context restore
- where: packages/renderer/src/testing/glRecorder.ts:256 (createGLRecorder)
- scenario: After a frame allocates the transparent fallback texture, dispatch context loss and restoration on the recorder canvas as WeaselRenderer.test.ts does. The next WebGLDevice.beginFrame sees isTexture return true for the old handle and keeps it. A restored real context invalidates that handle and the device recreates the fallback when needed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: texture liveness survives context loss
- confidence: sure

## The GL recorder reports no current program after useProgram
- where: packages/renderer/src/testing/glRecorder.ts:335 (createGLRecorder)
- scenario: Port the CURRENT_PROGRAM check in shaderUniforms.browser.test.ts to the recorder. After useProgram switches from one linked program to another, getParameter(CURRENT_PROGRAM) is undefined for both. A check that the renderer switched programs fails even if it made the correct calls.
- evidence: read
- severity: low
- fix:
- size: function
- cause: program binding state omitted
- confidence: sure

## A failed readback leaves validation errors for the next parity test
- where: packages/renderer/src/testing/parityHarness.ts:114 (scoped)
- scenario: A frame issues an invalid texture copy and mapAsync rejects. scoped queues the validation message and throws the mapping error, so the failed test never calls report. The parity suite's afterEach calls closeBackends, which leaves the queue intact. The next frame can match pixel for pixel and still fail report with the previous frame's error.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: all operations share a queue drained only by reports
- confidence: sure

## The parity device leaves its error listener attached after losing the device
- where: packages/renderer/src/testing/parityHarness.ts:81 (openDevice)
- scenario: Keep the first device returned by parityDevice, trigger device loss, and request a second one as parityHarness.test.ts does. The old device still holds the harness listener and can supply errors to takeErrors on the new device. This can be exercised with the retained fake device's dispatchEvent after loss.
- evidence: read
- severity: low
- fix:
- size: function
- cause: loss clears the cache without removing the listener
- confidence: sure

## A throwing WebGL disposer strands its WebGPU peer
- where: packages/renderer/src/testing/parityHarness.ts:147 (disposeBackend)
- scenario: Draw with a paint whose release callback throws, as WeaselRenderer.paintResources.test.ts demonstrates. closeBackends removes the pair from its set, then WebGL disposal throws before the GPU renderer or GL context is released. A second close cannot recover the pair and the first close also skips any later pairs.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cleanup stops at the first exception
- confidence: sure

## Files read

packages/renderer/src/testing/batch.ts
packages/renderer/src/testing/fakeGpuDevice.ts
packages/renderer/src/testing/glRecorder.ts
packages/renderer/src/testing/ownDrawPaint.ts
packages/renderer/src/testing/parityHarness.ts

<!-- done: 7 findings, files read: 5 -->
