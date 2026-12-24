## Zoom-out uses the selected fit ratio even when it violates the zoom-out contract
- where: packages/core/src/core/viewport/fitViewToBounds.ts:119 (fitViewToBounds)
- scenario: With a 200 × 100 viewport, a 100 × 100 box, zero padding, and current scale {x: 2, y: 1} from a stretch fit, a default contain fit with zoom 'out' reduces x to 1 even though the box already fits. In the other direction, a 200 × 100 box in a 100 × 100 viewport with mode 'fill', zoom 'out', and current scale 1 stays cropped even though zoom 0.5 would fit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: selected-mode ratios stand in for per-axis fit checks
- confidence: sure

## A cancellation callback can leave a replaced coast open
- where: packages/core/src/core/viewport/useDecayLoop.ts:189 (start)
- scenario: Start coast A whose onEnd('cancel') starts B, then call start(C). Cancel detaches and closes A, A's callback installs B, and the outer start overwrites coastRef with C. B receives no end notification and its mix never goes through close.
- evidence: read
- severity: low
- fix:
- size: function
- cause: replacement writes after a reentrant callback
- confidence: sure

## The documented canvas origin offsets pointer positions on bordered canvases
- where: packages/core/src/core/viewport/clientToWorld.ts:10 (clientToWorld)
- scenario: Follow the whole-canvas instruction and pass getBoundingClientRect() for a canvas with a 4 px border. With an identity view, the first pixel of drawing content maps to (4, 4) instead of (0, 0). The drawing origin is contentBoxOf(canvas) even when no ancestor scaling is active.
- evidence: read
- severity: low
- fix:
- size: line
- cause: documentation specifies the border-box origin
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

<!-- done: 3 findings, files read: 23 -->
