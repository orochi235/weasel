## A custom WGSL vertex entry point stretches when a viewport crosses the canvas edge
- where: packages/renderer/src/gpu/webgpu/wgpuFrame.ts:192 (applyViewport)
- scenario: Register a whole WGSL module as documented in the renderer README, using a plain vertex entry point that writes clip positions. Draw through a viewport whose left half lies outside the canvas, as can happen with a canvas subregion. The backend maps the entire clip range onto the visible half, squeezing the whole drawing into it. The original viewport mapping should remain in force and only the visible half of the drawing should appear. The fold computed here is applied only when the shader opts into the group's kit uniform, and whole modules are compiled as supplied.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/WebGPUDevice.ts, packages/renderer/src/gpu/webgpu/wgpuProgram.ts
- size: design
- cause: viewport clamping assumes a kit vertex stage
- confidence: sure

## Texture setters mutate WGSL uniforms that the caller did not look up
- where: packages/renderer/src/gpu/webgpu/wgpuProgram.ts:300 (setTexture)
- scenario: Create the README's tinted WGSL shader, look up only u_tint through GpuProgram.lookupUniforms, then pass a texture to setTexture('u_tex', texture). has('u_tex') returns false, yet the draw samples that texture. The lookup contract says every setter ignores omitted names, so the sampler should keep its previous binding.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: texture setter bypasses the uniform lookup gate
- confidence: sure

## Reflected sampler arrays can advertise slots that silently ignore textures
- where: packages/renderer/src/gpu/webgpu/wgpuProgram.ts:174 (collectTextureArrays)
- scenario: A registered shader retains u_tex_0 and u_tex_2 after removing the middle sample. Reflection advertises a three-element sampler array. A caller supplying three textures can write indices 0 and 2, while index 1 is silently ignored because the slot is missing and the bounds check still accepts 1. Either the array representation should reject the hole or the lookup should expose the actual supported indices.
- evidence: read
- severity: low
- fix:
- size: function
- cause: maximum suffix treated as a dense binding count
- confidence: sure

## Registering a WGSL shader can return successfully for a compile failure the caller was told it could catch
- where: packages/renderer/src/gpu/webgpu/wgpuProgram.ts:236 (settle)
- scenario: Call WeaselRenderer.registerProgram inside a try/catch with a new WGSL program whose reflected declarations are valid but whose fragment function returns an undefined name. The documented call goes through compileCustomProgram to settle before getCompilationInfo has resolved. Registration returns normally, the program is installed, and after the async diagnostic draws silently skip it apart from a console error. The public API needs a way to await the ShaderCompileError it promises callers can catch.
- evidence: read
- severity: medium
- fix: packages/renderer/src/shaders/CustomPrograms.ts, packages/renderer/src/WeaselRenderer.ts
- size: design
- cause: synchronous settlement treats pending WebGPU diagnostics as success
- confidence: sure

## Canvas readback can return a frame from before the drawing buffer was resized
- where: packages/renderer/src/gpu/webgpu/WebGPUDevice.ts:266 (readCanvas)
- scenario: Render into a 640 by 480 canvas, resize it to 800 by 600, then resize it back to 640 by 480 before rendering again. The canvas's own drawing buffer has been reset, but readCanvas returns the old pixels because the private frame texture survived and its dimensions again match. The same stale frame can survive into a subsequent pass that loads rather than clears its color.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgpuTargets.ts, packages/renderer/src/WeaselRenderer.ts
- size: design
- cause: dimensions used as a proxy for canvas resize history
- confidence: sure

## Files read

packages/renderer/src/gpu/webgpu/WebGPUDevice.ts
packages/renderer/src/gpu/webgpu/canvasClaims.ts
packages/renderer/src/gpu/webgpu/deviceLoss.ts
packages/renderer/src/gpu/webgpu/flags.ts
packages/renderer/src/gpu/webgpu/openWebGPU.ts
packages/renderer/src/gpu/webgpu/requestRendererDevice.ts
packages/renderer/src/gpu/webgpu/straightAtlas.fixture.ts
packages/renderer/src/gpu/webgpu/wgpuFrame.ts
packages/renderer/src/gpu/webgpu/wgpuPipelines.ts
packages/renderer/src/gpu/webgpu/wgpuProgram.ts

<!-- done: 5 findings, files read: 10 -->
