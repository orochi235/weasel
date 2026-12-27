## Drag callbacks expose writable fields backed by getter-only properties
- where: packages/core/src/interactions/gestures/dragGesture/dragGesture.ts:78 (ctxOf)
- scenario: A typed onMove callback assigns a normalized point to ctx.current. The public type permits assignment, but the runtime context has only a getter and the assignment throws in strict mode.
- evidence: read
- severity: low
- fix: packages/core/src/interactions/gestures/dragRect/dragRect.ts
- size: design
- cause: writable context types for getter-only fields
- confidence: sure

## Cancel callbacks can reopen a drag during unmount
- where: packages/core/src/interactions/gestures/dragGesture/dragGesture.ts:176 (useDragGesture)
- scenario: A caller uses the supported restart-from-onCancel sequence, for example to resume a drag from a saved anchor. Unmount invokes the same cancel path, so the callback opens another drag on the unmounted controller. The cleanup returns with that drag active and its onGestureStart unpaired.
- evidence: read
- severity: low
- fix: packages/core/src/interactions/gestures/dragGesture/dragGesture.ts
- size: function
- cause: teardown uses a restartable cancellation path
- confidence: sure

## A required scratch shape can be declared with no initializer
- where: packages/core/src/interactions/gestures/dragGesture/dragGesture.ts:109 (useDragGesture)
- scenario: A typed callback uses a scratch shape such as { samples: Point[] } to collect drag samples, but omits initScratch. The call typechecks and the first samples.push throws because the runtime scratch is an empty object. The rectangle and radial wrappers accept the same unsupported contract.
- evidence: read
- severity: low
- fix: packages/core/src/interactions/gestures/dragRect/dragRect.ts, packages/core/src/interactions/gestures/dragRadial/dragRadial.ts
- size: design
- cause: an empty object is asserted to satisfy arbitrary scratch types
- confidence: sure

## Clone behaviors see a different current pose than the shared context promises
- where: packages/core/src/interactions/gestures/contexts.ts:83 (GestureContext.current)
- scenario: A clone binding chains a behavior that snaps the translation and a behavior that compares the raw landing in current with the shaped translation in proposed. The public context says current keeps the raw landing. startCloneBehaviors.shape in packages/editing/src/actions/clone/behaviors.ts rewrites current after the first behavior, so the second behavior sees the snapped landing in both inputs.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/clone/behaviors.ts
- size: function
- cause: shared context contract and clone behavior reduction disagree
- confidence: sure

## An aborted drag retains the unmounted row when release happens outside the page
- where: packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:190 (afterRelease)
- scenario: Start dragging a row, then remove the row and release the mouse in another application. The unmount cancels the drag but installs four document listeners that retain the detached row through the click guard. If the pointer never produces another matching event in that document, these listeners and the row stay reachable indefinitely.
- evidence: read
- severity: medium
- fix: packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts
- size: function
- cause: release wait has no disposal or expiry path
- confidence: sure

## A second finger's tap can be swallowed during a touch drag
- where: packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:267 (useDragHandle)
- scenario: While a touch drag is active, tap another part of the same handle with a second finger. The armed click guard consumes any click on the handle, including a click carrying the second finger's pointer ID. The release-time guards also omit the pointer filter supplied by routing.
- evidence: read
- severity: medium
- fix: packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts
- size: line
- cause: click suppression omits the dragged pointer identity
- confidence: sure

## A mouse drop between sibling rows can also activate their shared parent
- where: packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:275 (useDragHandle)
- scenario: Press a drag handle inside a clickable list container and release over a sibling drop zone in that container. With uncaptured mouse input, the generated click can target the common ancestor of press and release. The click guards listen on the source handle, so the drop can also invoke the container's click action.
- evidence: read
- severity: medium
- fix: packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts
- size: function
- cause: click guards are scoped below the common click target
- confidence: sure

## Drop zones inside a shadow root are missed
- where: packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:38 (findZone)
- scenario: Mount a drag handle and a drop zone inside an open shadow root, then move and release over the zone. Document hit testing returns the shadow host. The registered zone inside the root does not contain that host, so hover and drop never reach the zone.
- evidence: read
- severity: medium
- fix: packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts
- size: function
- cause: document hit testing stops at the shadow host
- confidence: sure

## The first radial overlay shares its mutable center with the live drag
- where: packages/core/src/interactions/gestures/dragRadial/dragRadial.ts:120 (useDragRadial)
- scenario: An overlay renderer updates the exposed center point in place to align a marker to the pixel grid before the first move. That point is also the gesture's center, so a drag pressed at a fractional coordinate now reports radius and rotation from the rounded point. The overlays published after a move already copy the center.
- evidence: read
- severity: low
- fix: packages/core/src/interactions/gestures/dragRadial/dragRadial.ts
- size: line
- cause: initial overlay exposes the live anchor by reference
- confidence: sure

## Files read

packages/core/src/interactions/gestures/behaviorContexts.typetest.ts
packages/core/src/interactions/gestures/contexts.ts
packages/core/src/interactions/gestures/dragGesture/dragGesture.ts
packages/core/src/interactions/gestures/dragGesture/dragPointOf.ts
packages/core/src/interactions/gestures/dragGesture/index.ts
packages/core/src/interactions/gestures/dragRadial/dragRadial.ts
packages/core/src/interactions/gestures/dragRadial/index.ts
packages/core/src/interactions/gestures/dragRect/dragRect.ts
packages/core/src/interactions/gestures/dragRect/index.ts
packages/core/src/interactions/gestures/frames.ts
packages/core/src/interactions/gestures/pointerDrag/index.ts
packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts

<!-- done: 9 findings, files read: 12 -->
