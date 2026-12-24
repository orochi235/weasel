## The upload tracker retains deleted vertex buffers
- where: packages/renderer/src/testing/vertexUploads.ts:47 (createUploadTracker)
- scenario: Keep one tracker across frames as documented and render changing meshes that allocate and delete vertex buffers. Each configured handle stays in the stride map after deletion and recorder reset, so the tracker grows with the number of buffers ever seen.
- evidence: read
- severity: low
- size: line
- cause: strong references to buffer handles
- confidence: sure

## The upload tracker loses the bound vertex buffer at recorder reset
- where: packages/renderer/src/testing/vertexUploads.ts:53 (createUploadTracker)
- scenario: Configure and upload a vertex buffer, read uploads, reset the recorder, then call bufferSubData on the still-bound ARRAY_BUFFER. The upload is attributed to null and throws even though the tracker already learned the live buffer's stride.
- evidence: read
- severity: low
- size: function
- cause: binding replay starts from null on each read
- confidence: sure

## The upload tracker drops the payload of a zero-length WebGL window
- where: packages/renderer/src/testing/vertexUploads.ts:40 (payload)
- scenario: A recorder-backed GL test explicitly uses bufferSubData with source offset 2 and length 0 to send the remaining floats. WebGL interprets the zero as the remainder, while the tracker reports an empty upload. The renderer's own writeBuffer guard explicitly accounts for this WebGL convention.
- evidence: read
- severity: low
- size: line
- cause: zero length treated literally
- confidence: sure

## The upload tracker reports the whole source for windowed bufferData
- where: packages/renderer/src/testing/vertexUploads.ts:38 (payload)
- scenario: A recorder-backed GL test configures a two-float position attribute and calls the WebGL2 bufferData overload with a 12-float scratch array, source offset 2 and length 4. The tracker reports six vertices instead of the two uploaded.
- evidence: read
- severity: low
- size: function
- cause: bufferData bypasses source window decoding
- confidence: sure

## The staged vertex reader drops a run when the recorder log is cleared between same-program draws
- where: packages/renderer/src/testing/recorderCtx.ts:105 (stagedVertices)
- scenario: Dispatch and drain a solid batch, clear the returned call array to inspect the next batch independently, then dispatch and drain another solid batch on the same context. The WebGL cache suppresses the redundant useProgram, so the reader starts with a null program and drops the second upload even though its draw used a batch program.
- evidence: read
- severity: low
- size: function
- cause: program replay assumes an unbound initial state
- confidence: sure

## The trim comparison records rebased mesh edges in the wrong screen positions
- where: packages/renderer/src/testing/trimClip.ts:97 (edgesOf)
- scenario: Use a polygon built with PathBuilder.setOrigin to position a stroke on the canvas, then compare its clipped and rebuilt images. The renderer adds the mesh origin before drawing, but the comparison transforms just the relative vertices. Its edge tolerance can reject rasterization differences at real edges and excuse differences near unrelated pixels.
- evidence: read
- severity: low
- size: line
- cause: discarded mesh origin
- confidence: sure

## The cut-position helper ignores supported trim endpoint forms and pacing
- where: packages/renderer/src/testing/trimClip.ts:74 (cutsOf)
- scenario: Compare a curved stroke trimmed with an endpoint such as { length: 40 }, or use a numeric fraction with pace set to anchor. The stroke resolves the first cut at 40 units and the second by anchor pacing. The comparison omits the first cut entirely and locates the second by length fraction, so its curved-cut tolerance is applied at the wrong pixels.
- evidence: read
- severity: low
- size: function
- cause: hard-coded numeric arc-length fractions
- confidence: sure

## Trim paint comparisons keep all temporary WebGL contexts alive until the test ends
- where: packages/renderer/src/testing/trimClip.ts:46 (paint)
- scenario: A cap test renders two fresh contexts for each of five trims. On a browser with an eight-context limit, earlier live contexts are still held when the ninth is requested, so the browser can evict a context or fail allocation. Each render has already copied its pixels before returning, so the context can be released at that point.
- evidence: read
- severity: low
- size: function
- cause: context teardown deferred across independent readbacks
- confidence: likely

## Files read

packages/renderer/src/testing/rampPosition.ts
packages/renderer/src/testing/recorderCtx.ts
packages/renderer/src/testing/standInKeys.ts
packages/renderer/src/testing/stencilledEvenOdd.ts
packages/renderer/src/testing/trimClip.ts
packages/renderer/src/testing/vertexUploads.ts
packages/renderer/src/testing/wgsl.ts
<!-- done: 8 findings, files read: 7 -->
