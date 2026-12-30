## A one-texel mesh bake samples the minimum corner instead of the center
- where: packages/renderer/src/meshPaint/bake.ts:113 (bakeMesh)
- scenario: Bake a rectangular patch with black left corners and white right corners in RGB at size 1. Its sole texel is black because the raster's sample at (0.5, 0.5) maps to the minimum corner of the paint box. The texel should be middle gray, as the one-texel center-sampling test specifies. That test uses a uniform patch, which gives the same color at both positions.
- evidence: read
- severity: low
- size: line
- cause: the singleton texture uses the multi-texel corner alignment
- confidence: sure

## OKLab mesh colors are clipped before all four corners are blended
- where: packages/renderer/src/meshPaint/bake.ts:87 (gridOf)
- scenario: Bake an opaque square in OKLab with green and blue on one edge and red at both opposite corners. The green–blue midpoint leaves sRGB, so the first blend clips its chroma. The center then mixes that clipped edge color with red. The four-corner OKLab midpoint lies inside sRGB and should retain the contribution lost by clipping the intermediate edge color.
- evidence: read
- severity: low
- size: function
- cause: intermediate OKLab values round-trip through gamut-clipped sRGB
- confidence: likely

## A visible narrow patch can disappear entirely from a capped mesh bake
- where: packages/renderer/src/meshPaint/bake.ts:126 (bakeMesh)
- scenario: Render a 4096-device-pixel-wide blue rectangular mesh with an opaque red patch over it spanning x = 1001 to 1002 for the full height. The renderer caps the bake at 2048 texels. The nearest horizontal texel samples are at about x = 1000.49 and 1002.49, so the red patch claims no sample and the bake contains only blue. The device pixel centered at x = 1001.5 is inside the red patch and should see it.
- evidence: read
- severity: low
- fix: packages/renderer/src/meshPaint/patchRaster.ts
- size: design
- cause: center-only sampling discards patches between neighboring samples
- confidence: sure

## Files read

packages/renderer/src/index.ts
packages/renderer/src/internal.ts
packages/renderer/src/markerCommands.ts
packages/renderer/src/markerStrokes.bench.ts
packages/renderer/src/math/patternSpace.ts
packages/renderer/src/mesh.ts
packages/renderer/src/meshPaint/bake.ts

<!-- done: 3 findings, files read: 7 -->
