## A pending shader can replace the current program after its source is withdrawn
- where: packages/renderer/src/shaders/CustomPrograms.ts:143 (refresh)
- scenario: Draw A, then start an asynchronous WebGPU replacement B. Restore registration A while B compiles → the exact-source fast path leaves B pending, and when B finishes, refresh installs it and deletes A before consulting the current registration. B draws while a redundant fresh copy of A compiles. The existing A should keep drawing throughout.
- evidence: read
- severity: medium
- fix: packages/renderer/src/shaders/CustomPrograms.ts
- size: function
- cause: pending promotion precedes registry reconciliation, and the identity fast path skips cancellation
- confidence: sure

## A static WebGPU canvas can keep showing the old shader after a successful replacement
- where: packages/renderer/src/shaders/CustomPrograms.ts:90 (install)
- scenario: Replace a shader listed in the `shaders` prop of an idle WebGPU Canvas. The subscription in `useRedrawOnShaderSource` requests one repaint. That frame starts compilation and draws the predecessor. Compilation completes asynchronously, but promotion is polled only from `refresh` in another frame. The new shader stays invisible until an unrelated redraw.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgpuProgram.ts, packages/renderer/src/WeaselRenderer.ts, packages/core/src/canvas/useCanvasRenderer.ts
- size: design
- cause: no redraw notification when a pending replacement finishes
- confidence: sure

## A WebGPU replacement discards the working shader before pipeline validation
- where: packages/renderer/src/shaders/CustomPrograms.ts:114 (settlePending)
- scenario: Hot-reload a working custom quad with a WGSL module whose vertex entry emits a float vector at location 0 and whose fragment entry expects a different float vector width there. Both entry points can compile individually. Module compilation succeeds and the manager deletes the working program. The pipeline then fails validation on the stage interface and the quad disappears. The working program should survive a stage-link failure.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgpuProgram.ts, packages/renderer/src/gpu/webgpu/wgpuPipelines.ts
- size: design
- cause: module compilation is treated as pipeline validation
- confidence: sure

## Skipped shader IDs accumulate even after their draws leave the scene
- where: packages/renderer/src/shaders/CustomPrograms.ts:182 (ensure)
- scenario: A long-lived renderer visits documents whose custom-shader commands reference different unavailable program IDs. After each document is removed, its missing IDs stay in `skipped`. With no successful program invalidation the set grows for the lifetime of the renderer, even if all current commands use built-in paint.
- evidence: read
- severity: low
- fix: packages/renderer/src/WeaselRenderer.ts
- size: design
- cause: missed draws are tracked globally without a retained-surface lifetime or bound
- confidence: sure

## A documented kit uniform can make a mediump custom fragment fail to link
- where: packages/renderer/src/shaders/customPrelude.ts:13 (CUSTOM_VERT_SRC public contract)
- scenario: A custom fragment sets `precision mediump float;` and declares and reads `uniform vec4 u_bounds;` as documented. The default vertex stage declares the same active uniform with its implicit highp precision. GLSL ES requires matching uniform precision across stages, so the shader fails to link despite using the documented name and type. The contract should specify the required highp qualifier.
- evidence: read
- severity: low
- fix: packages/renderer/src/shaders/registerProgram.ts
- size: line
- cause: shared uniform precision omitted from the public contract
- confidence: sure

## The batched WebGL conic gradient leaves its vertical axis undefined
- where: packages/renderer/src/shaders/batchFill.ts:287 (batchFragSrc)
- scenario: Render an angle-zero conic gradient with its center on a pixel column's sample centers. On that column the gradient-space x is zero. GLSL ES leaves the two-argument arctangent result undefined for x equal to zero, so the samples can read the wrong part of the ramp instead of using a quarter or three-quarter turn above and below the center.
- evidence: read
- severity: low
- fix: packages/renderer/src/shaders/gradFill.ts
- size: line
- cause: vertical axis passed to GLSL atan without a zero-x case
- confidence: likely

## Files read

packages/renderer/src/shaders/CustomPrograms.ts
packages/renderer/src/shaders/ShaderProgram.ts
packages/renderer/src/shaders/batchFill.ts
packages/renderer/src/shaders/builtinPrograms.ts
packages/renderer/src/shaders/customPrelude.ts

<!-- done: 6 findings, files read: 5 -->
