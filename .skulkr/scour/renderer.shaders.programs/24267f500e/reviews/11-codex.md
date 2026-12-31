## A superseded WebGPU replacement can reject its registration promise
- where: packages/renderer/src/shaders/CustomPrograms.ts:81 (settled)
- scenario: Start registerProgramAsync for an invalid WGSL replacement of a drawn program, then supersede it in the module-level registry before the GPU answers. With no intervening render or explicit renderer registration, the old promise rejects with the superseded shader's compile error. The public method promises that a replacement superseded or released while waiting resolves, including when no frame is drawn.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: settlement bypasses the current registration and pending disposal only runs on renderer activity
- confidence: sure

## A static canvas can keep showing the old shader after a successful WebGPU replacement
- where: packages/renderer/src/shaders/CustomPrograms.ts:124 (settlePending)
- scenario: Replace a drawn shader on an idle Canvas that lists the handle in its shaders prop. The source subscription requests one redraw, which starts the WebGPU trial and paints with the predecessor. The GPU accepts the replacement after that redraw. CustomPrograms only checks for promotion on a subsequent frame and publishes no completion that would request one, so the old image stays visible until another event happens to redraw the canvas.
- evidence: read
- severity: medium
- fix: packages/renderer/src/WeaselRenderer.ts, packages/core/src/canvas/useCanvasRenderer.ts
- size: design
- cause: redraw is tied to source registration while program promotion is tied to a later frame
- confidence: sure

## Conic gradients sample an undefined angle on the vertical axis
- where: packages/renderer/src/shaders/batchFill.ts:287 (batchFragSrc)
- scenario: Draw a conic gradient with angle zero and its center x aligned with a device pixel center. Fragments along that column can pass x = 0 to GLSL atan(y, x), whose result is undefined there. For y above or below the center, those fragments should sample the quarter or three-quarter ramp position. The center also needs a defined convention for the angle.
- evidence: read
- severity: low
- fix: packages/renderer/src/shaders/gradFill.ts
- size: function
- cause: unguarded two-argument GLSL atan
- confidence: likely

## Long GLSL preprocessor sums can overflow the JavaScript call stack
- where: packages/renderer/src/shaders/glslInteger.ts:107 (binary)
- scenario: Register a GLSL fragment with a generated preprocessor condition summing thousands of enabled-feature terms, such as repeated (defined(FEATURE_n) + ...) in one flat sum. The scanner can stay under its token budget and parse the flat sum, but evaluation recursively descends one left child per addition and can throw RangeError before WebGL sees the shader. A valid condition should evaluate or fall back to compiling the original source.
- evidence: read
- severity: low
- fix:
- size: function
- cause: recursive evaluation of a left-deep expression tree
- confidence: sure

## Files read

packages/renderer/src/shaders/CustomPrograms.ts
packages/renderer/src/shaders/ShaderProgram.ts
packages/renderer/src/shaders/batchFill.ts
packages/renderer/src/shaders/builtinPrograms.ts
packages/renderer/src/shaders/customPrelude.ts
packages/renderer/src/shaders/glslInteger.ts

<!-- done: 4 findings, files read: 6 -->
