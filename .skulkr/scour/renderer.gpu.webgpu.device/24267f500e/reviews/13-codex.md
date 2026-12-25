## Whole-module shaders stretch when the viewport is partly outside the target
- where: packages/renderer/src/gpu/webgpu/WebGPUDevice.ts:221 (draw)
- scenario: Register a WGSL module with its own vertex entry point, as documented in the renderer README, and draw a quad through it with a 100-pixel viewport whose left 25 pixels are outside the canvas, using setTarget. Frame.applyViewport sets the hardware viewport to the visible 75 pixels. The module has no kit NDC binding, so all of its output is squeezed into those 75 pixels. The visible part should retain the original scale and crop the left 25 pixels.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgpuFrame.ts, packages/renderer/src/gpu/webgpu/wgsl/customPrelude.ts
- size: design
- cause: viewport correction depends on a kit vertex wrapper
- confidence: sure

## A draw with no output for an attachment discards that attachment's mipmaps
- where: packages/renderer/src/gpu/webgpu/WebGPUDevice.ts:210 (draw)
- scenario: Draw a complete WGSL shader that writes only location 0 into a target with mipmapped ids, with ids enabled in the draw state. ensurePipeline masks out writes to location 1 because the shader has no output there. The draw still drops the id texture's valid mip levels, so later minified sampling of the unchanged texture falls back to level 0.
- evidence: read
- severity: low
- fix:
- size: line
- cause: mip invalidation ignores reflected output locations
- confidence: sure

## A failed pipeline allocation can leave a replacement approved with an invalid pipeline
- where: packages/renderer/src/gpu/webgpu/wgpuPipelines.ts:113 (ensurePipeline)
- scenario: While trying a replacement for a live shader, the GPU fails to allocate one of the replacement pipelines and reports an out-of-memory or internal error. The validation-only scope misses that error, its null result removes the pipeline from unsettled, and triedAs can approve the replacement. Later draws use the invalid cached pipeline without isolation and can invalidate submissions containing unrelated draws.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pipeline trial captures only validation errors
- confidence: likely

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

<!-- done: 3 findings, files read: 10 -->
