## A reloading image pattern repeats its old picture once per paint unit
- where: packages/renderer/src/draw/patternBatch.ts:67 (tileExtent)
- scenario: Register a loaded 32×32 HTMLImageElement, paint a repeating pattern without a declared tile size, then change the element's src while retaining the texture handle. When the element reports zero natural dimensions during the change, the texture cache preserves the previous pixels, but the pattern repeats them over a 1×1 tile. The previous picture should retain its 32×32 tile extent until the replacement pixels are available.
- evidence: read
- severity: medium
- fix: packages/renderer/src/cache/GLTextureCache.ts, packages/renderer/src/draw/paintBind.ts
- size: design
- cause: tile dimensions come from the live element while sampling uses the cached upload
- confidence: likely

## A custom paint's vertex transform disagrees with the even-odd fill mask
- where: packages/renderer/src/draw/pathPaint.ts:117 (drawPathFillStencil)
- scenario: Register a paint with the documented custom vertex stage and translate its output 20 pixels right. A plain polygon fills at the translated position. Use the same paint on a complex even-odd path requiring the stencil and the fill is cut to the overlap of the original and translated silhouettes. The parity mask should follow the geometry actually drawn by the paint.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the mask pass uses the stock vertex shader while the color pass uses the paint's vertex shader
- confidence: sure

## Retaining a full-buffer effect can suppress its entire output
- where: packages/renderer/src/draw/retained.ts:107 (drawRetainedGroup)
- scenario: Register an effect with no reach that writes an opaque color over its input buffer. Render a group running it with an empty children array, as when the last child of a filtered layer is removed. The ordinary effect path allocates the full drawing buffer and runs the shader. With retain enabled, the retained bounds treat the empty child bounds as empty even for unbounded reach, reserve no drawable target, and return success without painting. The effect should still run over its documented buffer.
- evidence: read
- severity: medium
- fix: packages/renderer/src/paintedBounds.ts, packages/renderer/src/retain/tileCull.ts
- size: function
- cause: retained bounds assume output requires nonempty child geometry
- confidence: sure

## Retained image draws pin a previously enlarged SVG raster at thumbnail size
- where: packages/renderer/src/draw/retained.ts:102 (drawRetainedGroup)
- scenario: Zoom a vector-backed image node in and out far enough to raise its raster floor, then keep drawing the small thumbnail through a stable retained group. A fresh image quad records its finite device size. Every retained hit records the same bitmap without a size, which becomes Infinity in GLImageCache. The vector raster floor therefore continues to see a size large enough to hold the floor and cannot expire while that thumbnail is drawn. A retained hit should preserve the finite size of the draw it replaces.
- evidence: read
- severity: medium
- fix: packages/renderer/src/retain/RetainedSources.ts, packages/renderer/src/draw/uploadTexture.ts
- size: design
- cause: retained sources preserve bitmap identity but discard device draw size
- confidence: sure

## A custom paint's vertex stage can leave strips of glyph paint transparent
- where: packages/renderer/src/draw/scratchPass.ts:112 (renderPaintTile)
- scenario: Register a paint with a custom vertex stage that offsets screen geometry a few pixels right and computes its color from the resulting screen position. A path gets the paint over its shifted geometry. On text the paint vertex stage shifts the scratch quad off the left side of the glyph sampling region, so glyphs in that strip sample the scratch clear color and vanish. The text paint contract needs either a rasterization path that covers the requested sample region or a declared restriction on vertex stages supported by text.
- evidence: read
- severity: medium
- fix: packages/renderer/src/paintKinds.ts
- size: design
- cause: scratch coverage assumes the paint vertex stage preserves the unit quad's placement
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
