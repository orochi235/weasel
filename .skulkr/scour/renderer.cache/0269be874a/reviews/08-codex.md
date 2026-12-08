## Disposing a reusable mesh cache leaves finalizer records for live meshes
- where: packages/renderer/src/cache/GLMeshCache.ts:155 (dispose)
- scenario: Keep a mesh in the scene, upload it, dispose the cache, then refill the same cache as its contract permits. Every cycle registers a new held value for the same live mesh, and dispose deletes the GPU objects without unregistering their records. The finalizer retains all deleted geometry and buffer wrappers until the mesh dies, so repeated cycles grow retained state with a fixed scene.
- evidence: read
- severity: low
- fix:
- size: function
- cause: finalizer registrations survive disposal
- confidence: sure

## Repeating a mesh within one frame promotes it to a persistent upload
- where: packages/renderer/src/cache/GLMeshCache.ts:107 (uploadRecurring)
- scenario: Draw two instances of a newly built path with a ribbon too large to batch, then replace the path on the next frame. Both draws call uploadRecurring with the same ribbon mesh. The second call allocates a persistent upload on its first frame, so the obsolete mesh's GPU buffers wait on GC and a subsequent queue drain. The recurrence check is meant to persist meshes that return across frames and free meshes drawn only this frame at frame end.
- evidence: read
- severity: low
- fix:
- size: design
- cause: sightings tracked without frame identity
- confidence: sure

## Dropped image caches leave weak-reference entries in the global registry
- where: packages/renderer/src/cache/GLImageCache.ts:101 (GLImageCache constructor)
- scenario: Create and drop renderers for successive one-shot renders without explicit disposal, with no calls to the image sizing, eviction or release helpers. Once the renderers are collected, the module-level live set still retains one WeakRef wrapper and set entry per renderer. Only enumeration by one of those helpers prunes dead refs, so the registry can grow indefinitely even if the renderers themselves are collected.
- evidence: read
- severity: low
- fix:
- size: design
- cause: weak-reference entries only pruned by queries
- confidence: sure

## Glyph page patches can overwrite an image that won an ID collision
- where: packages/renderer/src/cache/GLTextureCache.ts:184 (subImageRGBA)
- scenario: Upload a 1024-by-1024 image under a color glyph page ID before that page syncs. The font PageSet sees has(id) and patches the existing texture directly. subImageRGBA accepts the image's texture and overwrites part of it with glyph pixels, then generates mipmaps from the corrupted image. The matching R8 patch at line 167 also accepts the wrong owner and sends one byte per texel to an RGBA texture. Full uploads already implement a first-owner policy, which page sync and patches must also observe.
- evidence: read
- severity: low
- fix: packages/font/src/dynamic/dynamicPages.ts, packages/font/src/textureSink.ts
- size: design
- cause: page presence and patch lookups ignore texture ownership
- confidence: sure

## Gradient ramp filtering lets transparent stops lend their color to a fade
- where: packages/renderer/src/cache/GradientRampAtlas.ts:51 (buildGradientRamp)
- scenario: Stretch a gradient from transparent blue at offset 0 to opaque red at offset 0.02, with red thereafter, across a wide rect. At t = 0.5 / 255 the atlas linearly samples between a blue transparent texel and a red partially opaque texel, producing a purple tint when the shader applies alpha. The paint sampler gives red at that position with the same interpolated alpha, because a transparent stop contributes zero color.
- evidence: read
- severity: low
- fix: packages/renderer/src/shaders/batchFill.ts, packages/renderer/src/shaders/gradFill.ts, packages/renderer/src/gpu/webgpu/wgsl/batchFill.ts, packages/renderer/src/gpu/webgpu/wgsl/gradFill.ts, packages/renderer/src/draw/paintBind.ts
- size: design
- cause: hardware interpolates straight RGB separately from alpha
- confidence: sure

