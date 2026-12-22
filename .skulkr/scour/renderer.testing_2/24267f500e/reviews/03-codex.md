## Stencil padding adds a stroked contour to aligned-stroke fixtures
- where: packages/renderer/src/testing/stencilledEvenOdd.ts:19 (stencilledEvenOdd)
- scenario: The inner-stroke case in packages/renderer/src/drawPath.fillStroke.test.ts strokes stencilledEvenOdd(notch()). The added contour has zero fill area, but stroking its back-and-forth segments generates stroke geometry along the first edge hundreds of times. The fixture changes the stroke submitted to the renderer when its purpose is to change the fill's stencil route.
- evidence: read
- severity: low
- fix: packages/renderer/src/drawPath.fillStroke.test.ts
- size: design
- cause: fill-neutral padding is visible to the stroker
- confidence: sure

## Edge comparison drops the mesh origin
- where: packages/renderer/src/testing/trimClip.ts:92 (edgesOf)
- scenario: Use a polygon created with PathBuilder.setOrigin at (80, 40) and local vertices starting near (0, 0). The stroke meshes carry (80, 40) separately and the renderer applies it before the view transform. The comparison transforms only the local vertex offsets, so it can reject allowed rasterization differences on the real edges and excuse differences elsewhere.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/trimClip.ts
- size: function
- cause: mesh origin omitted from screen projection
- confidence: sure

## Edge comparison accepts screen-pixel widths without resolving them
- where: packages/renderer/src/testing/trimClip.ts:83 (edgesOf)
- scenario: Pass the same width: { px: 9 } stroke used by metricCases directly to edgesOf. CommandStroke accepts it, but the cast passes that object to the stroke builders that take numeric widths. The caller in metricCases has to replace the width manually to get the geometry the helper promises.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/trimClip.ts
- size: design
- cause: a cast hides the distinction between command and tessellator strokes
- confidence: sure

## The CPU reference still requires the trimmed-ribbon shader to compile
- where: packages/renderer/src/testing/trimClip.ts:50 (paint)
- scenario: Call paint with clip=false, as capCases does for every CPU reference. The helper disables the trim route and then immediately asks the lazy variant for its trimmed shader anyway. A trimmed-shader compile failure prevents collecting CPU reference pixels even though this render would never use that shader.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/trimClip.ts
- size: function
- cause: eager shader lookup for instrumentation
- confidence: sure

## Upload tracking loses the active buffer at recorder reset
- where: packages/renderer/src/testing/vertexUploads.ts:53 (createUploadTracker)
- scenario: Bind one ARRAY_BUFFER, configure a tightly packed float attribute as in vertexUploads.test.ts, upload and read the first frame. Reset the recorder and update the same still-bound buffer with bufferSubData. WebGL keeps the binding across the log reset, but the tracker starts the second read at null and throws that the buffer never had a pointer.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/vertexUploads.ts
- size: function
- cause: call-log boundaries treated as binding resets
- confidence: sure

## Upload tracking retains deleted buffer handles for its lifetime
- where: packages/renderer/src/testing/vertexUploads.ts:47 (createUploadTracker)
- scenario: Keep a tracker across frames while rendering changing path meshes that are uploaded and then evicted by GLMeshCache. The cache deletes their GL buffers, but each frame read leaves those handles strongly referenced in strides. Repeated mesh turnover grows the tracker even with a bounded mesh cache.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/vertexUploads.ts
- size: function
- cause: strong stride cache ignores buffer deletion
- confidence: sure

## An explicit zero upload length is read as an empty window
- where: packages/renderer/src/testing/vertexUploads.ts:40 (payload)
- scenario: Record WebGL2 bufferSubData with a Float32Array, source offset 2 and length 0. The overload defines zero as copying the remainder of the source from offset 2. The tracker returns no floats, as does the duplicate batch reader.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/recorderCtx.ts
- size: line
- cause: explicit zero is treated as a literal element count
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
