## Zoom-out fitting reduces an axis even when the bounds already fit
- where: packages/core/src/core/viewport/fitViewToBounds.ts:115 (fitViewToBounds)
- scenario: Fit 200×100 bounds into a 400×400 canvas with zero padding, current scale {x: 1, y: 3}, and zoom 'out'. The current image is 200×300 and already fits. The default contain candidate is 2 on both axes, so the function returns {x: 1, y: 2}, changing the aspect ratio and zooming out unnecessarily.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: uniform fit candidate used as a per-axis cap before checking the current footprint
- confidence: sure

## A 1 ms release delay can launch a throw after the drag has stopped
- where: packages/core/src/core/viewport/createVelocityTracker.ts:34 (getVelocity)
- scenario: The viewportDragPan action records moves ending at 0, 50, and 100 ms. The last two deltas are 40 px and 0 px as the pointer comes to rest horizontally. Release at 150 ms averages the 0 px final delta over 100 ms. Release at 151 ms instead pulls in the 40 px delta and reports 40/151 px/ms, enough to start a coast. Waiting longer at rest should not recover older movement and launch a fling.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: moving the sample window forward switches to a longer history when only one sample remains
- confidence: sure

## Replacing a coast can silently discard a coast started by its cancellation callback
- where: packages/core/src/core/viewport/useDecayLoop.ts:189 (start)
- scenario: Start coast A with an onEnd('cancel') handler that starts coast C, such as a return-to-bounds motion. Start B while A is active. B cancels A, A's callback starts C, and B then overwrites C in coastRef. C's mix is never closed and its onEnd never fires. Both callback-started and caller-started coasts should have their lifecycle resolved.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: replacement writes coastRef after invoking a reentrant cancellation callback
- confidence: sure

## An overlay forgets the last valid mapping while the camera moves between renders
- where: packages/core/src/core/viewport/useNodeOverlayFrame.ts:96 (mapping)
- scenario: Use the documented uncontrolled camera getter. Commit an overlay at x=0, pan the live camera to x=100, and briefly remove the node before the overlay projects again. A retained projection callback falls back to the x=0 mapping even though x=100 was the last valid camera while the node existed. An overlay needs a valid snapshot at the point it promises to preserve, or the contract should describe the fallback as the last sampled mapping.
- evidence: read
- severity: low
- fix:
- size: design
- cause: fallback snapshots update only at commit or projection
- confidence: sure

## The documented client origin shifts points on a bordered canvas
- where: packages/core/src/core/viewport/clientToWorld.ts:9 (clientToWorld)
- scenario: Follow the whole-canvas guidance and pass canvas.getBoundingClientRect() for an unscaled canvas with a 4 px border. The top-left drawing pixel maps to (4, 4) under the identity view. Through clientToCanvas on the same element it maps to (0, 0). The client origin needs to come from contentBoxOf even when an ancestor transform is absent.
- evidence: read
- severity: low
- fix:
- size: line
- cause: parameter documentation identifies the border box as the drawing origin
- confidence: sure

## Fit treats a backward rectangle as empty or line-shaped
- where: packages/core/src/core/viewport/fitViewToBounds.ts:74 (fitViewToBounds)
- scenario: Fit a region defined by a drag from (200, 150) to (100, 50), using the kit's signed-extent marquee convention documented in core/geometry/regionHit.ts. The bounds {x: 200, y: 150, width: -100, height: -100} return null, so the caller may reset the camera. The same drawn rectangle with positive extents fits normally. Giving the backward rectangle a nonzero rotation also sends it through an AABB that restores its extents.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: extent normalization only runs on the framed path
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

<!-- done: 6 findings, files read: 23 -->
