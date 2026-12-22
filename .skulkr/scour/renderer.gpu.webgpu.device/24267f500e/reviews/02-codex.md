## Drawing into an ID attachment leaves its mipmaps stale
- where: packages/renderer/src/gpu/webgpu/WebGPUDevice.ts:157 (beginPass)
- scenario: Generate mipmaps on a target's IDs texture, as WebGPUDevice.test.ts already does, then clear the same target's color and IDs in a new pass and sample the IDs texture with mipmapping. The pass clears level zero of both attachments, but only the color texture falls back to a level-zero view. The IDs texture can still sample the values from before the clear.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgpu/WebGPUDevice.test.ts
- size: line
- cause: mip invalidation covers only the primary color attachment
- confidence: sure

## Disposing a renderer leaves its canvas configured on the shared GPU device
- where: packages/renderer/src/gpu/webgpu/WebGPUDevice.ts:272 (dispose)
- scenario: Create and render a WeaselRenderer using the documented shared-device setup, then dispose it while keeping the canvas mounted. CanvasTarget.dispose retires the renderer's intermediate textures, but the GPUCanvasContext keeps its configuration and presentation resources. Disposal should release the configuration the renderer installed, including when the caller supplied the context that openWebGPU configured.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgpu/wgpuTargets.ts
- size: function
- cause: canvas teardown only retires intermediate attachments
- confidence: sure

## The translucent atlas fixture leaves the decoded bitmap open
- where: packages/renderer/src/gpu/webgpu/straightAtlas.fixture.ts:11 (straightAtlasUrl)
- scenario: The translucent-atlas parity test decodes the baked atlas into an ImageBitmap and copies it to an OffscreenCanvas. Each invocation leaves the bitmap's backing resources to garbage collection even though the bitmap is no longer needed once the copy completes. Revoking the returned blob URL only releases the encoded PNG.
- evidence: read
- severity: low
- fix:
- size: function
- cause: missing ImageBitmap.close after the copy
- confidence: sure

## A scissored WebGPU canvas pass can erase its neighboring pane
- where: packages/renderer/src/gpu/webgpu/wgpuFrame.ts:149 (close)
- scenario: Two renderers on the same WebGPU canvas use setTarget to paint adjacent panes. The second renderer clears and draws under its scissor, but closing its pass presents its entire private backing texture through CanvasTarget.finish. Pixels outside its pane come from that renderer's backing texture and overwrite the first pane. setTarget promises to confine the renderer to its rect.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgpuTargets.ts
- size: design
- cause: whole-canvas presentation from per-renderer backing storage
- confidence: sure

## A custom WGSL vertex stage draws a partially clipped tile at the wrong scale
- where: packages/renderer/src/gpu/webgpu/wgpuFrame.ts:183 (applyViewport)
- scenario: Register a shader with its own @vertex entry point, as the renderer README permits, and draw it into a 100-pixel-wide renderer tile whose left 20 pixels lie outside the canvas. Frame clamps the viewport to 80 pixels, but a shader without the kit's group-2 viewport fold maps its full clip width into those 80 pixels. The expected image is the visible 80 pixels of the original 100-pixel projection.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/WebGPUDevice.ts, packages/renderer/src/shaders/CustomPrograms.ts
- size: design
- cause: viewport compensation depends on an optional shader binding
- confidence: sure

## Drawing overwrites a custom shader's u_targetHeight uniform
- where: packages/renderer/src/gpu/webgpu/WebGPUDevice.ts:189 (draw)
- scenario: A registered WGSL shader declares a group-1 i32 member named u_targetHeight and supplies it in the command's uniforms as the height of its own logical target. setUniforms writes that value by member name. Every draw then replaces it with the current framebuffer height, so the shader reads a different value even though the command supplied it.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgpuProgram.ts
- size: function
- cause: renderer-internal uniform update uses public name resolution for all programs
- confidence: sure

## Files read

packages/renderer/src/gpu/webgpu/WebGPUDevice.ts
packages/renderer/src/gpu/webgpu/deviceLoss.ts
packages/renderer/src/gpu/webgpu/flags.ts
packages/renderer/src/gpu/webgpu/openWebGPU.ts
packages/renderer/src/gpu/webgpu/requestRendererDevice.ts
packages/renderer/src/gpu/webgpu/straightAtlas.fixture.ts
packages/renderer/src/gpu/webgpu/wgpuFrame.ts
packages/renderer/src/gpu/webgpu/wgpuPipelines.ts
packages/renderer/src/gpu/webgpu/wgpuProgram.ts

<!-- done: 6 findings, files read: 9 -->
