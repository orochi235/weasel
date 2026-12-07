## HostActions can overwrite the camera's dispatcher dependencies
- where: packages/labkit/src/canvas/HostActions.tsx:47 (HostDispatch)
- scenario: Mount HostActions on a Stage or CanvasStack host. Although its dispatcher is disabled, useGestureDispatcher still registers its own keymaps and dispatchTrace in the camera's dep scope. When this registration is on top, actions and diagnostic chrome reading those deps get the idle hook's stack and trace instead of the ones used by the live dispatcher.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: disabled dispatcher still publishes dependencies
- confidence: sure

## HostActions treats two missing elements as a shared camera host
- where: packages/labkit/src/canvas/HostActions.tsx:72 (useOnCameraElement)
- scenario: Keep HostActions mounted while its host and its enclosing camera host are conditionally absent. Both refs read null, so the actions join the camera scope. When separate host elements are later attached using the same ref objects and camera context, the comparison does not run again and no dispatcher attaches to the intended host.
- evidence: read
- severity: low
- fix:
- size: function
- cause: nullable identity comparison cached by ref object
- confidence: sure

## The wheel slot keeps forwarding to an inactive camera
- where: packages/labkit/src/canvas/CameraWheelContext.ts:29 (useCameraWheelSlot)
- scenario: With a stage and a separate HostActions input scope on the trial, activate the stage and then activate the non-camera host. The stage's scope is now inactive, but its callback remains in the slot and a wheel over a portalled annotation still dispatches to that stage.
- evidence: read
- severity: low
- fix:
- size: line
- cause: inactive owner never relinquishes slot
- confidence: sure

## Vertical-only scaling changes the stage measurements used by CanvasStack
- where: packages/labkit/src/canvas/CanvasStack.tsx:99 (useMeasuredBox)
- scenario: A parent displays a 300×200 stack at scaleY(2). The client width still equals the layout width, so the stack reports a 400px layout height, styles its canvases to 400px, and resolves a bottom-origin frame at y=400. The parent clips the result to the original 200px layout height, so content near that origin is out of view.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: transform detection uses width alone
- confidence: sure

## A transform-only magnification leaves the canvas backing store undersampled
- where: packages/labkit/src/canvas/CanvasStack.tsx:114 (useMeasuredBox)
- scenario: Toggle a wrapper from scale(1) to scale(2) with a CSS class while the viewport and stack layout size stay fixed. The ResizeObserver and window resize listener never call update, so the canvas keeps its old pixel density and appears magnified and blurry until an unrelated measurement.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: measurement triggers omit same-document transform changes
- confidence: sure

## CanvasStack never reports a resize to zero by zero
- where: packages/labkit/src/canvas/CanvasStack.tsx:204 (CanvasStack)
- scenario: After a 300×200 stack is measured, collapse both dimensions to zero. The measurement and backing stores update, but onResize never receives the new size, leaving a consumer's viewport state at 300×200 despite the callback contract.
- evidence: read
- severity: low
- fix:
- size: line
- cause: initial zero-size guard also skips real collapses
- confidence: sure

## Nested 2D cameras route viewport actions to the wrong view
- where: packages/labkit/src/canvas/CameraInput.tsx:219 (CameraDispatch)
- scenario: Render a CanvasStack inside a Stage. Both dispatchers mount, but CameraScope reuses the Stage scope, where both publish the same view and rootView dep names and register the same viewport action IDs. After the inner camera mounts, a drag on the outer Stage outside the stack can pan the inner camera because the outer dispatcher's action resolves the shared view dep to the inner registration.
- evidence: read
- severity: medium
- fix: packages/labkit/src/canvas/cameraScope.tsx
- size: design
- cause: separate dispatchers share camera-specific dependency registrations
- confidence: sure

## A 2D camera captures pointer presses with every pointer gesture disabled
- where: packages/labkit/src/canvas/CameraInput.tsx:296 (CameraDispatch)
- scenario: Put custom clickable content in a Stage or CanvasStack and set drag, tap and pinch to false. A primary press on a div with an onClick handler and no control semantics still opens a dispatcher pointer session and captures the pointer on the camera host. The browser retargets the subsequent click away from the content despite the opt-out.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pointer channel remains enabled without pointer bindings
- confidence: sure

