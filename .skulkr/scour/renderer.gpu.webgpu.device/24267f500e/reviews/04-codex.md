## Resuming a pass after mipmap generation can make its mipmaps stale
- where: packages/renderer/src/gpu/webgpu/WebGPUDevice.ts:130 (generateMipmaps)
- scenario: Begin a pass on a texture-backed target, draw, generate mipmaps for its color texture, then keep drawing in the same pass. Generation suspends and resumes the pass and enables the new mip chain. The remaining draws change level zero without invalidating that chain, so subsequent minified samples can show the image from before those draws.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgpuFrame.ts
- size: design
- cause: mip invalidation is tied to public pass begin
- confidence: sure

## Beginning a pass leaves stale mipmaps on its ID attachment
- where: packages/renderer/src/gpu/webgpu/WebGPUDevice.ts:155 (beginPass)
- scenario: Generate mipmaps for a target's exposed ID texture, then clear or redraw that target's IDs in a new pass. Only the color texture drops its old mip chain. Sampling the ID texture with mipmapping enabled still sees IDs from before the clear or redraw.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: invalidation skips the second attachment
- confidence: sure

## The translucent atlas fixture leaves the decoded image open
- where: packages/renderer/src/gpu/webgpu/straightAtlas.fixture.ts:7 (straightAtlasUrl)
- scenario: The straight-translucent-text parity test decodes the source atlas into an ImageBitmap. It revokes the generated object URL after registration, but the fixture never closes the decoded bitmap after drawing it into the temporary canvas, so the decoded image resources are retained until garbage collection.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: missing ImageBitmap.close
- confidence: sure

## An explicit context can present into a different canvas from the one the renderer sizes
- where: packages/renderer/src/gpu/webgpu/openWebGPU.ts:32 (openWebGPU)
- scenario: A host replacing a canvas passes its new canvas and the retained WebGPU context from the old canvas. The renderer sizes the new canvas and allocates backing attachments from its dimensions, while copies present into the old canvas's current texture. Reject the mismatched pair before configuring the context.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: missing canvas identity check
- confidence: sure

## An invalid pipeline variant permanently disables valid variants of the same shader
- where: packages/renderer/src/gpu/webgpu/wgpuProgram.ts:174 (refusePipeline)
- scenario: On a device with the default eight vertex-buffer slots, a custom shader draws with an interleaved layout. A second mesh supplies eight streams but omits an optional attribute, so the backend appends a ninth stream for the default value and the GPU rejects that variant. The refusal sets the program-wide flag as well as recording the failing cache key. Subsequent draws with the original, valid layout are skipped by WebGPUDevice.draw.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgpuPipelines.ts
- size: function
- cause: pipeline-specific validation failure becomes program-wide
- confidence: sure

## Invalid WGSL hot replacements displace the last working shader
- where: packages/renderer/src/gpu/webgpu/wgpuProgram.ts:109 (constructor)
- scenario: Re-register a working custom program with a WGSL edit containing an unresolved identifier, leaving its uniform declarations and entry points intact. CustomPrograms.refresh installs the new WgpuProgram and deletes the previous program before getCompilationInfo reports the error. The new program then draws nothing, despite refresh promising to keep the working program on a failed replacement.
- evidence: read
- severity: medium
- fix: packages/renderer/src/shaders/CustomPrograms.ts
- size: design
- cause: replacement commits before asynchronous shader validation
- confidence: sure

## An off-target viewport distorts whole-module WGSL that omits the kit viewport binding
- where: packages/renderer/src/gpu/webgpu/wgpuFrame.ts:193 (applyViewport)
- scenario: Draw a whole-module registered shader with an ordinary clip-space vertex output into a 100-pixel-wide viewport starting at x=-50. A vertex at clip-space x=0 should land at the left edge of the target. The viewport is clamped to x=0 and width=50, so the vertex instead lands at x=25. The compensating transform is applied only by shaders declaring and using the group-2 kit binding.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/WebGPUDevice.ts, packages/renderer/src/gpu/webgpu/wgpuProgram.ts
- size: design
- cause: viewport clipping depends on shader participation
- confidence: sure

## WGSL setters still write uniforms excluded from lookup
- where: packages/renderer/src/gpu/webgpu/wgpuProgram.ts:208 (lookupUniforms)
- scenario: A backend-neutral caller creates a shader with tint and opacity uniforms, looks up only tint, then sends both values through its normal update path. The declared GpuProgram contract says unlisted names are ignored. WebGPU's empty lookup method leaves opacity writable, and has reports it present, while the WebGL program does not write it.
- evidence: read
- severity: low
- fix: packages/renderer/src/shaders/CustomPrograms.ts
- size: design
- cause: reflection bypasses the lookup allowlist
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

<!-- done: 8 findings, files read: 9 -->
