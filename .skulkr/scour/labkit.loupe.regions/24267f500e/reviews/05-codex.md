## Vector lenses carry the previous layer's current path into the next layer
- where: packages/labkit/src/loupe/canvasLens.ts:148 (drawLayers)
- scenario: A stack layer draws a path and the next layer appends a rectangle and fills, relying on the fresh path provided by the stack scheduler. In the vector loupe the second layer fills the previous layer's geometry in its own color as well. Clearing the scratch bitmap and restoring the context leave the current path intact, including between frames.
- evidence: read
- severity: medium
- size: line
- cause: reused canvas context without beginPath
- confidence: sure

## A throwing layer stops the vector lens from rendering the layers above it
- where: packages/labkit/src/loupe/canvasLens.ts:148 (drawLayers)
- scenario: A CanvasStack contains a layer whose renderer throws and a healthy visible layer above it. The stack scheduler catches the first error and paints the healthy layer. The loupe exits its layer loop on the same error, leaving the healthy layer absent from the magnified view.
- evidence: read
- severity: medium
- size: function
- cause: missing per-layer error isolation
- confidence: sure

## Replacing the element behind a region ref leaves the replacement unregistered
- where: packages/labkit/src/loupe/regions/lensRegionContext.ts:17 (useLensRegion)
- scenario: A component calls useLensRegion with a stable ref and memoized sources, and switches its host from a div to a section. React assigns the new node to the same ref object, so the effect does not run. The registry retains the detached div and hit tests over the section fall back until the source object changes or the caller remounts.
- evidence: read
- severity: medium
- size: function
- cause: effect tracks ref identity instead of host identity
- confidence: sure

## An old registration cleanup can remove a newer registration using the same sources
- where: packages/labkit/src/loupe/regions/lensRegions.ts:32 (createLensRegions)
- scenario: Register an element, register it again with the same memoized sources object, then dispose the older registration. Its cleanup sees the same object in the map and deletes the newer registration. The lens falls back even though the current registration has not been disposed.
- evidence: read
- severity: low
- size: function
- cause: source identity doubles as registration identity
- confidence: sure

## Nested hit tests erase the outer probe's mode
- where: packages/labkit/src/loupe/regions/probeUnderLens.ts:34 (probeUnderLens)
- scenario: Run an interior probe and call a helper that runs a beneath probe on the same layer before doing a second interior hit test. The helper deletes data-probe on exit. The second hit test runs with ordinary pointer rules while the outer probe is still active, so it cannot reliably hit the interior.
- evidence: read
- severity: low
- size: line
- cause: cleanup deletes the marker instead of restoring its prior value
- confidence: sure

## A parked lens from another lab can block region routing
- where: packages/labkit/src/loupe/regions/probeUnderLens.ts:49 (elementsBeneath)
- scenario: Two labs overlap on the same page, with a parked lens's pointer-active hit box over a registered region in the other lab. Routing from the second lab removes only its own lens layer from the hit stack. The first lab's hit box is not marked as a copy and wins the hit test, so the route falls back even though a registered region is immediately below it. Slotless sampling can hit the same issue when anchorOf selects the document's first layer.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/regions/routedSource.ts
- size: function
- cause: filtering is limited to one lens layer
- confidence: sure

## A region's unavailable source can hide an available parent source
- where: packages/labkit/src/loupe/regions/routedSource.ts:39 (chooseAt)
- scenario: A CanvasStack offers Pixels and a nested LensRegion has a source getter that still returns null while its canvas loads. A Pixels lens over the nested region resolves as available because of the stack, then attaches to the nested source and displays a cleared cell. The stack remains available under the reticle and can supply the pixels until the nested canvas is ready.
- evidence: read
- severity: medium
- size: function
- cause: availability checks and routing use different candidate rules
- confidence: sure

## Pixels capture can answer from the old region for a new reticle
- where: packages/labkit/src/loupe/regions/routedSource.ts:164 (capture)
- scenario: Attach a routed Pixels source to a cell over one canvas and request a capture for the same lens at a reticle over another canvas before updating the attached handle. The capture delegates to the first canvas with the second canvas's coordinates, producing a blank or unrelated crop. A capture request carries its own reticle and should route at that point.
- evidence: read
- severity: medium
- size: function
- cause: capture looks up the attached cell by lens ID alone
- confidence: sure

## Difference lenses do not recapture when a still reticle changes regions
- where: packages/labkit/src/loupe/regions/routedSource.ts:106 (remeasure)
- scenario: A Difference lens has captured a pair from one of two registered static pixel canvases. Scroll the content so the second canvas moves under the still reticle and remeasure the overlay. Difference uses capture without attaching a cell. The routed Pixels source sees no cell to re-place and publishes no change, so the displayed comparison stays on the old canvas until another capture trigger.
- evidence: read
- severity: medium
- size: design
- cause: remeasurement invalidates attached cells only
- confidence: likely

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
