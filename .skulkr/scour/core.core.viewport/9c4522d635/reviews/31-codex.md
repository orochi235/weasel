## Zoom-out fitting can leave bounds clipped
- where: packages/core/src/core/viewport/fitViewToBounds.ts:120 (fitViewToBounds)
- scenario: Fit a 200 × 100 box into a 100 × 100 viewport with zero padding, a 1× current view, and `mode: 'fill', zoom: 'out'`. The box fails the fit check, but the fill ratio is 1, so the returned view leaves half the box outside the viewport. The documented zoom-out fit needs a 0.5× scale to make the box fit.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: zoom-out fallback uses the covering ratio
- confidence: sure

## Start-anchored fits can place the entire object beyond the viewport
- where: packages/core/src/core/viewport/fitViewToBounds.ts:132 (fitViewToBounds)
- scenario: Fit a 200 × 200 box into a 12 × 100 panel with `anchor: 'start'` and the default padding and zoom limits. The fit reserves at least 1 px on the narrow axis, but placement puts the leading edge at x = 16 in a viewport ending at x = 12. Even an overflowing box should show its leading edge inside the panel.
- evidence: read
- severity: low
- fix:
- size: function
- cause: placement uses the full padding after sizing limits it
- confidence: sure

## A slow release outside a pan bound skips the return to the edge
- where: packages/core/src/core/viewport/useDecayLoop.ts:198 (useDecayLoop)
- scenario: Configure hand-tool inertia with `boundary: 'spring', bounds: { minX: 0 }`, drag the camera to x = −20, hold still, then release. The drag action passes the outside position and zero release velocity. The loop reports `end` immediately and leaves the camera outside, although its boundary contract brings an outside release that is heading nowhere back to the edge.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: speed cutoff precedes the outside-bound check
- confidence: sure

## Unmount leaves independently scheduled camera motion writing to the old channel
- where: packages/core/src/core/viewport/useViewAnimation.ts:120 (useViewAnimationOn)
- scenario: Mount a camera runner with a shared animator and use the documented `viewTarget` to schedule a shake. Unmount the runner while the animator remains mounted. Cleanup cancels only the runner's private key, so the shake keeps the target and channel alive and calls the old channel setter on subsequent frames. Motion targeting that channel should end when the runner unmounts.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unmount uses the public single-key stop operation
- confidence: sure

## Wheel zoom can move against the wheel direction outside the zoom limits
- where: packages/core/src/core/viewport/wheelHandler.ts:55 (wheelZoom)
- scenario: Fit a small scene at 10× with a custom fit limit, then feed a Cmd+wheel zoom-in sample of `deltaY: -100` to the public `viewAfterWheel` reducer with the default wheel limits. It jumps out to 8×. The canvas's `viewport.zoom` wheel action widens the clamp to include the current scale, so the same input holds at 10×.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: pure wheel zoom skips the gesture clamp widening
- confidence: sure

## A backward clock step discards the velocity of an active drag
- where: packages/core/src/core/viewport/createVelocityTracker.ts:45 (createVelocityTracker)
- scenario: The momentum behavior uses `Date.now()` by default. If the system clock steps back a second after the drag begins, the next move samples and release can all have timestamps earlier than the retained initial sample. The old sample also prevents pruning from advancing. The tracker computes a negative interval and returns zero even when the node was still moving at release.
- evidence: read
- severity: low
- fix: packages/core/src/animation/behaviors/momentum.ts
- size: function
- cause: timestamp ordering assumes a monotonic clock
- confidence: sure

## A subpixel viewport is enlarged before its fit is calculated
- where: packages/core/src/core/viewport/fitSize.ts:54 (fitSize)
- scenario: Fit 2 × 2 content with zero padding into a fractional layout size of 0.5 × 100 CSS px. `fitSize` computes 0.5× zoom and clips the 1 px drawing on both sides. `fitZoom` and `fitViewToBounds` use the available half pixel and return 0.25× under the same limits.
- evidence: read
- severity: low
- fix:
- size: line
- cause: padding floor exceeds the actual viewport dimension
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

<!-- done: 7 findings, files read: 23 -->
