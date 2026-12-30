## A distant subpath can make visible stroke overlaps blend twice
- where: packages/renderer/src/draw/coversTwice.ts:14 (coversTwice)
- scenario: Draw `pathFromD('M 0 10 H 100 M 0 13.99 H 100 M 30000 30 H 30100')` with a 4-unit black stroke at 50% opacity, zoomed 200× into the first two runs. Their 0.01-unit overlap covers about two device pixels at DPR 1. The origin near x=15050 still leaves a coordinate magnitude over 15000, so the mesh-wide reach exceeds 0.014 and the across-axis box test rejects every overlapping pair. The small ribbon takes the ordinary batch draw, where the band reaches 75% alpha instead of the stroke's 50%.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: mesh-wide tolerance drops locally resolvable overlap
- confidence: sure

## Minified emoji can sample neighboring glyphs on the color page
- where: packages/renderer/src/draw/colorGlyphs.ts:33 (drawColorGlyphs)
- scenario: Draw emoji from a populated color page in a zoomed-out view, or stretch a glyph horizontally and squeeze it vertically so `sharper` selects a large bake along the wide axis. The quad samples a subrect through the batch image shader, but the color page's mip chain was built across the whole page. Once the minified axis selects a footprint wider than the glyph padding, samples near the quad's edge can include ink from the adjacent glyph. The displayed emoji should depend only on its own raster, as sprite subrects already do.
- evidence: read
- severity: low
- fix: packages/renderer/src/cache/GLTextureCache.ts, packages/font/src/dynamic/dynamicPages.ts
- size: design
- cause: page-wide mipmaps are sampled through glyph subrects
- confidence: likely

## Sharpening an emoji changes the visible box under an alpha-bias color matrix
- where: packages/renderer/src/draw/colorGlyphs.ts:87 (sharper)
- scenario: Render a large emoji from its base bake under a group color matrix adding 0.25 to alpha, then redraw when its 4× bake lands. The image shader maps the transparent padding to alpha 0.25. The base and sharp bakes both carry an eight-texel border, but the sharp quad maps its border to two base texels. The previously visible box shrinks and shifts when the async bake arrives, although the group, text, and transform are unchanged. The sharp bake should replace the sampling resolution while preserving the painted box.
- evidence: read
- severity: low
- fix:
- size: function
- cause: switching bakes switches the destination extent of alpha-biased padding
- confidence: sure

## Closed vertex-colored strokes are judged against the batch cap with both ribbon variants counted
- where: packages/renderer/src/draw/clippedTrim.ts:63 (drawClippedTrim)
- scenario: Build a closed 350×350 square with 35 ten-unit line segments per side and give its width-4 stroke contrasting per-anchor colors around one corner. Its ordinary mesh has 560 quad vertices and a handful of join vertices, so it fits an open run's 1024-vertex cap. The cached clip mesh has at least 1120 quad vertices because it includes both the closed and opened versions. The guard skips the per-vertex tessellation rule and uses stencil coverage from the full segment quads, giving the earlier segment the overlap at the corner instead of using the tessellated split. The documented rule for per-vertex strokes applies wherever the tessellated stroke fits a run.
- evidence: read
- severity: low
- fix:
- size: function
- cause: batch eligibility measured on duplicated clip geometry
- confidence: sure

## Files read
packages/renderer/src/draw/alignedRibbon.ts
packages/renderer/src/draw/batch.ts
packages/renderer/src/draw/batchMatrices.ts
packages/renderer/src/draw/batchRun.ts
packages/renderer/src/draw/clip.ts
packages/renderer/src/draw/clippedTrim.ts
packages/renderer/src/draw/closedBitmap.ts
packages/renderer/src/draw/colorGlyphs.ts
packages/renderer/src/draw/coversTwice.ts

<!-- done: 4 findings, files read: 9 -->
