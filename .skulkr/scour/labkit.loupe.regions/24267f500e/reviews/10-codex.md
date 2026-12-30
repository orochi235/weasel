## A shifted fill-fit canvas is sampled at its unshifted position
- where: packages/labkit/src/loupe/placement.ts:125 (fittedRect)
- scenario: A 200 px canvas displayed at its natural size with default object-fit and object-position: 20px 0 draws its bitmap 20 px from the content edge. The early return places the bitmap at zero, so the loupe reads 10 px into the bitmap at a point 10 px from the content edge where the browser shows no bitmap.
- evidence: read
- severity: medium
- size: function
- cause: fill fit bypasses object positioning
- confidence: sure

## Edge-offset object positions misalign the sampled bitmap
- where: packages/labkit/src/loupe/placement.ts:139 (fittedRect)
- scenario: An object-fit: contain canvas with object-position: right 10px bottom 20px can have a computed four-component position. The parser reads right and 10px as the two axes, giving a centered x offset and 10px y offset in place of the specified right and bottom insets. The lens and eyedropper read different pixels than the page displays.
- evidence: read
- severity: medium
- size: function
- cause: computed position assumed to have two numeric components
- confidence: sure

## Mirrored and rotated canvases lose fractional content geometry
- where: packages/labkit/src/loupe/elementMap.ts:65 (contentOf)
- scenario: A canvas has a 0.5 px border and a fractional content width from a percentage layout, then receives scaleX(-1). The transformed placement uses integer clientLeft/clientWidth and an integer offsetWidth to infer the origin and scale, so its bitmap edge and pixel boundaries no longer coincide with the browser's. The upright same-document path uses the computed border widths and can give different results for the same box.
- evidence: read
- severity: low
- fix: packages/labkit/src/loupe/placement.ts
- size: function
- cause: integer CSSOM box dimensions used as exact transformed geometry
- confidence: sure

## A canvas clipped to a zero-width content box can still appear in the lens
- where: packages/labkit/src/loupe/placement.ts:261 (placementOf)
- scenario: A responsive canvas collapses to zero content width inside a narrow pane but keeps padding and a border, with scaleX(-1) and object-fit: none. The border-box map is still invertible. The fitted image keeps its natural width and the centered intersection can have zero width but nonzero height. With a rotated version of the same canvas, boundsThrough turns that zero-width line into a box with positive width and height, so source availability reports a visible canvas even though no bitmap area survives.
- evidence: read
- severity: low
- size: function
- cause: area checked after taking the bounds of a degenerate rotated rectangle
- confidence: likely

## Routed availability ignores a region source's answer for the lens
- where: packages/labkit/src/loupe/regions/routedSource.ts:44 (chooseAt)
- scenario: A region registers a LensSource whose status is true overall and returns a refusal for a particular reticle or lens id, as the public per-lens status contract allows. The routed source reports true for that lens and calls the delegate's attach or capture there instead of continuing through the outer regions or fallback.
- evidence: read
- severity: medium
- size: function
- cause: delegate queried without LensSampler
- confidence: sure

## One throwing delegate prevents a registry change from updating other lenses and subscriptions
- where: packages/labkit/src/loupe/regions/routedSource.ts:164 (watch)
- scenario: Two parked lenses have cells on the same routed source. Mount a region under the first lens whose declared source throws during attach, the failure that place explicitly handles for retry. The exception aborts placeAll and the registry callback before status subscriptions are rebuilt or listeners are told. A healthy cell later in the set can keep its old delegate, and a later readiness notification from the newly registered source is missed.
- evidence: read
- severity: medium
- size: function
- cause: placement errors escape the whole registry notification
- confidence: sure