## Separate 2D cameras publish indistinguishable pointer origins
- where: packages/labkit/src/canvas/CameraInput.tsx:305 (CameraDispatch)
- scenario: Put two CanvasStacks under one pointer provider and move across the first. The second stack's LinkedCursor regards the publication as its own because both use the stage ID, so it suppresses the crosshair. Unmounting a stack that previously published can also clear the surviving stack's current pointer because the publisher's cleanup compares only the ID.
- evidence: read
- severity: medium
- fix: packages/labkit/src/canvas/LinkedCursor.tsx, packages/labkit/src/canvas/cameraScope.tsx
- size: design
- cause: shared constant used as per-camera owner identity
- confidence: sure

## LinkedCursor projects through the previous camera on a controlled view change
- where: packages/labkit/src/canvas/LinkedCursor.tsx:21 (LinkedCursor)
- scenario: Leave the pointer stationary over an overview, then set the controlled CanvasStack view from a button or keyboard shortcut. LinkedCursor renders using camera.view.get() before the new view is installed by the commit's insertion effect. The layers show the new view, but the crosshair can stay at the old screen position until a subsequent render or pointer publication.
- evidence: read
- severity: medium
- fix: packages/labkit/src/canvas/CameraInput.tsx, packages/labkit/src/canvas/CanvasStack.tsx, packages/labkit/src/canvas/Stage.tsx, packages/labkit/src/canvas/cameraScope.tsx
- size: design
- cause: render reads camera state updated only at commit
- confidence: sure

## Orbit claims home double-clicks when there is no home camera
- where: packages/labkit/src/canvas/Orbit.tsx:219 (OrbitDispatch)
- scenario: Render Orbit with no home prop, or with a home callback that returns null, and double-click the viewport. The dep substitutes the current view, so cameraHomeAction treats the gesture as handled and calls onViewChange with a clamped camera. A double-click that has no home destination should pass without calling the setter.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: fallback converts absent home into an actionable view
- confidence: sure

## Orbit removes a caller-owned touch attribute on teardown
- where: packages/labkit/src/canvas/Orbit.tsx:111 (Orbit)
- scenario: Attach Orbit to a caller-owned viewport with data-lk-touch="none", then unmount Orbit or move it to another viewport while the old element stays mounted. Orbit removes the old viewport's attribute, so its original touch policy is lost and the browser can take over its touch gestures.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cleanup discards the preexisting attribute
- confidence: sure

## A nested HostActions dispatcher can zoom the enclosing camera around the wrong point
- where: packages/labkit/src/canvas/HostActions.tsx:47 (HostDispatch)
- scenario: Inside a Stage, mount HostActions on a separate, inset panel with only hover actions. A plain wheel on the panel reaches the panel's dispatcher first. Its child registry inherits the Stage's zoom action and view dep, so it zooms the Stage using coordinates relative to the panel and stops the Stage's own wheel handler. The point under the cursor moves by an amount dependent on the panel's offset.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: standalone dispatcher inherits enclosing camera bindings
- confidence: sure

## HostActions calls onRegistry before its actions are registered
- where: packages/labkit/src/canvas/HostActions.tsx:40 (HostDispatch)
- scenario: Supply an onRegistry callback that synchronously looks up a supplied action to build a menu or capture its descriptor. The effect invokes the callback before the registration effect, so the callback sees no action or a previously registered action with the same ID.
- evidence: read
- severity: low
- fix:
- size: function
- cause: callback effect runs before registration
- confidence: sure

## CanvasStack watches the importing window's DPR instead of its host window's
- where: packages/labkit/src/canvas/CanvasStack.tsx:111 (useMeasuredBox)
- scenario: Render a stack from the opener into a same-origin popout on another display. The measurement reads the popout's DPR, but the media query watches the opener's DPR. A DPR-only transition in the popout with no layout or resize notification leaves its backing stores at the previous density.
- evidence: read
- severity: low
- fix:
- size: line
- cause: owner window omitted from density watcher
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

<!-- done: 15 findings, files read: 11 -->
