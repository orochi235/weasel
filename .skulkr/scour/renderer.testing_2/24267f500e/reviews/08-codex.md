## A disabled vertex attribute can make an unrelated upload look like batch geometry
- where: packages/renderer/src/testing/recordedVertices.ts:74 (recordVertexState)
- scenario: A recorder test configures a position buffer and a second buffer in the same VAO, disables the second attribute, uploads both, and draws with a batch program. The draw record still claims both buffers were read, so stagedVertices can include the second upload as batch vertices. WebGL reads a constant for the disabled attribute.
- evidence: read
- severity: medium
- size: design
- cause: draw records include all pointer bindings without tracking attribute enable state
- confidence: sure

## Upload stride can be inherited from a different VAO
- where: packages/renderer/src/testing/recordedVertices.ts:59 (recordVertexState)
- scenario: Two VAOs share a float buffer with packed vec2 and packed vec3 layouts respectively. After defining the vec3 layout, bind the vec2 VAO, reset the recorder, upload six floats, and inspect createUploadTracker before drawing, as the upload tracker tests do. It reports stride 3 instead of 2. Binding the VAO changes which layout applies but leaves the global stride entry unchanged.
- evidence: read
- severity: low
- size: function
- cause: upload stride keyed by buffer alone
- confidence: sure

## An unrelated draw discards a pending batch upload
- where: packages/renderer/src/testing/recorderCtx.ts:105 (stagedVertices)
- scenario: Upload the batch vertex data, issue an immediate draw using its own geometry, then draw the batch from the original buffer. The immediate draw clears the batch upload from the reader's pending list even though its recorded VAO does not use that buffer. The resulting vertex array omits the batch. Pending uploads for other buffers must survive an unrelated draw.
- evidence: read
- severity: low
- size: function
- cause: every draw drains the entire pending list
- confidence: sure

## Deleting the bound VAO leaves its layout active in subsequent draw records
- where: packages/renderer/src/testing/recordedVertices.ts:41 (recordVertexState)
- scenario: Define positions on the default VAO, bind a second VAO with its own position buffer, delete that VAO while bound, then draw using the default VAO. WebGL returns to the default VAO upon deletion. The recorder still attributes the draw to the deleted VAO's buffer because only bindVertexArray changes its active layout. Its strong reference also keeps the deleted layout and its buffers alive until another bind.
- evidence: read
- severity: low
- size: line
- cause: missing deleteVertexArray state transition
- confidence: sure

## Upload tracker callers can overwrite the recorder's historical data
- where: packages/renderer/src/testing/vertexUploads.ts:27 (createUploadTracker)
- scenario: Read uploads from the recorder and normalize an upload's data in place for a geometry assertion. A second call to uploads now reports those normalized numbers as the original GPU input, and other readers of that call see the same altered values. The tracker returns the mutable view of the recorder's stored snapshot.
- evidence: read
- severity: low
- size: line
- cause: mutable alias to the recorded payload
- confidence: sure

## Direct recorder contexts always bypass the instanced text layer
- where: packages/renderer/src/testing/recorderCtx.ts:51 (createRecorderCtx)
- scenario: Dispatch a text-layer command containing ready atlas glyphs using the returned context. drawTextLayer takes its per-text fallback because this context supplies neither textLayers nor glyphLayerProgram. The same command in the renderer uses its instanced text layer, so direct tests cannot exercise that path using the advertised renderer-shaped context.
- evidence: read
- severity: medium
- fix: packages/renderer/src/contextResources.ts, packages/renderer/src/rendererParts.ts
- size: design
- cause: manually assembled context omits renderer draw resources
- confidence: sure

## The CPU trim reference reports zero trimmed-program binds even if it uses the shader
- where: packages/renderer/src/testing/trimClip.ts:38 (paint)
- scenario: If trim routing regresses so it ignores the trimClip capability, both paint calls in capCases can use the shader trim and generate identical pixels. The reference still reports zero trimmed-program binds because the counter is installed only when clip is true, so the explicit reference-path assertion passes as well.
- evidence: read
- severity: medium
- size: line
- cause: program observation disabled in the reference run
- confidence: sure

## Curved trim comparisons excuse missing coverage well inside the stroke
- where: packages/renderer/src/testing/trimClip.ts:135 (offCuts)
- scenario: In the curved width-9 cases, a regression that clips away several pixels of the solid interior directly behind an otherwise correctly placed end can pass. Pixels anywhere within 14 pixels of the trim station are accepted regardless of their distance to either cap boundary or either ribbon edge. The stated curve allowance concerns the difference between cutting on the chord and cutting on the curve.
- evidence: read
- severity: medium
- size: function
- cause: circular cut allowance ignores end geometry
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
<!-- done: 8 findings, files read: 8 -->
