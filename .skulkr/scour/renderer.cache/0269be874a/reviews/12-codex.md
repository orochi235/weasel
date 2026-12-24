## A failed mesh upload strands the buffers already created
- where: packages/renderer/src/cache/GLMeshCache.ts:190 (upload)
- scenario: WebGL creates a mesh's position and index buffers, then createVertexArray returns null and the device throws, for example under allocation pressure. The buffers never enter the persistent or transient lists, so even disposing the renderer on a caller-owned context cannot free them. A failed index buffer allocation likewise strands the position buffer and any extra attribute buffer.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: partial allocations have no cleanup
- confidence: sure

## A registered image reload at the same URL can leave old texels on screen
- where: packages/renderer/src/cache/GLTextureCache.ts:121 (rewrites)
- scenario: Register a loaded HTMLImageElement from an endpoint serving a changing image with caching disabled, draw it, and reload that element from the same URL between renders. If the replacement has the same dimensions, subsequent draws through the same handle keep the old pixels even after the new load completes.
- evidence: read
- severity: low
- fix: —
- size: design
- cause: URL and dimensions stand in for image load identity
- confidence: sure

## Marker placements reuse the wrong curve flattening after an alignment change
- where: packages/renderer/src/cache/markerCommandCache.ts:109 (cachedMarkerHeads)
- scenario: Draw a curved polygon path with a centered stroke and a built-in end marker, then switch the same path and width to an inner stroke at a zoom where width limits flattening. The aligned stroke uses a doubled ribbon width, and markerPolylines changes its flattening accordingly, but the cache reuses the centered stroke's polylines and placements. The end head can retain the old flattened tangent, and a fractional trim can retain the old position as well.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: key omits the effective flattening width
- confidence: sure

## The fixed gradient ramp can erase a visible band between hard stops
- where: packages/renderer/src/cache/GradientRampAtlas.ts:51 (buildGradientRamp)
- scenario: Give a wide linear gradient black stops on either side of a white band, with duplicate offsets to hard-cut into white at 0.499 and back to black at 0.501. On a 2,000 px span the white band should cover four pixels, and the shared stop sampler returns white there. The neighboring ramp samples are at 127/255 and 128/255, both outside the band, so the GPU draws solid black.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: uniform point sampling loses stops between texel centers
- confidence: sure

## Files read

packages/renderer/src/cache/GLImageCache.ts
packages/renderer/src/cache/GLMeshCache.ts
packages/renderer/src/cache/GLTextureCache.ts
packages/renderer/src/cache/GradientRampAtlas.ts
packages/renderer/src/cache/cache.ts
packages/renderer/src/cache/markerCommandCache.ts
packages/renderer/src/cache/outlineGeneration.ts
packages/renderer/src/cache/outlineMeshCache.ts
packages/renderer/src/cache/outlineStrokeMeshCache.ts
packages/renderer/src/cache/strokeMeshCache.ts
packages/renderer/src/cache/uploadPremultiplied.ts
packages/renderer/src/cache/whiteTexture.ts

<!-- done: 4 findings, files read: 12 -->
