## Canvas pixel reads can return the previous backing store after a resize
- where: packages/renderer/src/gpu/webgpu/WebGPUDevice.ts:263 (readCanvas)
- scenario: Draw an opaque frame, change canvas.height, then call the renderer's readPixels before drawing again. The rect is converted using the new height, but readCanvas still copies from the old color texture and interprets the rect using its old height. It can return pixels from the old frame where the resized canvas backing store is transparent.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgpuTargets.ts
- size: function
- cause: readback reuses an invalidated canvas backing store
- confidence: sure

## GPU resources deleted outside a pass can accumulate until the next draw or disposal
- where: packages/renderer/src/gpu/webgpu/wgpuFrame.ts:92 (retire)
- scenario: Keep a renderer idle while repeatedly creating and deleting textures or buffers through the GPU layer, such as preparing and evicting image resources without drawing them. Even resources that never went into an encoder are retained in retired, and endPass with no open pass leaves them there. The caller's deletions should release resources once no unsubmitted commands need them.
- evidence: read
- severity: medium
- size: design
- cause: destruction depends on a later frame submission
- confidence: sure

## The translucent atlas fixture leaves its decoded bitmap open
- where: packages/renderer/src/gpu/webgpu/straightAtlas.fixture.ts:7 (straightAtlasUrl)
- scenario: The atlas parity test decodes the baked atlas, copies it to a scratch canvas, and eventually revokes the returned PNG URL. The decoded ImageBitmap still owns its backing image until garbage collection, even though the function has finished copying it. An opaque-check failure also leaves it open.
- evidence: read
- severity: low
- size: function
- cause: missing ImageBitmap.close
- confidence: sure

## A renderer drawing its tile erases neighboring tiles on a shared WebGPU canvas
- where: packages/renderer/src/gpu/webgpu/WebGPUDevice.ts:68 (constructor)
- scenario: Create two renderers over one WebGPU canvas and device, set disjoint tile origins with setTarget, and render the left tile then the right. Each renderer constructs its own CanvasTarget. The scissor limits each draw in its private texture, but CanvasTarget.finish copies that renderer's entire texture to the shared canvas. The right renderer replaces the left tile with transparent or stale pixels even though the tile API only authorizes drawing within its tile.
- evidence: read
- severity: high
- fix: packages/renderer/src/gpu/webgpu/wgpuTargets.ts, packages/renderer/src/gpu/webgpu/openWebGPU.ts
- size: design
- cause: full-canvas presentation from per-renderer backing textures
- confidence: sure

## Draws overwrite a documented custom uniform named u_targetHeight
- where: packages/renderer/src/gpu/webgpu/WebGPUDevice.ts:189 (draw)
- scenario: Register a WGSL shader using the README's group-1 Params convention with a member named u_targetHeight, and give that uniform a value of 24 to select a stripe height. The draw unconditionally replaces the value with the GPU attachment height, such as 800. Corresponding GLSL keeps 24, and the WGSL backend should preserve the supplied value too.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgpuProgram.ts
- size: function
- cause: internal uniform write uses the public name lookup
- confidence: sure

## Clamped viewports rescale raw WGSL programs that do not declare the kit fold
- where: packages/renderer/src/gpu/webgpu/wgpuFrame.ts:184 (applyViewport)
- scenario: Register a full WGSL module with its own vertex entry point as the README allows, then draw a tile whose origin places its left half outside the canvas. Frame clamps the viewport to the visible half, and WebGPUDevice only binds the compensating clip transform for programs declaring group 2. The whole tile is squeezed into the visible portion instead of cropping away the part outside the canvas.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/WebGPUDevice.ts, packages/renderer/src/gpu/webgpu/wgpuProgram.ts
- size: design
- cause: viewport correction is optional for documented full modules
- confidence: sure

## Fragment outputs returned through a WGSL struct alias are masked off
- where: packages/renderer/src/gpu/webgpu/wgpuPipelines.ts:80 (ensurePipeline)
- scenario: Register a complete WGSL module with a fragment output struct containing a @location(0) color, declare an alias for that struct, and use the alias as the fragment return type. The shader still writes location 0, but reflectEntries looks only for a struct declaration with the literal return name. The pipeline consequently sets a zero write mask and draws no color.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgslEntries.ts
- size: function
- cause: color write masks trust incomplete output reflection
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

<!-- done: 7 findings, files read: 9 -->
