## Ramp conversion includes colors from rows below the mesh's top
- where: packages/renderer/src/meshPaint/meshPaint.ts:191 (meshStops)
- scenario: Switch a two-row rectangular mesh to a linear gradient. Give the upper patch red at both top corners and green at both bottom corners, and join a lower patch to that green edge. The lower patch contributes green at both ends of the converted ramp, even though the mesh's top is red throughout. The conversion should read the mesh's top, as documented.
- evidence: read
- severity: medium
- fix: packages/renderer/src/meshPaint/meshPaint.ts
- size: design
- cause: each patch's first edge treated as an exterior top edge
- confidence: sure

## Narrow stop bands can disappear completely from a rendered mesh
- where: packages/renderer/src/meshPaint/patchRaster.ts:141 (PatchRaster.fillTriangle)
- scenario: Convert a horizontal ramp with a hard-sided red stripe from offsets 0.490 to 0.496 to a mesh. At 192 by 192 device pixels its 256-texel bake covers the sample at 125/255. Zoom the shape out to 32 by 32 pixels and the bake centers jump directly from 15/31 to 16/31, so none of the red triangles writes a texel. The stripe should still contribute fractional coverage.
- evidence: read
- severity: low
- fix: packages/renderer/src/meshPaint/patchRaster.ts, packages/renderer/src/meshPaint/bake.ts
- size: design
- cause: coverage depends on hitting a texel center
- confidence: sure

## Touching translucent patches can darken a narrow corner as if they overlap
- where: packages/renderer/src/meshPaint/patchRaster.ts:178 (sidesCovered)
- scenario: Two 50%-opaque patches meet at a texel center. One corner spans angles 3 to 15 degrees in texel space and the adjacent corner spans 15 to 65 degrees. The narrow corner contains none of the four sampling directions and falls back to the direction near 40 degrees, which the adjacent patch genuinely covers. The split texel composites both colors onto that side and shows about 75% alpha at the join instead of about 50%. This occurs with straight patch edges and does not require a fold.
- evidence: read
- severity: low
- fix: packages/renderer/src/meshPaint/patchRaster.ts
- size: design
- cause: narrow-corner fallback claims a direction outside the corner
- confidence: sure

## Raising mesh alpha with a color matrix can turn gray into white
- where: packages/renderer/src/meshPaint/meshShader.ts:59 (MESH_FRAG_SRC main)
- scenario: Draw a uniform gray mesh with corner colors `#80808001` and a group color matrix that leaves RGB alone and replaces alpha with 1. Each premultiplied RGB channel rounds to byte 1 in the bake, as does alpha. The shader divides those equal bytes and sends white into the matrix, so the result is opaque white. Raising alpha should reveal the original gray. The WGSL shader reads the same quantized premultiplied data.
- evidence: read
- severity: low
- fix: packages/renderer/src/meshPaint/patchRaster.ts, packages/renderer/src/meshPaint/bake.ts, packages/renderer/src/meshPaint/meshPaint.ts, packages/renderer/src/meshPaint/meshShader.ts, packages/renderer/src/gpu/webgpu/wgsl/meshPaint.ts
- size: design
- cause: straight color recovered after 8-bit premultiplication has discarded channel information
- confidence: sure

## Files read

packages/renderer/src/meshPaint/bakeCache.ts
packages/renderer/src/meshPaint/handles.ts
packages/renderer/src/meshPaint/index.ts
packages/renderer/src/meshPaint/meshPaint.ts
packages/renderer/src/meshPaint/meshShader.ts
packages/renderer/src/meshPaint/patchRaster.ts
packages/renderer/src/meshPaint/surface.ts

<!-- done: 4 findings, files read: 7 -->
