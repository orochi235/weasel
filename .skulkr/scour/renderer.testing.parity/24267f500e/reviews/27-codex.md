## Texture creation consumes a one-shot extent twice
- where: packages/renderer/src/testing/fakeGpuDevice.ts:98 (texture)
- scenario: Pass a generator yielding 64, 32, and 2 as the extent, using the iterable form supported by the descriptor recorder. The creation record captures all three values, then the returned texture reads the exhausted generator and reports undefined width and default height and depth of 1. The texture and its record should both report 64 × 32 × 2.
- evidence: read
- severity: low
- fix:
- size: line
- cause: descriptor snapshot and texture properties iterate the same input separately
- confidence: sure

## Queue writes to another device's buffer disappear without a validation error
- where: packages/renderer/src/testing/fakeGpuDevice.ts:92 (writeBuffer)
- scenario: Open two fake devices as the parity harness does when replacing a device, create a COPY_DST buffer on the first, and call the second device's queue.writeBuffer with that buffer and four bytes under a validation scope. The scope resolves to null. A real queue rejects the foreign resource with a validation error, so the fake masks reuse of a stale buffer after device replacement.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: foreign buffers share the lost-device early return
- confidence: sure

## An empty mapped range conflicts with bytes it does not overlap
- where: packages/renderer/src/testing/fakeMapping.ts:101 (getMappedRange)
- scenario: Map a 32-byte buffer, obtain getMappedRange(0, 32), then request getMappedRange(8, 0). The offset and size satisfy alignment and the empty range covers no bytes, but the fake throws an overlap error. The same error occurs when the empty range is obtained first.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the overlap predicate assumes both ranges have positive length
- confidence: sure

## Draws claim uploads in vertex stride padding
- where: packages/renderer/src/testing/drawnRanges.ts:58 (readRanges)
- scenario: Upload position and color separately into interleaved records with an 8-byte position and a 24-byte stride. A program that reads only position and draws three vertices claims a pending color-only upload at byte 8 because the reported position range spans bytes 0–56. A subsequent color-reading draw loses that upload from its trace.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/pendingUploads.ts
- size: design
- cause: the enclosing range includes gaps between attribute elements
- confidence: sure

## Sparse indexed draws claim uploads for vertices they never reference
- where: packages/renderer/src/testing/drawnRanges.ts:33 (indexSpan)
- scenario: Using the separate pending vertex ranges exercised by vertexUploads.test.ts, draw a triangle with indices 0, 1, and 5 while a pending upload covers only vertices 2–4. The index span makes the recorder assign the upload to the first draw and omit it from a later draw of vertices 2–4.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/recordedVertices.ts
- size: design
- cause: known element indices are reduced to their minimum and maximum
- confidence: sure

## Partial byte writes erase intact packed attribute components from the upload trace
- where: packages/renderer/src/testing/pendingUploads.ts:42 (uncovered)
- scenario: Upload a Float32Array as raw storage for a packed vertex record, then update a single byte with bufferSubData and draw an UNSIGNED_BYTE attribute reading an untouched byte of the same four-byte word. The original upload disappears for that attribute, even though its bytes still supply the draw. The recorder already supports packed attributes and byte-sized buffer writes.
- evidence: read
- severity: low
- fix:
- size: design
- cause: overwrite tracking rounds both ends outward to float boundaries
- confidence: sure

## An empty vertex upload can be attributed to a draw
- where: packages/renderer/src/testing/pendingUploads.ts:24 (piecesIn)
- scenario: Stream an empty Float32Array with bufferSubData at byte 8 into an existing vertex buffer, then draw a contiguous position range from byte 0 through byte 24. The empty upload is reported by the draw even though it supplied no bytes. A draw with unknown indices also takes it because its list of pieces is nonempty.
- evidence: read
- severity: low
- fix:
- size: line
- cause: zero-length uploads start out with a piece
- confidence: sure

## The recorder accepts new resource creation while its context is lost
- where: packages/renderer/src/testing/glRecorder.ts:418 (createGLRecorder handler)
- scenario: Dispatch webglcontextlost on the recorder canvas and call createFramebuffer and bindFramebuffer before dispatching webglcontextrestored. The recorder reports isContextLost() as true but hands out and binds a new framebuffer. A real lost context returns null for creation and ignores the bind, so this recorder can make resource work performed during loss appear successful.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the handler checks handle generation without checking the current lost state
- confidence: sure

## Deleting a current program changes which uploads the recorder assigns to its next draw
- where: packages/renderer/src/testing/glRecorder.ts:353 (createGLRecorder apply)
- scenario: Link a shader that reads only position, enable both position and color arrays with pending uploads, make the program current, call deleteProgram, then draw. WebGL keeps the current executable and its inputs until it is replaced. The recorder immediately removes the linked inputs and its draw falls back to reading both enabled arrays, taking the color upload before a program actually uses it.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/recordedProgramState.ts, packages/renderer/src/testing/recordedVertices.ts
- size: function
- cause: program input metadata is removed before deferred deletion takes effect
- confidence: sure

## A pending backend open can return a renderer on the device released during setup
- where: packages/renderer/src/testing/parityHarness.ts:264 (releaseDevice)
- scenario: Start openBackends and call releaseDevice while the device request is pending, as the harness already supports for a pending parityDevice request. The backend open resumes from that request and constructs its renderers before release's continuation destroys the same device. The final setup check still passes because release does not invalidate the setup generation, so the caller can receive a pair whose WebGPU device has already been destroyed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: device release leaves pending backend setup eligible to complete
- confidence: sure

## Frame validation misses uncaptured errors from an explicitly supplied device
- where: packages/renderer/src/testing/parityHarness.ts:352 (renderFrame)
- scenario: Render a caller-built Backends pair using a device that parityDevice never opened, the case DeviceRecord explicitly supports. Dispatch an uncapturederror during its render, as the pipeline validation path does when its own scope refuses a pipeline. The frame resolves because recordOf creates only a queue and an error array. The listener that fills the array is installed solely by openDevice.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: frame records and device error subscriptions have different entry points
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

<!-- done: 11 findings, files read: 9 -->
