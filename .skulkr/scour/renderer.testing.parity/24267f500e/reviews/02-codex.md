## The GL recorder retains program lookup tables after deletion
- where: packages/renderer/src/testing/glRecorder.ts:184 (createGLRecorder)
- scenario: Reuse a recorder across renderer construction and disposal, resetting the call log between iterations. Each linked program leaves its handle and attribute and uniform name tables in strong maps after deleteProgram, so retained state grows with the number of programs ever used.
- evidence: read
- severity: low
- size: function
- cause: missing program deletion handling
- confidence: sure

## The fake GPU returns an undefined width for a dictionary texture extent
- where: packages/renderer/src/testing/fakeGpuDevice.ts:63 (texture)
- scenario: Create a texture with the standard typed descriptor `size: { width: 64, height: 32 }`. The fake reports undefined by 1 because it reads tuple indices. Code that sizes views or copies from the texture dimensions should see 64 by 32.
- evidence: read
- severity: low
- size: function
- cause: tuple-only extent decoding
- confidence: sure

## Reconfiguring the fake canvas leaves the old current texture active
- where: packages/renderer/src/testing/fakeGpuDevice.ts:116 (configure)
- scenario: Acquire a current texture, then configure the same canvas again without resizing or submitting, as the parity harness does before frames. The next acquisition returns the old handle and leaves the old record alive. Reconfiguration should expire that texture and make the next acquisition return a fresh one.
- evidence: read
- severity: low
- size: line
- cause: no-op canvas configuration
- confidence: sure

## The fake canvas context throws when parity teardown calls unconfigure
- where: packages/renderer/src/testing/fakeGpuDevice.ts:115 (fakeGpuDevice)
- scenario: Use the fake context for a successful openBackends in the jsdom harness and run closeBackends. The context is typed as GPUCanvasContext but unconfigure is undefined, so teardown throws. The existing build-failure test has to attach this method itself.
- evidence: read
- severity: low
- size: line
- cause: omitted canvas teardown method
- confidence: sure

## A positive group alpha bias makes the transparent test paint visible
- where: packages/renderer/src/testing/ownDrawPaint.ts:16 (registerOwnDrawPaint)
- scenario: Draw ownDrawRect inside a group whose color transform supplies a positive alpha bias. The path fragment shader transforms the zero color before premultiplying and emits nonzero alpha, so the purportedly transparent run breaker changes the rendered scene.
- evidence: read
- severity: low
- size: function
- cause: transparent output depends on color transform uniforms
- confidence: sure

## Opening parity backends masks the failure to acquire WebGL2
- where: packages/renderer/src/testing/parityHarness.ts:134 (openBackends)
- scenario: On a browser where WebGPU opens but getContext('webgl2') returns null, construction fails and the catch block dereferences the same null context to get WEBGL_lose_context. The caller receives a cleanup TypeError instead of a diagnostic about the unavailable WebGL2 context.
- evidence: read
- severity: medium
- size: line
- cause: unchecked nullable context
- confidence: sure

## Overlapping parity scopes can assign validation errors to the wrong frame
- where: packages/renderer/src/testing/parityHarness.ts:111 (scoped)
- scenario: Start renderEach for two backend pairs sharing parityDevice with Promise.all. Both submit before their asynchronous readbacks resolve. If the first readback completes first, its pop removes the second frame's scope from the device's LIFO stack, so an error raised by the second frame is reported under the first scope. The same inversion occurs for callers of scoped with different labels.
- evidence: read
- severity: medium
- size: design
- cause: overlapping asynchronous lifetimes on a shared scope stack
- confidence: sure

## A bound WebGL pixel-pack buffer can silently zero a parity readback
- where: packages/renderer/src/testing/parityHarness.ts:176 (readGl)
- scenario: A test exercises a shared WebGL context with a pixel-pack buffer bound before renderEach. The typed-array readPixels overload is invalid while that buffer is bound, leaving the freshly allocated array filled with zeros. The harness flips and compares those zeros instead of reading the framebuffer or surfacing the error.
- evidence: read
- severity: low
- size: function
- cause: unchecked pixel-pack state
- confidence: sure

## Files read

packages/renderer/src/testing/batch.ts
packages/renderer/src/testing/fakeGpuDevice.ts
packages/renderer/src/testing/glRecorder.ts
packages/renderer/src/testing/ownDrawPaint.ts
packages/renderer/src/testing/parityHarness.ts

<!-- done: 8 findings, files read: 5 -->
