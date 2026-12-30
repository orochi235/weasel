## Removed shadow hosts accumulate observers and scroll listeners
- where: packages/labkit/src/loupe/shadowScrolls.ts:17 (watchShadowScrolls)
- scenario: While the loupe remains mounted, switch repeatedly between trial views that mount and remove open-shadow widgets. Every removed shadow root remains in the map with its observer and scroll listener until the whole watch is detached. The watch should release roots when their hosts leave the watched tree.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: mutation handling only adds watches
- confidence: sure

## Fill-mode placement ignores absolute object-position offsets
- where: packages/labkit/src/loupe/placement.ts:125 (fittedRect)
- scenario: Pass a canvas styled with the default object-fit and object-position: 10px 0px to a pixel lens. The bitmap starts 10 CSS pixels into its content box and clips at the opposite edge. The lens draws and samples as though the bitmap filled the box from x=0.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: early return bypasses position and clipping
- confidence: sure

## Edge-offset object positions select the wrong bitmap patch
- where: packages/labkit/src/loupe/placement.ts:139 (fittedRect)
- scenario: Use object-fit: none and object-position: right 10px bottom 20px on a canvas whose bitmap is smaller than its CSS box. When the computed style retains the four-token edge-offset form, placement reads right as a centered horizontal offset and 10px as the vertical offset. Both lens drawing and eyedropper sampling use the wrong origin.
- evidence: read
- severity: low
- fix:
- size: function
- cause: parser assumes two positional tokens
- confidence: likely

## A registered delegate's point-specific refusal is swallowed
- where: packages/labkit/src/loupe/regions/routedSource.ts:44 (chooseAt)
- scenario: Register a LensSource whose status() is true and whose status(at) refuses a particular reticle, as permitted by LensSourceBase. The routed source reports availability and attaches or captures from that delegate at the refused point, even when an enclosing region could answer.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: route discards the per-lens status argument
- confidence: sure

## A region inside a same-origin frame is invisible to outer lens routing
- where: packages/labkit/src/loupe/regions/routedSource.ts:39 (chooseAt)
- scenario: Render a LensRegion into a same-origin iframe via a React portal, so it registers with the outer lab's registry. Park the outer lens over that region. The outer document's hit test ends at the iframe element, and routing walks up from the iframe. It uses the outer fallback instead of the registered source even though the frame pointer tracker can place the reticle there.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/regions/probeUnderLens.ts
- size: function
- cause: region hit testing never enters frame documents
- confidence: sure

## Fractional frame layout size is mistaken for a CSS scale
- where: packages/labkit/src/loupe/elementMap.ts:31 (elementMapOf)
- scenario: An untransformed iframe in a responsive split layout has an actual width of 300.4 CSS pixels. Its offsetWidth is 300, so the measured map stretches all inner x coordinates by 300.4/300. A pointer or source near the far edge is shifted by nearly 0.4 CSS pixels, enough to read the adjacent backing pixel at high device density.
- evidence: read
- severity: low
- fix: packages/labkit/src/loupe/lens/intoFrames.ts, packages/labkit/src/loupe/placement.ts
- size: function
- cause: fractional layout is inferred from integer offset metrics
- confidence: sure

## LensRegion accepts pixel mode alongside a renderer that ignores it
- where: packages/labkit/src/loupe/regions/LensRegion.tsx:24 (LensRegionProps)
- scenario: Add mode="pixel" to a sceneView region to inspect its rendered pixels. The declaration typechecks, but overStack is false and the Live source still reruns the scene. The prop is documented for the implicit stack source, so renderer and explicit source variants should reject it.
- evidence: read
- severity: low
- fix:
- size: design
- cause: stack-only mode is shared by the other prop variants
- confidence: sure

## A throwing delegate detach leaves registry and status watches installed
- where: packages/labkit/src/loupe/regions/routedSource.ts:250 (createRoutedSource)
- scenario: Attach the only lens cell to a custom source whose detach throws during renderer cleanup. The cell is removed from the set before cleanup, but the routed source never calls watch() to release its subscriptions. Retrying detach returns early, so the registry and offered sources keep the callbacks until another operation happens to reconcile them.
- evidence: read
- severity: low
- fix:
- size: line
- cause: watch cleanup depends on delegate success
- confidence: sure

## Files read

packages/labkit/src/loupe/Loupe.less
packages/labkit/src/loupe/canvasLens.ts
packages/labkit/src/loupe/elementMap.ts
packages/labkit/src/loupe/index.ts
packages/labkit/src/loupe/loupe.stories.less
packages/labkit/src/loupe/loupeStories.fixture.tsx
packages/labkit/src/loupe/placement.ts
packages/labkit/src/loupe/presets.tsx
packages/labkit/src/loupe/regions/LensRegion.stories.tsx
packages/labkit/src/loupe/regions/LensRegion.tsx
packages/labkit/src/loupe/regions/lensRegionContext.ts
packages/labkit/src/loupe/regions/lensRegions.ts
packages/labkit/src/loupe/regions/probeUnderLens.ts
packages/labkit/src/loupe/regions/routedSource.ts
packages/labkit/src/loupe/shadowScrolls.ts
<!-- done: 8 findings, files read: 15 -->
