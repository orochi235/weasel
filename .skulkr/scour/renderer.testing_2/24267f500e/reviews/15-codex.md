## Vertex uploads from another realm disappear from the tracker
- where: packages/renderer/src/testing/recordedVertices.ts:101 (recordVertexState)
- scenario: In the jsdom VM project, upload a structuredClone of the Float32Array fixture from vertexUploads.test.ts. As documented in docs/traps/testing.md, the clone comes from Node's realm. glRecorder snapshots the array with its own slice method, preserving that realm, so the instanceof check drops the upload and uploads() returns an empty list.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/recordedVertices.ts
- size: line
- cause: realm-sensitive typed-array check
- confidence: sure

## Staged vertices can include uploads superseded before the batch draws
- where: packages/renderer/src/testing/recorderCtx.ts:82 (stagedVertices)
- scenario: On the recorder context, write a batch VBO range twice with gl.bufferSubData before drawing it with a batch build. The reader concatenates both writes as staged geometry, although the second write completely replaced the first. paintModes can report a mode belonging solely to the overwritten vertices.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/recorderCtx.ts
- size: function
- cause: pending uploads are attributed by buffer identity without tracking overwritten ranges
- confidence: sure

## Curved cut bands omit the path origin when projecting their outlines
- where: packages/renderer/src/testing/trimCutBands.ts:68 (trimCutBands)
- scenario: Build an open curved PolygonPath with a stored origin and a view translation that brings it onto the comparison canvas. clipRibbon's polyline coordinates are relative to the path origin. The projected curve and chord centers omit that origin, so the band can land offscreen and fail to excuse the intended cut-edge pixels. edgesOf adds the mesh origin before applying the same view.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/trimCutBands.ts
- size: line
- cause: local polyline points projected as world points
- confidence: sure

## Cut bands model world-width caps as circles under a stretch
- where: packages/renderer/src/testing/trimCutBands.ts:53 (trimCutBands)
- scenario: Compare a uniform numeric-width round stroke on an open curve under the same sheared view used in metricCases. Its cap is a transformed semicircle, but the band uses a semicircle in screen space with the geometric-mean scale. The cap edge can fall outside the band and a legitimate difference near the cut can be flagged. A square cap has the same problem under shear.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/trimCutBands.ts
- size: function
- cause: cap outline built with a screen-space scalar width for a world-space ribbon
- confidence: sure

## Context creation failure is masked by the cleanup path
- where: packages/renderer/src/testing/trimClip.ts:34 (paint)
- scenario: Run a trim comparison when the browser cannot allocate a WebGL2 context and getContext returns null. The finally block calls gl.getExtension on null and replaces the original failure with a TypeError from cleanup. The comparison should report that context creation failed.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/trimClip.ts
- size: line
- cause: unchecked nullable context used in finally
- confidence: sure

## Equal truncated frames can pass the pixel comparison
- where: packages/renderer/src/testing/trimClip.ts:138 (offCuts)
- scenario: Read one RGBA row from each of the 200×160 comparison frames and pass those two equal-length rows to offCuts. It can return no differences even if the omitted rows differ, and any reported coordinates place the partial data at the bottom of a full frame. The fixed-size comparison should reject incomplete frames.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/trimClip.ts
- size: line
- cause: length validation checks equality without checking the required frame size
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
