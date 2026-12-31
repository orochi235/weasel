## Reusing a point object moves the recorded press
- where: packages/core/src/interactions/gestures/dragGesture/dragGesture.ts:123 (start)
- scenario: A raw pointer handler fills a reusable DragGesturePoint at press and updates its coordinates before calling move. The stored start references that same object, so a threshold based on current minus start always sees zero. The recorded press should stay where start received it.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: borrowed mutable press sample
- confidence: sure

## A scratch initializer can open a drag after its owner has unmounted
- where: packages/core/src/interactions/gestures/dragGesture/dragGesture.ts:120 (start)
- scenario: A drag scratch initializer synchronously removes the component with flushSync while preparing the press. The unmount cleanup closes the hook and cancels its current state, then start resumes and installs a new gesture that has no owner to cancel it. Starting should stop after initialization if teardown ran.
- evidence: read
- severity: low
- fix: packages/core/src/interactions/gestures/dragRect/dragRect.ts, packages/core/src/interactions/gestures/dragRadial/dragRadial.ts
- size: function
- cause: lifetime checked before consumer callback only
- confidence: sure

## Behavior contexts let callbacks overwrite engine-owned pose maps
- where: packages/core/src/interactions/gestures/contexts.ts:81 (GestureContext)
- scenario: A move behavior calls `ctx.current.clear()` after reading the displayed poses, treating the map as its own working collection. This typechecks. A later behavior in the same chain sees an empty pose map for the same dragged IDs, even though the first behavior returned no transform or poses. The documented read contract should be enforced by readonly properties and map interfaces.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/move/frame.ts, packages/editing/src/actions/move/commit/index.ts, packages/editing/src/actions/clone/behaviors.ts, packages/editing/src/actions/rotate/session.ts, packages/core/src/interactions/gestures/behaviorContexts.typetest.ts
- size: design
- cause: mutable engine state exposed as behavior input
- confidence: sure

## Identity pose composition does not disable layer conversion
- where: packages/core/src/interactions/gestures/frames.ts:8 (GestureFrames)
- scenario: A behavior using the documented identity shortcut skips acrossLayers when placing a pose from a normal layer into a parallax layer. The layers can draw the same coordinates at different screen positions. sceneGestureFrames applies planeToPlane regardless of pose composition, so the interface comment gives the wrong condition for skipping the conversion.
- evidence: read
- severity: low
- fix:
- size: line
- cause: conflated node frames and layer planes
- confidence: sure

## Custom ghosts with a noncentral transform origin miss the pointer
- where: packages/core/src/interactions/gestures/pointerDrag/dragGhost.ts:73 (positionGhost)
- scenario: createGhost returns a 200 by 100 px card with transform-origin set to top left. The hook subtracts half the unscaled layout size and then applies scale(0.92) around that corner. The displayed center lands 8 px left and 4 px above the pointer, despite the hook's centering contract.
- evidence: read
- severity: low
- fix:
- size: line
- cause: assumed center transform origin
- confidence: sure

## A source's CSS size constraints override the default ghost dimensions
- where: packages/core/src/interactions/gestures/pointerDrag/dragGhost.ts:31 (defaultGhost)
- scenario: A row uses inline min-width: 200px and scale: 0.5. Its drawn width is 100 px on an unscaled host. The clone gets width: 100px and its scale is reset, but the cloned min-width still clamps it to 200 px before the ghost's uniform shrink. Its width should follow the source's measured drawn edge.
- evidence: read
- severity: low
- fix:
- size: line
- cause: cloned size constraints override measured dimensions
- confidence: sure

## A registered drop zone inside a closed shadow root cannot receive drops
- where: packages/core/src/interactions/gestures/pointerDrag/dropZones.ts:34 (findZone)
- scenario: A web component mounts a React drop zone on an element inside its closed shadow root. Dropping on the visible zone produces a document hit on the shadow host. deepElementAt cannot descend via host.shadowRoot, and the inner registered element does not contain the host. Hover and drop go to an eligible outer zone or nowhere even though the registered element supplies access to its own root.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/elementAt.ts
- size: function
- cause: hit testing starts only from the document and follows open roots
- confidence: sure

## A failed ghost factory leaves the pointer session in an inert drag state
- where: packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:190 (useDragHandle)
- scenario: At the threshold, a custom factory throws while constructing the preview. past was set before the call, so later moves skip the drag path, but the session and native-drag blocker remain active until another terminal event. Escape then follows the no-ghost fallback and can cancel an unrelated visible drag. A failed setup should close its own pointer session immediately.
- evidence: read
- severity: low
- fix:
- size: function
- cause: setup callbacks run outside session cleanup
- confidence: sure

## Strict Mode drops starts made from a layout effect during effect replay
- where: packages/core/src/interactions/gestures/dragGesture/dragGesture.ts:184 (useDragGesture)
- scenario: A component uses a layout effect to start a drag when it mounts with an already-held press. Strict Mode's effect replay cancels the first start and marks the hook closed during passive cleanup. The replayed layout effect runs before passive setup clears that flag, so its start is ignored and the mounted component stays idle.
- evidence: read
- severity: low
- fix:
- size: line
- cause: lifetime guard reopens after layout effects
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

<!-- done: 9 findings, files read: 16 -->
