## A point-sized clipped triangle can erase whole coverage edges
- where: packages/renderer/src/testing/coverageEdges.ts:31 (coverOf)
- scenario: trimRibbonPolygons can emit three copies of one vertex when a trim bound lands exactly on that triangle's only surviving vertex. The polygon has zero area and zero longest side, so the strict comparison accepts it with no half-planes. An offset edge probe whose bounding box crosses that point's slack box is then marked covered along its entire length. For the quad in coverageEdges.test.ts, adding [10, -1/256, 10, -1/256, 10, -1/256] hides the edge at y = 0.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: zero area compared strictly against zero
- confidence: sure

## A triangle clipped to a line contributes a false coverage edge
- where: packages/renderer/src/testing/coverageEdges.ts:72 (coverageEdges)
- scenario: trimRibbonPolygons can retain a triangle's two equal-length vertices on the trim bound and duplicate them where its edges cross the bound. If no surviving triangle covers that collapsed side, both probes are uncovered and the side is reported twice even though it bounds no ink. offCuts then excuses pixel differences along that side.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: edge candidates include zero-area polygons
- confidence: sure

## A failed fragment module can pass fake pipeline validation
- where: packages/renderer/src/testing/fakeGpuDevice.ts:128 (createRenderPipeline)
- scenario: Create and cache a vertex module, enable failModules, then create a replacement fragment module and build a pipeline from the two. Popping the validation scope returns null although failModules promises that a pipeline using any failed module reports an error.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: only vertex module inspected
- confidence: sure

## Fake texture views retain the caller's mutable descriptor
- where: packages/renderer/src/testing/fakeGpuDevice.ts:94 (createView)
- scenario: Reuse a GPUTextureViewDescriptor to create views of mip levels 0 and 1 by changing baseMipLevel between calls. The first view's recorded descriptor now identifies mip 1, even when inspected through a previously recorded render pass. Each view should keep the descriptor it was created with.
- evidence: read
- severity: low
- fix:
- size: line
- cause: descriptor retained by reference
- confidence: sure

## The GL recorder still reports a live context during context loss
- where: packages/renderer/src/testing/glRecorder.ts:283 (createGLRecorder)
- scenario: Dispatch webglcontextlost on the recorder canvas, then construct a WeaselRenderer over the context before webglcontextrestored. The new renderer missed the loss event and its initial WebGLDevice.isContextLost() check sees undefined, so the recorder permits initialization and draws on a lost context. The existing loss test constructs the renderer before dispatch and exercises its listener instead of the GL query.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: loss resets resource state without tracking context status
- confidence: sure

## The GL recorder can rebind a framebuffer from before context loss
- where: packages/renderer/src/testing/glRecorder.ts:209 (recordFramebuffers)
- scenario: Extend the recorder's context-loss test by binding its old framebuffer after restore, just as that test rebinds its old texture. DRAW_FRAMEBUFFER_BINDING returns the stale framebuffer even though restoration invalidated the handle. A test can therefore miss a renderer reusing an invalid target.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: framebuffer bindings reset without invalidating handles
- confidence: sure

## Program location tables retain abandoned programs across GL context restores
- where: packages/renderer/src/testing/glRecorder.ts:283 (createGLRecorder)
- scenario: Repeatedly restore a renderer on one recorder, allowing each restore to build new programs and then calling recorder.reset() between cycles. Locations for the lost programs stay in the recorder's strong uniform and attribute maps even when their recorded calls and renderer references have been dropped.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/recordedProgramState.ts
- size: function
- cause: program registries omitted from context loss reset
- confidence: sure

## A released device can report its loss into a later parity case
- where: packages/renderer/src/testing/parityHarness.ts:94 (openDevice)
- scenario: After parityDevice resolves, trigger a non-destroyed loss and call releaseDevice in the same turn. The old device's lost handler runs in a later microtask and pushes into the shared errors array after release aborted its listeners. A later frame on a newly requested device can fail with the released device's loss.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: loss callback ignores the listener's abort signal
- confidence: sure

## Overlapping parity frames can blame an uncaptured error on the wrong frame
- where: packages/renderer/src/testing/parityHarness.ts:323 (renderFrame)
- scenario: Start renderEach on two open pairs sharing a device. The first has a clean readback, and a custom pipeline in the second is refused and raises uncaptured while both await mapping. If the first resumes before the second, it consumes the shared error and fails, and the second returns its readback without the error. The unit suite already opens multiple pairs on one device.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: per-frame error check drains a device-global queue
- confidence: sure

## An in-flight readback can complete after its parity pair has been closed
- where: packages/renderer/src/testing/parityHarness.ts:327 (renderFrame)
- scenario: Start renderEach and call closeBackends while the submitted readback buffer is awaiting mapAsync. Closing disposes the renderers and clears errors but keeps the shared device alive. If the already-submitted copy maps successfully, the frame returns success after teardown and can also drain errors raised by the next case.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pair lifetime checked only before awaiting readback
- confidence: sure

## A later draw assigns its stride to a fully overwritten ambiguous upload
- where: packages/renderer/src/testing/pendingUploads.ts:78 (consume)
- scenario: Upload the packed attribute blocks from vertexUploads.test.ts with their ambiguous layout, then replace the buffer data and draw it through a VAO with a single interleaved stride. cover retains the old upload with no surviving pieces because its stride is null. consume stamps the draw's numeric stride on that old upload, so the upload tracker can now decode the original packed data as interleaved even though this draw read none of it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: draw stride assigned to entries with no surviving bytes
- confidence: sure

## Files read

packages/renderer/src/testing/batch.ts
packages/renderer/src/testing/coverageEdges.ts
packages/renderer/src/testing/fakeGpuDevice.ts
packages/renderer/src/testing/fakeMapping.ts
packages/renderer/src/testing/glRecorder.ts
packages/renderer/src/testing/ownDrawPaint.ts
packages/renderer/src/testing/parityHarness.ts
packages/renderer/src/testing/pendingUploads.ts

<!-- done: 11 findings, files read: 8 -->
