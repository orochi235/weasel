## Replacing the loader can strand an already decoded SVG at its old resolution
- where: packages/renderer/src/images/imageCache.ts:172 (loadInitial)
- scenario: A window loads an SVG using a custom loader that resolves an application-specific URL. It then restores the default loader with setImageLoader(null) and zooms in on the existing image. The cache sends the resize of that existing image through the default loader, which cannot resolve the URL. The current raster stays blurry and that scale is marked failed, although the loader that supplied the image could have served it.
- evidence: read
- severity: medium
- size: line
- cause: custom rasterizer captures the mutable loader slot
- confidence: sure

## Rounded reraster dimensions can exceed the decoded pixel ceiling
- where: packages/renderer/src/images/imageCache.ts:223 (maybeReraster)
- scenario: With an 8192 texture side, zoom a 400×300 SVG far enough to reach its pixel cap. The bounded scale gives fractional dimensions that round to 4730×3547, or 16,777,310 pixels, above the 16,777,216-pixel ceiling used for the first raster.
- evidence: read
- severity: low
- size: function
- cause: independent rounding after area capping
- confidence: sure

## A static large SVG consumer loses protection against a smaller consumer
- where: packages/renderer/src/images/vectorRaster.ts:69 (rasterTarget)
- scenario: A preview shrinks a shared SVG and a second canvas then draws it large, growing it back and establishing the floor. The large canvas remains mounted and static while an animated preview issues 120 small reads. The floor expires even though the large canvas still displays the source. On its next redraw the large canvas receives the small raster and must grow it again. Repeated interactions can repeat the shrink and grow.
- evidence: read
- severity: medium
- size: design
- cause: aggregate read count substitutes for live consumers' size requirements
- confidence: sure

## Exported screen-sized markers distort rounded corners under nonuniform transforms
- where: packages/renderer/src/markerCommands.ts:131 (placedDraw)
- scenario: Register a marker whose polygon uses corner radii and inherits the line paint. Draw it at a screen-pixel size under a nonuniform group scale and export to PDF. The renderer rounds the marker in its own frame before applying the placement transform. The export helper applies the inverse metric to the polygon vertices but rescales corner radii by a single mean factor, so the exported head's corners differ from the rendered ones.
- evidence: read
- severity: low
- size: line
- cause: transformed corners remain radius specifications
- confidence: sure

## Overlapping translucent mesh patches lose the lower layer along coincident outer borders
- where: packages/renderer/src/meshPaint/bake.ts:166 (composite)
- scenario: Bake two congruent square patches with an opaque blue lower patch and a 30% red upper patch, as in the existing overlap test. The center composites to opaque red over blue. On the outer rows and columns, both patches claim the outline, so the bake drops the blue and writes translucent red alone. The edges should source-over too because both patches cover the same side of the edge.
- evidence: read
- severity: medium
- size: design
- cause: outline claims conflate neighboring seams with overlapping boundaries
- confidence: sure

## Files read
packages/renderer/src/images/imageCache.ts
packages/renderer/src/images/imageLoader.ts
packages/renderer/src/images/imageReads.ts
packages/renderer/src/images/vectorRaster.ts
packages/renderer/src/index.ts
packages/renderer/src/markerCommands.ts
packages/renderer/src/markerStrokes.bench.ts
packages/renderer/src/math/patternSpace.ts
packages/renderer/src/mesh.ts
packages/renderer/src/meshPaint/bake.ts

<!-- done: 5 findings, files read: 10 -->
