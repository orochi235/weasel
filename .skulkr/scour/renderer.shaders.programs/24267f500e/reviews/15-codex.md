## A superseded WebGPU replacement can still reject its registration promise
- where: packages/renderer/src/shaders/CustomPrograms.ts:149 (settled)
- scenario: Draw with a working WebGPU shader, replace it with a WGSL fragment containing an unresolved name, and start `registerProgramAsync`. Before the GPU answers, release the replacement through `programSourceRegistry` or replace its source again at the module level. If the GPU answers before another frame, the promise rejects with the obsolete shader's error. The documented promise resolves when the replacement was released or superseded while waiting.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the registration promise observes the GPU result without checking whether its source is still registered
- confidence: sure

## Registering an existing shader during context loss reports compilation success
- where: packages/renderer/src/shaders/CustomPrograms.ts:135 (register)
- scenario: Compile shader A on WebGL and lose the canvas context. Call `registerProgramAsync(A)` after the loss event and before restoration. `contextLost` has cleared the handles and kept their source records. The unchanged-source shortcut returns and `settled` resolves with no shader to wait for. A successful registration promise should correspond to a compile on a usable context.
- evidence: read
- severity: medium
- fix: packages/renderer/src/WeaselRenderer.ts
- size: function
- cause: a saved source record is treated as proof that a live program exists
- confidence: sure

## The default GLSL prelude describes the group transform as the renderer view
- where: packages/renderer/src/shaders/customPrelude.ts:17 (CUSTOM_VERT_SRC)
- scenario: A shader follows the prelude's uniform contract and reads `u_view` to transform a world point into screen coordinates. Call `render` with a zoomed view matrix and draw the shader outside a transformed group. `drawShader` uploads `ctx.state.transform`, the group's transform, so the shader sees identity even though the view zoomed. The prelude should describe the transform the renderer actually supplies, as the drawing reference does.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the prelude describes the wrong matrix
- confidence: sure

## A custom mesh paint can link its position input away from the mesh buffer
- where: packages/renderer/src/shaders/CustomPrograms.ts:23 (compileCustomProgram)
- scenario: Register a paint draw kind with a GLSL vertex shader that places vertices with the documented `u_proj * u_model * (a_position - u_origin)` transform and declares `layout(location = 1) in vec2 a_position;`. The explicit qualifier takes precedence over the linker's binding to location 0. Registration accepts it, but the position-only path mesh feeds location 0, so the shader reads the generic attribute at location 1 and the mesh collapses. The shared mesh location must be enforced or the incompatible shader refused when used as a mesh paint.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgl/GlProgram.ts, packages/renderer/src/draw/paintBind.ts
- size: function
- cause: a fixed mesh attribute location is assumed without checking the linked program
- confidence: sure

## Files read

packages/renderer/src/shaders/CustomPrograms.ts
packages/renderer/src/shaders/ShaderProgram.ts
packages/renderer/src/shaders/batchFill.ts
packages/renderer/src/shaders/builtinPrograms.ts
packages/renderer/src/shaders/customPrelude.ts
packages/renderer/src/shaders/glslInteger.ts

<!-- done: 4 findings, files read: 6 -->
