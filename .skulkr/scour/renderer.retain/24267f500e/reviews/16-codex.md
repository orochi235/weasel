## Automatic mipmap creation leaves previously retained images using stale filtering
- where: packages/renderer/src/retain/retainStamp.ts:18 (retainStampFor)
- scenario: With the default automatic image minification, retain an image at 60% size. Later draw the same bitmap elsewhere at 40% size, which builds mipmaps for that bitmap in the shared image cache. A fresh draw at 60% now samples those mipmaps, while the retained group keeps its original bilinearly filtered pixels even on subsequent frames. Fine image detail can differ between the retained and freshly drawn copies.
- evidence: read
- severity: medium
- fix: packages/renderer/src/cache/GLImageCache.ts, packages/renderer/src/draw/image.ts
- size: design
- cause: image sampling changes when shared mipmaps become available without invalidating retained consumers
- confidence: sure

## A successful pan can be mistaken for a failed margin allocation
- where: packages/renderer/src/retain/RetainedSurfaces.ts:207 (RetainedSurfaces.lookup)
- scenario: On a 1600 × 900 buffer with a budget of exactly one buffer-sized RGBA texture, retain a wide solid-filled group spanning the buffer height whose right edge lies outside the buffer. Pan right by one whole pixel while the old surface still covers the visible content. The successful reuse sets panned even though no margin allocation was tried. Reverse direction and pan left past the original buffer in whole pixels. The first newly exposed column takes the straight-through path because the grown surface exceeds budget. The first uncovered pan should try reserve, which can redraw the view at buffer size when the margin is too large.
- evidence: read
- severity: low
- size: function
- cause: panned conflates successful reuse with a refused margin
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
