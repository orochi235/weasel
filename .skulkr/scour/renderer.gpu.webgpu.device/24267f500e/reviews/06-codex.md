## The straight-alpha atlas fixture leaves its decoded bitmap open
- where: packages/renderer/src/gpu/webgpu/straightAtlas.fixture.ts:11 (straightAtlasUrl)
- scenario: The browser parity test decodes the font atlas and copies it to a canvas. The source bitmap is never closed after the copy and retains its backing resources until garbage collection. The fixture can release them as soon as the copy completes.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgpu/straightAtlas.fixture.ts
- size: line
- cause: missing bitmap cleanup
- confidence: sure

## Beginning an ID pass leaves the ID texture's mipmaps stale
- where: packages/renderer/src/gpu/webgpu/WebGPUDevice.ts:155 (beginPass)
- scenario: Draw into a target created with ids, generate mipmaps for its public ids texture, and draw new IDs into that target. The pass updates level zero but only drops the color texture's mips. A later minified sample of the ID texture with mipmapping enabled can return IDs from the earlier pass.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgpu/WebGPUDevice.ts
- size: line
- cause: mip invalidation omits the second attachment
- confidence: sure

## Clamped viewports shift and shrink standalone WGSL draws
- where: packages/renderer/src/gpu/webgpu/wgpuFrame.ts:183 (applyViewport)
- scenario: Register a complete WGSL module with its own vertex and fragment entries as documented. Draw with viewport x=-20, width=100 against a target at least 100 pixels wide. A vertex at clip-space x=0 should land at x=30, but the clamped viewport places it at x=40 because the standalone vertex shader has no viewport-fold binding. Shifted viewports occur in the retained tile path.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/WebGPUDevice.ts, packages/renderer/src/gpu/webgpu/wgpuProgram.ts
- size: design
- cause: viewport clamp relies on an optional shader transform
- confidence: sure

## One refused pipeline disables every other pipeline for the program
- where: packages/renderer/src/gpu/webgpu/wgpuProgram.ts:171 (refusePipeline)
- scenario: Draw a complete registered WGSL program with a valid geometry, then draw the same program with a different layout that fails validation, such as one with duplicate shader locations. When that pipeline's error scope settles, the next draw using the original valid geometry also disappears. Refusal should stay with the failed pipeline key, while shader-module compile errors can disable the program.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/WebGPUDevice.ts
- size: function
- cause: pipeline validation sets the module-wide refusal flag
- confidence: sure

## Device draws overwrite a custom uniform named u_targetHeight
- where: packages/renderer/src/gpu/webgpu/WebGPUDevice.ts:189 (draw)
- scenario: A registered WGSL shader declares a group-1 i32 member named u_targetHeight and uses the supplied value 32 to set a stripe height. Every draw replaces 32 with the framebuffer height because the hull-specific upload resolves through the same member-name lookup as user uniforms. The configured stripe height should survive the draw.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgpuProgram.ts, packages/renderer/src/gpu/webgpu/wgsl/hullCoverage.ts
- size: design
- cause: internal uniform upload uses the user uniform namespace
- confidence: sure

## Canvas readback uses the old backing height after a resize
- where: packages/renderer/src/gpu/webgpu/WebGPUDevice.ts:266 (readCanvas)
- scenario: Render a 100×100 frame, resize to 100×200, and call readPixels for the top row before rendering again. readPixels accepts the rect and converts it using height 200, but readCanvas converts back with the old texture's height 100, so it reads above the old frame and returns zeros. The old frame's top row is still present, and a read of its retained pixels should use the same coordinate basis as the request.
- evidence: read
- severity: medium
- fix: packages/renderer/src/readPixels.ts, packages/renderer/src/gpu/webgpu/wgpuTargets.ts
- size: function
- cause: readback coordinate conversions use different canvas heights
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
