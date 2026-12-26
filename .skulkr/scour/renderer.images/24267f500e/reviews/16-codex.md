## Releasing a pending image leaves existing render waits attached to the abandoned load
- where: packages/renderer/src/images/imageCache.ts:302 (imageLoadsSettled)
- scenario: A renderer starts loading a URL and an export waits on that source. The app releases the source while the request is stalled, then a subsequent read loads a replacement successfully. The export remains blocked on the abandoned request even though the cache has stopped tracking it and the replacement is ready.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: captured decoder promises have no abandonment settlement
- confidence: sure

## Wrapping the default image loader loses an SVG's declared size
- where: packages/renderer/src/images/imageCache.ts:143 (loadInitial)
- scenario: A replacement loader handles app-owned sources and delegates other sources to the captured default loader, as documented. An SVG wider than the renderer's texture limit is capped by the default decoder. The cache records that capped bitmap as the natural size, so consumers such as image patterns receive a different intrinsic tile size than they would with the default loader installed directly.
- evidence: read
- severity: medium
- fix: packages/renderer/src/images/imageLoader.ts, packages/renderer/src/images/vectorRaster.ts
- size: design
- cause: loader delegation discards intrinsic dimensions
- confidence: sure

## A short SVG response can replace a sharper raster during an upgrade
- where: packages/renderer/src/images/imageCache.ts:208 (maybeReraster)
- scenario: A custom SVG loader has delivered a 512×512 raster for an icon. When asked to upgrade to 1024×1024, its remote raster service falls back to a 128×128 thumbnail. The cache installs the thumbnail, closes the sharper bitmap, and records 1024 as missed. At the same draw size subsequent frames stay blurry until an explicit retry or another size succeeds. A failed upgrade should preserve the better available raster.
- evidence: read
- severity: medium
- fix: packages/renderer/src/images/vectorRaster.ts
- size: function
- cause: replacement does not compare the result to the current raster
- confidence: sure

## Pasted SVG URLs with surrounding whitespace miss vector rasterization
- where: packages/renderer/src/images/imageLoader.ts:21 (isVectorImageSrc)
- scenario: A caller supplies a copied URL such as `https://assets.example/icon.svg `. The browser's image URL parser strips the trailing space and loads the SVG. The cache's extension check fails on the untrimmed string, so subsequent zooms reuse the initial bitmap instead of re-rasterizing.
- evidence: read
- severity: low
- fix:
- size: line
- cause: URL classification uses unnormalized input
- confidence: sure

## A previous SVG can start a new load while serving as a temporary image
- where: packages/renderer/src/images/imageTypes.ts:10 (ImageNodeData)
- scenario: While a replacement is loading, an image node with a ready SVG in `previous` is zoomed in. The painter passes the new drawn size to `getImageBitmap` for that SVG and starts a re-raster, despite the documented no-load guarantee. The export warm-up also records that read and can wait on the old SVG's new raster alongside the replacement.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/nodeShapes/imagePainter.ts
- size: line
- cause: temporary bitmap lookup uses the resizing read path
- confidence: sure

## Placed marker commands pass an unresolved width to custom geometry
- where: packages/renderer/src/markerCommands.ts:117 (placedMarkerCommands)
- scenario: A registered marker uses the documented width-resolved `ctx.stroke.width` to shape its body. A stroke omits width and uses the usual default of 1. The PDF writer passes 1 as `strokeWidth` but leaves the field omitted on `stroke`. Placement uses 1 while the custom marker callback sees undefined and can produce different geometry from `markerHeads`, which supplies the resolved width.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: marker placement and marker geometry use different width inputs
- confidence: sure

## Collapsed mesh patches expand the bake even though they paint no pixels
- where: packages/renderer/src/meshPaint/bake.ts:69 (meshBounds)
- scenario: A mesh has a small visible patch near the origin and a second patch collapsed to a point well to its right, as can happen when manipulating the control points. The point passes validation and widens the bake's box, but all its raster triangles are degenerate. At a fixed bake size the visible patch loses texel resolution and can disappear if it falls between texel centers. The collapsed patch should not affect the visible patch's sampling.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: bounds include structurally valid patches with no drawable area
- confidence: sure

## Files read

packages/renderer/src/images/imageCache.ts
packages/renderer/src/images/imageLoader.ts
packages/renderer/src/images/imageReads.ts
packages/renderer/src/images/imageTypes.ts
packages/renderer/src/images/vectorRaster.ts
packages/renderer/src/index.ts
packages/renderer/src/markerCommands.ts
packages/renderer/src/markerStrokes.bench.ts
packages/renderer/src/math/patternSpace.ts
packages/renderer/src/mesh.ts
packages/renderer/src/meshPaint/bake.ts

<!-- done: 7 findings, files read: 11 -->
