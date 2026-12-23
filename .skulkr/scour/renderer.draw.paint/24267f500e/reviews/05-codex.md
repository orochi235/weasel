## Pattern raster sizing uses horizontal device scale for both axes
- where: packages/renderer/src/draw/patternBatch.ts:78 (noteTileDrawnAt)
- scenario: On a backing buffer whose device-to-CSS scale is larger vertically than horizontally, draw an axis-aligned picture pattern → its owner receives the horizontal scale for the tile height and can rasterize too few rows, although the renderer draws the tile at the vertical scale.
- evidence: read
- severity: low
- fix: packages/renderer/src/draw/patternBatch.ts
- size: function
- cause: scalar device scale applied to both components of the inverse basis
- confidence: sure

## Registered image textures can stay stale inside retained groups after an image reload
- where: packages/renderer/src/draw/retained.ts:94 (drawRetainedGroup)
- scenario: Register a loaded HTMLImageElement, use its handle for a pattern in a retained group, then change the element's src and render the same immutable child array after load → the group composites its old pixels while an ordinary group uploads the loaded replacement. GLTextureCache checks currentSrc when drawing, and the reload leaves the texture registry version and retained key unchanged.
- evidence: read
- severity: medium
- fix: packages/renderer/src/retain/retainStamp.ts, packages/renderer/src/textures/registerTexture.ts
- size: design
- cause: retained reuse skips detection of in-place image source changes
- confidence: sure

## Retaining a path with a raw-fragment paint shifts its screen-space pattern
- where: packages/renderer/src/draw/retained.ts:62 (drawRetainedGroup)
- scenario: Register a GLSL paint kind with screenAnchored enabled that alternates two colors at every integer gl_FragCoord.x, then retain a path with an odd device-pixel left bound → the pattern starts at the tile's x origin and the colors swap relative to drawing directly. The guard checks shader commands, and screenAnchored only prevents translation reuse after baking.
- evidence: read
- severity: medium
- fix: packages/renderer/src/paintedBounds.ts, packages/renderer/src/draw/retained.ts
- size: function
- cause: raw fragment coordinate eligibility check omits registered paints
- confidence: sure

## Screen-anchored glyph paints restart at the scratch rectangle
- where: packages/renderer/src/draw/scratchPass.ts:68 (renderPaintToScratch)
- scenario: Use a GLSL registered paint with screenAnchored enabled and a transition at a fixed gl_FragCoord.x on text away from the screen's left edge → atlas glyphs measure x from the scratch region's left edge, making the transition move with the glyph bounds and jump when the text switches to outline rendering.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/text.ts, packages/renderer/src/draw/scratchPass.ts
- size: design
- cause: local scratch viewport changes raw fragment coordinates
- confidence: sure

## A runtime bitmap pattern can still draw or attempt an upload after the bitmap closes
- where: packages/renderer/src/draw/patternBatch.ts:97 (stagePattern)
- scenario: Make a canvas snapshot, give it a bitmapSrc name, and use that name for an image pattern. Close the snapshot while a cached draw command still refers to the pattern → the weak texture entry still returns the closed bitmap. A renderer with the bitmap already uploaded can keep sampling the old pixels, and a fresh renderer attempts to upload the closed source. An image or sprite drawing that same bitmap skips it. Retained bakes also miss the close because the pattern never records the bitmap in retainedBitmaps.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/paintBind.ts, packages/renderer/src/draw/patternBatch.ts
- size: function
- cause: weak pattern sources bypass bitmap lifecycle checks
- confidence: sure

## Files read

packages/renderer/src/draw/image.ts
packages/renderer/src/draw/mesh.ts
packages/renderer/src/draw/modelScale.ts
packages/renderer/src/draw/paintBind.ts
packages/renderer/src/draw/pathPaint.ts
packages/renderer/src/draw/patternBatch.ts
packages/renderer/src/draw/quad.ts
packages/renderer/src/draw/retained.ts
packages/renderer/src/draw/scratchPass.ts
packages/renderer/src/draw/stencil.ts
<!-- done: 5 findings, files read: 10 -->
