## The fake GPU accepts a pipeline whose fragment module failed compilation
- where: packages/renderer/src/testing/fakeGpuDevice.ts:131 (createRenderPipeline)
- scenario: Create a valid vertex module, enable failModules for the fragment module, then create a pipeline from both in a validation scope. The scope returns null because the fake checks only the vertex module. This bypasses the failure injection promised for pipelines made from a broken module.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/fakeGpuDevice.ts
- size: line
- cause: fragment module omitted from validation
- confidence: sure

## Recorded GPU attachment views change when their creation descriptor is reused
- where: packages/renderer/src/testing/fakeGpuDevice.ts:94 (texture)
- scenario: Create a view with a descriptor selecting array layer 0, use it in a pass, then change the descriptor to select layer 1 for a second view. The first pass still holds the first view but its recorded descriptor now reports layer 1. A view's layer selection should stay as it was when created.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/fakeGpuDevice.ts
- size: line
- cause: retained mutable view descriptor
- confidence: sure

## A shallow crossing extends an edge into the interior of the union
- where: packages/renderer/src/testing/coverageEdges.ts:78 (coverageEdges)
- scenario: Use a rectangle spanning x=0 to 40 and y=0 to 10 and a convex polygon extending from y=-10 to a bottom side that slopes from (0,-0.02) to (40,0.02). The union's top edge follows the rectangle only up to x=20, but its outside probe at y=-1/256 remains uncovered until about x=23.85. The returned rectangle edge therefore masks pixels near a several-pixel internal seam in the trim parity comparison.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/coverageEdges.ts
- size: design
- cause: probe displacement is amplified at shallow crossings
- confidence: likely

## The GL recorder lets a framebuffer from before context loss become bound again
- where: packages/renderer/src/testing/glRecorder.ts:211 (recordFramebuffers.bind)
- scenario: Keep a framebuffer, dispatch the lost and restored events as the recorder tests do, then bind the old handle to DRAW_FRAMEBUFFER. The recorder correctly clears the original binding on loss but then reports the stale handle as DRAW_FRAMEBUFFER_BINDING. A WebGL context rejects the old object, leaving its current binding unchanged. A restore test can therefore miss a renderer reusing an invalid framebuffer.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/glRecorder.ts
- size: function
- cause: framebuffer binding does not track handle lifetime
- confidence: sure

## Relinking a program leaves its old uniform locations valid in the recorder
- where: packages/renderer/src/testing/glRecorder.ts:324 (createGLRecorder)
- scenario: Link a program, look up a uniform location, then relink it successfully and look up the same uniform. The recorder returns the first link's exact location token again, even though successful WebGL relinking invalidates locations from the previous link. The attribute cache is refreshed on that same link call.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/glRecorder.ts
- size: line
- cause: linking never clears per-program uniform locations
- confidence: sure

## A draw consumes uploads from vertex ranges it never reads
- where: packages/renderer/src/testing/pendingUploads.ts:73 (consume)
- scenario: With an enabled vec2 pointer, upload vertices 0 through 2 at byte 0 and vertices 3 through 5 at byte 24, then issue drawArrays(TRIANGLES, 0, 3) and drawArrays(TRIANGLES, 3, 3). The first draw is credited with both uploads and deletes the second draw's pending data. stagedVertices can consequently credit geometry to the wrong program when those draws use different programs.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/pendingUploads.ts, packages/renderer/src/testing/recordedVertices.ts
- size: design
- cause: consumption keys on buffer identity and ignores the draw range
- confidence: sure

## A recovered parity device's first frame can fail on the previous device's loss
- where: packages/renderer/src/testing/parityHarness.ts:331 (renderFrame)
- scenario: Open a pair, lose its device, and open a replacement pair through openBackends after the loss handler runs. With no intervening takeErrors or global teardown, a successful frame on the replacement fails with the old device's loss message. The device cache already moved to a new GPUDevice, but the frame still drains errors from the previous one.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/parityHarness.ts
- size: design
- cause: error collection is shared across device generations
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
<!-- done: 7 findings, files read: 8 -->
