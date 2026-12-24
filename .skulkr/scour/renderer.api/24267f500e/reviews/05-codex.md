## Failed construction leaves a shared WebGL device reference behind
- where: packages/renderer/src/WeaselRenderer.ts:72 (constructor)
- scenario: openWebGL retains its shared wrapper before the stencil check and resource setup. If resource construction throws, then a later renderer on the same context can allocate the wrapper's fallback texture, but disposing that renderer leaves the texture alive because the failed construction still counts as an owner.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgl/openWebGL.ts
- size: function
- cause: device retained before construction can fail
- confidence: sure

## Failed frames leave transient mesh buffers allocated
- where: packages/renderer/src/WeaselRenderer.ts:229 (render)
- scenario: A frame draws a transient stroke ribbon and then exceeds the clip nesting limit. drawInPass ends the pass and rethrows. If the editor catches the exception and stops drawing that canvas, the buffers remain allocated until another frame starts or the renderer is disposed. They should be released when the failed frame ends.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: cleanup runs only after successful drawing
- confidence: sure

## Id frames mispick framebuffer-coordinate shaders on offset render targets
- where: packages/renderer/src/WeaselRenderer.ts:291 (idFrame)
- scenario: Render into a shared WebGL canvas tile beginning at device x=100 with a pickable custom shader that paints only where gl_FragCoord.x exceeds 100. The displayed tile paints its leftmost pixels. The id frame puts the viewport at zero, so clicking those painted pixels yields no id.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/idRender.ts
- size: design
- cause: offscreen picking changes the fragment coordinate system
- confidence: sure

## Id frames inherit an unrelated frame's exhausted glyph bake budget
- where: packages/renderer/src/WeaselRenderer.ts:280 (idFrame)
- scenario: Render enough fresh dynamic canvas-font glyphs to consume the synchronous budget, then request ids for a command list with another uncached glyph. The id draw inherits the remaining global budget. The glyph can be deferred and its coverage omitted from the result, although a fresh color render would bake it synchronously.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: bake budget refilled on the color entry point only
- confidence: sure

## Batch slot creation can strand buffers on a partial allocation failure
- where: packages/renderer/src/batchBuffers.ts:179 (createSet)
- scenario: While a WebGL batch allocates a new ring slot, the vertex allocation succeeds but index buffer or vertex array creation returns null and the backend throws. The successful buffers never enter a ring, so neither a retry nor dispose can release them. Partial construction should delete the handles it obtained.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: slot published only after three unguarded allocations
- confidence: likely

## Vertex colors can be supplied on a stroke-only path and silently disappear
- where: packages/renderer/src/DrawCommand.ts:43 (PathDrawCommand)
- scenario: Supply a stroke-only path with a top-level vertexColors array. The command type accepts it, but the renderer consults the array only when filling, so the stroke keeps its original paint. The type should enforce the documented requirement that top-level vertexColors accompany a fill.
- evidence: read
- severity: low
- fix: same file
- size: design
- cause: fill and fill-only vertex colors declared independently
- confidence: sure

## Files read

packages/renderer/src/DrawCommand.ts
packages/renderer/src/WeaselRenderer.ts
packages/renderer/src/batchBuffers.ts

<!-- done: 6 findings, files read: 3 -->
