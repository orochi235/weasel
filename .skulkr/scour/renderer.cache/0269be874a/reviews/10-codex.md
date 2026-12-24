## Changing stroke alignment can leave markers on the old curve flattening
- where: packages/renderer/src/cache/markerCommandCache.ts:108 (cachedMarkerHeads)
- scenario: Draw a curved closed path with an auto-oriented mid marker and a centered stroke, then change the same path and width to inner alignment. On a curve where doubling the flattening width adds samples next to an authored anchor, a fresh build takes the marker's angle from the new adjacent chords. The cache keeps the old angle from the centered stroke.
- evidence: read
- severity: medium
- size: line
- cause: alignment-dependent flattening missing from key
- confidence: sure

## A custom marker can keep geometry for an earlier zoom within the same width bucket
- where: packages/renderer/src/cache/markerCommandCache.ts:108 (cachedMarkerHeads)
- scenario: Register a marker with a path callback that uses the stroke's first dash length and omits the optional reads declaration. Zoom a path with that marker and a pixel-width dashed stroke slightly enough that its snapped width stays constant. resolveStrokeLengths updates the dash lengths using exact zoom, but looking up the marker under the original stroke object returns geometry made with the earlier resolved dash length.
- evidence: read
- severity: low
- size: function
- cause: original stroke identity omits changes introduced by length resolution
- confidence: sure

## Failed mesh uploads leave buffers outside the cache's cleanup lists
- where: packages/renderer/src/cache/GLMeshCache.ts:190 (upload)
- scenario: On an external WebGL context, a mesh's buffers allocate successfully but createVertexArray returns null under resource pressure. The renderer receives an exception before the buffers reach any cache tracking list, so neither frame cleanup nor disposal on that context deletes them. An index allocation failure can likewise strand the vertex buffers.
- evidence: read
- severity: low
- size: function
- cause: partial allocation without rollback
- confidence: sure

## A narrow hard-stop band can vanish entirely from the gradient ramp
- where: packages/renderer/src/cache/GradientRampAtlas.ts:51 (buildGradientRamp)
- scenario: On a 1,000-pixel-wide rectangle, use blue until offset 0.499, red until 0.501, and blue thereafter, using paired stops at each transition. The paint sampler reports an opaque red two-pixel band, but the adjacent baked positions 127/255 and 128/255 are both outside it. All texels are blue, so the band disappears at every zoom.
- evidence: read
- severity: low
- size: design
- cause: fixed sampling grid drops stop intervals between samples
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
