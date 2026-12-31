## Superseded WebGPU shader registration can reject
- where: packages/renderer/src/shaders/CustomPrograms.ts:81 (settled)
- scenario: Draw with a valid program A, start registerProgramAsync for a WGSL replacement B with an undeclared identifier, then replace B in the module registry with valid C before B's compilation result arrives. With no intervening render or renderer registration, B remains in trial and the promise rejects when its compile fails. WeaselRenderer.registerProgramAsync promises that a replacement superseded while waiting resolves, including when no frame is drawn.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgpuProgram.ts
- size: design
- cause: trial cancellation only observes registry changes on render or re-registration
- confidence: sure

## A macro-generated preprocessor sum can abort WebGL shader registration
- where: packages/renderer/src/shaders/glslInteger.ts:106 (binary)
- scenario: Register GLSL that generates a long flat constant sum in an #if, for example by starting with A0 as 1 and defining each A1 through A15 as two copies of its predecessor joined by +. Evaluating #if A15 makes a left-deep tree of 32,768 terms within glslSource.ts's expansion budget. The recursive evaluator overflows the JavaScript stack while GlProgram is preparing the shader wrappers. It should evaluate the expression or decline the rewrite and let the driver compile the original source.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unbounded recursive evaluation of a left-deep expression tree
- confidence: sure

## Files read

packages/renderer/src/shaders/CustomPrograms.ts
packages/renderer/src/shaders/ShaderProgram.ts
packages/renderer/src/shaders/batchFill.ts
packages/renderer/src/shaders/builtinPrograms.ts
packages/renderer/src/shaders/customPrelude.ts
packages/renderer/src/shaders/glslInteger.ts

<!-- done: 2 findings, files read: 6 -->
