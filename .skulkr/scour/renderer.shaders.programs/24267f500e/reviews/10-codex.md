## A superseded WebGPU shader can replace the last good program
- where: packages/renderer/src/shaders/CustomPrograms.ts:114 (settlePending)
- scenario: Draw shader A, replace it with WGSL B, then replace B with malformed WGSL C before B finishes compiling. If B is ready on the next refresh, the renderer deletes A and installs B before checking the registry for C. When C fails, it keeps drawing B even though B was superseded before it was ever installed. A should remain the fallback until the current replacement succeeds.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: pending promotion ignores the current source
- confidence: sure

## A successful WebGPU replacement can stay invisible on an idle canvas
- where: packages/renderer/src/shaders/CustomPrograms.ts:89 (install)
- scenario: Replace a working WGSL shader listed in `<Canvas shaders>` on an otherwise static canvas. The source subscription requests a frame, which queues the replacement and still draws the old shader. When compilation finishes, the pending program has no way to request the frame that would install and draw it. The canvas can keep showing the old shader until an unrelated interaction.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgpuProgram.ts, packages/renderer/src/WeaselRenderer.ts, packages/core/src/canvas/canvasRenderer.ts
- size: design
- cause: compilation completion has no redraw signal
- confidence: sure

## Released shader IDs that never compiled accumulate for the life of the renderer
- where: packages/renderer/src/shaders/CustomPrograms.ts:179 (ensure)
- scenario: In a long-lived WebGPU editor, repeatedly open and close documents with distinct scoped GLSL-only shaders registered through `programSourceRegistry.register`. Drawing each document records its shader ID in `skipped`. Releasing its registration prunes `declined` on refresh, but the renderer never drops that ID from `skipped`. With no successful shader installs or drops, the set grows across documents and every source version change scans it.
- evidence: read
- severity: low
- fix: same file
- size: design
- cause: skipped IDs outlive the draws and registrations that created them
- confidence: sure

## A replacement WGSL module can pass validation and then lose the working shader at pipeline creation
- where: packages/renderer/src/shaders/CustomPrograms.ts:119 (settlePending)
- scenario: Hot-reload a working WGSL shader with a module whose vertex and fragment locations disagree in type, for example a vertex output of `vec2f` consumed as `vec3f`. Module compilation can succeed because the entry points validate individually. The renderer then deletes the working program before WebGPU validates the actual render pipeline, and a refused pipeline leaves the shape blank. The last working shader should survive a replacement that cannot draw.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgpuPipelines.ts, packages/renderer/src/gpu/webgpu/wgpuProgram.ts
- size: design
- cause: module readiness is treated as pipeline validity
- confidence: likely

## Files read

packages/renderer/src/shaders/CustomPrograms.ts
packages/renderer/src/shaders/ShaderProgram.ts
packages/renderer/src/shaders/batchFill.ts
packages/renderer/src/shaders/builtinPrograms.ts
packages/renderer/src/shaders/customPrelude.ts

<!-- done: 4 findings, files read: 5 -->
