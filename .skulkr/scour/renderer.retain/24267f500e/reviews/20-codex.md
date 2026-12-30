## Retention clips pixels displaced by a registered paint's vertex shader
- where: packages/renderer/src/retain/contentBounds.ts:29 (contentBox)
- scenario: Register a path paint with a vertex stage that offsets the projected geometry 20 CSS pixels to the right, as permitted by the custom stages in PaintDrawKind.programs. With a 10-pixel-wide filled rectangle well inside the canvas, the direct draw paints the shifted rectangle. Adding retain allocates a surface around the original rectangle with one pixel of slack, so the entire shifted rectangle vanishes. If other children make the retained surface span multiple tiles, boxTree can also omit the command from the tile the shader moves it into.
- evidence: read
- severity: medium
- fix: packages/renderer/src/paintedBounds.ts, packages/renderer/src/retain/tileCull.ts
- size: design
- cause: painted bounds assume custom paint vertex stages preserve the input geometry
- confidence: sure

## A retained effect can keep sampling the previous texture after its uniform changes
- where: packages/renderer/src/retain/retainedKey.ts:52 (keepUniforms)
- scenario: Register two textures up front. For a retained group's own effect, supply a reusable sampler value `const input = { id: first.id }` as the documented TextureHandle form of ShaderUniform. After the group draws, set `input.id = second.id` and render the same group again. This typechecks and changes which texture setUniform binds on a fresh draw. The saved key shares input with the live effect, so both keys now read the second id and reuse pixels rendered with the first.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: texture uniform snapshots alias the caller's handle
- confidence: sure

## The scratch renderbuffer limit rejects retained textures that fit
- where: packages/renderer/src/retain/RetainedSurfaces.ts:118 (RetainedSurfaces constructor)
- scenario: On a WebGL device with an 8192-pixel texture and viewport limit and a 4096-pixel renderbuffer limit, retain a 5000×300 strip within budget. The backing texture fits and the 1024-pixel scratch tiles fit. fits still rejects the strip, so every frame draws through despite reserve's documented texture-side limit.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: one limit is applied to two different attachments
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

<!-- done: 3 findings, files read: 10 -->
