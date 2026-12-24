## A draw can assign its layout to an upload that it has already overwritten
- where: packages/renderer/src/testing/recordedVertices.ts:119 (recordVertexState)
- scenario: Upload XY triangles with bufferData under a two-float layout, then replace the same buffer with XYZ triangles, switch the pointer to three floats and draw. The tracker reports both uploads as stride three. The first upload had a known two-float layout and its storage never reached the draw.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/vertexUploads.test.ts
- size: function
- cause: draw attribution ignores buffer storage replacement
- confidence: sure

## Equal-sized packed attribute blocks are accepted as one vertex stream
- where: packages/renderer/src/testing/recordedVertices.ts:37 (boundBuffers)
- scenario: Extend the packed-block case in vertexUploads.test.ts to use two vec2 attributes. Store three positions followed by three UVs, with zero byte stride and offsets zero and 24. The tracker reports stride two and yields six apparent vertices for a draw of three. The packed-block ambiguity check should reject this layout just as it does for differently sized blocks.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/vertexUploads.test.ts
- size: function
- cause: comparing stride without tracking pointer offsets
- confidence: sure

## A staged-vertex inspection can miss the batch it flushes
- where: packages/renderer/src/testing/recorderCtx.ts:76 (stagedVertices)
- scenario: After dispatching a single glyph into an open batch, call stagedVertices(ctx, calls.slice()) to inspect a snapshot of the recorder log. The helper flushes into the live log and reads the snapshot, returning no vertices for the glyph it just flushed. The documented drain and read should use the same live log.
- evidence: read
- severity: low
- fix:
- size: design
- cause: independently supplied log and flush context
- confidence: sure

## The retained trim comparison never checks a retained frame
- where: packages/renderer/src/testing/trimClip.ts:324 (stencilCases)
- scenario: The retained-group case compares two fresh renderers, each rendered exactly once by paint. A defect that blanks the trimmed stroke when the next frame composites the retained image passes this case. Render the same retained command twice before disposing either renderer and compare the frame that reuses the retained image.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the comparison discards the renderer after the initial render
- confidence: sure

## Frame comparison silently discards a trailing partial pixel
- where: packages/renderer/src/testing/trimClip.ts:138 (offCuts)
- scenario: Compare two equally truncated RGBA readbacks using subarray(0, px.length - 1), with a color difference in the last available pixel. The missing alpha becomes undefined and Math.max turns the pixel difference into NaN, so the helper reports no mismatch. Equal-length buffers with incomplete pixels should be rejected.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/trimClip.test.ts
- size: line
- cause: frame validation only checks equal lengths
- confidence: sure

## Curved cut bands omit the polygon's origin
- where: packages/renderer/src/testing/trimCutBands.ts:68 (trimCutBands)
- scenario: Compare an open cubic authored in local coordinates with a PolygonPath origin placing it 60 pixels to the right. The ribbon polyline is in local coordinates, but the painted ribbon includes its origin. The tolerance band remains around the untranslated cut and can falsely fail the comparison for differences on the actual cut.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: projection skips the ribbon's origin
- confidence: sure

## Curved cut bands assume isotropic stroke width for nonmetric ribbons
- where: packages/renderer/src/testing/trimCutBands.ts:53 (trimCutBands)
- scenario: Compare a round-capped open cubic with a world-unit width of 10 under a view scaling X by 2 and Y by 1. With no ribbon metric the rendered round cap is an ellipse with radii 10 and 5. The band instead uses a circle with radius about 7.07, so pixels along the actual cut outline can be judged against the wrong boundary.
- evidence: read
- severity: low
- fix:
- size: function
- cause: determinant scale applied to a world-space cap under anisotropic projection
- confidence: sure

## Files read

packages/renderer/src/testing/rampPosition.ts
packages/renderer/src/testing/recordedProgramState.ts
packages/renderer/src/testing/recordedVertices.ts
packages/renderer/src/testing/recorderCtx.ts
packages/renderer/src/testing/standInKeys.ts
packages/renderer/src/testing/stencilledEvenOdd.ts
packages/renderer/src/testing/stencilledOutline.ts
packages/renderer/src/testing/trimClip.ts
packages/renderer/src/testing/trimCutBands.ts
packages/renderer/src/testing/trimRibbonEdges.ts
packages/renderer/src/testing/vertexUploads.ts
packages/renderer/src/testing/wgsl.ts

<!-- done: 7 findings, files read: 12 -->