## Aligning a pixel-width glyph stroke changes where its trim lands
- where: packages/renderer/src/cache/outlineStrokeMeshCache.ts:87 (outlineStrokeMesh)
- scenario: Draw an outlined glyph with a long horizontal segment, a pixel-width stroke and a length trim under a view stretched fourfold horizontally. Center alignment resolves the trim on the original em-space path. Inner or outer alignment sends the glyph through strokeToPath with a frame, which stretches the path in metric space before resolving the same trim length. On the horizontal segment the trim now advances half as far along the original path, so changing alignment visibly moves the endpoint.
- evidence: read
- severity: medium
- fix: packages/stroke/src/strokeToPath.ts
- size: design
- cause: aligned stroke resolves trim after transforming its path
- confidence: sure

## Aligned glyph strokes reinterpret world-unit vertex widths as metric lengths
- where: packages/renderer/src/cache/outlineStrokeMeshCache.ts:87 (outlineStrokeMesh)
- scenario: Under a fourfold horizontal stretch, give outlined text a pixel-width stroke with explicit world-unit vertex widths on a horizontal glyph edge. Center alignment scales the explicit widths into the metric along that segment before constructing the ribbon. The aligned path transforms the glyph and calls strokeToPath with unchanged width overrides, so its horizontal edge uses the overrides as metric lengths and ends up twice as thick in world units as intended for inner or outer alignment.
- evidence: read
- severity: low
- fix: packages/stroke/src/strokeToPath.ts
- size: design
- cause: aligned stroke bypasses metric-aware vertex width conversion
- confidence: sure

## A failed mesh attribute upload leaves the old handle cached after deletion
- where: packages/renderer/src/cache/GLMeshCache.ts:74 (handleFor)
- scenario: Upload a mesh with attribute A, then request the same mesh with attribute B and have GPU geometry creation throw. The cache has already queued A's resources for end-of-frame deletion, but the weak map still returns A on a later matching lookup. A later draw with A needs a live handle and instead receives the deleted buffers and geometry.
- evidence: read
- severity: low
- fix:
- size: function
- cause: replacement retires the old handle before the new upload succeeds
- confidence: sure

## A failed first gradient texture allocation prevents subsequent uploads
- where: packages/renderer/src/cache/GradientRampAtlas.ts:194 (resize)
- scenario: If the GPU throws creating the atlas's first texture and a later frame retries on the same device, rows has already advanced to 16 while texture remains null. claimRow now returns row 0 without allocating a texture and writeRow passes null to the GPU. A recoverable allocation failure thus keeps breaking later gradients until the atlas is freed or replaced.
- evidence: read
- severity: low
- fix:
- size: function
- cause: resize commits CPU capacity before GPU allocation succeeds
- confidence: sure

## A marker caches a failed tile paint resolution and never retries it
- where: packages/renderer/src/cache/markerCommandCache.ts:136 (cachedMarkerHeads)
- scenario: Draw a marker with its own tile fill before OffscreenCanvas is installed, then install it and redraw with the same path and stroke. shapeDraws initially omits the unresolved fill and the marker cache saves that result. Normal tile resolution retries after the canvas implementation changes, but the cached marker never calls it again and its fill stays missing.
- evidence: read
- severity: low
- fix: packages/renderer/src/markerCommands.ts
- size: function
- cause: cached draws cannot distinguish failed paint resolution from deliberate omission
- confidence: sure

## Files read

packages/renderer/src/cache/GLImageCache.ts
packages/renderer/src/cache/GLMeshCache.ts
packages/renderer/src/cache/GLTextureCache.ts
packages/renderer/src/cache/GradientRampAtlas.ts
packages/renderer/src/cache/cache.ts
packages/renderer/src/cache/markerCommandCache.ts
packages/renderer/src/cache/outlineMeshCache.ts
packages/renderer/src/cache/outlineStrokeMeshCache.ts
packages/renderer/src/cache/strokeMeshCache.ts
packages/renderer/src/cache/uploadPremultiplied.ts
packages/renderer/src/cache/whiteTexture.ts

<!-- done: 10 findings, files read: 11 -->
