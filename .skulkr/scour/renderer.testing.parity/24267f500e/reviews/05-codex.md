## Deleted programs remain strongly reachable in the WebGL recorder
- where: packages/renderer/src/testing/glRecorder.ts:183 (createGLRecorder)
- scenario: Repeatedly construct and dispose renderers on one recorded context, calling reset between runs to discard the trace. Attribute and uniform lookup give each program entries in two strong maps, and deleteProgram falls through, so the maps retain every old program and its lookup data indefinitely after the trace is cleared.
- evidence: read
- severity: low
- fix:
- size: line
- cause: strong program keys without deletion
- confidence: sure

## Assigning a WebGL recorder data property leaves its old value visible
- where: packages/renderer/src/testing/glRecorder.ts:274 (createGLRecorder)
- scenario: Set the typed WebGL property gl.drawingBufferColorSpace to 'display-p3', then read it back. Assignment writes the proxy target, but the getter always reads the initial table entry 'srgb'. The same applies to unpackColorSpace.
- evidence: read
- severity: low
- fix:
- size: function
- cause: getter ignores writes to proxy target
- confidence: sure

## Fake device loss leaves later buffer mappings successful
- where: packages/renderer/src/testing/fakeGpuDevice.ts:56 (fakeGpuDevice)
- scenario: Create a MAP_READ buffer, call the fake's lose() or device.destroy(), await device.lost, then map the buffer. The promise resolves unless the caller separately sets failMaps, hiding code that attempts readback from a dead device.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: loss settlement does not change device state
- confidence: sure

## Fake textures lose dimensions supplied as a WebGPU extent dictionary
- where: packages/renderer/src/testing/fakeGpuDevice.ts:65 (fakeGpuDevice)
- scenario: Create a texture with size { width: 64, height: 32 }, the standard dictionary form accepted by GPUDevice.createTexture. The fake reports undefined width and height 1, so tests using the texture dimensions see a different extent from the one they supplied.
- evidence: read
- severity: low
- fix:
- size: function
- cause: extent read as an array unconditionally
- confidence: sure

## Closing a parity pair with the supplied fake throws during WebGPU teardown
- where: packages/renderer/src/testing/fakeGpuDevice.ts:115 (fakeGpuDevice)
- scenario: Give openBackends the fake GPU canvas context through the getContext mock used in parityHarness.test.ts, then close the pair. closeBackends calls the typed context's unconfigure method, which is absent. The existing failed-build test adds this method by hand to get through the same teardown call.
- evidence: read
- severity: low
- fix:
- size: function
- cause: incomplete canvas context teardown API
- confidence: sure

## Overlapping parity scopes assign errors to the wrong frame
- where: packages/renderer/src/testing/parityHarness.ts:115 (scoped)
- scenario: Start renderEach for two parity pairs sharing parityDevice, and await both with Promise.all. Each pushes a validation scope and suspends for mapping. If the first map completes first, its pop removes the second frame's scope and labels its error with the first invocation's label. The same overlap with openBackends can label a frame error as a build error.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: shared LIFO scope held across asynchronous work
- confidence: sure

## A failed WebGL context acquisition masks the renderer's error
- where: packages/renderer/src/testing/parityHarness.ts:149 (openBackends)
- scenario: WebGPU device creation succeeds but WebGL2 context acquisition returns null, for example after exhausting WebGL contexts. Renderer construction rejects, then the catch block calls getExtension on null, replacing the build failure with a TypeError.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unchecked nullable context in cleanup
- confidence: sure

## Parity readback keeps the original dimensions after the renderers resize
- where: packages/renderer/src/testing/parityHarness.ts:143 (openBackends)
- scenario: Open a 40 by 40 pair and resize both exposed renderers to 80 by 80 to compare resize behavior. The GPU renderer resizes its canvas, while the GL renderer received only a context and leaves its canvas at 40 by 40. Both readbacks still use 40 by 40, so the comparison misses the new area and reads opposite vertical ends of the two output buffers.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: GL canvas omitted and readback extent captured at construction
- confidence: sure

## A post-configuration WebGPU build failure leaves the canvas configured
- where: packages/renderer/src/testing/parityHarness.ts:150 (openBackends)
- scenario: A WebGPU construction attempt configures its context in openWebGPU, then throws in renderer initialization before the constructor returns. The catch block only unconfigures when built.gpu was assigned, so the failed attempt keeps its canvas configured until collection on the shared device.
- evidence: read
- severity: low
- fix:
- size: function
- cause: canvas cleanup gated on completed renderer construction
- confidence: sure

## Files read

packages/renderer/src/testing/batch.ts
packages/renderer/src/testing/fakeGpuDevice.ts
packages/renderer/src/testing/glRecorder.ts
packages/renderer/src/testing/ownDrawPaint.ts
packages/renderer/src/testing/parityHarness.ts

<!-- done: 9 findings, files read: 5 -->
