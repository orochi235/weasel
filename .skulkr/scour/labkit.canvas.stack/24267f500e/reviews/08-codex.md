## A camera without a tap handler still captures descendant clicks
- where: packages/labkit/src/canvas/CameraInput.tsx:228 (CameraDispatch)
- scenario: Render a CanvasStack overlay with a clickable non-form element, omit onHitTest, and opt out of drag and pinch to leave presses to the overlay. The default tap option still installs a click binding and enables pointer capture, so a press on a descendant can be captured by the host for a tap that calls nothing.
- evidence: read
- severity: medium
- size: function
- cause: tap binding and pointer channel enabled without a callback
- confidence: sure

## An inactive trial's first camera leaves its annotation wheel slot empty
- where: packages/labkit/src/canvas/CameraWheelContext.ts:64 (useCameraWheelSlot)
- scenario: With one trial's camera active, mount another trial with one camera and an annotation input box. The new camera joins its trial's empty list but does not claim the slot because the active scope belongs to the first trial. Wheeling over the new trial's portalled annotation takes the scroll fallback and never reaches its camera, even though wheeling directly over the camera would activate and zoom it.
- evidence: read
- severity: medium
- size: line
- cause: initial wheel ownership requires global input activation
- confidence: sure

## A forwarded wheel still reaches outer capture handlers
- where: packages/labkit/src/canvas/CameraWheelContext.ts:24 (copyForCamera)
- scenario: A trial camera sits inside a wheel-taking HostActions with wheelFirst enabled. A wheel over the trial's portalled annotation is copied to the camera. The synthetic event still travels down the ancestor capture path despite bubbles being false, and the outer dispatcher can cancel it before it reaches the camera. This lets a surface outside the annotation's DOM path take a wheel meant for the trial camera alone.
- evidence: read
- severity: medium
- size: design
- cause: DOM redispatch uses non-bubbling as isolation
- confidence: sure

## Orbit's built-in overlay inherits the camera's touch restriction
- where: packages/labkit/src/canvas/Orbit.tsx:113 (Orbit)
- scenario: Use Orbit's default viewport and put a scrollable overlay inside it. Default drag sets touch-action none on the wrapper containing both the scene and overlay, so a finger cannot natively scroll the overlay even if its own CSS enables scrolling. A CanvasStack attaches that policy to its drawing layer as the canvas guide specifies.
- evidence: read
- severity: medium
- size: function
- cause: shared scene and overlay wrapper owns touch-action
- confidence: sure

## HostActions requests pointer handling only when it owns the dispatcher
- where: packages/labkit/src/canvas/HostActions.tsx:54 (CameraJoin)
- scenario: Mount HostActions with pointer enabled and a click action on the host element of a wheel-only CanvasStack with drag, pinch and tap disabled. CameraJoin registers the action, but the camera's pointer channel stays off because the camera considers only its own gestures and contributions. The same click action works when HostActions is placed on a separate host.
- evidence: read
- severity: medium
- fix: packages/labkit/src/canvas/CameraInput.tsx
- size: design
- cause: pointer request discarded on the camera join path
- confidence: sure

## An unclaimed annotation wheel skips a scrollable element under the annotation
- where: packages/labkit/src/canvas/CameraWheelContext.ts:56 (useCameraWheelSlot)
- scenario: Put an annotation over scrollable trial content and configure its camera with wheel disabled or wheel set to mod. A plain wheel over the portalled input box reaches the camera slot, but the camera declines it. The handoff returns just because the slot exists, so its scroll-under path never runs and default scrolling starts from the portal instead of the covered content.
- evidence: read
- severity: medium
- fix: packages/labkit/src/annotations/wheelScroll.ts
- size: function
- cause: forwarding does not return whether the camera handled the wheel
- confidence: sure

## A contribution without pointer bindings turns on pointer capture
- where: packages/labkit/src/canvas/CameraInput.tsx:236 (CameraDispatch)
- scenario: Configure a camera with only wheel gestures and add a contribution with only a wheel binding or a dep. Its entry makes the pointer channel open and capture primary presses on non-control descendants. Clicks that previously reached interactive content can be retargeted despite the contribution having no use for them. Orbit uses the same entry-count condition.
- evidence: read
- severity: medium
- fix: packages/labkit/src/canvas/Orbit.tsx
- size: design
- cause: contribution presence used as evidence of pointer bindings
- confidence: sure

## HostActions can join a registry other than the camera's
- where: packages/labkit/src/canvas/HostActions.tsx:109 (HostActions)
- scenario: Under a CanvasStack, render an InputScope containing HostActions whose hostRef points to the stack's element. CameraContext still identifies the stack's element, so HostActions chooses CameraJoin, but the registry it passes is the nearer child scope's. Actions registered there are invisible to the stack's dispatcher, which routes from its own scope.
- evidence: read
- severity: medium
- fix: packages/labkit/src/canvas/cameraScope.tsx, packages/labkit/src/canvas/CanvasStack.tsx, packages/labkit/src/canvas/Stage.tsx
- size: design
- cause: matching the camera's element without using its registry
- confidence: sure

## Orbit detaches its public host ref on ordinary camera updates
- where: packages/labkit/src/canvas/Orbit.tsx:158 (Orbit)
- scenario: Pass an object hostRef and render a child overlay that reads it in a layout effect after view changes, for example to position chrome during drag. Each new view creates a new callback ref. React detaches the old callback during mutation, then runs descendant layout effects before it attaches the div's new ref, so the overlay sees null on updates even though the host never moved.
- evidence: read
- severity: low
- size: line
- cause: unstable host callback ref
- confidence: sure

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

<!-- done: 9 findings, files read: 11 -->
