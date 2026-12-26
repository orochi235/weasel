## A partial draw claims uploads that it never reads
- where: packages/renderer/src/testing/recordedVertices.ts:81 (draw)
- scenario: Populate two triangles in separate subuploads of one enabled attribute buffer, draw vertices 0–2 with a setup program, then draw vertices 3–5 with a batch program. The first draw claims both uploads because consumption only checks the bound buffers and whether the count is zero. The second draw has no upload to attribute to the batch, even though it is the first reader of the second subupload.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/pendingUploads.ts
- size: design
- cause: consumption tracks buffers without the byte ranges the draw reads
- confidence: sure

## Deleting a buffer discards uploads still reachable through an unbound VAO
- where: packages/renderer/src/testing/recordedVertices.ts:107 (record)
- scenario: Upload a triangle and install its enabled position pointer in a VAO. Bind the default VAO, delete the buffer, then rebind the original VAO and draw. WebGL retains the buffer through the attachment in the unbound VAO. The recorder keeps the pointer in that VAO but drops the pending upload on deletion, so the later draw records no vertices from it.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/pendingUploads.ts
- size: design
- cause: deletion drops pending bytes before all VAO references are gone
- confidence: sure

## Linked attribute locations ignore explicit GLSL locations
- where: packages/renderer/src/testing/recordedProgramState.ts:14 (link)
- scenario: Compile and attach a vertex shader declaring a used position at layout(location = 3), then bind that name to 0 before linking, as the renderer does with a_position. The linked shader uses 3, but the recorder reports 0. A test tracing the resulting attribute binding can therefore approve a configuration different from the one the browser runs.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/glRecorder.ts
- size: design
- cause: linking snapshots API bindings without considering shader declarations
- confidence: sure

## Trim route checks count program binds without any draw
- where: packages/renderer/src/testing/trimClip.ts:54 (paint)
- scenario: The trimmed-ribbon setup selects its program to set uniforms, then a regression drops the subsequent draw and falls back to the rebuilt stroke. The frame can still match the reference pixel for pixel and report programs = 1, letting the cap and paint cases pass without exercising a clipped-ribbon draw.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: program selection is used as a proxy for a draw
- confidence: sure

## The curved-cut band models the rebuilt cap with the curve tangent
- where: packages/renderer/src/testing/trimCutBands.ts:80 (trimCutBands)
- scenario: Use the curved fixture with a square cap and a trim ending between flattening vertices. The rebuilt run replaces its final point with the exact curve point, then orients its cap using the segment from the preceding flattening vertex to that point. The band instead orients the rebuilt cap along the exact Bézier tangent. Its drift and outline can consequently excuse unrelated pixels or miss the actual cap displacement.
- evidence: read
- severity: low
- fix:
- size: function
- cause: analytic tangent substituted for the rebuilt mesh's terminal chord
- confidence: sure

## Clipped triangles that collapse to a line contribute phantom coverage edges
- where: packages/renderer/src/testing/trimRibbonPolygons.ts:35 (trimRibbonPolygons)
- scenario: An open ribbon triangle has two vertices at the same trim length and its third outside the window. Set the range bound to the shared length. The clip returns both on-boundary vertices twice and passes the vertex-count filter. It covers no area, but coverageEdges still iterates the original polygon edges and can hand offCuts a line near which a real pixel difference is excused.
- evidence: read
- severity: low
- fix:
- size: function
- cause: vertex count is checked without checking clipped area
- confidence: sure

## The stencil comparison can pass with its curved clip ignored by both renders
- where: packages/renderer/src/testing/trimClip.ts:346 (stencilCases)
- scenario: A regression makes both the clipped-ribbon render and the CPU reference ignore ROUND_CLIP. Both still ink the zigzag, and the full-frame comparison accepts their matching pixels outside the clip. The curved-clip cases have no independent probe for coverage outside the clip or check that the clip went through the stencil.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: both comparator arms depend on the same clip with no independent assertion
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
packages/renderer/src/testing/vertexUploads.ts
packages/renderer/src/testing/wgsl.ts

<!-- done: 7 findings, files read: 15 -->
