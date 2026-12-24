## Replaced vertex uploads are counted as geometry in the next batch draw
- where: packages/renderer/src/testing/recorderCtx.ts:83 (stagedVertices)
- scenario: Use the returned GL context to stream two same-sized bufferSubData uploads at offset zero into the batch vertex buffer before the batch draw, for example while checking a retry that replaces its staged vertices. The reader appends both uploads, although the draw can only see the second at that offset. This inflates vertex counts and can report paint modes from the discarded upload.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/recordedVertices.ts
- size: design
- cause: upload attribution uses buffer identity without accounting for overwritten byte ranges
- confidence: sure

## A disabled attribute can make the upload tracker reject an otherwise unambiguous layout
- where: packages/renderer/src/testing/recordedVertices.ts:41 (uploadStride)
- scenario: In the shared streaming buffer setup in vertexUploads.test.ts, reuse an existing VAO and give a second attribute a different packed stride, then disable that attribute before uploading and inspecting the upload. The tracker throws for ambiguous stride even when the remaining enabled attribute uniquely determines it. Once the same VAO draws, it reports the enabled stride for that same upload.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/vertexUploads.test.ts
- size: function
- cause: pre-draw inference includes disabled pointers while draw inference filters them out
- confidence: sure

## Curved cut tolerance bands omit the path origin
- where: packages/renderer/src/testing/trimCutBands.ts:68 (trimCutBands)
- scenario: Rebase an open curved polygon to an explicit origin, as the renderer's path-origin fixtures do, and compare a partial trim of it. The ribbon polyline is stored relative to that origin, so the cut centers and both cap outlines are projected from local coordinates. The rendered cut and the triangle edges from edgesOf include the origin. The comparison can reject legitimate chord-versus-curve differences at the actual cut or excuse a mismatch at the displaced band.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/trimClip.test.ts
- size: line
- cause: mesh origin omitted before projection
- confidence: sure

## Curved cut bands use circular caps after an anisotropic transform of a world-width stroke
- where: packages/renderer/src/testing/trimCutBands.ts:53 (trimCutBands)
- scenario: Use the comparison's open curve and its numeric width of 9 with a view scaling x by 2 and y by 1. World-width round caps become ellipses with radii 9 and 4.5, but the band follows a circle with radius about 6.36. Butt and square outlines likewise use an incorrect normal or extent under stretch or shear. The geometry test can therefore reject allowed differences near the real curved cut and exempt discrepancies near a cap it never drew.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/trimClip.test.ts
- size: function
- cause: determinant scale used in place of projecting the cap geometry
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
