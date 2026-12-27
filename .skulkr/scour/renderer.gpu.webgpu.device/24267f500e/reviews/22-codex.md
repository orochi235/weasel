## A whole-module WGSL shader is squeezed into a partly off-canvas viewport
- where: packages/renderer/src/gpu/webgpu/WebGPUDevice.ts:226 (draw)
- scenario: Register a WGSL module with its own vertex entry point, as the renderer README allows, and place the renderer's target partly beyond the canvas edge. With a 100-pixel viewport starting at x = -25, clip-space x = 0 should land at x = 25. Frame.applyViewport sets a 75-pixel viewport starting at 0, and draw supplies the compensating transform only when the module declares the kit's NDC binding. An ordinary standalone module therefore puts that point at x = 37.5 and rescales the visible geometry.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgpuFrame.ts, packages/renderer/src/gpu/webgpu/wgpuProgram.ts
- size: design
- cause: clamped viewport relies on optional shader compensation
- confidence: sure

## A refused draw discards the target's valid mip chain
- where: packages/renderer/src/gpu/webgpu/WebGPUDevice.ts:215 (draw)
- scenario: Generate mipmaps for a texture-backed target, then draw into it with a newly created pipeline that the GPU refuses, such as a custom vertex shader with an input incompatible with the geometry's format. The isolated submission is rejected and leaves the target pixels alone, but dropMips has already switched the attachment to a base-level-only view. Later minified draws sample that view even though the previously generated mip chain still matches the target.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgpu/wgpuPipelines.ts, packages/renderer/src/gpu/webgpu/wgpuResources.ts
- size: design
- cause: attachment state changes before the GPU accepts the draw
- confidence: sure

## Deleting a superseded shader trial can still reject its registration promise
- where: packages/renderer/src/gpu/webgpu/wgpuProgram.ts:264 (settled)
- scenario: Draw a registered shader, replace it, and start registerProgramAsync for the replacement. On a trial pipeline refusal, the device dispatches uncapturederror after recording the failure and before the registration waiter can resume. A listener that registers a fallback replacement at that point causes CustomPrograms.discardPending to end the trial and delete the candidate. The waiter exits its loop on deletion and then throws the stored failure anyway. The public registration contract says a pending replacement superseded or released while waiting resolves.
- evidence: read
- severity: low
- fix: packages/renderer/src/shaders/CustomPrograms.ts
- size: function
- cause: cancellation shares the normal failure exit
- confidence: sure

## A shader can report ready while its pipeline scopes are still pending
- where: packages/renderer/src/gpu/webgpu/wgpuProgram.ts:246 (ready)
- scenario: Render with a newly registered shader before the GPU has answered for it. WebGPUDevice creates a pipeline and records its outstanding error scopes. If the shader module's compilation diagnostics arrive first and contain an error, ready reports true as soon as the module failure is stored, even while unsettled still contains that pipeline. This makes programsReady report completion early when the other programs are ready, contrary to its promise to wait for every started pipeline answer.
- evidence: read
- severity: low
- fix:
- size: line
- cause: module failure bypasses the pending-pipeline check
- confidence: sure

## Synchronous shader reflection failures leave a second asynchronous error report behind
- where: packages/renderer/src/gpu/webgpu/wgpuProgram.ts:93 (constructor)
- scenario: Register a whole-module WGSL replacement that has a vertex entry point and a syntax error that prevents finding the fragment entry point, such as a mistyped fragment annotation. Construction has already started shader compilation and attached a diagnostics handler when reflectEntries throws. The caller gets the synchronous registration failure, and the abandoned program logs the shader error later because it never reached the point where a replacement is put in trial.
- evidence: read
- severity: low
- fix:
- size: function
- cause: diagnostics reporting begins before synchronous validation
- confidence: sure

## Files read

packages/renderer/src/gpu/webgpu/WebGPUDevice.ts
packages/renderer/src/gpu/webgpu/canvasClaims.ts
packages/renderer/src/gpu/webgpu/deviceLoss.ts
packages/renderer/src/gpu/webgpu/flags.ts
packages/renderer/src/gpu/webgpu/openWebGPU.ts
packages/renderer/src/gpu/webgpu/requestRendererDevice.ts
packages/renderer/src/gpu/webgpu/straightAtlas.fixture.ts
packages/renderer/src/gpu/webgpu/wgpuBindings.ts
packages/renderer/src/gpu/webgpu/wgpuFrame.ts
packages/renderer/src/gpu/webgpu/wgpuPipelines.ts
packages/renderer/src/gpu/webgpu/wgpuProgram.ts

<!-- done: 5 findings, files read: 11 -->
