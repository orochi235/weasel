## Vertex upload tracking forgets the live buffer binding when the log resets
- where: packages/renderer/src/testing/vertexUploads.ts:53 (createUploadTracker)
- scenario: Configure and upload a tightly packed VBO as in vertexUploads.test.ts, call uploads(), then reset the recorder and update the still-bound VBO with bufferSubData. Reset clears only the log. The tracker assigns the new upload to null and throws despite having already learned that VBO's stride.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/vertexUploads.ts
- size: function
- cause: binding state scoped to one scan
- confidence: sure

## Vertex upload tracking includes floats outside WebGL2 source windows
- where: packages/renderer/src/testing/vertexUploads.ts:38 (payload)
- scenario: Use the recorder's typed WebGL2 context to upload six floats from offset two of a 12-float scratch array with bufferData's source-window overload. The tracker returns all 12 floats. With bufferSubData and an explicit length of zero, it instead returns no floats, although WebGL treats zero as the remainder (also noted in glResources.ts).
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/vertexUploads.ts
- size: function
- cause: incomplete WebGL2 source-window decoding
- confidence: sure

## The vertex upload tracker retains deleted buffer handles
- where: packages/renderer/src/testing/vertexUploads.ts:47 (createUploadTracker)
- scenario: Keep a tracker across frames while geometry is repeatedly created and freed, for example when replacing renderers over the same recorder. Every new VBO with a recorded layout adds a synthetic handle to the strong map. Deleting the VBO and resetting the recorder leave its handle in the map, so it grows with all geometry ever tracked.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/vertexUploads.ts
- size: function
- cause: strong references to historical buffer handles
- confidence: sure

## Stroke comparison edges ignore the mesh origin
- where: packages/renderer/src/testing/trimClip.ts:90 (edgesOf)
- scenario: Compare a stroke on an origin-backed polygon, such as a far-away path from pathFromD brought into the viewport by a translating view. The stroke mesh stores origin-relative vertices, and the renderer restores the mesh origin before applying the view. The helper projects the raw vertices, so offCuts tests proximity to edges displaced from the rendered stroke and reports allowed rasterization differences as failures.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/trimClip.ts
- size: function
- cause: omitted mesh origin in edge projection
- confidence: sure

## Stencil padding reads missing coordinates on a supported implicit-start path
- where: packages/renderer/src/testing/stencilledEvenOdd.ts:19 (stencilledEvenOdd)
- scenario: Pass the PolygonPath from geom's implicitStart.test.ts, which has one L, two coordinate values and an implicit start at its origin. It already defines two endpoints, but the helper reads the explicit endpoint as the start and reads past the coordinate array for the second point. It appends NaNs instead of a finite zero-area contour.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/stencilledEvenOdd.ts
- size: function
- cause: assumes two explicit points before inspecting commands
- confidence: sure

## Files read

packages/renderer/src/testing/rampPosition.ts
packages/renderer/src/testing/recorderCtx.ts
packages/renderer/src/testing/standInKeys.ts
packages/renderer/src/testing/stencilledEvenOdd.ts
packages/renderer/src/testing/trimClip.ts
packages/renderer/src/testing/vertexUploads.ts
packages/renderer/src/testing/wgsl.ts
<!-- done: 5 findings, files read: 7 -->
