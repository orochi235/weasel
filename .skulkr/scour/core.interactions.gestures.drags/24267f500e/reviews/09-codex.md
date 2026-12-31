## Mutating a reused pointer sample also moves the saved press point
- where: packages/core/src/interactions/gestures/dragGesture/dragGesture.ts:123 (useDragGesture.start)
- scenario: A raw pointer handler keeps a mutable DragGesturePoint, fills it at press, and updates the same object's coordinates for each move before passing it to move(). The threshold predicate comparing current with start sees zero displacement on every move because start refers to the caller's buffer. The press coordinates should stay at the original sample.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: press sample stored by reference
- confidence: sure

## A scratch initializer that unmounts the hook can leave a drag open
- where: packages/core/src/interactions/gestures/dragGesture/dragGesture.ts:120 (useDragGesture.start)
- scenario: An initScratch callback synchronously closes the UI hosting the hook, for example through React flushSync, then returns its scratch object. Cleanup sets closedRef and cancels whatever was already live. The outer start then installs its new state and fires onGestureStart after cleanup. The retained controller reports an active gesture with no unmount cleanup left to close it.
- evidence: read
- severity: low
- fix: packages/core/src/interactions/gestures/dragRect/dragRect.ts, packages/core/src/interactions/gestures/dragRadial/dragRadial.ts
- size: function
- cause: mount status checked only before caller code runs
- confidence: sure

## Drag points on a rotated surface use the wrong local coordinates
- where: packages/core/src/interactions/gestures/dragGesture/dragPointOf.ts:20 (dragPointOf)
- scenario: A raw pointer handler measures a drag on a square element turned 90 degrees clockwise. Two points across a local horizontal edge differ only in client Y. dragPointOf maps client Y to world Y and reports a vertical drag, although movement in the element's content coordinates is horizontal. The content-box conversion uses the axis-aligned bounding box and cannot invert the turn.
- evidence: read
- severity: medium
- fix: packages/routing/src/viewport/clientToCanvas.ts
- size: design
- cause: axis-aligned conversion used for element-local coordinates
- confidence: sure

## A custom ghost with a noncentral transform origin misses the pointer
- where: packages/core/src/interactions/gestures/pointerDrag/dragGhost.ts:73 (positionGhost)
- scenario: createGhost returns a 100px-wide element styled with transform-origin: left top. The positioner subtracts 50px before scaling the box to 92px around its top left. The visible center is 4px left of the pointer, with the same error along Y for a 100px height. The factory contract says the hook centers the element. Only the default factory sets a centered origin.
- evidence: read
- severity: low
- fix:
- size: line
- cause: center-based positioning with an uncontrolled scale origin
- confidence: sure

## Cloned size constraints can override the default ghost's measured dimensions
- where: packages/core/src/interactions/gestures/pointerDrag/dragGhost.ts:31 (defaultGhost)
- scenario: Drag a 200px-wide row with max-width: 200px and scale: 1.5 in an unscaled portal host. The measured edge is 300px. The ghost's width is set to 300px and its own scale is reset, but its cloned max-width still clamps it to 200px before the intentional ghost shrink. The ghost should use the measured drawn size as its base size.
- evidence: read
- severity: low
- fix:
- size: line
- cause: cloned min/max size constraints survive explicit sizing
- confidence: sure

## Controls inside an open shadow root can start a drag on their containing card
- where: packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:143 (useDragHandle.onPointerDown)
- scenario: A draggable card contains a web component with an input in its open shadow root. Press the input and drag to select text. The card sees the retargeted host as event.target, so closest() misses the input and the card starts a drag when the pointer passes the threshold. The equivalent light-DOM input is exempted.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: interactive descendant check uses the retargeted event target
- confidence: sure

## Throwing during ghost creation leaves a spent press session listening
- where: packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:190 (useDragHandle.onPointerDown)
- scenario: A custom createGhost throws when the pointer first crosses the threshold, for example when rendering a preview from a row whose model was just removed. past is already true and ghost is null. The browser reports the exception, but later moves are ignored and the live ref, native drag suppression, and session listeners remain until a separate release or cancellation. Failure to start should close the session immediately. A throw from getPayload has the same outcome.
- evidence: read
- severity: low
- fix:
- size: function
- cause: caller exceptions bypass failed-start cancellation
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

<!-- done: 7 findings, files read: 16 -->
