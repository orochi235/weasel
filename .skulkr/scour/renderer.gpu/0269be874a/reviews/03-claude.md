# renderer.gpu findings

## A sampler the caller never set samples whatever unit 0 last held on WebGL, where WebGPU samples the transparent dummy
- where: packages/renderer/src/gpu/webgl/GlProgram.ts:229 (setTexture), packages/renderer/src/gpu/webgl/glCache.ts:208 (bindTextures)
- scenario: a custom shader declares `uniform sampler2D u_tex`, and on some draw the caller never sets it. For example, `setUniform` returns early for a `TextureHandle` that isn't registered yet (customShader.ts:55–57), or the texture is optional. GL initializes every sampler uniform to 0, and a sampler gets a unit and a `textures` slot only on its first `setTexture`. So `program.textures` leaves it out, `bindTextures` never touches unit 0 for it, and the sampler reads whatever texture unit 0 still holds: another draw's image, or last frame's texture. If that texture is attached to the current pass's target, it is also a feedback loop, and GL drops the draw with INVALID_OPERATION; `beginPass`'s `unbindTexture` only clears units the cache knows about, and `reset` forgets them all at frame start. A program with two samplers where only the second was set reads the second's texture through both, since both uniforms point at unit 0. WebGPU binds `dummyTexture` for any texture binding nothing set (wgpuProgram.ts:296–303), and `WebGLDevice.unset`'s own comment says it exists to match that dummy. So the two backends answer the same question two ways.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgl/GlProgram.ts
- size: function
- cause: sampler units assigned lazily on first set, not at link
- confidence: likely

## After a context restore, GlProgram keeps polling a stale `COMPLETION_STATUS_KHR` on a context whose extension was never re-enabled
- where: packages/renderer/src/gpu/webgl/WebGLDevice.ts:31 (constructor), packages/renderer/src/gpu/webgl/GlProgram.ts:104 (ready)
- scenario: the device reads `KHR_parallel_shader_compile` once, in its constructor, and stores `completionStatus` and `compilesInBackground` for good. A WebGL context that is lost and restored keeps the same `gl` object, but its extensions have to be requested again, and nothing here does that (`beginFrame` already detects a restore through `unset` but does nothing about the extension). After a restore, each `ready()` on a program it rebuilt calls `getProgramParameter(handle, COMPLETION_STATUS_KHR)`. That raises INVALID_ENUM, which the browser logs as a WebGL error, and returns null, so `ready()` then blocks in `settle`. Meanwhile `compilesInBackground` still reports `true`, so warmup (warmPrograms.ts) believes programs compile in the background when they don't. It should call `getExtension` again on restore (or answer foreground until it has), so no GL errors and an honest `compilesInBackground`.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgl/WebGLDevice.ts, packages/renderer/src/gpu/webgl/GlProgram.ts
- size: function
- cause: extension queried once, never re-requested on restore
- confidence: likely

## Files read
packages/renderer/src/gpu/blend.ts
packages/renderer/src/gpu/bufferWrite.ts
packages/renderer/src/gpu/samplerIndex.ts
packages/renderer/src/gpu/samplingMerge.ts
packages/renderer/src/gpu/textureSize.ts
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

<!-- done: 2 findings, files read: 17 -->
