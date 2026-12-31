## fitSize can crop content in a subpixel viewport
- where: packages/core/src/core/viewport/fitSize.ts:54 (fitSize)
- scenario: A CSS layout can measure a viewport at 0.5 × 10 px. Fitting 1 × 1 content with zero padding and default zoom limits returns zoom 1 and panX -0.25, cropping half the content horizontally. The documented fit should return zoom 0.5. fitViewToBounds already caps its padding floor at the actual viewport size.
- evidence: read
- severity: low
- fix: packages/core/src/core/viewport/fitSize.ts
- size: line
- cause: available size floored above actual viewport size
- confidence: sure

## Start-anchored fits can put all content outside a narrow viewport
- where: packages/core/src/core/viewport/fitViewToBounds.ts:131 (fitViewToBounds)
- scenario: Fit a 200 × 200 box into a 10 × 100 viewport using default padding and minimum zoom with anchor 'start'. The fitted box is 20 px wide, so placement puts its first edge at x=16 and draws none of it inside the viewport. The same fit already reduces the effective horizontal padding to 4.5 px when it computes available width, which would leave a visible slice.
- evidence: read
- severity: medium
- fix: packages/core/src/core/viewport/fitViewToBounds.ts
- size: line
- cause: placement uses raw padding after sizing reduces it
- confidence: sure

## Live-position decay can bounce off an edge the camera never reached
- where: packages/core/src/core/viewport/useDecayLoop.ts:148 (useDecayLoop)
- scenario: Coast right from x=95 at 1 unit/ms toward maxX=100 with boundary 'bounce'. After the first frame cues the glide, a separate writer moves the camera back to x=50 before the next 16 ms frame. The tick first advances the old glide past x=100 and reflects its velocity. It then notices x=50 and re-cues with that reflected velocity, sending the camera left even though the live position is well clear of the edge.
- evidence: read
- severity: medium
- fix: packages/core/src/core/viewport/useDecayLoop.ts
- size: function
- cause: stale-position boundary processing precedes live-position reconciliation
- confidence: sure

## Gradient handles project parallax nodes through the wrong camera
- where: packages/core/src/core/viewport/useNodeOverlayFrame.ts:88 (useNodeOverlayFrame)
- scenario: Put a node with a local linear gradient on a parallax layer with pan=0 and the default origin, then open SceneGradientHandles and pan the camera 100 units at scale 1. The node stays fixed, but the hook projects its frame through the outer view and moves the handles 100 px left. Dragging a handle also inverts the outer view instead of the view that draws the node.
- evidence: read
- severity: medium
- fix: packages/core/src/core/viewport/useNodeOverlayFrame.ts
- size: function
- cause: projection ignores the node's layer camera
- confidence: sure

## Render-time projection can publish fallback state from an abandoned render
- where: packages/core/src/core/viewport/useNodeOverlayFrame.ts:105 (useNodeOverlayFrame)
- scenario: Render a local gradient with a stable getView thunk at scale 1. Change its live camera to scale 2 and begin a render that reaches GradientHandles but suspends farther down the tree. GradientHandles calls toScreen during render, so remember stores the scale-2 view in the cache shared with the committed callbacks. If the camera then flattens before another render commits, those callbacks fall back to scale 2. The insertion effect that publishes committed readings never ran for the abandoned render.
- evidence: read
- severity: low
- fix: packages/core/src/core/viewport/useNodeOverlayFrame.ts
- size: design
- cause: projection callbacks mutate committed fallback state during render
- confidence: sure

## Unmount leaves additive view animations writing through the retired channel
- where: packages/core/src/core/viewport/useViewAnimation.ts:120 (useViewAnimationOn)
- scenario: A parent keeps a shared animator alive and starts the documented additive nudge on a child's viewTarget. Unmount the child before the nudge ends. Cleanup calls api.stop(), which only cancels the runner's keyed animation. The remaining nudge keeps the target and channel alive and continues calling the unmounted child's setter. A repeating animation can keep doing so indefinitely.
- evidence: read
- severity: medium
- fix: packages/core/src/core/viewport/useViewAnimation.ts
- size: function
- cause: unmount cleanup uses the public stop that preserves additive animations
- confidence: sure

## The wheel reducer can zoom opposite to the viewport action
- where: packages/core/src/core/viewport/wheelHandler.ts:54 (wheelZoom)
- scenario: Start at scale 0.05 after a fit with a lower minimum, then feed positive deltaY to Ctrl+wheel with the default wheel clamp. The viewport.zoom action widens its clamp and stays at 0.05. viewAfterWheel sends the same sample through wheelZoom's strict clamp and zooms in to 0.1 on a zoom-out gesture.
- evidence: read
- severity: medium
- fix: packages/core/src/core/viewport/wheelHandler.ts, packages/core/src/interactions/actions/defaults/viewportZoom.ts
- size: function
- cause: the action widens the gesture clamp outside the shared wheel helper
- confidence: sure

## A live view thunk leaves the rendered overlay behind on uncontrolled pan
- where: packages/core/src/core/viewport/useNodeOverlayFrame.ts:77 (useNodeOverlayFrame)
- scenario: Follow the hook's documented uncontrolled SceneCanvas setup and give SceneGradientHandles the canvas handle's getView. Pan 100 px without changing the scene or container size. GradientHandles computes its SVG coordinates during render, and the hook subscribes only to scene mutations and overrides, so the drawn handles stay at the old coordinates. Their next pointer projection reads the new camera, so editing uses a different frame from the visible handles. The canvas exposes subscribeView for camera-only writes.
- evidence: read
- severity: medium
- fix: packages/core/src/core/viewport/useNodeOverlayFrame.ts, packages/ui-canvas/src/components/SceneGradientHandles/SceneGradientHandles.tsx
- size: design
- cause: live camera reads lack change notifications
- confidence: sure

## A tied last timestamp can still fling after a full sampling window at rest
- where: packages/core/src/core/viewport/createVelocityTracker.ts:54 (createVelocityTracker)
- scenario: viewportDragPan records performance.now(), so successive moves can share a timestamp on clocks with reduced timer precision. With the default 100 ms window, record at 0 ms, then at 10 ms, then record another 10 px at 10 ms. Release at 110 ms. The positive-duration sample contributes zero, but the tied sample contributes all 10 px, producing 0.1 px/ms and clearing the default 0.01 coast threshold after a full window without movement.
- evidence: read
- severity: low
- fix: packages/core/src/core/viewport/createVelocityTracker.ts
- size: line
- cause: zero-duration deltas count at the expired window boundary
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

<!-- done: 9 findings, files read: 23 -->
