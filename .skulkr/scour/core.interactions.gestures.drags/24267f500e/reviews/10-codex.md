## Reusing a pointer sample object moves the recorded press point
- where: packages/core/src/interactions/gestures/dragGesture/dragGesture.ts:123 (useDragGesture.start)
- scenario: A raw pointer handler fills a reusable DragGesturePoint at press, then updates its coordinates and passes it to move. The stored start aliases the same object, so a distance threshold sees zero displacement on every move. The press coordinates should stay fixed across samples.
- evidence: read
- severity: medium
- size: line
- cause: borrowed mutable press sample
- confidence: sure

## An initializer can start a drag after its hook unmounts
- where: packages/core/src/interactions/gestures/dragGesture/dragGesture.ts:120 (useDragGesture.start)
- scenario: A Scratch initializer synchronously dismisses the component owning the hook with flushSync, then returns its scratch. The unmount cleanup closes the hook while start is suspended in the initializer. Start resumes, installs a gesture and fires start callbacks even though no cleanup remains to cancel it.
- evidence: read
- severity: low
- fix: packages/core/src/interactions/gestures/dragRect/dragRect.ts, packages/core/src/interactions/gestures/dragRadial/dragRadial.ts
- size: function
- cause: liveness checked only before user initialization
- confidence: sure

## dragPointOf reports the wrong world point on a rotated surface
- where: packages/core/src/interactions/gestures/dragGesture/dragPointOf.ts:20 (dragPointOf)
- scenario: Rotate the GesturesDemo canvas by 90 degrees around its top-left. Moving along the canvas's local x-axis moves down the screen, but the conversion through contentBoxOf and clientToWorld subtracts a bounding-box origin and divides each axis separately. It cannot recover local x from client y, so the drag starts and moves at the wrong canvas positions.
- evidence: read
- severity: medium
- fix: packages/routing/src/viewport/clientToCanvas.ts, packages/core/src/core/viewport/clientToWorld.ts
- size: design
- cause: axis-aligned conversion for transformed content boxes
- confidence: sure

## A throwing payload or ghost factory leaves a dead press session open
- where: packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:184 (useDragHandle)
- scenario: A handle's getPayload or createGhost throws while resolving the drag at the threshold. The document move listener lets the exception escape after setting past, so later moves can neither retry nor drag, and the session and native drag blocker stay installed until a later terminal event. Failure should close the press as the null-payload path does.
- evidence: read
- severity: low
- size: function
- cause: no cancellation on activation failure
- confidence: sure

## A custom ghost with a corner transform origin trails off center
- where: packages/core/src/interactions/gestures/pointerDrag/dragGhost.ts:69 (positionGhost)
- scenario: A createGhost callback returns a 200 px box with transform-origin set to 0 0. Positioning subtracts 100 px and scales the box to 184 px about its left edge, leaving the center 8 px left of the pointer. The hook documents centering custom ghosts and needs to account for or set their origin.
- evidence: read
- severity: low
- size: line
- cause: centering assumes a centered transform origin
- confidence: sure

## The default ghost drops the drawn pixels of a canvas
- where: packages/core/src/interactions/gestures/pointerDrag/dragGhost.ts:23 (defaultGhost)
- scenario: Use a painted canvas thumbnail as a drag handle, directly or in a row. The cloned canvas keeps its dimensions but cloneNode does not copy its backing bitmap, so the image disappears from the translucent copy during the drag.
- evidence: read
- severity: medium
- size: function
- cause: DOM cloning does not copy canvas contents
- confidence: sure

## A handle starts dragging presses on native controls inside a shadow root
- where: packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:142 (useDragHandle)
- scenario: A draggable row contains a web component with an input in its open shadow root. Press the input and move the pointer to select text. The row sees the retargeted shadow host as e.target, so closest misses the input and the drag steals the press after the threshold. The control exclusion needs to inspect the composed event path within the handle.
- evidence: read
- severity: medium
- size: function
- cause: control filter reads the retargeted element
- confidence: sure

## Lasso behavior types allow edits that split the two Shift decisions
- where: packages/core/src/interactions/gestures/contexts.ts:179 (LassoSelectGestureContext)
- scenario: A custom lasso behavior sets ctx.start.shiftHeld to true in onStart to request additive selection. The stock selectFromLasso behavior then sees true, while the overlay, move proposals and default commit still use the false Shift value captured from the press. The start pose is documented as press input and should be read-only unless the API gives behaviors a shared way to override it.
- evidence: read
- severity: low
- fix: packages/core/src/interactions/gestures/behaviorContexts.typetest.ts
- size: design
- cause: writable copy of fixed press input
- confidence: sure

## A default ghost can change the source form's validity
- where: packages/core/src/interactions/gestures/pointerDrag/dragGhost.ts:26 (defaultGhost)
- scenario: A draggable row contains an empty required input with form="settings", and the original row is removed or its input is filled during the drag. The body-mounted ghost keeps the form attribute and remains a required control of that form even after its name is stripped and the ghost is inert. The form can fail validation until the ghost disappears.
- evidence: read
- severity: low
- size: function
- cause: cloned controls retain form association and validation
- confidence: sure

## Radial callback snapshots keep mutable modifier input by reference
- where: packages/core/src/interactions/gestures/dragRadial/dragRadial.ts:102 (useDragRadial.buildCtx)
- scenario: An owner passes a reusable modifier object to start and then updates its shift flag for subsequent events. A saved radial onStart context now reports the later Shift state even though its radius and rotation still describe the start. The radial snapshot should preserve the modifiers at the time of its callback.
- evidence: read
- severity: low
- size: line
- cause: snapshot retains caller-owned modifiers
- confidence: sure

## GestureFrames documents parallax conversion as identity under identity pose composition
- where: packages/core/src/interactions/gestures/frames.ts:8 (GestureFrames)
- scenario: A behavior uses identity pose composition and follows the interface's statement that every method is an identity, so it leaves a pose alone when comparing it with nodes on a different parallax layer. sceneGestureFrames.acrossLayers still applies the layer mapping, and omitting that conversion compares different screen locations.
- evidence: read
- severity: low
- size: line
- cause: documentation conflates parent frames with parallax planes
- confidence: sure

## Files read

packages/core/src/interactions/gestures/behaviorContexts.typetest.ts
packages/core/src/interactions/gestures/contexts.ts
packages/core/src/interactions/gestures/dragContexts.typetest.ts
packages/core/src/interactions/gestures/dragGesture/dragGesture.ts
packages/core/src/interactions/gestures/dragGesture/dragPointOf.ts
packages/core/src/interactions/gestures/dragGesture/index.ts
packages/core/src/interactions/gestures/dragRadial/dragRadial.ts
packages/core/src/interactions/gestures/dragRadial/index.ts
packages/core/src/interactions/gestures/dragRect/dragRect.ts
packages/core/src/interactions/gestures/dragRect/index.ts
packages/core/src/interactions/gestures/dragScratch.typetest.ts
packages/core/src/interactions/gestures/frames.ts
packages/core/src/interactions/gestures/pointerDrag/dragGhost.ts
packages/core/src/interactions/gestures/pointerDrag/dropZones.ts
packages/core/src/interactions/gestures/pointerDrag/index.ts
packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts

<!-- done: 11 findings, files read: 16 -->
