## Awaiting a WebGPU replacement can report success before its pipeline fails
- where: packages/renderer/src/gpu/types.ts:205 (GpuProgram.settle and GpuProgram.settled)
- scenario: Draw a registered shader, replace it with WGSL that compiles as a module but has a vertex input incompatible with the geometry already drawn, then await registerProgramAsync for the replacement. CustomPrograms.settled awaits the candidate's WgpuProgram.settled, which only awaits module compilation and checks failures already recorded. The candidate can resolve successfully before ready() starts or finishes the predecessor's pipeline trials. The render loop can then reject the replacement with a ShaderCompileError after the caller already received the documented conclusive success.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgpuProgram.ts, packages/renderer/src/gpu/webgpu/wgpuPipelines.ts, packages/renderer/src/shaders/CustomPrograms.ts
- size: design
- cause: the async settlement contract omits the pipeline trial lifecycle
- confidence: sure

## Moving a reusable scissor rect can leave stale mipmaps on WebGL
- where: packages/renderer/src/gpu/scissor.ts:15 (scissorIsEmpty)
- scenario: Generate mipmaps for a target's color, start a pass with an in-bounds scissor, then move the mutable rect object offscreen to prepare the next pass before issuing the current draw. GlCache.setScissor copies the rect and GL keeps the original in-bounds scissor, but WebGLDevice.dropPassMips passes the moved rect to scissorIsEmpty. The draw changes level 0 while sampling still uses the old lower levels. WebGPU snapshots the scissor at pass entry and invalidates the levels correctly.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgl/WebGLDevice.ts
- size: line
- cause: mip invalidation reads the caller's rect instead of the applied scissor
- confidence: sure

## The resolve contract omits that WebGL discards the multisampled source
- where: packages/renderer/src/gpu/types.ts:336 (GpuDevice.resolve)
- scenario: Clear and draw a multisampled target once, then resolve it into two distinct single-sampled targets for two consumers. The public contract says the source is undefined until a pass clears it, which the caller has done. WebGL invalidates the source color after the first blit, so the second resolve can copy undefined contents. WebGPU keeps the source with storeOp 'store' and copies the drawn color on both calls. The API needs to declare that a resolve consumes a multisampled source or preserve it through repeated resolves.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgl/glTargets.ts
- size: design
- cause: backend discard is missing from the source lifetime contract
- confidence: sure

## WebGPU reports a missing sampler array slot as a declared uniform
- where: packages/renderer/src/gpu/types.ts:188 (GpuProgram.has)
- scenario: Register WGSL that declares u_layers_0 and u_layers_2 but omits u_layers_1, then set a texture under the command uniform key u_layers[1]. The generated lookup names include u_layers, and WgpuProgram.has returns true because 1 is below the inferred length of 3. The setter performs no write because the binding is absent. The custom draw treats the name as valid and skips its missing-uniform warning, even though the program declares no uniform at that slot.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgpu/wgpuProgram.ts
- size: line
- cause: existence is inferred from the highest sampler index
- confidence: sure

## Files read

packages/renderer/src/gpu/blend.ts
packages/renderer/src/gpu/bufferWrite.ts
packages/renderer/src/gpu/resolveTarget.ts
packages/renderer/src/gpu/samplerIndex.ts
packages/renderer/src/gpu/samplingMerge.ts
packages/renderer/src/gpu/scissor.ts
packages/renderer/src/gpu/textureSize.ts
packages/renderer/src/gpu/textureWrite.ts
packages/renderer/src/gpu/types.ts
packages/renderer/src/gpu/uniformTypes.ts
packages/renderer/src/gpu/vertexLayout.ts

<!-- done: 4 findings, files read: 11 -->
