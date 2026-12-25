## Replacing a region's DOM element leaves the old element registered
- where: packages/labkit/src/loupe/regions/lensRegionContext.ts:14 (useLensRegion)
- scenario: A component using the public hook keeps the same ref object and source map while replacing its keyed host div. React moves the ref to the new element, but the effect never runs again. Hit tests on the visible replacement miss the region, and the registry still advertises its sources under the detached element.
- evidence: read
- severity: medium
- size: function
- cause: registration dependencies track the ref object instead of its element
- confidence: sure

## Disposing an earlier registration can remove its replacement
- where: packages/labkit/src/loupe/regions/lensRegions.ts:32 (createLensRegions)
- scenario: Register an element with a shared source map, then register the same element with that map again before releasing the original registration. Calling the first cleanup removes the second registration. The identity check only protects a replacement using a different map.
- evidence: read
- severity: low
- size: function
- cause: source identity doubles as registration identity
- confidence: sure

## An inner hit test erases the outer probe's mode
- where: packages/labkit/src/loupe/regions/probeUnderLens.ts:34 (probeUnderLens)
- scenario: An interior probe runs a helper that performs its own beneath probe on the same layer, then calls elementFromPoint again. The inner cleanup deletes the probe marker, so the second hit test no longer reaches the lens interior even though the outer callback is still running.
- evidence: read
- severity: low
- size: line
- cause: cleanup deletes the marker instead of restoring its prior value
- confidence: sure

## A failed source attachment leaves a routed cell behind
- where: packages/labkit/src/loupe/regions/routedSource.ts:141 (createRoutedSource)
- scenario: A custom source rejects attachment by throwing, or its canvas cell's supplied frame scheduler throws during setup. The caller receives no handle to detach, but the routed source keeps the slot and request, with the chosen source already recorded. A later successful attachment for the same lens can leave labels and sampling reading the abandoned cell first.
- evidence: read
- severity: medium
- size: function
- cause: cell and source selection are committed before attachment succeeds
- confidence: sure

## A failed reroute cannot retry the same destination
- where: packages/labkit/src/loupe/regions/routedSource.ts:77 (place)
- scenario: A parked lens moves onto a region whose source temporarily throws during attach. When attachment becomes possible again, an update or remeasure at the same point treats the source as already attached and sends updates to the previous, detached handle. The lens stays empty until routed elsewhere.
- evidence: read
- severity: medium
- size: function
- cause: chosen source is updated before its handle is installed
- confidence: sure

## A vector lens carries the previous layer's path into the next layer
- where: packages/labkit/src/loupe/canvasLens.ts:148 (drawLayers)
- scenario: One visible layer builds a path and another starts by stroking the current path. The lens strokes the first layer's geometry in the second layer's style. The original stack starts every paint with beginPath. Clearing the shared scratch canvas and restoring its context leave its current path intact, including across frames.
- evidence: read
- severity: medium
- size: line
- cause: reused scratch context retains its current path
- confidence: sure

## A throwing layer prevents the vector lens from showing healthy layers above it
- where: packages/labkit/src/loupe/canvasLens.ts:148 (drawLayers)
- scenario: A layer throws during a temporary resource failure after a lens is opened. The stack catches its paint error and continues painting the other layers. The lens clears its canvas and aborts at the failing layer every frame, omitting all healthy layers above it.
- evidence: read
- severity: medium
- size: function
- cause: lens rendering bypasses the stack's per-layer failure isolation
- confidence: sure

## Rounded backing dimensions resample the vector lens's finished layer
- where: packages/labkit/src/loupe/canvasLens.ts:152 (drawLayers)
- scenario: With a 101 CSS px lens at DPR 1.25, the cell and scratch canvas are 126 backing pixels wide. The layer is painted there, then drawImage maps those 126 pixels into 126.25 backing pixels. With smoothing enabled, sharp marks can be softened by the extra resampling even though the two backing stores have identical dimensions.
- evidence: read
- severity: low
- size: function
- cause: scratch compositing uses nominal CSS-to-backing scale for a backing-to-backing copy
- confidence: sure

## A region update can notify listeners before the parked lens has rerouted
- where: packages/labkit/src/loupe/regions/routedSource.ts:93 (watch)
- scenario: A caller subscribes before attaching a lens, then unregisters the region supplying the lens while its reticle stays still. The subscriber's registry callback runs first and reads the old label or color. The cell then moves to its replacement without emitting a reroute notification, so a subscriber that caches the reported value can keep showing the removed source.
- evidence: read
- severity: medium
- size: function
- cause: registry notification and cell rerouting depend on subscription order
- confidence: sure

## Slotless sampling can hit an overlay from a different lab
- where: packages/labkit/src/loupe/regions/routedSource.ts:22 (anchorOf)
- scenario: Two labs share a document and each has opened a lens. A slotless eyedropper sample in the second lab lands under its lens chrome. The probe stands down the first lab's layer because it is first in document order. The second lab's hit box stays at the top, and the sample misses the region beneath it.
- evidence: read
- severity: medium
- size: design
- cause: slotless probes select a document-global layer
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

<!-- done: 10 findings, files read: 12 -->
