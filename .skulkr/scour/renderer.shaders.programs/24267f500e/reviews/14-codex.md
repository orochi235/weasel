## Releasing a WebGPU shader replacement leaves its asynchronous registration waiting
- where: packages/renderer/src/shaders/CustomPrograms.ts:147 (settled)
- scenario: Draw a WGSL shader, replace its source through `programSourceRegistry.register` with `replace: true`, and start `registerProgramAsync({ id })`. Release the replacement while pipeline validation is outstanding and draw no more frames. The promise still waits for the discarded candidate's GPU answers, and can reject if the GPU refuses it, although `registerProgramAsync` promises to resolve for a replacement released while waiting. The same problem occurs when the global registry supersedes the candidate without another renderer registration call. `settlePending` only notices the change on refresh.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: trial cancellation depends on frame refresh
- confidence: sure

## Registering during a WebGL context loss overwrites the last working shader source
- where: packages/renderer/src/shaders/CustomPrograms.ts:141 (register)
- scenario: Draw valid GLSL A, lose the context, and hot-reload the id with invalid GLSL B. Call the renderer's documented `registerProgram` before restoration. On a lost context `GlProgram` can return a null handle and `settle()` succeeds without a link. `install` then records B as the compiled source. On restore B fails to link, and `restore` has B in both `drawn` and `src`, so it drops the program instead of rebuilding A.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: loss-time no-op compile recorded as successful
- confidence: sure

## A long flat GLSL conditional can overflow the JavaScript stack during shader registration
- where: packages/renderer/src/shaders/glslInteger.ts:107 (binary)
- scenario: Register a GLSL fragment shader generated with a single `#if` containing a sum of 20,000 integer flag values, such as `1 + 0 + 1 + ... > 0`. This is under the preprocessing budget in `glslSource.ts`. The precedence parser creates a left-deep tree even though the condition has no nested parentheses. Evaluating the left operand recurses through the entire sum and can throw a JavaScript stack overflow before the shader reaches WebGL. The rewriter should evaluate the condition or leave the shader source alone.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unbounded recursion over a left-deep expression tree
- confidence: sure

## Files read

packages/renderer/src/shaders/CustomPrograms.ts
packages/renderer/src/shaders/ShaderProgram.ts
packages/renderer/src/shaders/batchFill.ts
packages/renderer/src/shaders/builtinPrograms.ts
packages/renderer/src/shaders/customPrelude.ts
packages/renderer/src/shaders/glslInteger.ts

<!-- done: 3 findings, files read: 6 -->
