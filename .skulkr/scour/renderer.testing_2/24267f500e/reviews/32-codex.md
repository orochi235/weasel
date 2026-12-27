## A draw watcher misses the program already bound when it starts
- where: packages/renderer/src/testing/watchDraws.ts:22 (watchDraws)
- scenario: Bind a linked program, pass it to watchDraws, then draw twice without rebinding. Both draws run that program, but programs remains empty because the watcher initializes its selection to null.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: current program initialized without reading its binding
- confidence: sure

## Installing a second draw watcher throws and partially replaces the first watcher
- where: packages/renderer/src/testing/watchDraws.ts:26 (watchDraws)
- scenario: Start watching one program on a fresh real WebGL2 context, then start watching another program on the same context. The first install creates nonconfigurable, nonwritable own draw methods. The second install wraps useProgram before throwing when it attempts to replace the first draw method. The second watcher should be able to observe draws too.
- evidence: read
- severity: low
- fix:
- size: function
- cause: draw hooks are installed with default property descriptor flags
- confidence: sure

## Instanced attributes with different divisors produce a falsely unambiguous upload stride
- where: packages/renderer/src/testing/recordedLayout.ts:95 (strideOf)
- scenario: Use one interleaved buffer for two active instanced attributes with an eight-byte step and divisors 1 and 2. At instance 1 the first reads record 1 while the second reads record 0, but the upload tracker reports one two-float stride for the instance layout instead of reporting ambiguity.
- evidence: read
- severity: low
- fix:
- size: line
- cause: distinct positive divisors are reduced to the same boolean
- confidence: sure

## An index buffer containing only primitive restart markers is reported as a vertex-reading draw
- where: packages/renderer/src/testing/recordedVertices.ts:130 (draw)
- scenario: Bind an element buffer containing only three 0xffff entries and call drawElements with UNSIGNED_SHORT and count 3. The decoded vertex list is empty and no upload is consumed, but recordedDraw still identifies a program as having drawn. An empty draw should have no RecordedDraw entry, just as a draw of count zero has none.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/drawnReads.ts
- size: function
- cause: draw metadata checks the input count before primitive restart filtering
- confidence: sure

## The parity watcher counts draws with stencil writes masked off
- where: packages/renderer/src/testing/watchDraws.ts:13 (marksParity)
- scenario: Draw with stencil testing enabled, ALWAYS, INVERT on depth pass, and stencilMask(0), which a caller can use to leave the stencil read-only. The watcher increments parityMarks even though that draw cannot change any stencil bit.
- evidence: read
- severity: low
- fix:
- size: function
- cause: parity detection omits the stencil write mask
- confidence: sure

## Trim comparison edges include the wrong side of an aligned polygon stroke
- where: packages/renderer/src/testing/trimClip.ts:115 (edgesOf)
- scenario: Pass a closed polygon with a width-10 inner-aligned stroke and a trim to edgesOf and paint. The renderer builds a doubled ribbon and restricts it to the inside of the fill. The comparison helper builds two centered ribbons, returning edges outside the polygon and omitting the boundary along the actual alignment cut. If the trim comparison only supports strokes that use the shader path, the helper's input should exclude this stroke.
- evidence: read
- severity: low
- fix:
- size: design
- cause: the helper accepts sided strokes but bypasses the renderer's alignment path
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
packages/renderer/src/testing/uploadStrides.ts
packages/renderer/src/testing/vertexInputs.ts
packages/renderer/src/testing/vertexUploads.ts
packages/renderer/src/testing/watchDraws.ts
packages/renderer/src/testing/wgsl.ts

<!-- done: 6 findings, files read: 18 -->
