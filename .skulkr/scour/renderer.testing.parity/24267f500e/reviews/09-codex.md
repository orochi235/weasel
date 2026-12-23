## The fake device retains every canvas it has opened
- where: packages/renderer/src/testing/fakeGpuDevice.ts:155 (fakeContexts)
- scenario: Reuse one fake device across renderer mounts on fresh canvases and dispose each renderer. Every context adds a permanent presentation callback whose closure retains the canvas through the context state. Unconfigure leaves it registered, so old canvases accumulate and every submit still visits them.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/fakeGpuDevice.ts
- size: function
- cause: permanent presentation callback registration
- confidence: sure

## A destroyed fake readback buffer still maps successfully
- where: packages/renderer/src/testing/fakeGpuDevice.ts:67 (buffer)
- scenario: Destroy an idle MAP_READ buffer during cleanup and call mapAsync on it. The fake resolves on a live device, allowing a test to miss a read after teardown. A destroyed buffer should reject.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/fakeGpuDevice.ts
- size: line
- cause: mapping ignores buffer destruction
- confidence: sure

## The fake canvas can acquire a texture after unconfigure
- where: packages/renderer/src/testing/fakeGpuDevice.ts:167 (fakeContexts)
- scenario: After disposing a renderer, call getCurrentTexture on its fake canvas context. The fake allocates a fresh texture even though configured is false. A real unconfigured context throws, so the fake can hide presentation after teardown.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/fakeGpuDevice.ts
- size: line
- cause: texture acquisition ignores configuration
- confidence: sure

## Recorder drawing-buffer dimensions stay at their initial values after canvas resize
- where: packages/renderer/src/testing/glRecorder.ts:205 (createGLRecorder)
- scenario: Set the recorder canvas to 400×300 after opening it at 800×600, then render a tile against that context. WebGLDevice.canvasSize still sees 800×600 and the tile's bottom-left viewport conversion uses 600 for the height. A real context reports the resized buffer.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/glRecorder.ts
- size: function
- cause: fixed dimension properties disconnected from canvas
- confidence: sure

## Attribute rebinding takes effect before relinking in the recorder
- where: packages/renderer/src/testing/glRecorder.ts:238 (createGLRecorder)
- scenario: Link a program with a_position bound to index 0, then bind that name to index 3 for the next link. A query before the next link returns 3 in the recorder even though the executable still uses 0. The mock can approve a caller that omitted the relink.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/glRecorder.ts
- size: function
- cause: pending and linked attribute locations share a map
- confidence: sure

## Fake canvas textures ignore the configured format and usage
- where: packages/renderer/src/testing/fakeGpuDevice.ts:125 (fakeGpuDevice)
- scenario: Configure a fake context for bgra8unorm, or configure it for rgba8unorm with COPY_SRC as configureCanvas does. Its current texture still reports rgba8unorm and its recorded descriptor has usage 0. A test of the presentation or readback setup cannot use the texture to check the configuration it actually received.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/fakeGpuDevice.ts
- size: function
- cause: presentation descriptor is hard-coded
- confidence: sure

## Resizing both renderers leaves the parity WebGL drawing buffer at its old size
- where: packages/renderer/src/testing/parityHarness.ts:158 (openBackends)
- scenario: Open a 64×64 pair and call resize with 128×128 on both returned renderers, then call renderBoth. The WebGPU renderer resizes its canvas, but the WebGL renderer was constructed without its canvas and only updates its logical dimensions. The frame rejects on the buffer size mismatch instead of comparing the resized pair.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/parityHarness.ts
- size: line
- cause: WebGL canvas omitted from renderer options
- confidence: sure

## Nesting parity operations inside a validation scope deadlocks
- where: packages/renderer/src/testing/parityHarness.ts:118 (scoped)
- scenario: Wrap renderEach in scoped on the pair's device to label a failing operation. The outer scope awaits renderEach, which queues its frame scope behind the outer scope. Neither promise can settle and later queued work on that device hangs too.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/parityHarness.ts
- size: design
- cause: scope queue waits on its own caller
- confidence: sure

## Interior-only comparisons can pass without comparing any pixels
- where: packages/renderer/src/testing/parityHarness.ts:255 (diff)
- scenario: Compare a multisampled full-canvas gradient against a GPU readback that cleared to a flat color. If every WebGL pixel has a differently colored neighbor, the loop skips the entire canvas and returns the same zero diff as matching images. A comparison that sampled zero pixels should surface that fact.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/parityHarness.ts
- size: function
- cause: skipped pixels are never counted
- confidence: sure

## Files read

packages/renderer/src/testing/batch.ts
packages/renderer/src/testing/fakeGpuDevice.ts
packages/renderer/src/testing/glRecorder.ts
packages/renderer/src/testing/ownDrawPaint.ts
packages/renderer/src/testing/parityHarness.ts

<!-- done: 9 findings, files read: 5 -->