## A throwing delegate detach leaves registry and status listeners installed
- where: packages/labkit/src/loupe/regions/routedSource.ts:250 (detach)
- scenario: Closing the last cell of an unsubscribed routed source calls a custom delegate's detach, which throws during its cleanup. The cell has already been removed, so the next call to detach returns immediately. watch never drops the now-unused registry and offered-source subscriptions, retaining the route after teardown.
- evidence: read
- severity: low
- size: line
- cause: subscription teardown runs after fallible delegate cleanup
- confidence: sure

## Unmounted shadow trees stay observed for the lifetime of the lab
- where: packages/labkit/src/loupe/shadowScrolls.ts:17 (added)
- scenario: Switch repeatedly between trials that mount new open-shadow-root hosts while the lab's underlying watcher stays installed. Removed hosts leave their shadow roots, listener and MutationObserver in watched. The retained trees accumulate until the complete watcher detaches, and mutations to an old retained tree can add more watches outside the lab.
- evidence: read
- severity: medium
- size: function
- cause: observer discovers additions and never prunes removed roots
- confidence: sure

## Attaching an open shadow root to an existing host can leave its scroller unwatched
- where: packages/labkit/src/loupe/shadowScrolls.ts:22 (observe)
- scenario: A lab trial already contains a custom element when the lens watcher starts. The element is upgraded later and attaches an open shadow root containing its scroller. Attaching the root does not add a light-DOM child and the observer cannot see mutations in the unwatched root. Scrolls in that root therefore never trigger the still lens to remeasure.
- evidence: read
- severity: medium
- size: design
- cause: discovery depends on light-DOM insertion records
- confidence: sure

## Removing a region's old sources briefly attaches the lens to another renderer
- where: packages/labkit/src/loupe/regions/lensRegionContext.ts:30 (useLensRegion)
- scenario: A region in a CanvasStack changes mode from vector to pixel while a lens is parked over it. The effect unregisters the old same-element declaration, so the synchronous registry callback attaches the stack's ancestor source or a fallback. It then registers the new declaration, detaching the intermediate renderer and attaching the intended one. A source can start a redraw or a capture during that intermediate attachment, and synchronous subscribers observe a route that never existed in the committed DOM.
- evidence: read
- severity: low
- size: line
- cause: same-element replacement is sent as a removal followed by an insertion
- confidence: sure

## LensRegion accepts a mode that a configured source silently discards
- where: packages/labkit/src/loupe/regions/LensRegion.tsx:25 (LensRegionProps)
- scenario: A caller adds mode="pixel" to the documented sceneView or render region expecting to switch its lens to pixel mode. The combination typechecks, but overStack is false and the supplied mode has no effect. The documented stack-only mode should be unavailable in the type when a source or renderer is supplied.
- evidence: read
- severity: low
- size: design
- cause: stack-only mode declared on all region variants
- confidence: sure

## A probe starting inside a shadow tree fails to mark the enclosing lens layer
- where: packages/labkit/src/loupe/regions/probeUnderLens.ts:14 (layerOf)
- scenario: A host renders a web component in its lens interior and calls the public probeUnderLens with a reference to an element of the component's open shadow root. Element.closest stops at the root, so an interior probe never enables the lens and the hit test sees the page beneath it. An element in the same interior outside the shadow root enables the lens correctly.
- evidence: read
- severity: low
- size: function
- cause: layer lookup walks DOM ancestors instead of composed ancestors
- confidence: sure

## A nested routed fallback can check the reticle against the opener instead of the popout
- where: packages/labkit/src/loupe/regions/routedSource.ts:193 (status)
- scenario: A pixels-first routed lens in a popout currently has a pixels cell. Ask for status at a new point in the same popout with only a Live region, using lensId and reticle as allowed by the request contract. The outer route knows the document from its cell's slot, but calls its now-needed routed Live fallback with the original document-less sampler. The fallback has no cell yet and checks the opener, so status can say unavailable even though updating the cell would attach the Live region in the popout.
- evidence: read
- severity: medium
- size: function
- cause: resolved slot document is dropped when forwarding a request to a fallback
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

<!-- done: 13 findings, files read: 15 -->
