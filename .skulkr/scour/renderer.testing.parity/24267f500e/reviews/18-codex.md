## Zero-area polygons add edges to the coverage mask
- where: packages/renderer/src/testing/coverageEdges.ts:72 (coverageEdges)
- scenario: A clipped triangle collapses to three collinear vertices along a 10-pixel segment. The cover builder drops the triangle, but the edge walk still emits its segment because neither offset probe finds coverage. A triangle that covers zero area should contribute no boundary and should not exempt nearby pixels from the trim parity comparison.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: edge candidates and covers use different degeneracy rules
- confidence: sure

## A broken fragment module passes fake pipeline validation
- where: packages/renderer/src/testing/fakeGpuDevice.ts:131 (fakeGpuDevice)
- scenario: Create a vertex module, enable failModules, then create a fragment module and build a render pipeline using both. The fragment reports a compile error, but the pipeline's validation scope resolves to null. A pipeline using a broken fragment module should fail just as one using a broken vertex module does.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: pipeline failure check only inspects the vertex stage
- confidence: sure

## Destroying a mapped buffer leaves all its backing bytes retained
- where: packages/renderer/src/testing/fakeMapping.ts:41 (fakeMappings)
- scenario: A test keeps a GPUBuffer handle to inspect its state after destroy, or retains it through recorded pass calls. The mapping methods still close over the entire fixed-size byte array after destroy. The handle can stay inspectable after destroy without retaining its backing storage.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/fakeGpuDevice.ts
- size: function
- cause: destroy unmaps without releasing the mapping storage
- confidence: sure

## The GL recorder reports a lost context as usable when a renderer attaches
- where: packages/renderer/src/testing/glRecorder.ts:362 (createGLRecorder)
- scenario: Dispatch webglcontextlost on the recorder canvas, then attach a renderer before dispatching webglcontextrestored. WeaselRenderer seeds its loss watcher through WebGLDevice.isContextLost(), but the recorder's unhandled isContextLost call returns undefined. The renderer therefore sees a usable context during the interval in which the fake has already discarded its GL state.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: loss events clear objects without updating the context's loss query
- confidence: sure

## Overlapping parity frames can swap ownership of an uncaptured GPU error
- where: packages/renderer/src/testing/parityHarness.ts:331 (renderFrame)
- scenario: Start renderEach for two backend pairs on the shared device before either readback finishes. The second frame's pipeline validation can emit an uncaptured error while both readbacks are pending. When the first frame finishes, it drains that error and rejects; the frame that caused it can then pass. Each frame's verdict should reflect its own GPU work, or the harness should serialize frame comparisons.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: concurrent frames drain one shared error queue
- confidence: sure

## Releasing the parity device leaves its loss callback able to report into a new case
- where: packages/renderer/src/testing/parityHarness.ts:94 (openDevice)
- scenario: A device is lost for reason unknown and releaseDevice runs before the device.lost promise callback runs. Release aborts the uncaptured-error listener, but the queued loss callback still appends an error. If the next case opens a fresh device and renders, it can fail on the old device's loss even though the old device was released before the callback ran.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: loss callback ignores the release signal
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
<!-- done: 6 findings, files read: 8 -->
