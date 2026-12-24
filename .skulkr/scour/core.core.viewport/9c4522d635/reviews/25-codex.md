## Zoom-out fitting shrinks an axis that already fits
- where: packages/core/src/core/viewport/fitViewToBounds.ts:119 (fitViewToBounds)
- scenario: Fit a 100 × 50 selection into 200 × 200 with zero padding and current scale {x: 4, y: 3}, using zoom 'out' and default contain mode → x needs to drop to 2, but y is also reduced to 2 even though the full height already fits at 3. The documented 'out' policy preserves the current scale where the bounds fit.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: uniform fit scale applied as a cap before testing whether the existing scale fits
- confidence: sure

## The documented canvas origin offsets coordinates on a bordered canvas
- where: packages/core/src/core/viewport/clientToWorld.ts:9 (clientToWorld)
- scenario: Follow the parameter documentation and pass the bounding rect of a canvas with a 4 px border and identity view → the first pixel of drawn content maps to (4, 4) instead of (0, 0). The routing inverse uses the content-box origin even when there is no ancestor transform.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: documentation identifies the border box as the drawing origin
- confidence: sure

## A coast started by a cancellation callback loses its cleanup
- where: packages/core/src/core/viewport/useDecayLoop.ts:189 (useDecayLoop start)
- scenario: Start coast A with an onEnd callback that starts a follow-up coast C when interrupted, then call start for coast B → cancel clears A and invokes its callback synchronously, C installs its mix and schedules a frame, and the outer start overwrites C with B. C's mix never receives close and its own onEnd never receives 'cancel', though a new start is documented to cancel the previous coast.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: start installs state after running a callback that can start another coast
- confidence: sure

## Shift wheel suppresses scrolling on a vertical-only viewport
- where: packages/core/src/core/viewport/wheelHandler.ts:64 (wheelPan)
- scenario: Send a mouse wheel sample with deltaX 0 and deltaY 40 while holding Shift to a viewport whose pan axis is 'y' → the swap zeros screenY, and the lock discards screenX, so nothing moves. With the documented axis-lock precedence, the y-locked viewport should consume the original vertical delta.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: swap applied before the vertical axis lock
- confidence: sure

## The documented wheel anchor drifts under an ancestor scale
- where: packages/core/src/core/viewport/wheelHandler.ts:27 (WheelInput)
- scenario: Use viewAfterWheel in a canvas shown at 2× by an ancestor transform and follow the docs by subtracting the client rect's left from a pointer 100 client pixels inside → the reducer holds the world point at canvas pixel 100 instead of 50. From unit zoom, a 1.1× step moves the originally pointed-at world position 10 client pixels away from the pointer.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: anchor documentation omits the content inset and client-to-layout scale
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
