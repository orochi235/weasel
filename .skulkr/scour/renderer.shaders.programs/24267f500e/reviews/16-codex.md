## Releasing a WebGPU replacement does not end its async registration until another frame
- where: packages/renderer/src/shaders/CustomPrograms.ts:147 (settled)
- scenario: Draw a WGSL shader, register its replacement through programSourceRegistry.register and call renderer.registerProgramAsync, then release the replacement while a trial pipeline is outstanding. If the canvas is idle, the promise continues to wait for the discarded shader's GPU answer and can reject if that pipeline is refused. The public method promises that a replacement released while waiting resolves.
- evidence: read
- severity: medium
- fix: packages/renderer/src/WeaselRenderer.ts
- size: design
- cause: pending trials observe registry changes only during refresh
- confidence: sure

## Registering a shader during WebGL context loss can erase the working source needed for recovery
- where: packages/renderer/src/shaders/CustomPrograms.ts:141 (register)
- scenario: Draw a valid WebGL shader, lose the context, then hot-reload the shader with a GLSL compile error and explicitly register it on the renderer before restoration. Context loss cleared the compiled registry but saved the working source. GlProgram suppresses link failure on the lost context, so register installs the unusable replacement and overwrites the saved source. On restore the replacement fails again and restore has no working source to fall back to, so the shader disappears.
- evidence: read
- severity: medium
- fix: packages/renderer/src/WeaselRenderer.ts
- size: function
- cause: registration during context loss overwrites recovery state without a successful link
- confidence: sure

## Custom mesh paints accept a vertex position location the mesh cannot supply
- where: packages/renderer/src/shaders/CustomPrograms.ts:24 (compileCustomProgram)
- scenario: Register a custom mesh paint with a GLSL vertex stage that declares layout(location = 3) in vec2 a_position. The explicit shader location takes priority over GlProgram's bindAttribLocation call. Registration succeeds, and drawing the same vertex stage as a shader-command quad can work because quadGeometry uses the linked location. A cached path mesh binds its positions only at location 0, so the paint reads the default attribute at location 3 and its triangles collapse. Mesh registration should enforce its required layout or drawing should supply the linked location.
- evidence: read
- severity: medium
- fix: packages/renderer/src/shaders/ShaderProgram.ts, packages/renderer/src/gpu/webgl/GlProgram.ts, packages/renderer/src/draw/paintBind.ts
- size: design
- cause: custom compilation and mesh geometry disagree about whether the position location is fixed
- confidence: sure

## The documented world-space modulo can shift a pattern by several pixels
- where: packages/renderer/src/shaders/customPrelude.ts:29 (CUSTOM_VERT_SRC contract)
- scenario: Use the documented mod(u_worldOrigin, P) + v_worldLocal recipe with a stripe period of 0.375 at world x = 3,000,000.5 and 64× zoom, the same coordinate scale as farOrigin.browser.test.ts. With ordinary float32 division and multiplication, floor(origin / P) is 8,000,001, but multiplying it by P rounds 3,000,000.375 to 3,000,000.5. The subtraction gives 0 instead of a phase of 0.125, shifting the stripes by eight pixels even though the local coordinate is accurate.
- evidence: read
- severity: low
- fix: packages/renderer/src/shaders/registerProgram.ts
- size: design
- cause: the documented reduction subtracts a rounded float32 product at world scale
- confidence: sure

## Files read

packages/renderer/src/shaders/CustomPrograms.ts
packages/renderer/src/shaders/ShaderProgram.ts
packages/renderer/src/shaders/batchFill.ts
packages/renderer/src/shaders/builtinPrograms.ts
packages/renderer/src/shaders/customPrelude.ts
packages/renderer/src/shaders/glslInteger.ts

<!-- done: 4 findings, files read: 6 -->
