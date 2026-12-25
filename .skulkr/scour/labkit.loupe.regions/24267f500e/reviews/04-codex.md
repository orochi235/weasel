## A vector layer can supply the starting path of the next layer
- where: packages/labkit/src/loupe/canvasLens.ts:141 (drawLayers)
- scenario: A visible layer leaves a path after stroking it and the next layer calls stroke() before adding geometry, for example when its conditional path construction emits nothing. Each CanvasStack canvas starts independently, but the lens strokes the first layer's path again in the second layer's style. Clearing pixels and restoring canvas state do not clear the current path.
- evidence: read
- severity: low
- fix: packages/labkit/src/loupe/canvasLens.ts
- size: line
- cause: shared scratch context retains current path
- confidence: sure

## Vector layer compositing resamples the scratch bitmap at fractional display densities
- where: packages/labkit/src/loupe/canvasLens.ts:152 (drawLayers)
- scenario: A 101 CSS px lens at DPR 1.25 gets a 126 px backing store from frameCell. The layer draws directly at 1.25 onto that store, then drawLayers scales all 126 pixels into 126.25 destination pixels. Thin marks already rasterized for the lens are filtered again and can soften or shift. The equal-sized backing stores can be composited pixel for pixel.
- evidence: read
- severity: low
- fix: packages/labkit/src/loupe/canvasLens.ts
- size: line
- cause: bitmap compositing uses nominal CSS extent
- confidence: sure

## A replaced host element keeps the old region registration
- where: packages/labkit/src/loupe/regions/lensRegionContext.ts:14 (useLensRegion)
- scenario: A consumer of the exported hook switches its host from a div to a section while keeping its ref and sources stable. React changes ref.current, but the effect keeps the detached div registered and the visible section routes to an ancestor or fallback. The registration should follow the current element.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/regions/lensRegionContext.ts
- size: function
- cause: effect dependencies omit actual host identity
- confidence: sure

## A stale unregister can remove a newer declaration with the same sources
- where: packages/labkit/src/loupe/regions/lensRegions.ts:32 (createLensRegions)
- scenario: Code re-registers an element with its existing memoized sources and disposes the old registration after the new one is installed. The old cleanup sees the same sources object and deletes the new registration. Cleanup should remove only its own declaration.
- evidence: read
- severity: low
- fix: packages/labkit/src/loupe/regions/lensRegions.ts
- size: function
- cause: cleanup compares source identity instead of registration identity
- confidence: sure

## A nested hit test clears the outer probe before it finishes
- where: packages/labkit/src/loupe/regions/probeUnderLens.ts:34 (probeUnderLens)
- scenario: An interior readout resolves one element using a helper that itself calls probeUnderLens, then continues with another elementFromPoint in the outer callback. The inner finally deletes data-probe, so the second hit runs with ordinary pointer rules and can miss the interior. The outer mode should resume when the helper returns.
- evidence: read
- severity: low
- fix: packages/labkit/src/loupe/regions/probeUnderLens.ts
- size: function
- cause: probe cleanup discards previous mode
- confidence: sure

## An unavailable inner source prevents the lens from showing an available fallback
- where: packages/labkit/src/loupe/regions/routedSource.ts:37 (chooseAt)
- scenario: An inner LensRegion declares a canvas getter while its canvas is still loading, over a region that supplies working pixels. Routed status reports Pixels available via the outer region, yet the picker stops at the inner source with no canvas. The cell stays blank and capture reports no canvas while the outer source can answer.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/regions/routedSource.ts
- size: function
- cause: routing tests presence while availability tests readiness
- confidence: sure

## A failed source attachment leaves the route committed without a working handle
- where: packages/labkit/src/loupe/regions/routedSource.ts:77 (place)
- scenario: A parked lens switches to a pixel source whose initial frame scheduler throws, a failure the pixel source's own tests cover. The old handle is detached and the new source stored before attach throws. Later requests at the same reticle update the detached handle and never retry the new source. If the first attachment throws, the new cell also remains in the set without a caller handle to detach it.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/regions/routedSource.ts
- size: function
- cause: routing state is committed before attachment succeeds
- confidence: sure

## Region changes can notify lens labels before the cells reroute
- where: packages/labkit/src/loupe/regions/routedSource.ts:93 (watch)
- scenario: One lens already subscribes to labels, its cell unmounts while the label subscription is retained by a caller, and another cell attaches. On the next registry change the older subscription can run before the new routing watcher and read the previous chosen source. The watcher changes the cell without emitting a reroute event, so subscribers can retain the old label after the image changes.
- evidence: read
- severity: low
- fix: packages/labkit/src/loupe/regions/routedSource.ts
- size: function
- cause: independent registry subscribers observe different routing states
- confidence: sure

## Slotless routing can probe the overlay of a different lab
- where: packages/labkit/src/loupe/regions/routedSource.ts:18 (anchorOf)
- scenario: Mount two labs in one document and use the second lab's eyedropper without an attached lens, over a parked lens's rim or controls in that lab. The slotless sample stands down the first lab's lens layer and the second lab's hit box becomes the top hit. The sampler misses the registered trial beneath it.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/regions/routedSource.ts, packages/labkit/src/loupe/regions/probeUnderLens.ts
- size: design
- cause: slotless probe selects the first overlay in the document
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

<!-- done: 9 findings, files read: 12 -->
