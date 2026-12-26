## Async shader registration resolves before a WebGPU replacement passes pipeline validation
- where: packages/renderer/src/WeaselRenderer.ts:153 (registerProgramAsync)
- scenario: Draw a registered WGSL shader, then replace its source with a module whose vertex output and fragment input disagree at the same location. The module can compile on its own, so awaiting registration resolves, but the replacement later fails pipeline validation and the old shader keeps drawing. The registration promise should reject with the replacement's ShaderCompileError so the caller can handle the failed update.
- evidence: read
- severity: medium
- fix: packages/renderer/src/shaders/CustomPrograms.ts, packages/renderer/src/gpu/webgpu/wgpuProgram.ts
- size: design
- cause: the registration promise waits for the module but omits replacement pipeline trials
- confidence: sure

## A pick can use a shader replacement before the canvas draws it
- where: packages/renderer/src/WeaselRenderer.ts:311 (idFrame)
- scenario: Draw a pickable custom shader that covers the whole quad, then use module-level `registerProgram(..., { replace: true })` to install a shader that discards its left half. Call the canvas's synchronous pick on the left before repainting. `useIdReaders` supplies the previous frame's command list, but `idFrame` refreshes the program registry and the pick returns 0 over the still-visible old quad. The canvas API promises the id from the last painted frame.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/useIdReaders.ts, packages/core/src/canvas/canvasRenderer.ts, packages/renderer/src/shaders/CustomPrograms.ts
- size: design
- cause: the last frame records shader handles while the ID pass resolves them against the current registry
- confidence: sure

## A GLSL shader with a macro-named output can silently disappear from picks
- where: packages/renderer/src/DrawCommand.ts:163 (GroupDrawCommand.pickId)
- scenario: Register GLSL using `#define COLOR_TYPE vec4` and `out COLOR_TYPE outputColor;`, with one ordinary `main()` that writes opaque red. It has a single vec4 output and draws normally, but the ID wrapper requires a literal `vec4` token, so an enclosing pickId never claims the quad. Support this output declaration or document the wrapping restriction on pickable shaders.
- evidence: read
- severity: low
- fix: packages/renderer/src/shaders/idOutput.ts
- size: function
- cause: the public contract describes GLSL output types while the wrapper matches unexpanded tokens
- confidence: sure

## The documented clip limit counts across surfaces that have separate stencil budgets
- where: packages/renderer/src/DrawCommand.ts:62 (GroupDrawCommand.clip)
- scenario: Nest eight groups with rectangular clips around a filled rectangle and set `isolate: true` on the fourth. The fourth clip applies to the isolated composite, and the remaining four clips go into its own stencil buffer, so the draw succeeds despite the documented unconditional throw. The limit applies to clips sharing a render target.
- evidence: read
- severity: low
- fix: packages/renderer/src/DrawCommand.ts
- size: line
- cause: the documented nesting limit omits render-target boundaries
- confidence: sure

## Files read

packages/renderer/src/DrawCommand.ts
packages/renderer/src/WeaselRenderer.ts
packages/renderer/src/batchBuffers.ts

<!-- done: 4 findings, files read: 3 -->
