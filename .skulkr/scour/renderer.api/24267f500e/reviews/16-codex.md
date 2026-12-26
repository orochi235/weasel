## ID frames lose picks for destination-alpha composites on opaque canvases
- where: packages/renderer/src/WeaselRenderer.ts:316 (idFrame)
- scenario: Supply a stencil-enabled WebGL2 context created with `alpha: false`, as the `GroupDrawCommand.composite` docs allow. Render a filled rectangle in a group with `pickId: 1` and `composite: 'source-in'` over the cleared canvas. The opaque canvas supplies destination alpha 1, so the rectangle appears. The ID frame starts its RGBA color target with alpha 0 and its ID composite uses that alpha, so picking inside the rectangle returns 0 instead of 1.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/idRender.ts, packages/renderer/src/draw/idComposite.ts, packages/renderer/src/gpu/types.ts, packages/renderer/src/gpu/webgl/WebGLDevice.ts
- size: design
- cause: the ID pass substitutes a transparent destination for an opaque canvas
- confidence: sure

## Async shader registration can resolve before a WebGPU replacement is rejected
- where: packages/renderer/src/WeaselRenderer.ts:153 (registerProgramAsync)
- scenario: Draw with a registered WebGPU shader, then replace it with a valid WGSL module that returns `vec4u` at fragment location 0, incompatible with the renderer's `rgba8unorm` canvas attachment. Await `registerProgramAsync` to catch the compile failure. It resolves when the shader module's compilation info arrives, while the replacement's pipeline is still untested or awaiting validation. On a subsequent frame the trial rejects the replacement with `ShaderCompileError` and leaves the old shader drawing, after the caller's await has already succeeded.
- evidence: read
- severity: medium
- fix: packages/renderer/src/shaders/CustomPrograms.ts, packages/renderer/src/gpu/webgpu/wgpuProgram.ts, packages/renderer/src/gpu/webgpu/wgpuPipelines.ts
- size: design
- cause: the registration promise waits for the shader module alone
- confidence: sure

## The clip nesting limit is documented for the whole tree
- where: packages/renderer/src/DrawCommand.ts:62 (GroupDrawCommand.clip)
- scenario: Nest seven clipped groups, make the seventh isolated, and place an eighth clipped group inside it. The API comment says this throws. The seventh group's clip consumes the last level on the parent target, then the isolated surface starts a fresh clip stack for the eighth group. The frame draws successfully. The documented limit should describe each render target's clip stack.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the comment omits the clip stack reset at a surface boundary
- confidence: sure

## Files read

packages/renderer/src/DrawCommand.ts
packages/renderer/src/WeaselRenderer.ts
packages/renderer/src/batchBuffers.ts

<!-- done: 3 findings, files read: 3 -->
