## Failed color frames accumulate text-layer GPU buffers
- where: packages/renderer/src/WeaselRenderer.ts:230 (render)
- scenario: A live editor supplies a new immutable text-layer array on each edit. After drawing the layer, the frame hits a subtree with eight nested clips and the host catches the documented depth error. Each failed draw inserts another entry into TextLayers and skips endFrame, so the prior arrays and their GPU instance buffers accumulate for as long as the bad subtree remains.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/textLayer.ts
- size: function
- cause: text-layer eviction and serial advance run only after a successful draw
- confidence: sure

## Renderer construction can leave the device retained after it throws
- where: packages/renderer/src/WeaselRenderer.ts:72 (constructor)
- scenario: A caller supplies a WebGL2 context that has just been lost and retries construction after restore. openWebGL retains the device before the first renderer's ContextResources construction can fail. ContextResources cleans up its own allocations, but the orphaned device retain keeps the shared device's fallback texture alive even after the successful renderer is disposed.
- evidence: read
- severity: low
- fix:
- size: function
- cause: acquired device has no constructor failure cleanup
- confidence: sure

## Cold id renders inherit another frame's glyph bake budget
- where: packages/renderer/src/WeaselRenderer.ts:277 (idFrame)
- scenario: Call RasterSession.renderIds on a fresh session for a group containing many distinct uncached canvas-font glyphs. The session configures bakeBudget: Infinity so raster draws can resolve cold glyphs synchronously. idFrame skips resetBakeBudget, so it can inherit the default budget or a spent budget from another canvas. Deferred glyphs contribute no ids to that read, while a color frame on the same session can draw them immediately.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: id frame omits its renderer's bake budget
- confidence: sure

## Retained shader output stays blank when its source is registered again
- where: packages/renderer/src/WeaselRenderer.ts:210 (render)
- scenario: Draw a retained group containing a shader that uses v_uv, release its source via the documented programSourceRegistry API, and render once while the source is absent. The program epoch changes on the drop and the group caches blank pixels. Re-register the same id and render the same immutable children. The source registry change is absent from the retain stamp and there is no compiled program left for refresh to update, so the blank surface is reused and the shader never gets a draw to compile on.
- evidence: read
- severity: medium
- fix: packages/renderer/src/retain/retainStamp.ts
- size: line
- cause: retain stamp omits the program source registry version
- confidence: sure

## A path command can supply fill vertex colors without a fill
- where: packages/renderer/src/DrawCommand.ts:43 (PathDrawCommand)
- scenario: Construct a path command with per-anchor colors and omit fill, for example while conditionally assembling the fill from editor state. The declared shape accepts it, but the renderer never enters drawPathFill, so the colors are silently discarded. The type should require fill in the variant with vertexColors, as the field's documentation already requires.
- evidence: read
- severity: low
- fix:
- size: design
- cause: independently optional dependent fields
- confidence: sure

## An explicit full-image source rectangle can sample mipmaps
- where: packages/renderer/src/DrawCommand.ts:241 (ImageDrawCommand)
- scenario: Downscale a bitmap with source set to the full bitmap bounds, such as when the same code emits both full-image and atlas-region draws. The public contract says any draw with source avoids mipmaps, but drawImage treats a covering source rectangle as a whole-image draw and builds and samples mipmaps.
- evidence: read
- severity: low
- fix: packages/renderer/src/rendererTypes.ts
- size: line
- cause: documentation omits the full-coverage exception
- confidence: sure

## Id frames shift raw fragment coordinates for shaders on a tiled canvas
- where: packages/renderer/src/WeaselRenderer.ts:291 (idFrame)
- scenario: Set the renderer's target at x=101 on a shared WebGL canvas and draw a tagged shader that paints only the even columns of gl_FragCoord.x. The color pass shades at the actual viewport origin, while the id pass shades in a target-local buffer whose viewport starts at x=0. The id buffer reports the tag in the transparent columns and misses it in the painted columns.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/idRender.ts, packages/renderer/src/draw/customShader.ts
- size: design
- cause: the id framebuffer changes the shader's fragment coordinate space
- confidence: sure

## Files read

packages/renderer/src/DrawCommand.ts
packages/renderer/src/WeaselRenderer.ts
packages/renderer/src/batchBuffers.ts

<!-- done: 7 findings, files read: 3 -->
