## An offscreen draw can replace the shader used to pick the last visible frame
- where: packages/renderer/src/WeaselRenderer.ts:335 (idFrame)
- scenario: Render a pickable shader with GLSL that paints the whole quad, re-register it with GLSL that discards the left half, then make an ordinary renderIds call before the next color frame. The ordinary call refreshes the shared compiled registry and deletes the old program. A following renderIds call with drawnPrograms: true now also misses the left half, even though it is still visible on the canvas. Tile baking and explicit renderer registration can also advance that registry between color frames.
- evidence: read
- severity: medium
- fix: packages/renderer/src/shaders/CustomPrograms.ts
- size: design
- cause: color and offscreen draws share a mutable program registry without preserving the color frame's shader versions
- confidence: sure

## Shader command documentation promises overrides that id drawing replaces
- where: packages/renderer/src/DrawCommand.ts:330 (ShaderDrawCommand)
- scenario: A WGSL fragment shader that reads kit id fields can pass u_weaselId or u_weaselIdMap through the typed uniforms map. The documented write order promises the command value wins. During renderIds for a tagged group, drawShader sets the command uniforms, then drawTriangles calls idDrawn, which writes the group's encoded id and alpha mapping over them. The command documentation should describe these fields as renderer-owned during id frames.
- evidence: read
- severity: low
- fix:
- size: line
- cause: general uniform precedence documentation omits the id draw's later writes
- confidence: sure

## programsReady can report ready while a WebGPU draw pipeline is awaiting validation
- where: packages/renderer/src/WeaselRenderer.ts:415 (programsReady)
- scenario: Let the initial WGSL modules finish compiling, then render the first path. That draw creates a pipeline and records the outstanding GPU error-scope promises in WgpuProgram.unsettled. Calling programsReady immediately after render can return true while those promises are pending. WgpuProgram.ready checks the module and, for a replacement in trial, the trial's pipelines, so the renderer's readiness check misses ordinary draw pipelines despite its documented guarantee.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgpuProgram.ts
- size: function
- cause: the readiness predicate omits ordinary pipeline validation
- confidence: sure

## Files read

packages/renderer/src/DrawCommand.ts
packages/renderer/src/WeaselRenderer.ts
packages/renderer/src/batchBuffers.ts

<!-- done: 3 findings, files read: 3 -->
