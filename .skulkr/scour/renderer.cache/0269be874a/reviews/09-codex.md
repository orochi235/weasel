## Switching stroke alignment reuses marker placements from the old flattening

- where: packages/renderer/src/cache/markerCommandCache.ts:109 (cachedMarkerHeads)
- scenario: Draw a closed curved path with an arrow and a partial trim, then switch the same path and width from a centered stroke to an inner stroke. markerPolylines changes the flattening width for the aligned ribbon, but the cache key stays the same. The head keeps its previous position and tangent instead of following the newly flattened trim endpoint.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: alignment omitted from marker flattening key
- confidence: sure

## A failed mesh upload leaves previously allocated buffers behind

- where: packages/renderer/src/cache/GLMeshCache.ts:192 (upload)
- scenario: A WebGL mesh upload allocates its vertex and index buffers, then createVertexArray returns null. The backend throws before upload can return its resource record, leaving those buffers outside every cache cleanup list. Disposing a renderer on a shared live context cannot release them.
- evidence: read
- severity: low
- fix:
- size: function
- cause: partial allocation has no rollback
- confidence: sure

## A marker can keep its old shape across zoom changes within one width bucket

- where: packages/renderer/src/cache/markerCommandCache.ts:106 (cachedMarkerHeads)
- scenario: Register a custom marker without reads whose path callback uses stroke.dash to size a notch. Draw the same stroke object with width { px: 2 } at two nearby uniform zoom levels that snap to the same width. resolveStrokeLengths scales the dash by the exact zoom, so the callback should see a different dash and produce a different notch. The original stroke identity and every value in the marker cache key stay the same, so the callback is skipped.
- evidence: read
- severity: low
- fix:
- size: design
- cause: unresolved stroke identity hides changes in resolved fields
- confidence: sure

## Registered images from an iframe stay on their first uploaded source URL

- where: packages/renderer/src/cache/GLTextureCache.ts:242 (shownPixels)
- scenario: Register a loaded HTMLImageElement obtained from a same-origin iframe, draw it with a renderer in the parent window, then change its src and draw again after load. The element fails the parent's instanceof HTMLImageElement check, so rewrites treats its pixels as fixed by identity and keeps showing the old image.
- evidence: read
- severity: low
- fix:
- size: line
- cause: image recognition depends on the renderer's JavaScript realm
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
