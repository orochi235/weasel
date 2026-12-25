## The vector loupe carries the current path between layers and frames

- where: packages/labkit/src/loupe/canvasLens.ts:148 (drawLayers)
- scenario: A stack layer appends a line and strokes it, relying on the empty path that CanvasStack's scheduler provides before each render. In the vector lens, clearing pixels and saving and restoring context state leave the path intact, so the next layer or frame strokes earlier geometry too. Panning can leave old lines drawn alongside the current ones.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/canvasLens.ts
- size: line
- cause: missing path reset before layer render
- confidence: sure

## A nested probe clears the outer probe's hit-test mode

- where: packages/labkit/src/loupe/regions/probeUnderLens.ts:34 (probeUnderLens)
- scenario: An interior probe callback calls another probe on the same layer and then hit-tests the interior. The inner cleanup deletes the shared mode, so the outer callback's hit test uses ordinary pointer rules and can miss an interior enabled by the outer probe.
- evidence: read
- severity: low
- fix: packages/labkit/src/loupe/regions/probeUnderLens.ts
- size: function
- cause: cleanup discards the previous probe mode
- confidence: sure

## Re-registering the same sources lets stale cleanup remove the current region

- where: packages/labkit/src/loupe/regions/lensRegions.ts:32 (createLensRegions)
- scenario: A host registers a region, re-registers the same element with its memoized sources during a handoff, then calls the first cleanup. The old cleanup removes the second registration, so a lens falls back even though the current owner has not unregistered.
- evidence: read
- severity: low
- fix: packages/labkit/src/loupe/regions/lensRegions.ts
- size: function
- cause: source identity substitutes for registration identity
- confidence: sure

## A region hook keeps routing to the old node when a stable ref is reassigned

- where: packages/labkit/src/loupe/regions/lensRegionContext.ts:18 (useLensRegion)
- scenario: A consumer using the exported hook conditionally renders a replacement region element through the same ref with the same memoized sources. React assigns ref.current to the new node, but the effect keeps the old detached node registered, so the lens over the replacement falls back.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/regions/lensRegionContext.ts
- size: function
- cause: effect tracks ref identity instead of the attached node
- confidence: sure

## An unavailable inner source masks a ready source beneath it

- where: packages/labkit/src/loupe/regions/routedSource.ts:39 (chooseAt)
- scenario: A LensRegion over a CanvasStack supplies a canvas getter that returns null while a conditional child is absent. The enclosing stack still offers ready pixels. The router advertises Pixels as available because the stack is ready, then attaches to the inner source anyway. The lens goes blank and capture reports no canvas instead of using the stack's ready source.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/regions/routedSource.ts
- size: function
- cause: selection checks source presence while availability checks readiness
- confidence: sure

## Pixels mode can stay blank over a DOM trial when another trial offers pixels

- where: packages/labkit/src/loupe/regions/routedSource.ts:110 (createRoutedSource)
- scenario: Open a plain canvas trial and a DOM-only trial in one lab, select Pixels, then move the lens reticle from the canvas to the DOM trial. The canvas keeps the routed Pixels source globally available. The current cell has no delegate, but LensSlot gets no unavailable reason and never falls back to Live for the DOM trial.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/sources/lensSource.ts, packages/labkit/src/loupe/lens/LensSlot.tsx
- size: design
- cause: availability is lab-wide while the delegate is reticle-specific
- confidence: sure

## Slotless routing can sample the wrong window after a trial pops out

- where: packages/labkit/src/loupe/regions/routedSource.ts:64 (createRoutedSource)
- scenario: Keep one trial in the main window and pop another into a second document while sharing the lab's region registry. A slotless sample has client coordinates from the caller's window, but the router always uses the first registered region's document. Picking the same numerical point in the other window can return the main trial's color or null.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/sources/lensSource.ts
- size: design
- cause: client coordinates carry no document and routing guesses from registration order
- confidence: likely

## Routed Revision and Reference sources are treated as pixel producers

- where: packages/labkit/src/loupe/regions/routedSource.ts:159 (createRoutedSource)
- scenario: A consumer registers a DOM-producing Revision source and passes a Revision router into LensSlot. The router reports that it produces pixels, so with two configured DPRs the DOM revision is mounted twice in two narrow cells. Directly supplying the same Revision source renders one full-width cell.
- evidence: read
- severity: low
- fix: packages/labkit/src/loupe/regions/routedSource.ts
- size: design
- cause: producer capability inferred from the requested kind
- confidence: sure

## A failed regional attach leaves the router stuck on the failed delegate

- where: packages/labkit/src/loupe/regions/routedSource.ts:76 (place)
- scenario: A lens switches to a custom source whose attach throws during a transient renderer setup error. The router records the new delegate before attach returns and retains the old handle. A later update or remeasure while the same region is under the reticle updates the detached old handle and never retries the chosen source.
- evidence: read
- severity: low
- fix: packages/labkit/src/loupe/regions/routedSource.ts
- size: function
- cause: delegate and handle are committed separately across a throwing call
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
