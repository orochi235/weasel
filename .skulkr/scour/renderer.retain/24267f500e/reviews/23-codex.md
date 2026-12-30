## Retained effects miss changes to a reused texture-handle object
- where: packages/renderer/src/retain/retainedKey.ts:52 (keepUniforms)
- scenario: A retained group has an effect whose sampler uniform is a caller-owned object initialized as `{ id: textureA.id }`. After the first render, the caller assigns `textureB.id` to that object's writable `id` to switch between two already registered textures. The object typechecks as a `ShaderUniform` and the uploader reads its current id on a fresh draw. The retained snapshot shares the object, so both keys now read B and the surface keeps showing A. The texture registry's version never changes because both textures were already registered.
- evidence: read
- severity: medium
- size: line
- cause: retained key aliases sampler handles
- confidence: sure

## Starting an incremental tile bake can skip restoring the canvas when allocation fails
- where: packages/renderer/src/retain/bakeTile.ts:118 (BakedTiles.begin)
- scenario: Two renderers share a WebGL context with different viewport and scissor rectangles. After the second renderer draws, the first starts an incremental bake that fails to allocate its scratch framebuffer. `ownScratch` throws before the canvas-restoration guard runs. The caller catches the allocation failure and draws to the first renderer's canvas rectangle, but the viewport and scissor still belong to the second renderer. A one-shot bake restores the first renderer's canvas binding and rectangle on the same allocation failure.
- evidence: read
- severity: low
- size: function
- cause: scratch allocation outside the canvas-restoration guard
- confidence: sure

## Files read

packages/renderer/src/retain/RetainedSources.ts
packages/renderer/src/retain/RetainedSurfaces.ts
packages/renderer/src/retain/TileTextures.ts
packages/renderer/src/retain/bakeTile.ts
packages/renderer/src/retain/contentBounds.ts
packages/renderer/src/retain/movesWithView.ts
packages/renderer/src/retain/retainScratches.ts
packages/renderer/src/retain/retainStamp.ts
packages/renderer/src/retain/retainedKey.ts
packages/renderer/src/retain/tileCull.ts

<!-- done: 2 findings, files read: 10 -->
