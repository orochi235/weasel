## A distant subpath can make an overlapping translucent stroke blend twice
- where: packages/renderer/src/draw/coversTwice.ts:14 (coversTwice)
- scenario: Draw a single path with two identical half-unit-wide horizontal runs near the origin and a third short run at x=1,000,000, using a translucent solid stroke. The distant vertices raise the tolerance to about 0.95 everywhere. The coincident local triangles have only 0.5 units of shared vertical extent, so the overlap test rejects them without checking their edges. The small stroke can then batch and blend the coincident runs twice, even when zoomed in enough for the half-unit stroke to span several pixels. It should paint their shared pixels once.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: mesh-wide coordinate tolerance applied to local triangle pairs
- confidence: sure

## A trimmed vertex-colored stroke can paint a later segment over an earlier one
- where: packages/renderer/src/draw/clippedTrim.ts:171 (markAndCoverColored)
- scenario: Give a large self-crossing stroke distinct vertex colors on its two crossing segments, then trim its start so the first segment reaches the crossing in the rebuilt start geometry, short of the shader body's start bound. The later crossing segment is still in the shader body. The cover draws that entire body before the rebuilt start, so the later segment claims the shared stencil samples and the earlier segment cannot color them. The documented order is for the earlier segment to paint at the overlap.
- evidence: read
- severity: medium
- fix: packages/stroke/src/trim/clipWindow.ts
- size: design
- cause: rebuilt start geometry submitted after all body ranges
- confidence: sure

## Sharp emoji bakes can pick up neighboring glyphs under a nonuniform scale
- where: packages/renderer/src/draw/colorGlyphs.ts:33 (drawColorGlyphs)
- scenario: Draw 32px emoji with a group scale of 6 horizontally and 0.25 vertically. The horizontal size selects a 4× bake, so each vertical device pixel now spans 24 sharp-atlas texels. Those pages are mipmapped as a whole and shelf-pack glyphs with only 8 transparent texels on each side. Mip levels 4 and 5 can mix ink from neighboring cells into the current glyph's edge. A color glyph should sample only its own bake even when the two axes need different filtering.
- evidence: read
- severity: medium
- fix: packages/font/src/dynamic/dynamicPages.ts, packages/renderer/src/cache/GLTextureCache.ts, packages/renderer/src/shaders/batchFill.ts, packages/renderer/src/gpu/webgpu/wgsl/batchFill.ts
- size: design
- cause: whole-page mipmaps with fixed glyph padding and sharpness chosen from the largest stretch
- confidence: likely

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

<!-- done: 3 findings, files read: 9 -->
