## WebGL drops packed texture uploads supplied as non-byte typed arrays
- where: packages/renderer/src/gpu/webgl/glResources.ts:143 (upload)
- scenario: A caller packs RGBA pixels in a Uint32Array and gives the view to createTexture or writeTexture, or uses the same view in writeSubTexture. The API accepts a packed ArrayBufferView and WebGPU uploads its bytes, but WebGL passes the original Uint32Array with UNSIGNED_BYTE, which rejects the view. A patch can pass the byte-length check and still leave the old pixels in place.
- evidence: read
- severity: medium
- size: function
- cause: byte uploads preserve the caller's typed-array class
- confidence: sure

## Updating a reflected sampler bypasses the uniform lookup allowlist
- where: packages/renderer/src/gpu/webgl/GlProgram.ts:276 (setTexture)
- scenario: A shader declares and uses a sampler internally, and the caller looks up only its public controls. Calling setTexture with the omitted name still changes the shader's sampled texture because reflection installed a samplerUnits entry. The documented rule that omitted names are ignored by every setter should also apply to that sampler.
- evidence: read
- severity: medium
- size: function
- cause: reflected bindings double as setter authorization
- confidence: sure

## Sampler array element names allocate duplicate texture units
- where: packages/renderer/src/gpu/webgl/GlProgram.ts:276 (setTexture)
- scenario: Look up tex[0] and tex[1] in an active sampler array, set the first by setTexture('tex[0]', first), then replace it by setTexture('tex', replacement, 0). The first call reassigns element zero to a newly allocated unit. The second changes the originally reserved unit, so the shader still samples first. Repeated aliases across a shader already using every available unit can also allocate a unit beyond the device limit.
- evidence: read
- severity: medium
- size: function
- cause: sampler aliases allocate independently of reflected array bindings
- confidence: sure

## A pass leaves the id attachment's mipmaps stale
- where: packages/renderer/src/gpu/webgl/WebGLDevice.ts:177 (beginPass)
- scenario: Generate mipmaps for a target's exposed ids texture and enable mipmap sampling for a zoomed-out view of the pick buffer. Clear the target or draw new IDs into it, then sample that texture from another target. Its old levels remain enabled and can show the prior frame's IDs. A pass already invalidates those levels for the color attachment under the same conditions.
- evidence: read
- severity: low
- size: line
- cause: pass entry invalidates mips only on attachment zero
- confidence: sure

## Disposing the last renderer leaves the device's restore listener installed
- where: packages/renderer/src/gpu/webgl/WebGLDevice.ts:30 (constructor)
- scenario: Create and dispose the last renderer on a retained canvas. Its WebGLDevice still has a restore callback on that canvas, and that callback still reacquires the parallel-compile extension even with no renderer using it. A canvas retained after teardown also retains the device through the closure. A subsequently retained renderer needs the listener again.
- evidence: read
- severity: low
- size: function
- cause: anonymous restore listener has no teardown
- confidence: sure

## Deleting the current program can retain it indefinitely
- where: packages/renderer/src/gpu/webgl/WebGLDevice.ts:107 (deleteProgram)
- scenario: Draw with a custom shader, then dispose the renderer while it is the last program bound on a canvas the application keeps. The deletion only invalidates the cache. WebGL defers freeing the program and its attached shaders while it remains current, and teardown never binds null.
- evidence: read
- severity: low
- size: function
- cause: cache invalidation leaves the actual program bound
- confidence: sure

## A shared context can leave the renderer's color output disabled across frames
- where: packages/renderer/src/gpu/webgl/glCache.ts:36 (GlCache.reset)
- scenario: A client sharing the WebGL context disables draw outputs with drawBuffers after a renderer frame. For the default framebuffer, the next frame never selects BACK again, so its clear and color draws disappear. For an id framebuffer left bound after endPass, a changed draw buffer can also survive reset because the per-framebuffer cache keeps its old entry and skips reapplying the same requested routing.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgl/WebGLDevice.ts
- size: function
- cause: draw-buffer routing is excluded from shared-context state restoration
- confidence: sure

## Multisampled target bytes use the requested count even when WebGL allocates more samples
- where: packages/renderer/src/gpu/webgl/glTargets.ts:73 (createTarget)
- scenario: Request two samples on a context whose RGBA8 and DEPTH24_STENCIL8 renderbuffers support four as their lowest multisample count. The renderbuffers allocate four samples per pixel. The target reports two samples and charges two samples per pixel to bytes, understating the attachment storage by half.
- evidence: read
- severity: low
- size: function
- cause: storage accounting uses the request instead of RENDERBUFFER_SAMPLES
- confidence: sure

## Files read

packages/renderer/src/gpu/blend.ts
packages/renderer/src/gpu/bufferWrite.ts
packages/renderer/src/gpu/samplerIndex.ts
packages/renderer/src/gpu/samplingMerge.ts
packages/renderer/src/gpu/textureSize.ts
packages/renderer/src/gpu/textureWrite.ts
packages/renderer/src/gpu/types.ts
packages/renderer/src/gpu/uniformTypes.ts
packages/renderer/src/gpu/vertexLayout.ts
packages/renderer/src/gpu/webgl/GlProgram.ts
packages/renderer/src/gpu/webgl/WebGLDevice.ts
packages/renderer/src/gpu/webgl/bitmapCanvas.ts
packages/renderer/src/gpu/webgl/contextAttributes.ts
packages/renderer/src/gpu/webgl/glCache.ts
packages/renderer/src/gpu/webgl/glResources.ts
packages/renderer/src/gpu/webgl/glTargets.ts
packages/renderer/src/gpu/webgl/openWebGL.ts
packages/renderer/src/gpu/webgl/uniformUpload.ts

<!-- done: 8 findings, files read: 18 -->
