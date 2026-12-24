## A later pointer setup can make an earlier unused upload report an ambiguous stride

- where: packages/renderer/src/testing/recordedVertices.ts:92 (recordVertexState)
- scenario: Upload XY data with a two-float layout, then bind a separate VAO and set up the same streaming buffer for packed XY and RGBA blocks before uploading their data. A tracker read after the setup but before the next upload throws for the earlier XY upload. Its layout was unambiguous when it was recorded, and merely configuring another VAO should preserve that result.
- evidence: read
- severity: low
- size: function
- cause: pointer updates overwrite every pending upload's known stride when the new layout is ambiguous
- confidence: sure

## The staged-vertex reader attributes overwritten uploads to the batch draw

- where: packages/renderer/src/testing/recorderCtx.ts:84 (stagedVertices)
- scenario: Stream two payloads into the same vertex-buffer range before the batch program draws, for example when restaging a corrected run before issuing the draw. Both writes enter the returned stream, although the batch draw could only read the second write from that range. A paint-mode assertion can therefore see modes present only in the overwritten vertices.
- evidence: read
- severity: low
- size: function
- cause: pending uploads are matched by buffer identity without accounting for overwritten byte ranges
- confidence: sure

## Curved cut bands ignore the origin of rebased paths

- where: packages/renderer/src/testing/trimCutBands.ts:68 (trimCutBands)
- scenario: Compare a trimmed curved path carried at a nonzero polygon origin, as supported by the rebased polygon representation. The stroke's mesh is drawn at that origin, but the band center and both outlines are projected from origin-relative coordinates. The comparison can report expected cap differences at the visible cut as failures and excuse unrelated differences at the unshifted location.
- evidence: read
- severity: medium
- size: line
- cause: missing mesh-origin translation before applying the view transform
- confidence: sure

## The trim comparison excuses interior paint errors along triangulation edges

- where: packages/renderer/src/testing/trimClip.ts:146 (offCuts)
- scenario: In the multisampled paint comparison, a regression that changes the color of a covered pixel near the diagonal inside a ribbon quad can exceed the channel tolerance while both builds still fully cover that pixel. The comparison suppresses the mismatch solely because the pixel center is within 0.75 pixels of the internal diagonal. Snapping that diagonal cannot explain a coverage difference at a fully covered interior pixel.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/trimRibbonEdges.ts
- size: design
- cause: the edge exemption uses all triangle edges as coverage boundaries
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

<!-- done: 4 findings, files read: 12 -->
