## The fake device keeps every canvas it has opened alive
- where: packages/renderer/src/testing/fakeGpuDevice.ts:155 (fakeContexts)
- scenario: Reuse one fake device while mounting and disposing renderers on fresh canvases, as the shared-device parity harness does. Each canvas registers a permanent drop callback whose closure retains that context's state and canvas. Unconfiguring clears the texture but leaves the callback registered, so subsequent submits also walk every retired context.
- evidence: read
- severity: medium
- size: function
- cause: permanent strong references in the presentation list
- confidence: sure

## A destroyed fake buffer still maps successfully
- where: packages/renderer/src/testing/fakeGpuDevice.ts:67 (buffer)
- scenario: Allocate a MAP_READ buffer as the parity readback does, destroy it, and call mapAsync on the same handle while the device is healthy. The fake resolves and exposes its backing bytes. A destroyed WebGPU buffer cannot be mapped, so the fake can pass tests for readback code that uses a buffer after teardown.
- evidence: read
- severity: low
- size: line
- cause: mapping ignores buffer destruction
- confidence: sure

## The GL recorder hides an active offscreen framebuffer from the renderer
- where: packages/renderer/src/testing/glRecorder.ts:269 (createGLRecorder)
- scenario: Bind an offscreen DRAW_FRAMEBUFFER before constructing WebGLDevice, as exercised by WebGLDevice.test.ts with a getParameter override. With the plain recorder, the binding query returns undefined. The renderer therefore skips restoring that framebuffer around its default-framebuffer sample query, and the recording cannot exercise the actual bound-framebuffer path.
- evidence: read
- severity: low
- size: function
- cause: framebuffer binding queries have no recorded state
- confidence: sure

## The fake canvas hands out textures after it is unconfigured
- where: packages/renderer/src/testing/fakeGpuDevice.ts:167 (fakeContexts)
- scenario: Dispose a renderer, then attempt another present through the context it used. The fake's unconfigure clears the old texture, but getCurrentTexture allocates a fresh one and succeeds. A real unconfigured context throws InvalidStateError. The fake can therefore hide a present after teardown, and its own tests obtain textures before the first configure.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/fakeGpuDevice.test.ts
- size: function
- cause: texture acquisition ignores configuration state
- confidence: sure

## Nesting validation scopes on one device deadlocks the parity queue
- where: packages/renderer/src/testing/parityHarness.ts:119 (scoped)
- scenario: Wrap a test case in scoped to label its GPU work and await openBackends or renderBoth inside the callback. Those helpers call scoped on the same device. The nested operation waits for the outer callback to complete, while the callback waits for the nested operation. The test times out and later scoped work on that device also waits indefinitely.
- evidence: read
- severity: medium
- size: design
- cause: reentrant use of the serial scope queue
- confidence: sure

## Parity tests can pass despite a WebGPU validation error
- where: packages/renderer/src/testing/parityHarness.ts:298 (report)
- scenario: GPU work raises a validation error but leaves compared pixels unchanged, such as a rejected draw of an otherwise transparent run-breaking paint over an already rendered background. The harness collects the error, then report drains it into the diagnostic string. The browser parity helpers pass that string to an assertion on the differing pixel count, which succeeds when the count is zero.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/parity.browser.test.ts, packages/renderer/src/gpu/webgpu/parity.paints.browser.test.ts, packages/renderer/src/gpu/webgpu/parity.compose.browser.test.ts, packages/renderer/src/gpu/webgpu/parity.passes.browser.test.ts
- size: design
- cause: validation errors are diagnostic text only
- confidence: sure

## Files read
packages/renderer/src/testing/batch.ts
packages/renderer/src/testing/fakeGpuDevice.ts
packages/renderer/src/testing/glRecorder.ts
packages/renderer/src/testing/ownDrawPaint.ts
packages/renderer/src/testing/parityHarness.ts
<!-- done: 6 findings, files read: 5 -->
