## The clip nesting limit is documented as applying across offscreen boundaries
- where: packages/renderer/src/DrawCommand.ts:62 (GroupDrawCommand.clip)
- scenario: Nest seven clipped groups on the canvas, with the innermost group isolated and containing one more clipped group. The eighth clip succeeds because drawGroupWithEffects resets clip depth for the offscreen buffer, although the public comment says exceeding seven nested clip levels throws. Document the limit per render target.
- evidence: read
- severity: low
- fix: packages/renderer/src/DrawCommand.ts
- size: line
- cause: clip depth documentation omits render-target boundaries
- confidence: sure

## The shader command omits a renderer-owned uniform from its reserved names
- where: packages/renderer/src/DrawCommand.ts:315 (ShaderDrawCommand.uniforms)
- scenario: A WGSL fragment reads kit.fragOrigin to measure renderer-relative pixel position. A caller following the command's list of reserved uniforms can put u_fragOriginTop in uniforms, which is the renderer's alias for that field. drawShader writes the correct origin via setFragmentOrigin and then overwrites it from the map, shifting the pattern on an offset tile. The command contract should identify this name as renderer-owned too.
- evidence: read
- severity: low
- fix: packages/renderer/src/DrawCommand.ts
- size: line
- cause: incomplete reserved uniform list
- confidence: sure

## Unwrapped shader pixels can claim an isolated group's pick ID
- where: packages/renderer/src/DrawCommand.ts:163 (GroupDrawCommand.pickId)
- scenario: Draw a base group with pickId 1, then an isolated group with pickId 2 whose only child is an opaque full WGSL shader module. The module writes color and no ID. When the isolated surface composites, compositeIds fills in pickId 2 wherever the surface has visible color and no child wrote an ID. The command's promise that this shader leaves the ID beneath it predicts pickId 1. Document the isolated-surface fallback or make the fallback preserve the distinction between an unwrapped shader and an effect painting new pixels.
- evidence: read
- severity: medium
- fix: packages/renderer/src/DrawCommand.ts
- size: line
- cause: shader picking documentation omits the composite fallback
- confidence: sure

## WebGPU renders before programsReady reports completion
- where: packages/renderer/src/WeaselRenderer.ts:381 (programsReady)
- scenario: Register a WGSL program and call render immediately after programsReady returns false. WebGPUDevice.draw can submit a draw with a pipeline still awaiting the GPU's validation result. The public comment says the frame waits, so callers relying on render as a readiness barrier can get a frame with a rejected shader missing. Describe the readiness query and backend behavior separately.
- evidence: read
- severity: low
- fix: packages/renderer/src/WeaselRenderer.ts
- size: line
- cause: WebGL compilation wait described as backend-independent
- confidence: sure

## Disposing unconfigures a caller-supplied WebGPU canvas context
- where: packages/renderer/src/WeaselRenderer.ts:196 (dispose)
- scenario: Pass an existing GPUCanvasContext in gpu.context, render, dispose, then use the caller-owned context's getCurrentTexture. WebGPUDevice.dispose calls CanvasTarget.release, which unconfigures the context, so the caller must configure it again. The disposal comment promises to leave the context alone and gives no indication that this WebGPU handoff requires reconfiguration.
- evidence: read
- severity: low
- fix: packages/renderer/src/WeaselRenderer.ts
- size: line
- cause: WebGL context lifetime described as backend-independent
- confidence: sure

## Files read

packages/renderer/src/DrawCommand.ts
packages/renderer/src/WeaselRenderer.ts
packages/renderer/src/batchBuffers.ts

<!-- done: 5 findings, files read: 3 -->
