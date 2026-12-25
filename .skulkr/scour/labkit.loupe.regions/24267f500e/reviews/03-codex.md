## Vector redraws retain the previous layer's current path
- where: packages/labkit/src/loupe/canvasLens.ts:148 (drawLayers)
- scenario: A CanvasStack layer adds a rectangle to the current path and fills it, relying on the scheduler to start a fresh path. When a second layer does the same, the vector lens fills both rectangles in the second layer's color. A moving layer can also fill its old positions on successive lens frames. The presented stack starts each layer with an empty path.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/canvasLens.ts
- size: line
- cause: save, restore and clearRect leave the current path intact
- confidence: sure

## Nested hit tests discard the enclosing probe mode
- where: packages/labkit/src/loupe/regions/probeUnderLens.ts:34 (probeUnderLens)
- scenario: An interior probe performs a beneath probe in its callback to compare the two hits, then performs a second interior hit test within that same callback. The beneath probe deletes the layer's marker on return, so the second interior hit test passes through the lens despite still being inside the interior probe.
- evidence: read
- severity: low
- fix: packages/labkit/src/loupe/regions/probeUnderLens.ts
- size: line
- cause: unconditional marker deletion instead of restoration
- confidence: sure

## A registration cleanup can remove a newer registration
- where: packages/labkit/src/loupe/regions/lensRegions.ts:33 (register)
- scenario: Two callers register the same element using a shared sources object, then dispose the first registration while the second is active. The first cleanup deletes the second registration because both entries have the same value identity. Routing should still find the second registration.
- evidence: read
- severity: low
- fix: packages/labkit/src/loupe/regions/lensRegions.ts
- size: function
- cause: registration ownership is keyed by the sources object
- confidence: sure

## A failed source transition prevents the routed lens from retrying
- where: packages/labkit/src/loupe/regions/routedSource.ts:76 (place)
- scenario: An attached lens moves to a region whose source throws during attach, for example when an attachFrameCell scheduler throws while scheduling the first frame. After the scheduler recovers, another update on that region reaches the previous detached handle because chosen already names the new source. The lens should retry the new attachment. A failure during the initial attach also leaves the cell in the router with no returned handle to remove it.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/regions/routedSource.ts
- size: function
- cause: cell state is committed before attachment succeeds
- confidence: sure

## One throwing layer hides all later layers in the vector lens
- where: packages/labkit/src/loupe/canvasLens.ts:148 (drawLayers)
- scenario: A lower CanvasStack layer's draw callback throws while preparing a resource and an upper layer draws annotations. The normal stack logs the lower layer's error and still paints the annotations. The vector lens clears its image, reaches the throwing layer, and skips every layer above it on each repaint until that layer recovers.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/canvasLens.ts
- size: function
- cause: layer exceptions escape the lens's compositing loop
- confidence: sure

## Region changes can notify routed subscribers before switching the attached source
- where: packages/labkit/src/loupe/regions/routedSource.ts:95 (watch)
- scenario: Subscribe to a routed source and read its label in the callback, then attach a lens over a region. Replace that region's registration with a different stack source. The earlier subscription callback reads the old attached source during the region notification. The watcher then attaches the new source and emits no routed notification. A subscriber should be able to read the new label once the route changes.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/regions/routedSource.ts
- size: function
- cause: registry and route notifications are unsynchronized
- confidence: sure

## A detached routed handle can attach a new source
- where: packages/labkit/src/loupe/regions/routedSource.ts:145 (update)
- scenario: A host retains a routed handle in a scheduled update, closes the lens before the update executes, and then the update fires. Detach clears chosen and removes the cell, but update still calls place on it and attaches a new source. Further detach calls return immediately, leaving the source attached to the abandoned slot. A detached handle should ignore the late update.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/regions/routedSource.ts
- size: line
- cause: update lacks an attachment ownership check
- confidence: sure

## LensRegion accepts two renderers and silently ignores one
- where: packages/labkit/src/loupe/regions/LensRegion.tsx:23 (LensRegionProps)
- scenario: An instrument supplies sceneView and render together, for example after adding a scene to an existing DOM region and leaving its render callback in place. The props type accepts both, but the DOM render callback is never invoked. The declarations should reject the mutually exclusive renderer props.
- evidence: read
- severity: low
- fix: packages/labkit/src/loupe/regions/LensRegion.tsx
- size: design
- cause: independent optional props describe alternative renderers
- confidence: sure

## Routing cannot see a LensRegion inside an open shadow root
- where: packages/labkit/src/loupe/regions/routedSource.ts:36 (chooseAt)
- scenario: A lab instrument uses a web component with an open shadow root and renders a LensRegion into that root with a React portal. The region registers through the lab's context, but a document hit test over the region sees the shadow host. Walking the host's ancestors misses the registered region and the lens uses an outer source or fallback.
- evidence: read
- severity: low
- fix: packages/labkit/src/loupe/regions/probeUnderLens.ts, packages/labkit/src/loupe/regions/lensRegions.ts
- size: design
- cause: document hit testing and parentElement traversal omit shadow descendants
- confidence: sure

## The pixel-mode story covers the stack's touch-action surface
- where: packages/labkit/src/loupe/regions/LensRegion.stories.tsx:141 (PixelModeBesideVector)
- scenario: Drag or pinch the right-hand trial on a touch screen. The full-size empty region is the pointer target because CanvasStack enables pointer events on its overlay children. The stack applies its gesture touch-action policy only to the layers sibling, so the browser can take over and cancel gestures that the left-hand stack reserves for its camera.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/regions/LensRegion.stories.tsx, packages/labkit/src/loupe/loupe.stories.less
- size: function
- cause: overlay hit target bypasses the canvas layers' touch policy
- confidence: sure

## A stable ref loses its region when React replaces the element
- where: packages/labkit/src/loupe/regions/lensRegionContext.ts:14 (useLensRegion)
- scenario: A consumer keeps one ref and one sources object but conditionally renders a div or section with that ref. React changes ref.current to the new element. The effect dependencies stay equal, leaving the detached div registered and the visible section without a source.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/regions/lensRegionContext.ts
- size: function
- cause: registration tracks the ref object's identity instead of its element
- confidence: sure

## Files read

packages/labkit/src/loupe/Loupe.less
packages/labkit/src/loupe/canvasLens.ts
packages/labkit/src/loupe/index.ts
packages/labkit/src/loupe/loupe.stories.less
packages/labkit/src/loupe/loupeStories.fixture.tsx
packages/labkit/src/loupe/presets.tsx
packages/labkit/src/loupe/regions/LensRegion.stories.tsx
packages/labkit/src/loupe/regions/LensRegion.tsx
packages/labkit/src/loupe/regions/lensRegionContext.ts
packages/labkit/src/loupe/regions/lensRegions.ts
packages/labkit/src/loupe/regions/probeUnderLens.ts
packages/labkit/src/loupe/regions/routedSource.ts

<!-- done: 11 findings, files read: 12 -->
