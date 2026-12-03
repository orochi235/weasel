## A sampler the caller never passes to `setTexture` samples whatever unit 0 last held, not the transparent placeholder
- where: packages/renderer/src/gpu/webgl/GlProgram.ts:236 (setTexture), packages/renderer/src/gpu/webgl/glCache.ts:199 (bindTextures)
- scenario: a program declares `uniform sampler2D u_image` used behind a flag, and the draw code calls `setTexture` only when it has an image. The program's `textures` stays `[]`, so `bindTextures` binds nothing and the sampler (GL's default unit 0) reads whatever texture an earlier draw left on unit 0: a stale image, or the current pass target's `ids` texture (beginPass unbinds only `color`), which is a feedback loop that makes GL drop the draw. WebGPU binds its dummy for every unset sampler; the `unset` field's own doc says WebGL matches it ("sampled where a program has no texture it can sample, as WebGPU's dummy is"), but on WebGL that only holds for samplers that `setTexture` was called on at least once.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgl/GlProgram.ts, packages/renderer/src/gpu/webgl/WebGLDevice.ts
- size: function
- cause: units allocated only on first setTexture
- confidence: likely

## Creating a program on a lost context throws a plain Error, where `settle` treats loss as benign; and the vertex shader leaks if the fragment one fails
- where: packages/renderer/src/gpu/webgl/GlProgram.ts:58 (constructor), packages/renderer/src/gpu/webgl/GlProgram.ts:93 (compile)
- scenario: the context is lost mid-frame, before the `webglcontextlost` event runs, and the renderer builds a program on first use of an effect. `gl.createShader` returns null, and `compile` throws `Error('createShader returned null')` out of the frame. `settle` returns quietly on the same condition ("the program draws nothing, and a restore builds a new one"), so the two paths settle context loss two different ways. Also, when the second `compile` throws, the first stage `vs` is never deleted. While the context really is lost that leak does no harm, but the constructor's own `createProgram`-null branch takes care to delete both stages.
- evidence: read
- severity: low
- size: function
- cause: lost-context handling only in settle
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
