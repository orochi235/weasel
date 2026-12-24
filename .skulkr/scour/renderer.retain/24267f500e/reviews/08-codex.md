## A retained group can stay blank after its paint program is registered
- where: packages/renderer/src/retain/retainStamp.ts:10 (retainStampFor)
- scenario: Render a retained path using a registered paint kind whose shader source has yet to be registered, then register the source through the module-level registerProgram and render the same commands again. The first draw skips the paint. The next retained lookup reuses those pixels, although drawing the path directly would now compile the program and paint it.
- evidence: read
- severity: medium
- fix: none
- size: line
- cause: program source registry version missing from the stamp
- confidence: sure

## A pan keeps redrawing a margin that exceeds the texture size limit
- where: packages/renderer/src/retain/RetainedSurfaces.ts:207 (lookup)
- scenario: Pan content that fills a 4096-pixel-wide drawing buffer on a device whose maximum texture side is 4096, with enough budget for the requested margin. Each whole-pixel step exposes a strip and requests a 5120-pixel-wide surface. Reserve falls back to the buffer width every time, so lookup repeatedly redraws during the pan instead of drawing through after the first failed margin request.
- evidence: read
- severity: low
- fix: none
- size: line
- cause: refusal check considers budget but omits texture dimensions
- confidence: sure

## A retained effect ignores changes to the inherited tail of a uniform array
- where: packages/renderer/src/retain/retainedKey.ts:107 (sameEffects)
- scenario: On WebGL, two groups run the same effect with a declared two-element float uniform array, and the shader reads the second element. The first group writes both elements. The retained second group writes only the first element, using the documented prefix upload. Change the second element supplied by the first group on the next frame. Redrawing the second group directly would read the new value, but the retained comparison sees the same prefix and reuses pixels produced with the old value.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/retained.ts, packages/renderer/src/draw/customShader.ts
- size: design
- cause: key omits previously uploaded uniform slots read by the effect
- confidence: sure

## Retained runtime image patterns survive release of their bitmap name
- where: packages/renderer/src/retain/retainStamp.ts:10 (retainStampFor)
- scenario: Make an image pattern from a runtime bitmap named by bitmapSrc, draw it in a retained group, then call releaseImage on the name while keeping the group's commands. The weak pattern entry bypasses the texture registry, and the pattern upload does not add the bitmap to the retained surface's tracked images. The next frame composites the old pattern even though a fresh draw finds no source for the retired name.
- evidence: read
- severity: medium
- fix: packages/renderer/src/patterns/resolveImage.ts, packages/renderer/src/images/bitmapNames.ts
- size: design
- cause: runtime bitmap name retirement has no retained dependency
- confidence: sure

## Tile size validation ignores the scratch renderbuffer limit
- where: packages/renderer/src/retain/TileTextures.ts:78 (requireSide)
- scenario: Request an ordinary 4096-texel export tile on a WebGL device that supports 4096-side textures but only 2048-side renderbuffers. Both tile entry points accept the size because it fits the texture limit. The scratch's mandatory stencil renderbuffer cannot be allocated at that size, leaving the bake drawing into an incomplete framebuffer instead of rejecting the bake before issuing GL work.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/types.ts, packages/renderer/src/gpu/webgl/WebGLDevice.ts
- size: function
- cause: scratch allocation checked against texture capability alone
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
<!-- done: 5 findings, files read: 8 -->
