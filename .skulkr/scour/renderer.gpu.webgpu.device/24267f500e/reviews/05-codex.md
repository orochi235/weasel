## A renderer overwrites other renderers' regions on a shared WebGPU canvas

- where: packages/renderer/src/gpu/webgpu/WebGPUDevice.ts:68 (constructor)
- scenario: Construct two renderers on the same GPU canvas and use setTarget to give them disjoint halves. Each renderer has its own CanvasTarget and private full-canvas backing texture. Each pass presents that entire texture, so drawing the second half overwrites the first half with transparent or stale pixels.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/openWebGPU.ts, packages/renderer/src/gpu/webgpu/wgpuTargets.ts
- size: design
- cause: the preserved backing store is owned per renderer instead of per canvas
- confidence: sure

## The translucent atlas fixture leaves its decoded bitmap open

- where: packages/renderer/src/gpu/webgpu/straightAtlas.fixture.ts:11 (straightAtlasUrl)
- scenario: The translucent text parity test decodes the atlas and copies it to a 2D canvas. The decoded bitmap's backing resource remains open until garbage collection, including when pixel validation throws. Revoking the returned URL releases the PNG URL, while the bitmap can be closed as soon as drawImage finishes.
- evidence: read
- severity: low
- size: function
- cause: missing ImageBitmap.close
- confidence: sure

## A read immediately after resize returns pixels from the old canvas

- where: packages/renderer/src/gpu/webgpu/WebGPUDevice.ts:264 (readCanvas)
- scenario: Draw a colored frame at 200×200, resize to 100×100, then read a rectangle inside the new canvas before drawing again. readCanvas still reads the old private frame texture and uses its old height for the row conversion, returning old pixels from a backing store that the canvas resize cleared.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgpuTargets.ts
- size: function
- cause: readback bypasses the canvas backing size check
- confidence: sure

## Transient GPU buffers remain allocated when rendering goes idle

- where: packages/renderer/src/gpu/webgpu/wgpuFrame.ts:92 (retire)
- scenario: Render a frame containing transient stroke ribbon buffers, then leave the renderer mounted without drawing again. WeaselRenderer frees the transient meshes after the last pass has already submitted. WebGPU queues the buffers for destruction, but that list only drains on a subsequent flush, so the idle renderer keeps the resources indefinitely.
- evidence: read
- severity: medium
- size: function
- cause: retirement always waits for another submit
- confidence: sure

## Clamping a viewport misplaces a documented standalone WGSL shader

- where: packages/renderer/src/gpu/webgpu/wgpuFrame.ts:195 (applyViewport)
- scenario: Register a complete WGSL module with its own vertex entry point as documented, then use setTarget to position a 100-pixel-wide renderer 25 pixels past the left side of a shared canvas. A clip-space vertex at x=0 should land at device x=25, but it lands at x=37.5 because the hardware viewport shrinks to 75 pixels and the standalone shader has no group-2 viewport fold.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgpuProgram.ts, packages/renderer/src/gpu/webgpu/wgsl/customPrelude.ts
- size: design
- cause: viewport clipping depends on an opt-in shader transform
- confidence: sure

## Drawing a custom shader overwrites its own target-height uniform

- where: packages/renderer/src/gpu/webgpu/WebGPUDevice.ts:189 (draw)
- scenario: Register a WGSL shader whose group-1 parameters include an i32 u_targetHeight for a logical texture or animation size, then supply 32 through the shader command uniforms. On a 600-pixel target the shader gets 600. The backend writes the batch hull program's internal uniform through the generic name lookup on every program.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgpuProgram.ts
- size: function
- cause: internal uniform update uses the consumer uniform namespace
- confidence: sure

## An invalid WGSL replacement displaces the working shader

- where: packages/renderer/src/gpu/webgpu/wgpuProgram.ts:109 (constructor)
- scenario: Render a registered WGSL shader, then replace its source with a fragment function that returns an undefined variable. Reflection still succeeds, so CustomPrograms.refresh installs the replacement and releases the working program. Compilation info asynchronously marks the new program refused and subsequent frames draw nothing, while refresh promises to keep the last successful version after a failed replacement.
- evidence: read
- severity: medium
- fix: packages/renderer/src/shaders/CustomPrograms.ts
- size: design
- cause: shader installation precedes asynchronous compilation validation
- confidence: sure

## A rejected pipeline variant disables other valid draws of the program

- where: packages/renderer/src/gpu/webgpu/wgpuProgram.ts:171 (refusePipeline)
- scenario: Draw a float-input program with geometry that supplies every input. Then draw it with geometry that uses all available vertex-buffer slots and omits an optional input. The pipeline builder adds a separate default-attribute buffer, exceeding the device limit. Once validation returns, even the first geometry's already working pipeline stops drawing because WebGPUDevice tests the program-wide refused flag before looking up a variant.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgpu/WebGPUDevice.ts, packages/renderer/src/gpu/webgpu/wgpuPipelines.ts
- size: function
- cause: per-pipeline validation failure stored as program-wide failure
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
