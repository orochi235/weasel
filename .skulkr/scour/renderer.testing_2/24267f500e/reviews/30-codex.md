## Upload stride depends on when the last attribute is disabled
- where: packages/renderer/src/testing/recordedVertices.ts:69 (setEnabled)
- scenario: Configure one buffer with a tightly packed vec2 and a tightly packed vec3 at separate offsets. Enable both, upload, then disable both before querying the upload tracker. The upload keeps the vec3 stride if that attribute was disabled last. An upload made after both were disabled reports an ambiguous stride for the same layout because it looks at both configured pointers.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: enable changes and writes use different reader selection
- confidence: sure

## Attributes with different instance divisors get a single reported stride
- where: packages/renderer/src/testing/recordedLayout.ts:95 (strideOf)
- scenario: Interleave two vec2 attributes at offsets 0 and 8 in a 16-byte record and use instance divisors 1 and 2. The tracker reports one four-float stride for the instance records even though instance 1 reads the second record for the first attribute and the first record for the other.
- evidence: read
- severity: low
- fix:
- size: line
- cause: distinct nonzero divisors reduced to the same boolean
- confidence: sure

## Descriptor snapshots promise class methods they discard
- where: packages/renderer/src/testing/recordedArg.ts:34 (recordedDescriptor)
- scenario: Pass a class implementing GPUBufferDescriptor with size, usage, and a resize method to recordedDescriptor. The returned type still exposes resize, so calling it typechecks and throws because the snapshot only contains data members. The return type should describe the snapshot's normalized shape.
- evidence: read
- severity: low
- fix:
- size: design
- cause: normalized dictionaries cast back to the caller's subtype
- confidence: sure

## A shader field name can make an unused vertex input appear active
- where: packages/renderer/src/testing/vertexInputs.ts:100 (vertexInputs)
- scenario: Declare an unused input named color and a struct uniform with its own color field. If the shader reads the uniform's color to calculate gl_Position, token counting marks the unrelated input active. The recorder returns a location for it and can attribute an upload to a draw that never reads it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: member selectors counted as references to global shader inputs
- confidence: sure

## Watching an already-selected program misses its draws
- where: packages/renderer/src/testing/watchDraws.ts:22 (watchDraws)
- scenario: Bind a linked program, start watching it, then issue a nonempty draw without rebinding. The watcher reports no program because its local current state starts at null. It should report the program already selected when watching began.
- evidence: read
- severity: low
- fix:
- size: function
- cause: watcher starts with synthetic program state
- confidence: sure

## Starting another draw watcher on the same context throws
- where: packages/renderer/src/testing/watchDraws.ts:26 (watchDraws)
- scenario: Start one watcher, draw a frame, then start another watcher to count draws during the next frame. Standard WebGL draw methods are inherited. The first watcher installs nonconfigurable, nonwritable own properties, so the second throws when redefining drawArrays after already replacing useProgram.
- evidence: read
- severity: low
- fix:
- size: function
- cause: permanent method wrappers
- confidence: sure

## Multi-frame trim comparisons report draws from earlier frames
- where: packages/renderer/src/testing/trimClip.ts:55 (paint)
- scenario: The retained-group stencil case renders twice. The first frame draws the trim and the second composites cached pixels. The returned program count is still one because the watcher covers both renders, while the pixels and retained stats describe the second alone. The helper's documented last-frame result should report zero trim programs on the cache hit, and the test should check the warm-up draw separately.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: one watcher accumulates across all frames
- confidence: sure

## A deleted vertex buffer or array can be rebound in the recorder
- where: packages/renderer/src/testing/recordedVertices.ts:161 (recordVertexState.record)
- scenario: Delete a buffer after use, then accidentally bind its retained handle again before uploading. The recorder accepts the bind and attributes the upload to that buffer. Deleting and rebinding a VAO likewise creates a fresh recorded layout for the same handle. WebGL rejects those binds and keeps the previous binding.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/glRecorder.ts
- size: line
- cause: deletion clears bindings without invalidating handles
- confidence: sure

## Files read

packages/renderer/src/testing/rampPosition.ts
packages/renderer/src/testing/recordedArg.ts
packages/renderer/src/testing/recordedLayout.ts
packages/renderer/src/testing/recordedProgramState.ts
packages/renderer/src/testing/recordedVertices.ts
packages/renderer/src/testing/recorderCtx.ts
packages/renderer/src/testing/sameGpu.ts
packages/renderer/src/testing/standInKeys.ts
packages/renderer/src/testing/stencilledEvenOdd.ts
packages/renderer/src/testing/stencilledOutline.ts
packages/renderer/src/testing/trimClip.ts
packages/renderer/src/testing/trimCutBands.ts
packages/renderer/src/testing/trimRibbonPolygons.ts
packages/renderer/src/testing/uploadStrides.ts
packages/renderer/src/testing/vertexInputs.ts
packages/renderer/src/testing/vertexUploads.ts
packages/renderer/src/testing/watchDraws.ts
packages/renderer/src/testing/wgsl.ts

<!-- done: 8 findings, files read: 18 -->
