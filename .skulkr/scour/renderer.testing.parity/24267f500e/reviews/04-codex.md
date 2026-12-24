## The fake keeps a canvas texture alive across reconfiguration
- where: packages/renderer/src/testing/fakeGpuDevice.ts:116 (fakeGpuDevice)
- scenario: After acquiring a texture, call configureCanvas again at the same dimensions, as renderEach does every frame. The next getCurrentTexture returns the old texture and its record remains live. Configuring the real context expires its current texture even at the same size.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: configure skips current texture invalidation
- confidence: sure

## The fake context throws on the parity harness's normal teardown
- where: packages/renderer/src/testing/fakeGpuDevice.ts:115 (fakeGpuDevice)
- scenario: Use the fake context for a successful openBackends in jsdom and call closeBackends. Its unconfigure call throws because the context only implements configure and getCurrentTexture. The existing build-failure teardown test patches in unconfigure to make this call work.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missing context teardown method
- confidence: sure

## The GL recorder retains deleted programs after its log is reset
- where: packages/renderer/src/testing/glRecorder.ts:183 (createGLRecorder)
- scenario: Keep one recorder across renderer rebuilds, as a test simulating repeated remounts would. Program initialization populates the attribute and uniform maps, renderer disposal calls deleteProgram, and reset clears the log. Both maps still strongly own each old program and all its recorded names on every cycle.
- evidence: read
- severity: low
- fix:
- size: function
- cause: program lookup tables retain deleted handles
- confidence: sure

## Overlapping parity scopes attribute validation failures to the wrong operation
- where: packages/renderer/src/testing/parityHarness.ts:115 (scoped)
- scenario: Start two scoped operations on the shared device with Promise.all, as a test opening two backends or rendering two surfaces can do. Even when their callbacks are synchronous, the first await yields while its scope is open. The second callback pushes a scope on top, then the first continuation pops it and assigns its validation error to the first operation's label.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: awaited callback overlaps a device-wide LIFO scope
- confidence: sure

## WebGPU construction failure leaves a configured canvas behind
- where: packages/renderer/src/testing/parityHarness.ts:150 (openBackends)
- scenario: The WebGPU constructor acquires and configures the context in openWebGPU before allocating its renderer resources. If construction then throws, for instance when a test injects an allocation failure after configure, built.gpu is still undefined. The catch releases WebGL but never unconfigures the configured WebGPU canvas.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: canvas cleanup depends on a completed renderer
- confidence: sure

## Failure to obtain WebGL masks the renderer setup error
- where: packages/renderer/src/testing/parityHarness.ts:149 (openBackends)
- scenario: On a browser that refuses the new WebGL2 context, such as when only WebGPU is available, getContext returns null. The setup fails and the catch calls getExtension on null, replacing the original failure with a teardown TypeError.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unchecked nullable context in cleanup
- confidence: sure

## Files read

packages/renderer/src/testing/batch.ts
packages/renderer/src/testing/fakeGpuDevice.ts
packages/renderer/src/testing/glRecorder.ts
packages/renderer/src/testing/ownDrawPaint.ts
packages/renderer/src/testing/parityHarness.ts

<!-- done: 6 findings, files read: 5 -->
