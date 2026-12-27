## Queue writes to a buffer from another device bypass validation
- where: packages/renderer/src/testing/fakeGpuDevice.ts:92 (writeBuffer)
- scenario: Create a COPY_DST buffer on one fake device, push a validation scope on a second device, and write four bytes to that buffer through the second device's queue. The scope resolves to null, so a renderer test can miss a stale buffer reused after switching devices. A live queue should report a validation error for the foreign buffer.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: foreign buffer treated like a lost device
- confidence: sure

## Texture creation consumes a one-shot extent twice
- where: packages/renderer/src/testing/fakeGpuDevice.ts:98 (texture)
- scenario: Pass a generator yielding 64 and 32 as the iterable extent to createTexture. The recorded descriptor correctly contains [64, 32], but the returned texture has width undefined and height 1 because the snapshot exhausted the generator before dimension extraction.
- evidence: read
- severity: low
- fix:
- size: line
- cause: repeated iteration of the extent
- confidence: sure

## Device error events bypass the onuncapturederror handler
- where: packages/renderer/src/testing/fakeGpuDevice.ts:203 (fakeErrors)
- scenario: Assign device.onuncapturederror, then use a misaligned queue write to a COPY_DST buffer without an error scope. The backing EventTarget dispatches the event to addEventListener subscribers only. Code using the declared handler property never sees the error.
- evidence: read
- severity: low
- fix:
- size: function
- cause: handler property is disconnected from the event target
- confidence: sure

## Overwritten uploads accumulate while a vertex layout is unknown
- where: packages/renderer/src/testing/pendingUploads.ts:69 (pendingUploads.cover)
- scenario: Bind an array buffer and refill it with Float32Array bufferData calls before installing a VAO or attribute pointer. Each replacement leaves an empty pending entry, so every refill revisits all previous uploads even though none of their bytes survive. If setup later gives those empty entries a stride, consume still keeps them and each subsequent draw scans them again until reset or another write.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: overwritten entries retain full data for stride inference
- confidence: sure

## Attribute read windows include unread interleaved bytes
- where: packages/renderer/src/testing/drawnRanges.ts:58 (readRanges)
- scenario: Set up interleaved two-float positions and two-float UVs with stride 16. Upload just the UV at byte 8 and draw three vertices using a position-only program. The recorder counts the UV upload as consumed because the position range is [0, 40), even though the draw reads [0, 8), [16, 24), and [32, 40). A later program that actually reads UVs no longer sees that upload.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/pendingUploads.ts
- size: design
- cause: strided reads collapsed to contiguous intervals
- confidence: sure

## Textures created during a context loss appear usable
- where: packages/renderer/src/testing/glRecorder.ts:418 (createGLRecorder handler)
- scenario: Dispatch webglcontextlost, then create and bind a texture before dispatching webglcontextrestored. isContextLost returns true while isTexture returns true for that texture. On a lost context creation returns null and binding cannot install a texture, so a test can miss renderer work running while its context is lost.
- evidence: read
- severity: low
- fix:
- size: function
- cause: liveness check only rejects older handles
- confidence: sure

## Parity frames on caller-supplied devices miss uncaptured errors
- where: packages/renderer/src/testing/parityHarness.ts:353 (renderFrame)
- scenario: Supply a Backends pair on a device that parityDevice did not open, as the harness explicitly supports. Dispatch an uncaptured error from gpu.render as the harness tests do for shared-device pairs. The frame succeeds if drawing and readback otherwise succeed because recordOf creates an error array without subscribing to the supplied device.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: only the shared-device opening path installs error listeners
- confidence: sure

## Invalid map requests leave validation scopes empty
- where: packages/renderer/src/testing/fakeMapping.ts:76 (mapAsync)
- scenario: Push a validation scope and request MAP_READ on a COPY_DST-only buffer. The fake rejects the mapping promise but popErrorScope resolves to null. WebGPU also generates a validation error for the invalid usage, which the scope should capture.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/fakeGpuDevice.ts
- size: function
- cause: mapping validation only rejects the promise
- confidence: sure

## Draining a lost device's errors keeps the device alive
- where: packages/renderer/src/testing/parityHarness.ts:125 (takeErrors)
- scenario: Use parityDevice to test device loss and recovery, drain each expected loss with takeErrors, then release the current device once at the end. The records map strongly retains every previous lost device, including its now-empty error record. This grows with each replacement unless closeBackends also runs, even in a caller that only uses the harness's device helpers and has no backends.
- evidence: read
- severity: low
- fix:
- size: function
- cause: drained records for retired devices are never removed by the device helpers
- confidence: sure

## Files read

packages/renderer/src/testing/batch.ts
packages/renderer/src/testing/coverageEdges.ts
packages/renderer/src/testing/drawnRanges.ts
packages/renderer/src/testing/fakeGpuDevice.ts
packages/renderer/src/testing/fakeMapping.ts
packages/renderer/src/testing/glRecorder.ts
packages/renderer/src/testing/ownDrawPaint.ts
packages/renderer/src/testing/parityHarness.ts
packages/renderer/src/testing/pendingUploads.ts

<!-- done: 9 findings, files read: 9 -->
