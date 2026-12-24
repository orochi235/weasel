## The fake device invalidates canvas textures on unrelated queue submissions
- where: packages/renderer/src/testing/fakeGpuDevice.ts:96 (fakeGpuDevice)
- scenario: Render to a configured canvas and immediately acquire its texture for readback in the same frame, as renderFrame in parityHarness.ts does. The rendering submit has already expired the fake texture, so the readback acquires a different texture. The same submit also expires textures acquired on other canvases sharing the device. Texture expiry belongs to presentation, which can follow several submissions.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/fakeGpuDevice.test.ts
- size: design
- cause: queue submission stands in for device-wide presentation
- confidence: sure

## The fake device retains every canvas context it has opened
- where: packages/renderer/src/testing/fakeGpuDevice.ts:155 (fakeContexts)
- scenario: Reuse one fake device while repeatedly opening and disposing renderers on fresh canvases. Each context adds a permanent callback to presents, and unconfigure only drops the current texture. The fake retains the context state and canvas and visits all historical callbacks on every submit.
- evidence: read
- severity: low
- fix:
- size: function
- cause: permanent strong references in the presentation list
- confidence: sure

## The fake canvas supplies a texture even after unconfigure
- where: packages/renderer/src/testing/fakeGpuDevice.ts:167 (fakeContexts)
- scenario: Open a renderer, dispose it, then call getCurrentTexture on its context. The fake returns a new texture although the context reports configured false. A real unconfigured GPUCanvasContext throws InvalidStateError, so tests can miss drawing against a disposed or never-configured surface.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/fakeGpuDevice.test.ts
- size: line
- cause: texture acquisition ignores configuration state
- confidence: sure

## The GL recorder reports stale drawing-buffer sizes after canvas resize
- where: packages/renderer/src/testing/glRecorder.ts:206 (createGLRecorder)
- scenario: Set gl.canvas.width and gl.canvas.height to resize a recorder-backed GL surface between frames. The recorded canvas accepts the new dimensions, while drawingBufferWidth and drawingBufferHeight still report the construction values. Renderer code using drawing-buffer height for its y-flip then computes coordinates against the old size.
- evidence: read
- severity: low
- fix:
- size: line
- cause: canvas dimensions and drawing-buffer dimensions are stored independently
- confidence: sure

## A scoped callback hangs when it awaits another scope on the same device
- where: packages/renderer/src/testing/parityHarness.ts:117 (scoped)
- scenario: Wrap a parity operation in scoped(device, 'case', () => renderEach(backends, commands)). renderEach already enters a scope through renderFrame. The inner scope waits for the outer queue entry, and the outer callback waits for the inner result, so the test times out.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: reentrant work is queued behind its awaiting parent
- confidence: sure

## Teardown can miss a backend pair already being opened
- where: packages/renderer/src/testing/parityHarness.ts:168 (openBackends)
- scenario: Start opening a pair and run closeBackends while the build's validation scope is pending, for example after another branch of a parallel test setup rejects. closeBackends drains the current list. When the scope settles, the pending pair is added to that list with both renderers still live.
- evidence: read
- severity: low
- fix:
- size: design
- cause: pending opens are absent from teardown tracking
- confidence: sure

## Files read

packages/renderer/src/testing/batch.ts
packages/renderer/src/testing/fakeGpuDevice.ts
packages/renderer/src/testing/glRecorder.ts
packages/renderer/src/testing/ownDrawPaint.ts
packages/renderer/src/testing/parityHarness.ts

<!-- done: 6 findings, files read: 5 -->
