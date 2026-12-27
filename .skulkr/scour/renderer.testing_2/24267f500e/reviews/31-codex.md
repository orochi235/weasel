## Binding a deleted vertex array replaces the recorder's current layout
- where: packages/renderer/src/testing/recordedLayout.ts:40 (vertexArrays.bind)
- scenario: Bind VAO A, delete VAO B, then attempt to bind B before uploading or drawing. WebGL rejects the bind and A stays current. The recorder creates a fresh layout for B, so a subsequent draw loses A's attribute pointers and can miss its vertex uploads.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/glRecorder.ts
- size: function
- cause: a deleted VAO is treated as a VAO seen for the first time
- confidence: sure

## Draw watching misses the program already in use
- where: packages/renderer/src/testing/watchDraws.ts:22 (watchDraws)
- scenario: Set a linked program current, start watching it, then draw without another useProgram. The draw runs the watched program, but the set stays empty because the wrapper initializes its current program to null.
- evidence: read
- severity: medium
- fix: packages/renderer/src/testing/trimClip.test.ts
- size: line
- cause: wrapper assumes no current program at installation
- confidence: sure

## Installing a second draw watch throws on a fresh browser context
- where: packages/renderer/src/testing/watchDraws.ts:26 (watchDraws)
- scenario: Install a watch on a WebGL2 context, then install a second watch for a different set of programs before drawing. The first installation creates nonconfigurable, nonwritable own draw methods over inherited methods. The second throws when redefining the first draw method, after it has already replaced useProgram.
- evidence: read
- severity: low
- fix:
- size: line
- cause: draw wrappers are defined with permanent property flags
- confidence: sure

## A shader struct field with an attribute's name makes an unused input look active
- where: packages/renderer/src/testing/vertexInputs.ts:100 (vertexInputs)
- scenario: Link an ES 3.00 vertex shader that declares in vec2 position, also declares a struct with a vec2 position field, and computes gl_Position from an instance's initialized position field. The global input is never read. The recorder gives it a location and treats its enabled buffer as read, while WebGL reports -1 for the inactive input.
- evidence: read
- severity: low
- fix:
- size: function
- cause: activity is inferred by counting identifier spellings without considering member access
- confidence: sure

## A restart-only indexed call gets recorded as a draw that read vertices
- where: packages/renderer/src/testing/recordedVertices.ts:118 (recordVertexState.draw)
- scenario: Upload a Uint16 index buffer containing only 0xffff and issue drawElements with a positive count. windowOf decodes an empty vertex list after dropping the restart markers, but recordedDraw still returns a draw with the current program. Helpers that enumerate recordedDraw results then report a draw even though it fetched no vertices.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/drawnReads.ts
- size: function
- cause: the positive count check precedes index decoding and the empty window does not stop draw recording
- confidence: sure

## A stencil pass with writes disabled is counted as a parity mark
- where: packages/renderer/src/testing/watchDraws.ts:12 (marksParity)
- scenario: Enable stencil testing, set the comparison to ALWAYS and depth-pass operation to INVERT, then set stencilMask(0) before issuing a triangle draw. The watch increments parityMarks even though the write mask prevents any stencil bit from changing.
- evidence: read
- severity: low
- fix:
- size: line
- cause: parity detection ignores the stencil write mask
- confidence: sure

## A curved trim in the ribbon's dash gap can still cut a dash in the rebuilt stroke
- where: packages/renderer/src/testing/trimCutBands.ts:105 (trimCutBands)
- scenario: Start a trim between flattening vertices on the open cubic used in trimCutBands.test.ts. Set the dash offset so an on-to-off transition falls between the rebuilt stroke's starting dash phase and the ribbon's projected starting phase. The rebuilt run starts at the exact curve point and adjusts its phase to keep the next flattening vertex aligned, so it starts inside a dash. The ribbon starts in the gap. trimCutBands returns no band because it checks only the ribbon's pieces, leaving the rebuilt cut cap unaccounted for.
- evidence: read
- severity: low
- fix:
- size: function
- cause: dash membership is tested in the clipped ribbon only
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

<!-- done: 7 findings, files read: 18 -->
