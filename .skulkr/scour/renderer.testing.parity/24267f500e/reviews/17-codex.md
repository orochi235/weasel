## The fake reports a texture as a GL texture before its first bind
- where: packages/renderer/src/testing/glRecorder.ts:288 (createGLRecorder)
- scenario: Create a texture to prepare an upload, then query isTexture before binding it. The recorder returns true immediately, whereas WebGL returns false until the name has been bound. A validity assertion can pass even if the first bind was skipped.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/glRecorder.ts
- size: function
- cause: allocation and first binding share one liveness state
- confidence: sure

## The fake buffer maps successfully twice and exposes its bytes after unmap
- where: packages/renderer/src/testing/fakeGpuDevice.ts:69 (fakeGpuDevice)
- scenario: Extend the parity readback lifecycle test to check a staging buffer after unmap, or retry mapAsync while the initial read is pending. Both operations succeed in the fake. WebGPU rejects a second map while pending or mapped and throws when accessing an unmapped range.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/fakeGpuDevice.ts
- size: function
- cause: missing mapping state
- confidence: sure

## Raw frame readback can pass a transparency test after a GPU validation failure
- where: packages/renderer/src/testing/parityHarness.ts:273 (renderEach)
- scenario: Run the run-breaking-paint transparency test in parity.browser.test.ts with a WebGPU pipeline regression that emits a validation error and leaves its draw absent. A zero readback satisfies the test's all-zero assertion. scoped stores the error in the module queue, and renderEach returns the bytes without checking it. This test never calls report.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/parityHarness.ts, packages/renderer/src/gpu/webgpu/parity.browser.test.ts
- size: function
- cause: raw readback bypasses validation verdict
- confidence: sure

## Validation errors can be attributed to the next parity case
- where: packages/renderer/src/testing/parityHarness.ts:191 (closeBackends)
- scenario: A frame incurs a GPU validation error and its staging-buffer map rejects. scoped queues the validation message and rethrows the map failure, so the case never reaches report. The browser parity suite calls closeBackends in afterEach, which leaves that message queued. A later case can render matching pixels and still fail when report consumes the earlier case's error.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/parityHarness.ts
- size: function
- cause: validation queue survives a failed case and teardown
- confidence: sure

## The parity gate admits different hardware rasterizers
- where: packages/renderer/src/testing/parityHarness.ts:108 (requireGpu)
- scenario: On a dual-GPU machine where the WebGL context and the default WebGPU adapter land on different hardware, both names can lack SwiftShader. The parity cases then apply the same-GPU pixel expectations to different rasterizers, despite the harness requiring one GPU.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/parityHarness.ts
- size: design
- cause: hardware presence check stands in for adapter matching
- confidence: likely

## Reading a closed backend pair reconfigures its released canvas
- where: packages/renderer/src/testing/parityHarness.ts:278 (renderFrame)
- scenario: Keep the Backends object returned by openBackends, call closeBackends, then pass that object to renderEach. The disposed renderers ignore render, but the harness configures the WebGPU canvas again before checking the drawing-buffer sizes. It can then reject on the lost WebGL context's dimensions while leaving the WebGPU canvas configured, and a later closeBackends cannot reach the removed pair.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/parityHarness.ts
- size: function
- cause: frame entry point accepts disposed backends
- confidence: sure

## Files read

packages/renderer/src/testing/batch.ts
packages/renderer/src/testing/fakeGpuDevice.ts
packages/renderer/src/testing/glRecorder.ts
packages/renderer/src/testing/ownDrawPaint.ts
packages/renderer/src/testing/parityHarness.ts

<!-- done: 6 findings, files read: 5 -->
