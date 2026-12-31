## A fully transparent adjacent patch can erase an opaque seam texel
- where: packages/renderer/src/meshPaint/patchRaster.ts:51 (SplitTexels.paint)
- scenario: Bake a horizontal ramp with opaque red up to a hard stop at x=0.5 and transparent black on the right, requesting size 257 so the hard stop passes through the center column of texels. The red patch paints the left sides of those texels. The transparent patch leaves the side colors unchanged but switches the displayed side to a transparent right side. Reversing the patch order shows the opaque red side instead, although source-over with a fully transparent patch should leave the bake's existing color texels unchanged.
- evidence: read
- severity: medium
- size: function
- cause: transparent source changes the displayed side
- confidence: sure

## A patch omitted by the renderer still changes the converted gradient
- where: packages/renderer/src/meshPaint/meshPaint.ts:181 (meshStops)
- scenario: Place a normal red-to-blue patch at x=0..1 and a patch at x=2..3 with three valid colors and a fourth color of `bogus-corner`, as in the mesh bounds tests. Rendering excludes the second patch. Switching the mesh to a stop gradient through `withPaintKind` still uses the skipped patch's top colors and extent, moving the visible patch's blue stop from 1 to 1/3. A collapsed zero-area patch is likewise counted by the conversion after rendering drops it.
- evidence: read
- severity: medium
- fix: packages/renderer/src/meshPaint/bake.ts
- size: function
- cause: conversion checks structure instead of drawability
- confidence: sure

## Converting an out-of-range ramp can throw on an unrelated CSS color
- where: packages/renderer/src/meshPaint/meshPaint.ts:158 (meshFromStops)
- scenario: Convert a typed ramp whose stops are red at -0.5, blue at 0.5, and `var(--accent)` at 1. The edge sample at 0 only needs red and blue, but `sampleColorRamp` eagerly parses every stop and throws on the CSS variable. Moving the red stop to 0 lets the conversion complete with the same final color token. The kind switch should preserve the stop data and sample the edge from the pair that brackets it.
- evidence: read
- severity: medium
- size: function
- cause: edge sampling parses unrelated stops
- confidence: sure

## Switching a CSS-variable solid to mesh throws before applying the change
- where: packages/renderer/src/meshPaint/meshPaint.ts:78 (shifted)
- scenario: Supply `PaintInput` with a solid whose color is `var(--accent)` and offer the registered mesh kind. The solid's CSS swatch can resolve the variable. Choosing Mesh passes the original color token to the kind's seed, where `parseColor` throws and the change never reaches `onChange`. The switch needs a resolved color or a supported fallback.
- evidence: read
- severity: low
- size: function
- cause: seed assumes a CSS token is CPU-parseable
- confidence: sure

## Center-only rasterization can drop an entire stripe visible at output resolution
- where: packages/renderer/src/meshPaint/patchRaster.ts:141 (PatchRaster.fillTriangle)
- scenario: Export a mesh covering 12,288 device pixels across with a 4-pixel-wide green band centered between two red bands. This is a stop ramp with hard breaks at `0.5 ± 2/12288`. Even the largest 2048-texel bake has its two nearest texel centers about 3 device pixels from the stripe's center. No center lands inside any of the green band's triangles, so the shader receives an entirely red texture and the stripe disappears.
- evidence: read
- severity: medium
- fix: packages/renderer/src/meshPaint/bake.ts
- size: design
- cause: a patch between texel centers contributes no coverage
- confidence: sure

## Files read

packages/renderer/src/meshPaint/bakeCache.ts
packages/renderer/src/meshPaint/handles.ts
packages/renderer/src/meshPaint/index.ts
packages/renderer/src/meshPaint/meshPaint.ts
packages/renderer/src/meshPaint/meshShader.ts
packages/renderer/src/meshPaint/patchRaster.ts
packages/renderer/src/meshPaint/surface.ts

<!-- done: 5 findings, files read: 7 -->
