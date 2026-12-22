## A camera with no tap callback still takes presses for taps
- where: packages/labkit/src/canvas/CameraInput.tsx:226 (CameraDispatch)
- scenario: Mount a CanvasStack with drag and pinch disabled, leave tap at its default, and omit onHitTest. A press on ordinary overlay content still opens a captured gesture and routes the click to a tap action with no callback. The press should reach the content when the camera has no tap to report.
- evidence: read
- severity: medium
- size: function
- cause: tap routing ignores callback availability
- confidence: sure

## HostActions drops its pointer opt-in when joining a camera
- where: packages/labkit/src/canvas/HostActions.tsx:51 (CameraJoin)
- scenario: Register a drag-bound action with pointer enabled on the CanvasStack element while the camera has drag, touch pinch, tap and home disabled. CameraJoin registers the action, but the camera dispatcher leaves its pointer channel off, so dragging never invokes it.
- evidence: read
- severity: medium
- fix: packages/labkit/src/canvas/CameraInput.tsx
- size: design
- cause: joined registrations never request the pointer channel
- confidence: sure

## A forwarded wheel can be consumed by an ancestor before it reaches the camera
- where: packages/labkit/src/canvas/CameraWheelContext.ts:24 (copyForCamera)
- scenario: Nest a camera inside a host dispatcher whose wheelFirst returns true and whose action handles the wheel. Forward a wheel from a portalled annotation to the camera. The synthetic event still traverses the camera's ancestors during capture, so the host can consume it before the intended camera receives it. The wheel slot promises delivery to the chosen camera alone.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/wheel.ts
- size: design
- cause: non-bubbling events still traverse the capture phase
- confidence: sure

## Switching the orbit viewport rebases zoom without moving the camera
- where: packages/labkit/src/canvas/Orbit.tsx:243 (OrbitDispatch)
- scenario: Mount an Orbit without a home callback, read its zoom at distance 10, then dolly to distance 5. If the scene moves into a replacement viewport, the camera stays at distance 5 but the zoom adapter is rebuilt and its first read uses 5 as the baseline. The zoom goes from 200% to 100% on a DOM swap.
- evidence: read
- severity: medium
- size: function
- cause: zoom baseline lives in an adapter keyed on viewport identity
- confidence: sure

## Orbit applies its touch policy to overlay controls
- where: packages/labkit/src/canvas/Orbit.tsx:113 (Orbit)
- scenario: Use the default viewport and drag policy and put a vertically scrollable inspector in the overlay. Orbit claims touch-action none on the enclosing host, so a swipe in the overlay cannot scroll as normal when the browser intersects the host policy with the gesture target's policy. The canvas guide specifies that touch policy applies to what the camera draws and leaves its overlay alone.
- evidence: read
- severity: medium
- fix: packages/labkit/src/canvas/Orbit.less
- size: design
- cause: touch policy is claimed on the common content and overlay ancestor
- confidence: likely

## Files read

packages/labkit/src/canvas/CameraInput.tsx
packages/labkit/src/canvas/CameraWheelContext.ts
packages/labkit/src/canvas/CanvasStack.less
packages/labkit/src/canvas/CanvasStack.stories.tsx
packages/labkit/src/canvas/CanvasStack.tsx
packages/labkit/src/canvas/CanvasStackContext.ts
packages/labkit/src/canvas/HostActions.tsx
packages/labkit/src/canvas/LinkedCursor.less
packages/labkit/src/canvas/LinkedCursor.tsx
packages/labkit/src/canvas/Orbit.less
packages/labkit/src/canvas/Orbit.tsx

<!-- done: 5 findings, files read: 11 -->
