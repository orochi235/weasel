## Vertex upload tracking reads the entire source of a ranged bufferData call
- where: packages/renderer/src/testing/vertexUploads.ts:38 (payload)
- scenario: A recorder test allocates a position buffer with bufferData(ARRAY_BUFFER, scratch, DYNAMIC_DRAW, 4, 6) and sets a two-float attribute. The tracker reports all of scratch, although GL uploaded only floats 4 through 9. A test comparing vertex positions can read the unused prefix or tail as geometry.
- evidence: read
- severity: low
- size: function
- cause: source-range overload handled only for bufferSubData
- confidence: sure

## Upload readers treat an explicit zero length as an empty upload
- where: packages/renderer/src/testing/vertexUploads.ts:40 (payload), packages/renderer/src/testing/recorderCtx.ts:88 (batchUpload)
- scenario: A recorder test uploads a scratch array with bufferSubData(ARRAY_BUFFER, 0, scratch, 4, 0). WebGL's zero length means all elements after the source offset. Both readers return an empty view, so recorded geometry disappears from the assertion.
- evidence: read
- severity: low
- size: line
- cause: zero-length sentinel treated as literal length
- confidence: sure

## Upload tracking forgets the current array-buffer binding at reset
- where: packages/renderer/src/testing/vertexUploads.ts:54 (createUploadTracker)
- scenario: Bind a position buffer, configure its pointer, call uploads(), and reset the recorder. Update that still-bound buffer with bufferSubData and call uploads() again. Reset clears the call log only, but the tracker associates the upload with null and throws despite having seen the buffer's pointer.
- evidence: read
- severity: low
- size: function
- cause: array-buffer binding state initialized per scan
- confidence: sure

## The upload tracker retains deleted buffer handles
- where: packages/renderer/src/testing/vertexUploads.ts:47 (createUploadTracker)
- scenario: A multi-frame recorder test keeps a tracker while creating and deleting a fresh vertex buffer each frame. Even after resets discard the calls and the buffer is deleted, its handle remains strongly reachable in strides. The map grows with total allocations rather than live buffers.
- evidence: read
- severity: low
- size: line
- cause: strong map keys for retired buffer objects
- confidence: sure

## An incidental layout change retroactively changes the stride of earlier uploads
- where: packages/renderer/src/testing/vertexUploads.ts:65 (createUploadTracker)
- scenario: A recorder test reuses a streaming buffer to draw two-float positions, then uploads three-float positions to that same buffer and reconfigures the attribute for a second draw. Both uploads are reported with stride 3 because the first pass overwrites the buffer's stride before either pending upload is emitted. The first upload should retain stride 2.
- evidence: read
- severity: low
- size: function
- cause: all uploads resolved against the final pointer per buffer
- confidence: sure

## The stencil fixture can remain batchable when a path starts with a repeated point
- where: packages/renderer/src/testing/stencilledEvenOdd.ts:19 (stencilledEvenOdd)
- scenario: Use the helper with pathFromD('M 10 10 L 10 10 L 50 10 L 50 50 L 10 50 Z'), as a test of SVG input containing a duplicate anchor. All of the added points coincide, and the crossing resolver excludes zero-length edges from its work count. The square can still be triangulated and batched, so the fixture fails to force the stencil.
- evidence: read
- severity: low
- size: function
- cause: padding assumes the first two coordinate pairs are distinct
- confidence: sure

## The cut-location helper throws for an empty parsed path
- where: packages/renderer/src/testing/trimClip.ts:75 (cutsOf)
- scenario: Call cutsOf(pathFromD(''), { end: 0.5 }) when adding an empty SVG stroke case. pointAlongPath returns null for this documented empty polygon and reading its point throws. An empty path has no cut locations.
- evidence: read
- severity: low
- size: line
- cause: unchecked nullable path station
- confidence: sure

## Files read

packages/renderer/src/testing/rampPosition.ts
packages/renderer/src/testing/recorderCtx.ts
packages/renderer/src/testing/standInKeys.ts
packages/renderer/src/testing/stencilledEvenOdd.ts
packages/renderer/src/testing/trimClip.ts
packages/renderer/src/testing/vertexUploads.ts
packages/renderer/src/testing/wgsl.ts

<!-- done: 7 findings, files read: 7 -->
