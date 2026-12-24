## A draw with zero work consumes pending vertex uploads
- where: packages/renderer/src/testing/recordedVertices.ts:116 (recordVertexState)
- scenario: Upload a buffer, bind its enabled attributes, issue drawArrays with count 0 under a setup program, then draw a nonempty batch with the same buffer. The empty draw finalizes the upload's stride and stagedVertices attributes the upload to the setup program. The first draw that reads the buffer is the nonempty batch. A zero-instance draw has the same problem.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/recordedVertices.ts
- size: function
- cause: draw attribution ignores count and instance count
- confidence: sure

## Packed attributes yield incorrect floats-per-vertex values
- where: packages/renderer/src/testing/recordedVertices.ts:89 (recordVertexState)
- scenario: In a GL recorder test, put three RGBA8 colors in a Float32Array-backed scratch buffer by writing the bytes through its Uint8Array view. Upload the scratch array and bind a tightly packed, normalized UNSIGNED_BYTE attribute with four components. Each color takes one float-sized word, but the upload tracker reports stride 4.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/recordedVertices.ts
- size: function
- cause: tight packing assumes four bytes per attribute component
- confidence: sure

## Equal-width planar attribute blocks are reported as interleaved vertices
- where: packages/renderer/src/testing/recordedVertices.ts:31 (boundBuffers)
- scenario: Adapt the packed-block upload in vertexUploads.test.ts to contain three XY pairs followed by three UV pairs, both enabled with size 2, byte stride 0, and offsets 0 and 24. The tracker returns stride 2 for all 12 floats, making a three-vertex upload look like six vertices. The two blocks cannot be read as one vertex stream with that stride and should be reported as ambiguous.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/recordedVertices.ts
- size: function
- cause: layout comparison discards offsets and tight-packing information
- confidence: sure

## Curved trim bands ignore the path's coordinate origin
- where: packages/renderer/src/testing/trimCutBands.ts:68 (trimCutBands)
- scenario: Build an open cubic with PathBuilder.setOrigin and trim it halfway. clipRibbon's polyline points are relative to the origin, as are the curve and chord positions computed from them. The band projects the local points as world points, shifting both cap outlines by the transformed origin. offCuts can flag expected drift at the real cap or excuse unrelated differences at the displaced band.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/trimCutBands.ts
- size: line
- cause: missing origin translation before view projection
- confidence: sure

## World-width curved strokes get circular cap bands under nonuniform transforms
- where: packages/renderer/src/testing/trimCutBands.ts:53 (trimCutBands)
- scenario: Use a world-width 8 round stroke on an open curve under a view that doubles X and leaves Y alone. The real round cap is transformed into a half ellipse with radii 8 and 4. The band instead uses a circular outline of radius 4 times the square root of 2, so its allowance misses parts of the cap and covers unrelated pixels. Build the outline in the stroke's own space and project its points.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/trimCutBands.ts
- size: function
- cause: determinant scale replaces the affine transform of the cap
- confidence: sure

## An incomplete RGBA pixel can produce a mismatch between identical byte arrays
- where: packages/renderer/src/testing/trimClip.ts:138 (offCuts)
- scenario: Pass two identical readback subarray views that end one byte before the last pixel's alpha, with no excluded edges or cuts. The equal-length guard succeeds, the missing alpha makes the maximum difference NaN, and the last pixel is reported as a mismatch. Reject incomplete pixels before comparing.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/trimClip.ts
- size: line
- cause: equal lengths checked without validating RGBA alignment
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

<!-- done: 6 findings, files read: 12 -->
