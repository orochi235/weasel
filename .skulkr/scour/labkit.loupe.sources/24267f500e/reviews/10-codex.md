## A failed first redraw can leave a canvas permanently unretained while a lens is attached

- where: packages/labkit/src/loupe/sources/canvasHold.ts:30 (hold)
- scenario: A captured WebGL source uses the documented requestRedraw callback, and its first attempt to draw throws while a resource is unavailable. createCanvasSource rolls its reader count back, but the hold still records that canvas with a no-op release. Refreshing or attaching again skips retain for the same source, leaving capture disabled. If this happens during attach, the incremented cell count also survives even though no handle was returned to detach.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/sources/pixelSource.ts
- size: function
- cause: retain and cell count are committed before a fallible redraw without rollback
- confidence: sure

## A second subscriber can silently consume a source change owed to the first

- where: packages/labkit/src/loupe/sources/relay.ts:31 (subscribe)
- scenario: A pixel source has a listener while its getter names canvas A. The host replaces A with B and mounts another reader before calling refresh, as subscriptions can be installed before LensRegion's post-render refresh. The second subscribe binds B without notifying the first listener, and refresh sees B already bound and emits nothing. If B is a static canvas, the first listener gets no signal to discard its old read.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: subscribe discards the upstream change detected by bind
- confidence: sure

## A hidden canvas remains the selected source and blocks a usable fallback

- where: packages/labkit/src/loupe/sources/pixelSource.ts:106 (createPixelSource)
- scenario: A LensRegion provides both DOM render content and a pixels canvas. The host hides the canvas with display:none while keeping the render content available. Pixels status still answers true because the canvas exists, so a lens set to Pixels stays blank and Difference selects a source whose capture immediately returns NOT_SHOWN. Source resolution should treat this as unavailable and allow Live to answer the ordinary lens.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: availability checks canvas identity while painting and capture check its visible area
- confidence: sure

## Resize can make the pixel label disagree with the frame being magnified

- where: packages/labkit/src/loupe/sources/pixelSource.ts:50 (densityOf)
- scenario: A captured canvas keeps its 100 CSS px display width while its backing width changes from 100 to 200. Before the next capture, drawSourceLens and capturePixels still read the previous 100 px frame, but the lens label says Pixels 2× because it reads canvas.width. The frame being displayed and sampled is still 1×.
- evidence: read
- severity: low
- fix:
- size: line
- cause: label reads the live backing size instead of the captured frame size
- confidence: sure

## Each update can start another permanent paint loop for the same cell

- where: packages/labkit/src/loupe/sources/frameCell.ts:47 (attachFrameCell)
- scenario: The browser fixture lensOver passes a requestAnimationFrame wrapper to createPixelSource and updates the attached reticle. Each update queues run in addition to the continuous chain already queued. Both callbacks now paint and each schedules itself. With repeated pointer moves, the lens accumulates one extra paint every frame per update until detach.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: one outstanding frame per cell depends on incidental scheduler deduplication
- confidence: sure

## A retained frame scheduler keeps accepting callbacks after unmount

- where: packages/labkit/src/loupe/sources/useFrameSchedule.ts:7 (useFrameSchedule)
- scenario: A host constructs a public pixel or stack source with the hook's callback and keeps the source after the scheduler's component unmounts. A later attach queues its paint into due, but useVisibleRaf declines every request after cleanup. Detaching removes the canvas while the queued closure still holds it. Repeated attach/detach cycles accumulate distinct unconsumed callbacks in the retained source's scheduler. Even a single pending callback survives cleanup if the caller retains the scheduler.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the callback queue has no lifecycle cleanup or guard
- confidence: sure

## Scene polling misses a replacement scene with an unchanged camera

- where: packages/labkit/src/loupe/sources/sceneSource.tsx:102 (follow)
- scenario: A host uses createSceneSource with onFrame and a live spec getter, and swaps the current scene outside React while keeping the same camera thunk and coordinates. The lens is already parked. The polling loop compares only camera coordinates so the portal remains subscribed to and displays the old scene until the lens moves or an explicit refresh occurs. A swap to a static View also clears seen without refreshing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the watcher tracks camera coordinates alone
- confidence: sure

## A mounted stack surface is considered available before it has a drawable element

- where: packages/labkit/src/loupe/sources/stackSource.ts:83 (createStackSource)
- scenario: A stack source is built over a live getter. During replacement or ref detachment the getter can still return the old context value with surface.element.current cleared. Resolution still selects that source, but attach clears its cell and capture returns NO_STACK. A usable fallback is skipped while the surface is detached.
- evidence: read
- severity: low
- fix:
- size: line
- cause: status checks only the surface object
- confidence: sure

## A pixel-producing source can typecheck without its required capture method

- where: packages/labkit/src/loupe/sources/lensSource.ts:49 (LensSource)
- scenario: A host supplies its own Pixels implementation with attach and produces set to pixels but omits capture. It satisfies LensSource and ordinary source resolution selects it, but enabling the grid or Difference reports NO_CAPTURE. The documented required method can be enforced on the pixel-producing variant before the source is accepted.
- evidence: read
- severity: low
- fix: packages/labkit/src/loupe/sources/stackSource.ts, packages/labkit/src/loupe/regions/routedSource.ts
- size: design
- cause: capture is optional across both output variants
- confidence: sure

## Files read

packages/labkit/src/loupe/sources/canvasHold.ts
packages/labkit/src/loupe/sources/captureRect.ts
packages/labkit/src/loupe/sources/frameCell.ts
packages/labkit/src/loupe/sources/lensSource.ts
packages/labkit/src/loupe/sources/pixelSource.ts
packages/labkit/src/loupe/sources/relay.ts
packages/labkit/src/loupe/sources/renderSource.tsx
packages/labkit/src/loupe/sources/sampling.ts
packages/labkit/src/loupe/sources/sceneSource.tsx
packages/labkit/src/loupe/sources/stackSource.ts
packages/labkit/src/loupe/sources/useFrameSchedule.ts

<!-- done: 9 findings, files read: 11 -->
