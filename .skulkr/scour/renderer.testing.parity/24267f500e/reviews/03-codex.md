## Resetting the GL trace retains every deleted program's locations
- where: packages/renderer/src/testing/glRecorder.ts:183 (createGLRecorder)
- scenario: Reuse one recorder for successive renderer construction and disposal cycles and reset the trace after each cycle. Program setup fills the location tables, and disposal calls deleteProgram, but both maps keep strong references to the old handles and their locations indefinitely.
- evidence: read
- severity: low
- fix:
- size: function
- cause: program metadata has no deletion path
- confidence: sure

## The fake device still maps buffers after device loss
- where: packages/renderer/src/testing/fakeGpuDevice.ts:54 (fakeGpuDevice)
- scenario: Build a renderer on the fake, start a readback or try mapping a buffer after calling fake.lose() or device.destroy(). The loss promise settles but subsequent mapAsync still resolves unless the test also sets failMaps. A loss test can therefore read successful bytes on a device whose real buffers can no longer be mapped.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: losing the device leaves mapping enabled
- confidence: sure

## Releasing and immediately reopening the parity device reuses the doomed device
- where: packages/renderer/src/testing/parityHarness.ts:170 (releaseDevice)
- scenario: Await parityDevice(), call releaseDevice(), then immediately await parityDevice() again to start a fresh fixture. The second call consults requestRendererDevice before the deferred destroy and its lost callback have cleared that helper's cache. It receives the old GPUDevice, which is destroyed before the new fixture can use it.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/requestRendererDevice.ts
- size: design
- cause: two device caches invalidate at different times
- confidence: sure

## Overlapping validation scopes attach errors to the wrong parity operation
- where: packages/renderer/src/testing/parityHarness.ts:111 (scoped)
- scenario: Render two independent backend pairs on the shared device with Promise.all. The first render opens a validation scope and waits for mapping while the second pushes its own scope. If the first map settles first, its pop collects the second render's validation error and files it under the first operation's label.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: asynchronous work shares a device-wide LIFO scope stack
- confidence: sure

## WebGL context creation failure is masked by a second exception in cleanup
- where: packages/renderer/src/testing/parityHarness.ts:134 (openBackends)
- scenario: WebGPU is available but the browser refuses another WebGL2 context. getContext returns null, openWebGL rejects the renderer construction, then the catch dereferences glContext to get WEBGL_lose_context. The caller sees a null-property TypeError instead of the renderer setup error.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: unchecked nullable context in cleanup
- confidence: sure

## Parity readbacks keep the original dimensions after a resize
- where: packages/renderer/src/testing/parityHarness.ts:176 (readGl), packages/renderer/src/testing/parityHarness.ts:188 (readGpu)
- scenario: Open a 64 × 48 pair, resize both renderers and the external WebGL canvas to 128 × 96, then call renderBoth for a resize regression test. Both reads still copy 64 × 48. A defect in the grown portion can pass, and OpenGL's bottom-up read and WebGPU's top-down read now cover different regions.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: readback extents are captured at fixture creation
- confidence: sure

## Fake textures lose their dimensions when size uses the dictionary form
- where: packages/renderer/src/testing/fakeGpuDevice.ts:63 (fakeGpuDevice)
- scenario: A WebGPU test creates a fake texture with size { width: 32, height: 16 }, a normal GPUTextureDescriptor shape. The fake's texture reports undefined for width and 1 for height because it reads numeric indices from the dictionary.
- evidence: read
- severity: low
- fix:
- size: function
- cause: extent union is cast to an array
- confidence: sure

## Reconfiguring the fake canvas leaves its previous current texture alive
- where: packages/renderer/src/testing/fakeGpuDevice.ts:116 (fakeGpuDevice)
- scenario: Get the current texture, call configureCanvas again as renderEach does, then get the current texture again before submitting, at the same dimensions. The fake returns the same handle and leaves the old record alive. A real configure expires the old texture even when the size stays the same.
- evidence: read
- severity: low
- fix:
- size: line
- cause: configure does not invalidate the current texture
- confidence: sure

## Files read

packages/renderer/src/testing/batch.ts
packages/renderer/src/testing/fakeGpuDevice.ts
packages/renderer/src/testing/glRecorder.ts
packages/renderer/src/testing/ownDrawPaint.ts
packages/renderer/src/testing/parityHarness.ts

<!-- done: 8 findings, files read: 5 -->
