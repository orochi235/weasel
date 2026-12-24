## A failed renderer construction leaves a shared GPU device retained
- where: packages/renderer/src/WeaselRenderer.ts:71 (constructor)
- scenario: Use a caller-owned WebGL context without stencil and catch the documented constructor error. openWebGL has already retained its shared device, and no renderer is returned to release it. A failure compiling ContextResources also leaves that retain behind. Construction failure should release the acquired device, including the device-owned WebGPU resources if initialization fails on that backend.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: device acquisition precedes fallible initialization without rollback
- confidence: sure

## WebGL loss goes unnoticed until the canvas event runs
- where: packages/renderer/src/WeaselRenderer.ts:153 (isContextLost)
- scenario: Lose a WebGL context and call isContextLost or render before the queued webglcontextlost event runs, for example in the same task as WEBGL_lose_context. The renderer reports healthy and enters GPU work on a lost context. It should skip drawing as soon as the backend reports loss.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: WebGL polling is restricted to constructor initialization
- confidence: sure

## Failed color frames keep their transient geometry alive until another frame
- where: packages/renderer/src/WeaselRenderer.ts:229 (render)
- scenario: Draw a transient mesh, then dispatch a group exceeding the seven-clip limit. drawInPass ends the failed pass and rethrows before freeTransient runs. If the caller keeps showing the error with the same renderer mounted, transient buffers from the failed frame stay allocated until a retry or disposal. The failed frame should release its transient meshes after closing the pass, as idFrame does.
- evidence: read
- severity: low
- fix:
- size: function
- cause: transient cleanup sits on the success path
- confidence: sure

## Pattern paints also consume the frame view matrix
- where: packages/renderer/src/WeaselRenderer.ts:196 (render)
- scenario: A caller renders a world-unit pattern while panning and follows the API comment by omitting viewMatrix because there are no gradients. patternBatch and paintBind use gradientSpaceInverse for the pattern too, so it resolves in screen space and the motif slides across its shape. The render contract should tell callers to supply the matrix for world-unit paint.
- evidence: read
- severity: low
- fix:
- size: line
- cause: view matrix documentation covers gradients alone
- confidence: sure

## A partially allocated batch slot leaks its buffers when creation throws
- where: packages/renderer/src/batchBuffers.ts:179 (createSet)
- scenario: A flush allocates a vertex buffer, then WebGL loses its context or runs out of resources while allocating the index buffer or VAO. A null allocation throws before the slot is stored. dispose only frees stored slots, so any still-live allocation from the failed slot has no owner to delete it. Slot construction should roll back allocations on failure.
- evidence: read
- severity: low
- fix:
- size: function
- cause: slot allocation has no failure cleanup
- confidence: sure

## A fresh ID frame ignores the renderer's configured glyph bake budget
- where: packages/renderer/src/WeaselRenderer.ts:281 (idFrame)
- scenario: Call RasterSession.renderIds on a scene with uncached dynamic-font glyphs. Its renderer configures an infinite synchronous bake budget for raster output, but idFrame never applies it and inherits the module budget remaining from other rendering. Glyphs can be deferred and their pixels return no ID although a color raster frame would paint them synchronously.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: glyph budget initialization is exclusive to the color frame
- confidence: sure

## Picking can protect offscreen bitmaps from image-cache eviction
- where: packages/renderer/src/WeaselRenderer.ts:281 (idFrame)
- scenario: Render a static canvas, then use renderIds with another command list containing cached images. The offscreen image draws mark their sources in the same GLImageCache frame as the last color render. The decoded image cache consequently treats those sources as visible and keeps them over budget until another color frame advances the generation. Only the visible color frame should supply this eviction exemption.
- evidence: read
- severity: medium
- fix: packages/renderer/src/cache/GLImageCache.ts
- size: design
- cause: offscreen draws share visible-image accounting
- confidence: sure

## WebGPU readback after resize can return pixels from the old canvas
- where: packages/renderer/src/WeaselRenderer.ts:386 (resize)
- scenario: Render an opaque WebGPU frame, resize the canvas, then read a rect inside both sizes before rendering again. resize changes the backing dimensions, but CanvasTarget retains its old frame texture until a canvas pass requests attachments. readPixels reads that old texture even though the resized backing store has been cleared. Readback should agree with the resized canvas, as WebGL readback does.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgpu/WebGPUDevice.ts, packages/renderer/src/gpu/webgpu/wgpuTargets.ts
- size: function
- cause: canvas resize leaves the cached readback texture valid
- confidence: sure

## The shader command contract excludes supported vertex-stage uniforms
- where: packages/renderer/src/DrawCommand.ts:302 (ShaderDrawCommand)
- scenario: Register a custom GLSL vertex shader with an active float uniform used to shift vertices, and pass that uniform only in the draw command. The renderer compiles and looks up uniforms for both stages and applies the value, but the public command contract tells users the key must be declared in the fragment shader. The contract should describe uniforms active in either stage.
- evidence: read
- severity: low
- fix:
- size: line
- cause: documentation assumes the built-in vertex shader
- confidence: sure

## A vertex-colored path accepts a fill that silently suppresses its colors
- where: packages/renderer/src/DrawCommand.ts:37 (PathDrawCommand)
- scenario: Supply vertexColors and a fill object whose optional paint is absent, for example an empty CommandFill passed through by an overlay. This satisfies the declared requirement to supply fill, but drawPath only enters the fill path if fill.paint exists and the vertex-colored shape disappears. The vertex-colored variant should require a painted fill.
- evidence: read
- severity: low
- fix:
- size: design
- cause: independent optional fields allow a vertex-color array with no paint
- confidence: sure

## An ID frame changes framebuffer-coordinate shader coverage in a shared canvas
- where: packages/renderer/src/WeaselRenderer.ts:291 (idFrame)
- scenario: Give a renderer a tile at device x=100 via setTarget and draw a pickable GLSL shader group whose fragment alpha is 1 only for gl_FragCoord.x above 100. The color pass paints the tile from that shared-buffer offset, but the ID pass starts its framebuffer at x=0, so the same shader leaves the first pixel unclaimed. ID coverage should match the color pass, or the ID API should document the restriction for raw framebuffer-coordinate shaders.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/idRender.ts
- size: design
- cause: the pick framebuffer uses tile-local fragment coordinates
- confidence: sure

## Files read

packages/renderer/src/DrawCommand.ts
packages/renderer/src/WeaselRenderer.ts
packages/renderer/src/batchBuffers.ts

<!-- done: 11 findings, files read: 3 -->
