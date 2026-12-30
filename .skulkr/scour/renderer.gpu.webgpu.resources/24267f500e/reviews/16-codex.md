## A registered SVG image element can abort its first WebGPU draw
- where: packages/renderer/src/gpu/webgpu/wgpuResources.ts:200 (upload)
- scenario: Give registerTexture a fully loaded HTMLImageElement for an SVG logo and supply the handle as a shader uniform. The registered-texture cache forwards the element to copyExternalImageToTexture, whose HTMLImageElement upload path can reject SVG sources. The exception propagates out of the draw. The same SVG works through the renderer's image loader because it rasterizes the element to a bitmap first.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the direct image upload assumes a raster source
- confidence: likely

## A wide canvas caches invalid WebGPU attachments
- where: packages/renderer/src/gpu/webgpu/wgpuTargets.ts:174 (CanvasTarget.ensure)
- scenario: Open a canvas with a 9000 × 1200 backing store on an adapter whose maxTextureDimension2D is 8192. The renderer's sizeCanvas can produce this from a 4500 × 600 CSS workspace at device pixel ratio 2. CanvasTarget allocates its private color and stencil attachments at the backing dimensions, so WebGPU returns invalid textures and the pass fails validation. The allocation dimensions still match the canvas, so subsequent frames reuse the invalid views. The renderer should use a supported backing size or report the size failure before caching attachments.
- evidence: read
- severity: medium
- fix: packages/renderer/src/targetRect.ts
- size: function
- cause: unchecked canvas attachment dimensions
- confidence: sure

## Files read

packages/renderer/src/gpu/webgpu/wgpuResources.ts
packages/renderer/src/gpu/webgpu/wgpuTargets.ts
packages/renderer/src/gpu/webgpu/wgpuUtility.ts
packages/renderer/src/gpu/webgpu/wgsl/batchFill.ts
packages/renderer/src/gpu/webgpu/wgsl/common.ts
packages/renderer/src/gpu/webgpu/wgsl/composite.ts
packages/renderer/src/gpu/webgpu/wgsl/customPrelude.ts
packages/renderer/src/gpu/webgpu/wgsl/effectPrelude.ts
packages/renderer/src/gpu/webgpu/wgsl/effects.ts
packages/renderer/src/gpu/webgpu/wgsl/glyphCell.ts

<!-- done: 2 findings, files read: 10 -->
