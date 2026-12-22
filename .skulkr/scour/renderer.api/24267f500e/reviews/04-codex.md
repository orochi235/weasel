## Path commands accept vertex colors without the fill required to draw them
- where: packages/renderer/src/DrawCommand.ts:43 (PathDrawCommand)
- scenario: A caller creates a stroke-only path and supplies the documented per-anchor colors at the path level. The command type accepts it, but the fill renderer never runs and the stroke renderer gets its colors from stroke.vertexColors. The public type should require a fill when path-level vertexColors are present.
- evidence: read
- severity: low
- fix:
- size: design
- cause: dependent fields are independently optional
- confidence: sure

## A failed renderer constructor retains the supplied WebGL device
- where: packages/renderer/src/WeaselRenderer.ts:72 (constructor)
- scenario: Supply a WebGL2 context created with stencil disabled. openWebGL retains its shared WebGLDevice before the renderer rejects it. The constructor throws without releasing the reference, and there is no renderer to dispose. Initialization failures during resource creation have the same ownership gap.
- evidence: read
- severity: low
- fix:
- size: function
- cause: acquisition precedes validation without ownership rollback
- confidence: sure

## ID rendering and tile baking pin images as if the canvas drew them
- where: packages/renderer/src/WeaselRenderer.ts:277 (idFrame), packages/renderer/src/WeaselRenderer.ts:78 (constructor)
- scenario: Render the canvas, then issue ID queries against a separate command list of loaded images or bake those images into tiles. Their uploads and bindings mark the same image-cache frame as the last canvas draw. The decoded-image budget then protects those bitmaps as visible even after later eviction passes, until another canvas render advances the frame. Queries and bakes should leave the canvas frame's image usage intact.
- evidence: read
- severity: medium
- fix: packages/renderer/src/cache/GLImageCache.ts
- size: design
- cause: offscreen draws share canvas image usage accounting
- confidence: sure

## ID rendering inherits another frame's remaining glyph budget
- where: packages/renderer/src/WeaselRenderer.ts:277 (idFrame)
- scenario: After a renderer spends the synchronous budget baking dynamic glyphs, query IDs for newly added dynamic text before painting the next color frame. The ID pass can defer the new glyph and return no ID over it, while rendering the same commands starts with a refreshed glyph budget. The pick result can even depend on how many glyphs a different renderer just baked.
- evidence: read
- severity: medium
- fix: packages/font/src/dynamic/bakeQueue.ts
- size: design
- cause: only canvas rendering resets the shared synchronous glyph budget
- confidence: sure

## A failed draw skips end-of-frame GPU resource cleanup
- where: packages/renderer/src/WeaselRenderer.ts:225 (render)
- scenario: Draw a path that allocates a transient stroke mesh and then enter an eighth nested clip, which throws. drawInPass closes the pass, but the transient mesh and per-frame cache cleanup are skipped. If the caller catches the error and leaves the canvas idle, the transient stays allocated until another frame or disposal.
- evidence: read
- severity: low
- fix:
- size: function
- cause: resource cleanup is on the success path
- confidence: sure

## A disposed renderer can still resize its former canvas
- where: packages/renderer/src/WeaselRenderer.ts:385 (resize)
- scenario: Dispose a renderer that owns a canvas, install a replacement on that same canvas, and deliver a queued resize to the old renderer. It still holds the canvas and changes the drawing buffer dimensions, interfering with the replacement's drawing and clearing the buffer on WebGL. Disposal should end its control of the canvas dimensions.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: resize has no disposal guard
- confidence: sure

## A batch slot allocation failure can orphan earlier GPU allocations
- where: packages/renderer/src/batchBuffers.ts:179 (createSet)
- scenario: Creating a new WebGL batch slot allocates its vertex buffer, then index buffer, then vertex array. If createVertexArray returns null while the context is under resource pressure, the backend throws and neither buffer was stored in the ring. Neither frame retry nor dispose can reach those buffers for deletion. The index-buffer allocation failure similarly leaves the vertex buffer unowned.
- evidence: read
- severity: low
- fix:
- size: function
- cause: partial slot allocation has no rollback
- confidence: sure

## Shader bounds documentation promises clipping that custom vertex shaders can bypass
- where: packages/renderer/src/DrawCommand.ts:320 (ShaderDrawCommand)
- scenario: Register a program with its own vertex shader, then draw it with a small bounds rect. The renderer passes u_bounds but issues the geometry with the enclosing clip only. A custom vertex shader that emits a larger quad paints outside the rect. The command documentation should qualify the bounds guarantee as behavior of the built-in vertex shader.
- evidence: read
- severity: low
- fix:
- size: line
- cause: bounds uniform documented as an unconditional coverage limit
- confidence: sure

## Files read

packages/renderer/src/DrawCommand.ts
packages/renderer/src/WeaselRenderer.ts
packages/renderer/src/batchBuffers.ts

<!-- done: 8 findings, files read: 3 -->
