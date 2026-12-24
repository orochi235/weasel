## Every fake submit visits all historical canvas contexts
- where: packages/renderer/src/testing/fakeGpuDevice.ts:155 (fakeContexts)
- scenario: Repeatedly open and dispose renderers on fresh canvases sharing a fake device. Each context adds a callback that remains in presents after unconfigure, so every later submit visits every historical context even with only one pending frame.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/fakeGpuDevice.ts
- size: function
- cause: permanent presentation registry
- confidence: sure

## Fake canvas textures ignore the canvas configuration
- where: packages/renderer/src/testing/fakeGpuDevice.ts:123 (fakeGpuDevice)
- scenario: The renderer configures its canvas for rendering and copies, but the fake records usage 0 for its canvas texture. Tests inspecting those descriptors cannot detect whether the renderer configured the copy usage. Configuring bgra8unorm also yields a texture reporting rgba8unorm.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/fakeGpuDevice.ts
- size: function
- cause: configuration descriptor discarded
- confidence: sure

## Fake canvases hand out textures after unconfigure
- where: packages/renderer/src/testing/fakeGpuDevice.ts:167 (fakeContexts)
- scenario: Configure the context, unconfigure it, then call getCurrentTexture on the retained context. A real context throws InvalidStateError. The fake creates a texture, allowing a stale caller to proceed after teardown.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/fakeGpuDevice.test.ts
- size: line
- cause: acquisition ignores configured flag
- confidence: sure

## Recorded drawing buffer dimensions stay stale after canvas resize
- where: packages/renderer/src/testing/glRecorder.ts:205 (createGLRecorder)
- scenario: Give WeaselRenderer the recorder's context and canvas, then resize from 800×600 to 400×300. The canvas dimensions change while WebGLDevice still reads 800×600 from drawingBufferWidth and drawingBufferHeight, so viewport calculations using those dimensions run with the old size.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/glRecorder.ts
- size: function
- cause: fixed dimensions alongside a mutable canvas
- confidence: sure

## Wrapping a parity render in a validation scope deadlocks
- where: packages/renderer/src/testing/parityHarness.ts:117 (scoped)
- scenario: A test calls scoped with a callback awaiting renderBoth on the same device to label a sequence of frames. renderBoth queues its scope behind the outer callback's result, which waits for that render. The test times out, and later scopes on that device also stay queued.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/parityHarness.ts
- size: design
- cause: reentrant wait on the same queue tail
- confidence: sure

## Files read

packages/renderer/src/testing/batch.ts
packages/renderer/src/testing/fakeGpuDevice.ts
packages/renderer/src/testing/glRecorder.ts
packages/renderer/src/testing/ownDrawPaint.ts
packages/renderer/src/testing/parityHarness.ts

<!-- done: 5 findings, files read: 5 -->
