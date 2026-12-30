## A distant subpath can make a translucent stroke blend twice at a visible overlap
- where: packages/renderer/src/draw/coversTwice.ts:14 (coversTwice)
- scenario: Stroke one path containing the lines (0,0)–(20,0), (0,3.95)–(20,3.95), and (200000,0)–(200020,0), with width 4 and opacity 0.5. Zoom 100× into the two nearby lines. Their overlap is about five device pixels at DPR 1. Even if the path is rebased, the distant line forces the mesh-wide reach to at least 0.095 units. The sweep rejects the overlapping triangle pairs and the small ribbon draws directly, blending the band to 0.75 alpha instead of 0.5.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: mesh-wide overlap tolerance applied to local triangle pairs
- confidence: sure

## Mipmap sampling gives up the extra detail from the sharper emoji bake
- where: packages/renderer/src/draw/colorGlyphs.ts:52 (drawColorGlyphs)
- scenario: Draw a 48 px color emoji, baked at 48 px, in a group scaled 8× horizontally and 1× vertically at DPR 1. The selection code requests the 384 px bake, but the quad samples it with the ordinary image path. The short axis covers eight source texels per pixel, so the isotropic mip sampler uses a level near the base bake's resolution along both axes. The glyph stays soft across the stretched axis even after the sharper bake lands.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/batch.ts, packages/renderer/src/draw/batchRun.ts, packages/renderer/src/draw/flushBatch.ts, packages/renderer/src/gpu/types.ts
- size: design
- cause: isotropic mip level chosen for an anisotropically scaled glyph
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
<!-- done: 2 findings, files read: 9 -->
