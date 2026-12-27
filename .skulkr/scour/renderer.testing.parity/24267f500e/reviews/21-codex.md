## An empty polygon hides the boundaries of other polygons
- where: packages/renderer/src/testing/coverageEdges.ts:31 (coverOf)
- scenario: Build a coverage comparison with a normal rectangle and an empty polygon, such as an empty result retained while collecting clipped polygons. The empty input produces no sides and infinite bounds, so spanIn treats it as covering every probe. All the rectangle's edges disappear. Empty coverage should leave the rectangle's edges intact.
- evidence: read
- severity: low
- fix:
- size: line
- cause: zero-area check admits a polygon with zero longest side
- confidence: sure

## A collapsed triangle supplies edges despite covering no pixels
- where: packages/renderer/src/testing/coverageEdges.ts:72 (coverageEdges)
- scenario: Pass a collapsed triangle with vertices (0,0), (10,0), and (20,0), for example a stroke triangle collapsed by the affine view applied in edgesOf. It contributes no cover but emits the collinear segments as coverage edges, so offCuts can excuse a pixel discrepancy near them even though there is no coverage boundary.
- evidence: read
- severity: low
- fix:
- size: function
- cause: rejected covers still supply candidate edges
- confidence: sure

## A broken fragment module passes fake pipeline creation
- where: packages/renderer/src/testing/fakeGpuDevice.ts:131 (createRenderPipeline)
- scenario: Create a good vertex module, enable failModules, create a fragment module, and use both in a pipeline inside a validation scope. The fake pops a null error despite the fragment compilation failure. Separate stage modules are valid in a pipeline descriptor, and the fake promises to refuse any pipeline made from a failed module.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: pipeline validation checks only the vertex stage
- confidence: sure

## The WebGL recorder reports no context loss even between loss and restoration events
- where: packages/renderer/src/testing/glRecorder.ts:283 (createGLRecorder)
- scenario: Dispatch webglcontextlost on the recorder's canvas as the existing tests do, then query gl.isContextLost() or WebGLDevice.isContextLost(). The recorder falls through to undefined, which WebGLDevice turns into false. A renderer constructed during that interval therefore misses the native loss state it uses at initialization.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: loss events clear selected state without tracking whether the context is lost
- confidence: sure

## Context restoration retains old program handles and their location tables
- where: packages/renderer/src/testing/glRecorder.ts:283 (createGLRecorder)
- scenario: Record a program with uniform locations or bound attributes, dispatch context loss and restoration, and reset the recorder. The location tables still strongly retain the old program and will return its old locations. Repeating this with newly compiled programs grows those tables even though context loss invalidates the earlier programs.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/recordedProgramState.ts
- size: function
- cause: program location tables omitted from loss cleanup
- confidence: sure

## A draw consumes pending uploads outside the vertices it reads
- where: packages/renderer/src/testing/pendingUploads.ts:77 (consume)
- scenario: Fill two nonoverlapping triangles in one vertex buffer with separate bufferSubData calls, then issue drawArrays(TRIANGLES, 0, 3) followed by drawArrays(TRIANGLES, 3, 3). The first recorded draw claims both uploads, and the second claims neither, even though the second upload is only read by the second draw.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/recordedVertices.ts
- size: design
- cause: pending uploads are consumed by buffer identity alone
- confidence: sure

## Concurrent parity frames can take each other's uncaptured errors
- where: packages/renderer/src/testing/parityHarness.ts:331 (renderFrame)
- scenario: Open two pairs and start renderEach on both before awaiting either. If the second pair dispatches an uncaptured pipeline error while the first waits for its readback, and the first readback completes first, the first frame fails with the second pair's error and the second can succeed. The frame error check should associate diagnostics with the frame that raised them or enforce a single in-flight frame.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: concurrent frames drain a shared error array
- confidence: sure

## Release can still record a queued loss from the released device
- where: packages/renderer/src/testing/parityHarness.ts:94 (openDevice)
- scenario: Lose the shared device and call releaseDevice before its lost promise callback runs. The release aborts uncaptured-error listening, but the pending callback still appends the released device's loss to the shared errors array. A new case can report the retired device's loss as its own.
- evidence: read
- severity: low
- fix:
- size: line
- cause: loss callback ignores the aborted listener signal
- confidence: sure

## Render-pass recordings can retain live iterable dynamic offsets
- where: packages/renderer/src/testing/fakeGpuDevice.ts:106 (renderPass)
- scenario: Call setBindGroup with a Set of dynamic offsets, then clear and refill the Set for the next call. The WebGPU overload accepts an iterable and consumes the original offsets immediately. The fake retains the Set by identity through recordedArg, so inspecting the first call now gives the second call's offsets.
- evidence: read
- severity: low
- fix:
- size: function
- cause: array snapshots omit non-array iterable arguments
- confidence: sure

## Reusing a texture size descriptor changes the fake's earlier creation record
- where: packages/renderer/src/testing/fakeGpuDevice.ts:85 (texture)
- scenario: Create a 64×64 texture using a size object, then change that object's width to 128 and use it to create a second texture. The first fake texture still reports width 64, while fake.textures[0].desc.size reports width 128. The creation record should preserve the extent the first texture was created with.
- evidence: read
- severity: low
- fix:
- size: line
- cause: shallow copy aliases the caller's extent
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

<!-- done: 10 findings, files read: 8 -->
