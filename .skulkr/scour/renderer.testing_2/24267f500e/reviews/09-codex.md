## The stencil fill fixture adds visible stroke geometry
- where: packages/renderer/src/testing/stencilledEvenOdd.ts:24 (stencilledEvenOdd)
- scenario: The inner-aligned stroke cases in drawPath.fillStroke.test.ts pass the padded notch to the stroke renderer. The repeated contour has zero fill area, but it still has nonzero stroke length and introduces hundreds of overlapping segments and joins along the notch's first edge. The fixture should force the fill mask through the stencil while preserving the outline used to build the stroke.
- evidence: read
- severity: medium
- fix: packages/renderer/src/drawPath.fillStroke.test.ts
- size: design
- cause: fill-path padding also becomes stroke input
- confidence: sure

## A buffer upload can inherit the stride of an unused VAO
- where: packages/renderer/src/testing/recordedVertices.ts:50 (recordVertexState)
- scenario: Extend the streaming-buffer sequence in vertexUploads.test.ts to configure the same buffer as two floats per vertex in VAO A and three in VAO B. Rebind A, upload and draw, then reset the recorder and upload again while A remains bound. Reading the tracker before the next draw reports three floats per vertex, even though the live VAO still reads two.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/vertexUploads.test.ts
- size: function
- cause: upload stride fallback keyed by buffer instead of active layout
- confidence: sure

## The whole-trim comparison passes when both strokes disappear
- where: packages/renderer/src/testing/trimClip.ts:282 (wholeCases)
- scenario: A regression in the clipped-ribbon path that drops both a full trim and an untrimmed ribbon makes both captures transparent for a case such as the stretched vertex-colored star. The equality assertion passes even though the visible stroke that this test promises to preserve has disappeared. The comparison needs a visible baseline.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/trimClip.ts
- size: line
- cause: equality check without a coverage assertion
- confidence: sure

## The trim comparison excuses pixels next to triangles excluded by the window
- where: packages/renderer/src/testing/trimClip.ts:92 (edgesOf)
- scenario: With the zigzag and `{ end: 0.23 }`, the edge list includes triangles from the final turns even though both builds should omit them. A regression that leaks a fragment near one of their edges, well beyond the end cut, is excused as rasterizer snapping by offCuts. Only triangle edges that can contribute to the comparison should support that exemption.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/trimClip.ts
- size: function
- cause: edge list includes untrimmed geometry outside the clip window
- confidence: sure

## Editing a returned vertex upload changes subsequent tracker reads
- where: packages/renderer/src/testing/vertexUploads.ts:27 (createUploadTracker)
- scenario: A test reads the uploads and normalizes the returned Float32Array in place before comparing its positions. The next call to uploads() returns the normalized data, even though the recorder has received no new GL calls. Each read promises recorded upload data, but the returned writable array aliases the recorder's snapshot.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/vertexUploads.ts
- size: line
- cause: writable upload data aliases recorded arguments
- confidence: sure

## Files read

packages/renderer/src/testing/rampPosition.ts
packages/renderer/src/testing/recordedVertices.ts
packages/renderer/src/testing/recorderCtx.ts
packages/renderer/src/testing/standInKeys.ts
packages/renderer/src/testing/stencilledEvenOdd.ts
packages/renderer/src/testing/trimClip.ts
packages/renderer/src/testing/vertexUploads.ts
packages/renderer/src/testing/wgsl.ts
<!-- done: 5 findings, files read: 8 -->
