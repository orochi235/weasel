## A failed incremental tile draw leaves partial color in the bake
- where: packages/renderer/src/retain/bakeTile.ts:128 (BakedTiles.begin)
- scenario: Draw a valid first chunk, then draw a chunk that paints a translucent shape before a later custom shader fails to compile. The stencil cleanup preserves the color already written by the failed chunk. The handle stays open, so retrying with a corrected shader blends the translucent shape twice, and finishing without a retry publishes the incomplete chunk. A draw that fails after touching the scratch buffer should invalidate the bake or restore the previous pixels.
- evidence: read
- severity: medium
- size: function
- cause: failed draw leaves an open bake with partially written pixels
- confidence: sure

## Panning retries a margin that exceeds the GPU texture limit
- where: packages/renderer/src/retain/RetainedSurfaces.ts:207 (lookup)
- scenario: On a device with a 4096-pixel texture limit, pan a layer wider than a 3840-pixel drawing buffer sideways in whole pixels with enough retain budget for the margin. The requested surface is 4800 pixels wide and reserve falls back to 3840 pixels. The next pan uncovers pixels beyond the kept window, but the refusal check only considers budget, so every moving frame redraws and resolves another buffer-wide surface. The texture limit should trigger the same draw-through behavior as a refused budget.
- evidence: read
- severity: medium
- size: line
- cause: margin refusal check omits device texture size
- confidence: sure

## Retained effects can skip a changed uniform upload type
- where: packages/renderer/src/retain/retainedKey.ts:125 (sameUniform)
- scenario: An effect accepts a GLSL ivec2 and gets new Int32Array([1, 2]) in one frame. A caller then supplies [1, 2] from ordinary application state while keeping the children. Both values typecheck as ShaderUniform, but the second calls the vec2 uploader, which cannot set an ivec2. The retained key treats the values as equal and silently takes the old pixels, whereas the ordinary effect path attempts the changed upload. Compare the upload type as well as the elements so retention does not suppress the renderer's normal handling of the new value.
- evidence: read
- severity: low
- size: function
- cause: uniform equality erases the representation used for non-array uniform dispatch
- confidence: sure

## A tile can pass the texture limit check and exceed the renderbuffer limit
- where: packages/renderer/src/retain/TileTextures.ts:78 (requireSide)
- scenario: On WebGL2 with MAX_TEXTURE_SIZE 16384 and MAX_RENDERBUFFER_SIZE 4096, request an 8192-texel tile through bake or begin. The single-sampled result texture fits, but the scratch always allocates a stencil renderbuffer at 8192 and uses color renderbuffer storage as well when multisampling. The check accepts a size the scratch cannot allocate, so GL reports allocation or framebuffer errors instead of the documented RangeError.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/types.ts, packages/renderer/src/gpu/webgl/WebGLDevice.ts, packages/renderer/src/retain/bakeTile.ts
- size: design
- cause: texture and renderbuffer size limits are treated as one
- confidence: sure

## Box-relative marker paints disable whole-pixel pan reuse
- where: packages/renderer/src/retain/movesWithView.ts:66 (markersMove)
- scenario: Register an arrowhead with a built-in linear-gradient fill in bounds units, draw it on a solid line in a retained group, and pan that group by whole pixels while its content still fits the kept window. Marker drawing resolves the gradient against the head to local units, so its pixels move with the head. The retain verdict tests the original bounds units and sends the group through the ordinary draw path on each moving frame.
- evidence: read
- severity: low
- size: function
- cause: marker eligibility uses source paint units before bounds-to-local conversion
- confidence: sure

## Incremental baking can change its world paint frame between chunks
- where: packages/renderer/src/retain/bakeTile.ts:110 (BakedTiles.begin)
- scenario: Pass a reusable world-to-tile matrix to begin, draw the left half of a tile containing a world-unit gradient, update that same matrix for the next viewport, and draw the right half. The next draw uses the modified matrix while the left half stays baked under the original one. Both chunks of the opened tile should use the world-to-tile frame supplied when that bake began.
- evidence: read
- severity: low
- size: line
- cause: the open bake closes over the caller's mutable view matrix
- confidence: sure

## Files read

packages/renderer/src/retain/RetainedSurfaces.ts
packages/renderer/src/retain/TileTextures.ts
packages/renderer/src/retain/bakeTile.ts
packages/renderer/src/retain/contentBounds.ts
packages/renderer/src/retain/movesWithView.ts
packages/renderer/src/retain/retainScratches.ts
packages/renderer/src/retain/retainStamp.ts
packages/renderer/src/retain/retainedKey.ts

<!-- done: 6 findings, files read: 8 -->
