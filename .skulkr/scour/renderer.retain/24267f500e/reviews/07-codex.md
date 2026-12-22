## A panning surface retries margins that exceed the device texture limit
- where: packages/renderer/src/retain/RetainedSurfaces.ts:207 (lookup)
- scenario: Pan an opaque retained background wider than the viewport by one device pixel per frame on a device whose maximum texture width equals the viewport width. Give retention enough memory for the enlarged window. After the first margin request falls back to the viewport, each subsequent step exposes a fresh column. The refusal check considers only memory, so the renderer redraws and resolves the whole viewport every step, even though reserve will always reject the margin. It should draw through during the pan and retain again when movement stops, as it does for a margin that cannot fit the memory limit.
- evidence: read
- severity: medium
- fix: packages/renderer/src/retain/RetainedSurfaces.ts
- size: line
- cause: lookup and reserve disagree on whether a margin fits
- confidence: sure

## Retained pixels omit a shader that becomes available after the first draw
- where: packages/renderer/src/retain/retainStamp.ts:9 (retainStampFor)
- scenario: A registered shader initially fails compilation. Render a retained group containing its shader command, then replace the failed shader source with valid source and render the same group again. The first frame retains pixels without the shader. CustomPrograms has no compiled entry to refresh and its epoch stays unchanged, so the retained hit suppresses the lazy compile that would let the corrected shader draw. The source registration change should invalidate the surface.
- evidence: read
- severity: medium
- fix: packages/renderer/src/retain/retainStamp.ts
- size: line
- cause: stamp tracks compiled replacements but omits shader source registry versions
- confidence: sure

## A retained effect freezes array uniform slots supplied by an earlier pass
- where: packages/renderer/src/retain/retainedKey.ts:118 (sameUniforms)
- scenario: Two groups run the same WebGL effect with a two-slot float array uniform. The first group supplies both slots. The retained second group supplies only slot 0, using the documented behavior that short uploads leave remaining slots as they were. When the first group changes slot 1 on the next frame, the retained second group still shows the old slot 1 result because its own uniforms compare equal. Drawing it straight through would read the new slot 1.
- evidence: read
- severity: medium
- fix: packages/renderer/src/retain/retainedKey.ts, packages/renderer/src/draw/retained.ts, packages/renderer/src/draw/customShader.ts
- size: design
- cause: retained key assumes uniform uploads fully describe program state
- confidence: sure

## A zero retain budget still retains offscreen groups
- where: packages/renderer/src/retain/RetainedSurfaces.ts:318 (room)
- scenario: Set retainBudget to zero as documented to disable retention and render a retained shape just outside the viewport. Its empty rect passes the byte budget check and reserve commits a surface record. The next identical frame reports a retained composite hit, and a stream of distinct offscreen retained groups keeps a record and key for each during the frame. Zero should bypass retention even when the surface needs no texture.
- evidence: read
- severity: low
- fix: packages/renderer/src/retain/RetainedSurfaces.ts
- size: function
- cause: zero budget treated solely as a byte cap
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

<!-- done: 4 findings, files read: 8 -->
