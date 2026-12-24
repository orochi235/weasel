## Panning retries a retained margin that exceeds the device texture limit on every frame
- where: packages/renderer/src/retain/RetainedSurfaces.ts:207 (lookup)
- scenario: Render a full-width pannable group on a canvas at the device's maximum texture width, with enough retain budget for the nominal grown surface. Pan by one device pixel per frame. The first exposed strip triggers a redraw, and reserve cuts the oversized margin back to the canvas. Every subsequent exposed strip triggers another full redraw because lookup only checks budget when deciding if the margin was refused. It should recognize the device limit and take the existing moving-group fallback until the pan holds.
- evidence: read
- severity: medium
- size: line
- cause: margin refusal ignores the texture size limit
- confidence: sure

## Retained shader and pattern pixels stay stale when a registered image changes source
- where: packages/renderer/src/retain/retainStamp.ts:10 (retainStampFor)
- scenario: Register a loaded HTMLImageElement and draw a retained group that samples its texture handle. Set the same element's src to another image and render after it loads, keeping the group and handle unchanged. GLTextureCache checks currentSrc and dimensions when the texture is drawn normally, but the retained hit skips that check and keeps showing the old image indefinitely because changing src does not change the registry version.
- evidence: read
- severity: medium
- fix: packages/renderer/src/cache/GLTextureCache.ts, packages/renderer/src/draw/retained.ts, packages/renderer/src/retain/RetainedSurfaces.ts
- size: design
- cause: registry version does not track changes inside a registered image element
- confidence: sure

## Retained effects can reuse pixels after an inherited uniform array slot changes
- where: packages/renderer/src/retain/retainedKey.ts:106 (sameEffects)
- scenario: Use one GLSL effect program with a two-element uniform array in two groups. The preceding group uploads both slots and the retained group uploads only the first, using the documented behavior that short arrays leave the other slots as they were. Change the preceding group's second slot next frame. Drawing the retained group normally would read the new second slot, but the cache compares only its own uniform entries and reuses pixels drawn with the previous slot.
- evidence: read
- severity: low
- fix: packages/renderer/src/draw/retained.ts, packages/renderer/src/draw/effects.ts
- size: design
- cause: retained keys assume effect uniforms are independent of earlier draws
- confidence: sure

## A retained group can stay blank after its missing shader program is registered
- where: packages/renderer/src/retain/retainStamp.ts:10 (retainStampFor)
- scenario: Draw a retained group containing a shader whose program source has not loaded yet, then register the source with the module-level registerProgram and render the same group. The first render can retain transparent pixels. The source registry changes, but the renderer's program epoch only tracks changes to already compiled programs. The retained hit skips ensure, so a newly available program can stay invisible until some unrelated invalidation. A normal draw retries ensure and compiles the new source.
- evidence: read
- severity: medium
- size: line
- cause: retained stamp omits the program source registry version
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
