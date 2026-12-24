## Zoom-out fit changes a stretched view even when the bounds already fit
- where: packages/core/src/core/viewport/fitViewToBounds.ts:116 (fitViewToBounds)
- scenario: Fit a 100 × 100 box in a 400 × 100 viewport with zero padding, default contain mode, zoom 'out', and current scale (3, 0.5). The box already fits at 300 × 50, but X drops to 1 because the uniform contain scale is used as the cap on both axes. The fit should keep the current scale where the box fits.
- evidence: read
- severity: medium
- fix: packages/core/src/core/viewport/fitViewToBounds.ts
- size: function
- cause: uniform fit cap applied before testing the current scales against the available axes
- confidence: sure

## A second move can discard nearly the entire measured throw
- where: packages/core/src/core/viewport/createVelocityTracker.ts:34 (createVelocityTracker.getVelocity)
- scenario: Record a starting sample at 0 ms, a 90 px delta at 90 ms and a 1 px delta at 101 ms, then release at 101 ms. Almost all 91 px of movement occurred in the last 100 ms, but the two samples in that window make the tracker discard the 90 px delta and return only 1/11 px/ms. Immediately before the last sample the same motion reports 1 px/ms. The window should account for the part of the first interval inside it.
- evidence: read
- severity: medium
- fix: packages/core/src/core/viewport/createVelocityTracker.ts
- size: function
- cause: sample-count-dependent interval selection
- confidence: sure

## The documented canvas origin shifts pointer coordinates on a bordered canvas
- where: packages/core/src/core/viewport/clientToWorld.ts:9 (clientToWorld)
- scenario: Follow the whole-canvas parameter guidance and pass getBoundingClientRect() for an identity-view canvas with a 4 px border. A pointer at the first drawn pixel maps to world (4, 4) instead of (0, 0). For an inset viewport on a canvas shown at 2× CSS scale, its CSS-pixel offset also needs to be scaled before adding it to the client origin. Document the content box and the units of the offset.
- evidence: read
- severity: low
- fix: packages/core/src/core/viewport/clientToWorld.ts
- size: line
- cause: origin documentation uses the border box and leaves the viewport offset units implicit
- confidence: sure

## A coast started by a cancellation callback can be silently overwritten
- where: packages/core/src/core/viewport/useDecayLoop.ts:189 (useDecayLoop.start)
- scenario: Coast A has an onEnd that starts coast C when canceled. Starting B cancels A and runs that callback synchronously. C installs its mix and requests a frame, then the outer start installs B over C. C receives no cancellation notification and its mix is never closed by the hook. A replacement must keep one owned coast and end every displaced coast exactly once.
- evidence: read
- severity: medium
- fix: packages/core/src/core/viewport/useDecayLoop.ts
- size: function
- cause: replacement writes the coast ref after invoking a reentrant callback
- confidence: sure

## An unmount callback can start a coast after teardown has cleared the current one
- where: packages/core/src/core/viewport/useDecayLoop.ts:213 (useDecayLoop)
- scenario: A coast's onEnd starts another coast as it would after a normal cancel. Unmount invokes that same callback after closing and clearing the previous mix. The callback creates a new mix during cleanup, with no further cleanup to close it or deliver its cancellation.
- evidence: read
- severity: low
- fix: packages/core/src/core/viewport/useDecayLoop.ts
- size: function
- cause: start remains enabled during unmount cancellation
- confidence: sure

## Files read

packages/core/src/core/viewport/checkInertia.ts
packages/core/src/core/viewport/clampView.ts
packages/core/src/core/viewport/clientToWorld.ts
packages/core/src/core/viewport/createVelocityTracker.ts
packages/core/src/core/viewport/fitSize.ts
packages/core/src/core/viewport/fitViewToBounds.ts
packages/core/src/core/viewport/homeView.ts
packages/core/src/core/viewport/interpolateView.ts
packages/core/src/core/viewport/parallax.ts
packages/core/src/core/viewport/sceneNodeClientRect.ts
packages/core/src/core/viewport/screenSlop.ts
packages/core/src/core/viewport/useCanvasSize.ts
packages/core/src/core/viewport/useDecayLoop.ts
packages/core/src/core/viewport/useFitOnce.ts
packages/core/src/core/viewport/useNodeOverlayFrame.ts
packages/core/src/core/viewport/useVelocityTracker.ts
packages/core/src/core/viewport/useViewAnimation.ts
packages/core/src/core/viewport/view.ts
packages/core/src/core/viewport/viewTransform.ts
packages/core/src/core/viewport/viewportWorldRect.ts
packages/core/src/core/viewport/wheelHandler.ts
packages/core/src/core/viewport/zoomAt.ts
packages/core/src/core/viewport/zoomBounds.ts

<!-- done: 5 findings, files read: 23 -->
