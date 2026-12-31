## Size fitting allocates more space than a subpixel viewport has
- where: packages/core/src/core/viewport/fitSize.ts:54 (fitSize)
- scenario: A viewport in a collapsing pane measures 0.5 × 100 CSS px and fits a 1 × 1 unit box with zero padding. fitSize uses 1 px of horizontal room, returns zoom 1 and places half the box outside the viewport. fitZoom and fitViewToBounds both return zoom 0.5 for the same dimensions with zero padding.
- evidence: read
- severity: low
- fix: packages/core/src/core/viewport/fitSize.ts
- size: line
- cause: padding floor exceeds the viewport
- confidence: sure

## A live pan moved away from a wall can still stop at the old wall
- where: packages/core/src/core/viewport/useDecayLoop.ts:148 (tick)
- scenario: Coast right toward maxX=100 with boundary 'stop' and a live position reader. After a tick displays x=95, a keyboard pan moves the view back to x=50. If the next frame's travel would have crossed 100 from 95, tick advances the old glide into the wall before reading x=50. Recue then copies its stopped x velocity, so the coast ends at 50 despite having room to continue.
- evidence: read
- severity: medium
- fix: packages/core/src/core/viewport/useDecayLoop.ts
- size: function
- cause: boundary integration precedes the live position check
- confidence: sure

## A drag released outside its inertia bounds can skip the promised return
- where: packages/core/src/core/viewport/useDecayLoop.ts:198 (start)
- scenario: viewport.dragPan accepts a hand-tool configuration with boundary 'stop' and maxX=100. Drag to x=120, pause for more than 100 ms and release. The tracker returns zero velocity and start ends before constructing the bounded glide, leaving the view outside the edge even though the documented outside-release behavior calls for returning to it.
- evidence: read
- severity: medium
- fix: packages/core/src/core/viewport/useDecayLoop.ts
- size: function
- cause: speed threshold bypasses boundary recovery
- confidence: sure

## Node overlays drift off artwork on parallax layers
- where: packages/core/src/core/viewport/useNodeOverlayFrame.ts:90 (useNodeOverlayFrame)
- scenario: Put a gradient-filled node at x=100 on a layer with parallax pan=0 and pass the documented canvas getView thunk. With camera x=50 and unit scale, buildSceneTree draws the node at screen x=100 using the plane camera. The hook projects its handle to screen x=50 and maps a pointer over the visible handle into the wrong node coordinates.
- evidence: read
- severity: medium
- fix: packages/core/src/core/viewport/useNodeOverlayFrame.ts
- size: function
- cause: projection uses the outer camera for a parallax node
- confidence: sure

## A replacement started from a camera cancellation callback becomes untracked
- where: packages/core/src/core/viewport/useViewAnimation.ts:194 (cancel)
- scenario: A host uses Animator.watch to start a fallback camera tween when the current one emits cancel. Call stop() on the runner. cancelKey synchronously emits the event after removing the old tween, and the listener's animate call registers the fallback. When cancelKey returns, the outer cancel clears runningOn and targetRef, so isAnimating reports false and a second stop or unmount leaves the fallback writing the camera.
- evidence: read
- severity: medium
- fix: packages/core/src/core/viewport/useViewAnimation.ts
- size: function
- cause: runner state cleared after synchronous cancellation callbacks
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
