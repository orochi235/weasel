## Vertex-colored fills accept paint parameters the renderer discards
- where: packages/renderer/src/DrawCommand.ts:34 (PathDrawCommand)
- scenario: Give a rectangle four anchor colors and a linear-gradient fill with stops and an angle. The command type accepts the whole gradient, but changing the stops or angle has no effect. Only opacity reaches the draw. The vertex-color variant should express an opacity and optional solid multiplier without accepting gradient or pattern parameters that cannot affect its output.
- evidence: read
- severity: low
- fix: packages/renderer/src/draw/pathPaint.ts, packages/renderer/src/draw/vertexColors.ts
- size: design
- cause: vertex-color fill reuses the full paint union
- confidence: sure

## The render documentation omits a visible use of the view matrix
- where: packages/renderer/src/WeaselRenderer.ts:225 (render)
- scenario: Retain a layer with a world-unit gradient, omit `viewMatrix` as suggested for a caller whose commands already carry transforms, then pan by an integer device pixel. The world gradient falls back to screen units and stays fixed relative to the surface. The renderer uses the presence of the view matrix to decide whether its retained pixels can move with the group, in addition to using the matrix to sample the gradient. The documented contract should cover both uses.
- evidence: read
- severity: low
- fix:
- size: line
- cause: view-matrix documentation predates retained pan reuse
- confidence: sure

## A group rejects the renderer's exported color-matrix type
- where: packages/renderer/src/DrawCommand.ts:58 (GroupDrawCommand)
- scenario: Take `IDENTITY_COLOR_MATRIX.slice()`, edit its red bias, and pass the result as `colorMatrix` on a group. This is the Float32Array the renderer documents and that its color-matrix helpers produce. The render stack accepts it directly at runtime, but the public group command requires a number array, so the caller has to copy or cast it.
- evidence: read
- severity: low
- fix: docs/guide/content/reference/04-drawing/01-draw-commands.md
- size: line
- cause: command type omits the typed-array representation
- confidence: sure

## Async registration can report success before a WebGPU replacement fails
- where: packages/renderer/src/WeaselRenderer.ts:156 (registerProgramAsync)
- scenario: Draw a working custom shader, replace it with a full WGSL module that compiles but has an incompatible vertex input for the predecessor's geometry, then await `registerProgramAsync` to catch the failure. The promise can resolve before the candidate's pipeline is even tried. On subsequent frames the renderer rejects that pipeline and keeps drawing the old shader, so the caller's catch handler misses the replacement failure. The completion contract should include the replacement trial or explicitly limit success to module compilation.
- evidence: read
- severity: medium
- fix: packages/renderer/src/shaders/CustomPrograms.ts, packages/renderer/src/gpu/webgpu/WgpuProgram.ts
- size: design
- cause: the awaited promise covers module compilation only
- confidence: sure

## Frame statistics count shader draws the backend skipped
- where: packages/renderer/src/WeaselRenderer.ts:264 (render)
- scenario: Render one custom WGSL shader whose module compilation failed, after the failure has been reported. `lastFrameStats().drawCalls` and its span count one draw even though WebGPU returns on the refused program before encoding any draw. The public statistic describes draws issued, so that frame and span should count zero.
- evidence: read
- severity: low
- fix: packages/renderer/src/draw/drawTriangles.ts, packages/renderer/src/gpu/types.ts, packages/renderer/src/gpu/webgpu/WebGPUDevice.ts, packages/renderer/src/gpu/webgl/WebGLDevice.ts
- size: design
- cause: the counter increments after a draw request regardless of backend outcome
- confidence: sure

## Files read

packages/renderer/src/DrawCommand.ts
packages/renderer/src/WeaselRenderer.ts
packages/renderer/src/batchBuffers.ts

<!-- done: 5 findings, files read: 3 -->
