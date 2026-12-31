## A nested move can activate the same pending drag twice
- where: packages/core/src/interactions/gestures/dragGesture/dragGesture.ts:139 (useDragGesture move)
- scenario: A threshold predicate feeds a newer sample through the controller before returning true. The nested move reaches the threshold and invokes onActivate. The outer move still sees the same state object, treats its true result as a second activation, and invokes onActivate again. Activation should fire only for the transition out of pending.
- evidence: read
- severity: low
- fix:
- size: function
- cause: state identity check does not validate the phase after the predicate
- confidence: sure

## Reusing a pointer sample object moves the recorded press
- where: packages/core/src/interactions/gestures/dragGesture/dragGesture.ts:123 (useDragGesture start)
- scenario: A raw pointer handler keeps a DragGesturePoint and fills its fields for each event. It starts at x=10, rewrites the sample to x=30, and calls move. A threshold predicate based on current.clientX minus start.clientX sees zero, and release reports x=30 as the press. The press should retain the coordinates supplied at start.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the drag retains caller-owned sample objects
- confidence: sure

## Move behaviors can mutate the maps that define the gesture
- where: packages/core/src/interactions/gestures/contexts.ts:81 (GestureContext)
- scenario: A behavior filtering a working set can call ctx.origin.delete(id) or clear ctx.current directly. Both typecheck against Map even though the context says changes go through callback results. Later behaviors such as snapBackOrDelete read the missing origin as a pose, and cannot project it. The context should expose read-only maps and prevent replacement.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/move/commit/index.ts, packages/editing/src/actions/move/behaviors/snapToContainer.test.ts
- size: design
- cause: public context exposes mutable engine maps
- confidence: sure

## Starting a drag from a layout effect fails on Strict Mode replay
- where: packages/core/src/interactions/gestures/dragGesture/dragGesture.ts:184 (useDragGesture)
- scenario: A component starts a gesture from useLayoutEffect, for example to drive a scripted drag on mount. Strict Mode runs the hook's passive cleanup, which closes and cancels the gesture. On replay the component's layout setup calls start before the passive setup reopens the controller, so the mounted component is left idle. The replayed layout setup should be able to start its gesture.
- evidence: read
- severity: low
- fix:
- size: function
- cause: controller availability is restored in the passive effect phase
- confidence: sure

## A turned surface maps client positions to the wrong world points
- where: packages/core/src/interactions/gestures/dragGesture/dragPointOf.ts:20 (dragPointOf)
- scenario: Turn a square input surface 90 degrees in CSS and move the pointer along its drawn local x-axis. dragPointOf maps the motion to world y because contentBoxOf and clientToWorld use a bounding-box origin and independent axis scales. The helper promises positions in the element's content box and needs to undo the rotation before applying the view.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: bounding-box scaling substitutes for inverse element transforms
- confidence: sure

## A custom ghost with a corner transform origin sits off the pointer
- where: packages/core/src/interactions/gestures/pointerDrag/dragGhost.ts:73 (positionGhost)
- scenario: createGhost returns a 200 by 100 px card styled with transform-origin: top left. The positioning code centers its unscaled box, then scales it around that corner. The visible center lands 8 px left and 4 px above the pointer. The hook promises a centered ghost and should establish the origin required by its transform.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: positioning assumes a center transform origin that only the default factory sets
- confidence: sure

## Cloning a draggable form row can block submission during the drag
- where: packages/core/src/interactions/gestures/pointerDrag/dragGhost.ts:26 (defaultGhost)
- scenario: A form is also a portal host. A draggable row contains an empty required input that is conditionally disabled on the source through an ancestor fieldset, with the host outside that fieldset. The copied control is enabled when the ghost is appended directly to the form. Removing its name and making the ghost inert do not exempt it from constraint validation, so form.requestSubmit() during a drag can fail validation on the invisible copy.
- evidence: read
- severity: low
- fix:
- size: function
- cause: ghost controls remain eligible for form validation
- confidence: sure

## A drop zone inside a closed shadow root can never receive its drop
- where: packages/core/src/interactions/gestures/pointerDrag/dropZones.ts:34 (findZone)
- scenario: A component registers an accepting element inside its own closed shadow root. On release over that element, hit-testing from the document stops at the shadow host because its shadowRoot property is null. The registered inner element cannot contain that hit, so the drop misses or goes to an accepting ancestor. The registered zone's own root is available through its element and should participate in hit-testing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: hit-testing starts in the document and only descends exposed roots
- confidence: sure

## A button inside an open shadow root starts the outer drag handle
- where: packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:143 (useDragHandle onPointerDown)
- scenario: A draggable card contains a custom element whose open shadow root has a button. Pointerdown on the button is retargeted to the custom-element host for the outer React handler. closest sees the host and misses the button, so motion past threshold starts a card drag and can swallow the control's click. The control exemption should inspect the composed press path.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: control filtering examines only the retargeted element
- confidence: sure

## The default ghost can retain a minimum size larger than its measured box
- where: packages/core/src/interactions/gestures/pointerDrag/dragGhost.ts:31 (defaultGhost)
- scenario: A source card has an inline min-width of 160 px and scale of 0.5, and the portal host is unscaled. Its drawn width is 80 px. The clone gets width: 80px and scale: none, but retains min-width: 160px, so the ghost is nearly twice the intended width even after the drag's 0.92 scale.
- evidence: read
- severity: low
- fix:
- size: function
- cause: inherited sizing constraints override measured ghost dimensions
- confidence: sure

## GestureFrames documents cross-layer conversions as identities under identity pose composition
- where: packages/core/src/interactions/gestures/frames.ts:8 (GestureFrames)
- scenario: A behavior author reads that every method is an identity under IDENTITY_POSE_COMPOSITION and skips acrossLayers when reparenting between differently parallaxed layers. The pose composition removes parent-frame math, but sceneGestureFrames still carries the pose through the parallax plane map. Skipping that conversion moves the node on screen.
- evidence: read
- severity: low
- fix:
- size: line
- cause: interface documentation conflates parent frames with parallax planes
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
