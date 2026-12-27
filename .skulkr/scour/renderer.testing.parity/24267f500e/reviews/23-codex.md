## A draw consumes uploads in the padding between strided vertices
- where: packages/renderer/src/testing/drawnRanges.ts:58 (readRanges)
- scenario: With a single enabled float attribute at offset 0 and stride 16, upload a float at byte 8, then draw vertices 0 and 1. The draw reads bytes 0–4 and 16–20, but the recorder returns 0–20 and consumes the upload at byte 8. A later draw with the attribute at offset 8 then loses that upload from its trace.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/pendingUploads.ts
- size: design
- cause: strided reads collapsed into a contiguous bounding range
- confidence: sure

## An indexed draw consumes uploads for vertices its index buffer skips
- where: packages/renderer/src/testing/drawnRanges.ts:36 (indexSpan)
- scenario: Upload vertex 1 separately, then draw a triangle with indices [0, 2, 3] and later one with [0, 1, 2]. The first draw's index span includes vertex 1 and consumes its upload, although only the second draw fetches that vertex.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/recordedVertices.ts
- size: design
- cause: known nonconsecutive indices reduced to their minimum and maximum
- confidence: sure

## A texture created from a one-shot extent iterable has no width
- where: packages/renderer/src/testing/fakeGpuDevice.ts:98 (texture)
- scenario: Use the iterable extent accepted by GPUTextureDescriptor.size, for example the iterator from [64, 32].values(). The descriptor snapshot consumes it and correctly records [64, 32]. Texture creation consumes the same iterator again and returns width undefined and height 1, where the recorded texture should be 64 by 32.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: texture extent iterated twice
- confidence: sure

## Deleting the current GL program changes which vertex attributes its draws read
- where: packages/renderer/src/testing/glRecorder.ts:353 (createGLRecorder apply)
- scenario: Link and use a program with one vertex input, leave a second attribute enabled on another buffer, and call deleteProgram before the next draw. GL keeps the current executable and its vertex inputs until a different program is bound. The recorder still reports the deleted program as CURRENT_PROGRAM, but discards its input list immediately, so the next draw consumes the second buffer's pending upload.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/recordedVertices.ts, packages/renderer/src/testing/recordedProgramState.ts
- size: design
- cause: deferred program deletion modeled as immediate metadata removal
- confidence: sure

## STREAM_DRAW uploads are recorded with usage zero
- where: packages/renderer/src/testing/glRecorder.ts:97 (GL_CONSTANTS)
- scenario: The streaming upload cases in vertexUploads.test.ts and glRecorder.test.ts call bufferData with gl.STREAM_DRAW. The constant is missing and falls back to zero, so the calls log an invalid buffer usage and a check against gl.STREAM_DRAW cannot distinguish it from another unlisted usage such as STREAM_READ.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: streaming usage omitted from constants table
- confidence: sure

## A sub-float overwrite erases untouched bytes from the upload trace
- where: packages/renderer/src/testing/pendingUploads.ts:42 (uncovered)
- scenario: Use a packed UNSIGNED_BYTE attribute as in vertexUploads.test.ts, upload its backing bytes through a Float32Array, then patch byte 0 with bufferSubData and a one-byte Uint8Array. If a draw reads the other three components, the recorder drops their original upload because the one-byte overwrite is rounded up to a full float.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/recordedVertices.ts
- size: design
- cause: byte overwrites tracked at float granularity
- confidence: sure

## Reporting a clean replacement-device frame fails on the previous device's loss
- where: packages/renderer/src/testing/parityHarness.ts:411 (report)
- scenario: Lose the shared device, acquire its replacement, and render a matching frame on the replacement. The existing replacement-device test shows renderEach succeeds and the old loss is still queued. Passing the new frame's diff to report with its ordinary two arguments drains that old error and throws against the successful replacement frame.
- evidence: read
- severity: medium
- fix: same file
- size: design
- cause: frame comparison reports drain the global device error queue
- confidence: sure

## A frame on a caller-supplied device can pass despite an uncaptured GPU error
- where: packages/renderer/src/testing/parityHarness.ts:352 (renderFrame)
- scenario: Use the hand-built pair pattern from parityHarness.test.ts with its own fakeGpuDevice and have the GPU render callback raise an uncapturederror, as the existing overlapping-frame test does. RenderFrame allocates a record for this device but no code subscribes to its errors unless parityDevice opened it, so the frame succeeds and the error is never reported.
- evidence: read
- severity: medium
- fix: same file
- size: design
- cause: device records and device listeners acquired through different paths
- confidence: sure

## A delayed pipeline rejection can be charged to the next frame
- where: packages/renderer/src/testing/parityHarness.ts:369 (renderFrame)
- scenario: Render the custom-paint frame from parityHarness.test.ts with a pipeline trial whose validation pop settles after the outer frame scope and readback, as can be simulated with the deferred popErrorScope pattern in the same tests. The renderer forwards the trial error only once its own pops settle. The first frame can return successfully, then the forwarded error lands in the shared queue and a clean queued frame takes it.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgpuPipelines.ts
- size: design
- cause: frame settles without awaiting the renderer's pipeline trials
- confidence: likely

## Fully overwritten uploads with no stride accumulate in the draw's pending list
- where: packages/renderer/src/testing/pendingUploads.ts:69 (cover)
- scenario: Repeat the two-block, ambiguous vertex layout from vertexUploads.test.ts, streaming the next frame's data to one buffer with two bufferData calls before each draw. Each first upload is fully overwritten before drawing, but stays pending with a null stride. Both covering and drawing rescan every such upload from every previous frame. This adds quadratic work to a long recording and keeps references to old data even though no draw can consume it.
- evidence: read
- severity: low
- fix: same file
- size: design
- cause: overwritten stride bookkeeping shares the live draw queue
- confidence: sure

## Writing to a buffer on the wrong WebGPU device silently succeeds in the fake
- where: packages/renderer/src/testing/fakeGpuDevice.ts:92 (writeBuffer)
- scenario: Make two fake devices, create a COPY_DST buffer on the first, and call the second device's queue.writeBuffer with that buffer inside a validation scope. The scope resolves to null because the second device cannot find the buffer in its store. A real queue reports validation for a resource owned by a different device.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: missing local buffer treated as a successful no-op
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
