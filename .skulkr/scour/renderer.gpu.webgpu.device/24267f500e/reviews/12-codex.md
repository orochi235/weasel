## A partially off-canvas target stretches full-module WGSL draws
- where: packages/renderer/src/gpu/webgpu/wgpuFrame.ts:192 (Frame.applyViewport)
- scenario: Register a shader with its own vertex entry point, as the renderer README allows, and use setTarget to place a 100-pixel-wide renderer 20 pixels beyond the canvas's left edge. The pass sets an 80-pixel viewport, but WebGPUDevice.draw only supplies the compensating transform to shaders with the kit's group-2 binding. The shader's clip-space midpoint lands at canvas x=40 instead of x=30. The scissor can clip pixels but cannot restore their positions.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/WebGPUDevice.ts, packages/renderer/src/gpu/webgpu/wgpuProgram.ts
- size: design
- cause: viewport compensation depends on a shader binding absent from full modules
- confidence: sure

## A full WGSL module can silently read viewport data through its own uniform
- where: packages/renderer/src/gpu/webgpu/wgpuProgram.ts:117 (WgpuProgram.constructor)
- scenario: A registered full WGSL module uses a vec4f uniform at group 2 binding 0 in its vertex stage, a layout compatible with the kit binding. The constructor skips its members and marks the program as using the viewport uniform. A draw's supplied value is ignored and the shader gets the viewport fold, normally [1, 1, 0, 0]. An unsupported group-2 declaration should be rejected instead of being accepted as a different uniform.
- evidence: read
- severity: low
- size: function
- cause: every group-2 declaration is treated as the internal viewport binding
- confidence: sure

## Finishing a tile bake keeps its freed scratch buffers until another GPU operation
- where: packages/renderer/src/gpu/webgpu/WebGPUDevice.ts:258 (WebGPUDevice.resolve)
- scenario: A caller uses renderer.tiles.begin(), draws a tile and calls finish() before putting the canvas to sleep. The last draw pass submitted, but finish() encodes its resolve outside a pass and then frees the bake's scratch target. The resolve never submits on that path, so retirement holds the scratch color, stencil and resolve textures until another submitting operation or renderer disposal. Releasing the scratch at finish should allow it to be freed even if the renderer stays idle.
- evidence: read
- severity: medium
- size: function
- cause: the standalone resolve has no submission boundary
- confidence: sure

## Resizing an idle canvas retains its previous backing textures
- where: packages/renderer/src/gpu/webgpu/wgpuFrame.ts:92 (Frame.retire)
- scenario: Render a frame, then resize the renderer to zero while hiding it. WebGPUDevice.canvasResized drops the private color, resolve and stencil textures through CanvasTarget.dispose. The previous pass has already submitted, but retirement defaults these textures to the current serial and queues them for destruction on a future flush. If the hidden renderer stays mounted without drawing, the full-size allocations stay resident.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/WebGPUDevice.ts, packages/renderer/src/gpu/webgpu/wgpuTargets.ts
- size: function
- cause: canvas retirement assumes an unsubmitted use
- confidence: sure

## Full WGSL modules lose separate per-stage texture and sampler budgets
- where: packages/renderer/src/gpu/webgpu/wgpuProgram.ts:381 (layoutEntry)
- scenario: On a device with the default 16-texture limit per stage, a full WGSL shader uses one height map in the vertex stage and sixteen input textures in the fragment stage. The module fits the device's per-stage limits, but the explicit layout marks all seventeen textures visible to both stages, causing validation to reject the program. The same overcount applies to samplers.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgpu/wgslReflect.ts
- size: design
- cause: bind group entries use unconditional visibility for both stages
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
