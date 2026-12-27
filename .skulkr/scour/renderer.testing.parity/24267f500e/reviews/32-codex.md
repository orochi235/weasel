## A deleted framebuffer can become the current draw or read framebuffer again
- where: packages/renderer/src/testing/glRecorder.ts:220 (apply)
- scenario: Create and bind a framebuffer, delete it, then accidentally pass the saved handle to bindFramebuffer. The recorder detaches it on deletion but accepts it again and reports it in getParameter. WebGL rejects the second bind and leaves the previous bindings in place.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: deletion clears bindings without retiring the handle
- confidence: sure

## File teardown retains errors from a shared device whose loss already arrived
- where: packages/renderer/src/testing/parityDevices.ts:137 (destroySharedDevice)
- scenario: Open the shared device, let its unknown loss settle, then call releaseDevice before taking its errors. The loss handler already cleared shared while leaving the old device in records to report its loss. Teardown clears latest and returns early, leaving both the device and its unread error in the module. A later takeErrors call receives the retired file's error.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: release only clears the current shared slot
- confidence: sure

## Case teardown leaves a loss reaction attached for each reuse of a live external device
- where: packages/renderer/src/testing/parityDevices.ts:37 (listen)
- scenario: Reuse the same externally supplied device across cases with renderEach and await closeBackends after each case. Teardown removes the event listener and drops the record, but the unresolved gpu.lost promise still retains its reaction and the closed record. Each following case attaches another reaction, growing retained state until the caller loses or destroys its device.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: loss subscription is tied to the disposable case record
- confidence: sure

## An overwritten upload can inherit the draw stride of a different upload through a copied alias
- where: packages/renderer/src/testing/pendingUploads.ts:95 (hold)
- scenario: Upload floats A and then B into an ARRAY_BUFFER before it has any pointers, copying A to a second buffer first. Overwrite B too before setting pointers. The two empty records on the first buffer merge, with B following A, even though A still has live bytes in the second buffer. Draw from that copy at stride 8, then set up the original buffer at stride 16. A's draw mutates the shared stride and marks A read, so subsequent layout settlement skips it and B reports 8. B had no bytes in the copied buffer and should settle at the original buffer's stride.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/uploadStrides.ts
- size: design
- cause: an empty local record can represent an upload still live elsewhere
- confidence: sure

## Reporting a finished comparison can take an error from a frame still drawing
- where: packages/renderer/src/testing/parityHarness.ts:356 (errorsBehind)
- scenario: Finish renderBoth on a device, start a second frame on it, then call report for the first result while the second frame is waiting on readback after raising an uncaptured error. report drains the device's error array and fails the first comparison. The second frame can then pass because renderFrame finds an empty array.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/parityDevices.ts
- size: design
- cause: reporting and in-flight frames share one drainable error array
- confidence: sure

## The recorder gives uniform-buffer commands the value zero
- where: packages/renderer/src/testing/glConstants.ts:51 (GL_CONSTANTS)
- scenario: Use gl.UNIFORM_BUFFER in the upload tracker test that binds and fills a uniform buffer. The test currently supplies 0x8A11 itself because the recorder returns 0 for the native constant. Using the normal typed API records an invalid target and makes a target assertion against gl.UNIFORM_BUFFER accept zero.
- evidence: read
- severity: low
- fix:
- size: line
- cause: omitted uniform-buffer target constant
- confidence: sure

## The fake drops allowed view formats when making a canvas texture
- where: packages/renderer/src/testing/fakeGpuDevice.ts:274 (fakeContexts)
- scenario: Configure the context with format rgba8unorm and viewFormats containing rgba8unorm-srgb, then take the current texture and inspect the recorded texture descriptor. The allowed view format is missing even though the canvas configuration explicitly permits it on the resulting texture.
- evidence: read
- severity: low
- fix:
- size: line
- cause: current texture descriptor omits the configured view formats
- confidence: sure

## An uncaptured GPU error exposes the internal event target as its device
- where: packages/renderer/src/testing/fakeGpuDevice.ts:212 (fakeErrors)
- scenario: Register one uncapturederror listener on two devices and identify which raised an error through event.currentTarget, or remove the listener with event.currentTarget after receiving one error. The fake dispatches from its private EventTarget, so the identity differs from both devices even when the callback was registered on one of them.
- evidence: read
- severity: low
- fix:
- size: function
- cause: events are dispatched from a separate object
- confidence: sure

## Files read

packages/renderer/src/testing/batch.ts
packages/renderer/src/testing/bufferContents.ts
packages/renderer/src/testing/contextGenerations.ts
packages/renderer/src/testing/coverageEdges.ts
packages/renderer/src/testing/drawnReads.ts
packages/renderer/src/testing/fakeGpuDevice.ts
packages/renderer/src/testing/fakeMapping.ts
packages/renderer/src/testing/glConstants.ts
packages/renderer/src/testing/glRecorder.ts
packages/renderer/src/testing/ownDrawPaint.ts
packages/renderer/src/testing/parityDevices.ts
packages/renderer/src/testing/parityHarness.ts
packages/renderer/src/testing/pendingUploads.ts

<!-- done: 8 findings, files read: 13 -->
