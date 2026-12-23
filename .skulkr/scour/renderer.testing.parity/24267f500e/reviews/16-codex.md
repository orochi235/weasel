## Fake GPU drops the descriptor for every render pass
- where: packages/renderer/src/testing/fakeGpuDevice.ts:123 (fakeGpuDevice)
- scenario: A renderer test encodes two passes against different color attachments, or changes an attachment from load to clear. The fake produces the same pass log if the commands inside the passes are identical, because it discards both beginRenderPass descriptors. A test cannot verify which attachment a pass targeted or whether the pass was configured to clear it.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/fakeGpuDevice.test.ts
- size: function
- cause: pass factory ignores the encoder call arguments
- confidence: sure

## Recorder loses the current program even after useProgram succeeds
- where: packages/renderer/src/testing/glRecorder.ts:335 (createGLRecorder)
- scenario: A test takes the program-switch assertion from packages/renderer/src/shaderUniforms.browser.test.ts and runs it against the recorder. getParameter(gl.CURRENT_PROGRAM) returns undefined both before and after switching programs, so the test reports that the switch failed even though the recorder logged the useProgram calls. Before a program is bound the query should return null.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/glRecorder.test.ts
- size: function
- cause: parameter queries only track framebuffer bindings
- confidence: sure

## A failed parity case can contaminate the next case's report
- where: packages/renderer/src/testing/parityHarness.ts:191 (closeBackends)
- scenario: In parity.browser.test.ts a bad GPU frame records a validation error and its readback also rejects. scoped stores the error and propagates the readback rejection, so the case never calls report to drain the error. The suite's afterEach closes the backends, but the shared error array survives. The next case can render matching pixels and fail when report attributes the previous case's error to it.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/parityHarness.test.ts
- size: function
- cause: errors survive teardown when rendering rejects before reporting
- confidence: sure

## Fake readback buffers allow reads before mapping and after unmapping
- where: packages/renderer/src/testing/fakeGpuDevice.ts:69 (fakeGpuDevice)
- scenario: A test using the fake to exercise the map/read/unmap sequence in wgpuTargets.ts can pass if a refactor drops the await on mapAsync or moves unmap above getMappedRange. getMappedRange returns the backing bytes in every state, whereas real WebGPU rejects access outside an active mapping. Even failMaps cannot detect a premature read through getMappedRange.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/fakeGpuDevice.test.ts
- size: function
- cause: buffer has bytes but no mapping state
- confidence: sure

## Files read

packages/renderer/src/testing/batch.ts
packages/renderer/src/testing/fakeGpuDevice.ts
packages/renderer/src/testing/glRecorder.ts
packages/renderer/src/testing/ownDrawPaint.ts
packages/renderer/src/testing/parityHarness.ts

<!-- done: 4 findings, files read: 5 -->
