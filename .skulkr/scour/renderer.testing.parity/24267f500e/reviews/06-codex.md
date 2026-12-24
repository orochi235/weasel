## The GL recorder retains deleted programs after reset
- where: packages/renderer/src/testing/glRecorder.ts:183 (createGLRecorder)
- scenario: Reuse a recorder across renderer construction and disposal, clearing calls with reset between iterations. Program creation populates the location tables, but deleteProgram never removes those entries, so both tables keep accumulating old program handles and their names.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: strong program keys without deletion
- confidence: sure

## The fake device lets buffers map after device loss
- where: packages/renderer/src/testing/fakeGpuDevice.ts:54 (fakeGpuDevice)
- scenario: Create a readback buffer, call fake.lose() or fake.device.destroy(), then map the buffer. The promise resolves unless the test separately sets failMaps, so a loss test can take the successful readback path where the real device would reject.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: device loss does not update mapping state
- confidence: sure

## The fake device puts validation errors in scopes for other error types
- where: packages/renderer/src/testing/fakeGpuDevice.ts:40 (fakeGpuDevice)
- scenario: Push a validation scope and then an out-of-memory scope, set failPipelines and create a pipeline. The out-of-memory scope receives the validation error and the validation scope pops null. The validation scope should receive it.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: scope filters discarded
- confidence: sure

## The fake device reports undefined texture dimensions for dictionary extents
- where: packages/renderer/src/testing/fakeGpuDevice.ts:63 (texture)
- scenario: Call fake.device.createTexture with size { width: 64, height: 32 }, as allowed by GPUTextureDescriptor. The resulting texture reports undefined by 1, so tests that size a view or copy from those properties get the wrong dimensions.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: extent always interpreted as an array
- confidence: sure

## Concurrent parity operations can report validation errors under each other's labels
- where: packages/renderer/src/testing/parityHarness.ts:111 (scoped)
- scenario: Start two renderBoth calls on separate canvases sharing the parity device. If the first call's readback settles while the second validation scope is still on top of the stack, the first call pops the second scope and labels its error as its own.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: overlapping asynchronous scopes on one device stack
- confidence: sure

## A missing WebGL2 context masks the parity setup failure
- where: packages/renderer/src/testing/parityHarness.ts:134 (openBackends)
- scenario: On a browser that refuses WebGL2 context creation, openBackends passes null to the renderer and then dereferences null again in its cleanup, replacing the original setup error. rasterizers has the same unchecked context creation and throws when it queries the extension. Both should identify the unavailable backend.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: unchecked nullable context acquisition
- confidence: sure

## Failed WebGPU construction can leave the parity canvas configured
- where: packages/renderer/src/testing/parityHarness.ts:150 (openBackends)
- scenario: The WebGPU constructor configures the canvas and then throws while initializing renderer resources. Assignment to built.gpu never happens, so cleanup skips unconfigure even though the canvas already holds a configured surface.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: context cleanup depends on completed renderer construction
- confidence: sure

## Parity readback keeps the dimensions from before a resize
- where: packages/renderer/src/testing/parityHarness.ts:244 (renderEach)
- scenario: Open a 64×64 pair, then resize both renderers to 32×32 via their public resize methods. The GPU canvas shrinks, but the harness still copies 64×64 from it, which is out of bounds. The GL renderer was given only a context, so its canvas also stays at its original size. A parity check across a resize needs both canvases and the comparison to use the current backing dimensions.
- evidence: read
- severity: low
- fix: same file
- size: design
- cause: initial dimensions cached and GL canvas omitted from renderer options
- confidence: sure

## A synchronous readback setup failure leaks the staging buffer
- where: packages/renderer/src/testing/parityHarness.ts:193 (readGpu)
- scenario: A test injects a synchronous encoder or submit failure after the staging buffer is created to exercise renderEach recovery. The exception exits before mapAsync installs its finally handler, so the already allocated buffer is left alive.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: cleanup registered after fallible setup
- confidence: sure

## Multisampled parity skips canvas borders even for flat fills
- where: packages/renderer/src/testing/parityHarness.ts:210 (interior)
- scenario: Render a full-canvas flat fill with antialias enabled. If one backend clips away the last column or row, the remaining pixels still match and the comparison reports zero differences. Border pixels that match all available neighbors have no observed color edge in the reference and should be compared.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: unconditional border exclusion
- confidence: sure

## Files read

packages/renderer/src/testing/batch.ts
packages/renderer/src/testing/fakeGpuDevice.ts
packages/renderer/src/testing/glRecorder.ts
packages/renderer/src/testing/ownDrawPaint.ts
packages/renderer/src/testing/parityHarness.ts

<!-- done: 10 findings, files read: 5 -->
