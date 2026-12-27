## A second finger can consume the active drag's click guard
- where: packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:267 (useDragHandle)
- scenario: Drag a touch handle containing ordinary clickable content, then tap that content with a second finger while holding the drag. The unfiltered capture guard eats the second finger's click. A delayed click from a second finger can likewise consume the release guard within its 500 ms window. Both guards should be scoped to the dragging pointer.
- evidence: read
- severity: medium
- size: line
- cause: click guards omit the available pointer ID
- confidence: sure

## An aborted drag can retain a detached source through document listeners
- where: packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:202 (afterRelease)
- scenario: Unmount a dragged row while a touch is held, then release outside the document without it receiving a terminal event. The document retains four listeners closing over the removed row. Mouse input or a pen press does not clear a lost touch guard, so those references survive indefinitely if the user switches input devices.
- evidence: read
- severity: medium
- size: function
- cause: release watcher has no bounded lifetime or owner cleanup
- confidence: sure

## Drop zones inside a shadow root cannot receive drags
- where: packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:38 (findZone)
- scenario: Mount the drag-and-drop demo's handle and zones in a React root inside an open shadow root. At a point over a zone, Document.elementFromPoint returns the shadow host. The inner zone does not contain the host and is skipped for hover and drop.
- evidence: read
- severity: medium
- size: function
- cause: hit testing stops at the document's retargeted element
- confidence: sure

## Native image and link drags can cancel the pointer drag
- where: packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:289 (useDragHandle)
- scenario: Spread the returned props onto a linked thumbnail or a row containing an image. A mouse press on the thumbnail can start the browser's native drag, which sends pointercancel and ends the pointer session. The handle exposes no dragstart suppression, so an ordinary mouse drag can fail to deliver the payload to the drop zone.
- evidence: read
- severity: medium
- size: line
- cause: native dragstart remains enabled on the handle
- confidence: likely

## A competing press can consume Escape without canceling the visible drag
- where: packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:265 (useDragHandle)
- scenario: Start a touch drag on one handle, then drag a second finger on another handle while the first remains held. The second session cannot get a ghost, but stays registered. Press Escape on a touch laptop or tablet with a keyboard. The newer session takes Escape first and cancels itself, leaving the visible drag running.
- evidence: read
- severity: low
- size: line
- cause: a session that failed to acquire the ghost stays open
- confidence: sure

## A drag ghost drifts when its fixed containing block moves
- where: packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:155 (beginPointerDrag)
- scenario: Start dragging inside a transformed portal host, scroll its page or an ancestor by 100 CSS pixels with the wheel, and move the pointer again. The ghost is still drawn relative to the host, but move converts through the origin captured before the scroll. It trails the pointer by the host's displacement while zones are hit-tested at the live pointer.
- evidence: read
- severity: medium
- size: function
- cause: the portal host's client-space frame is cached at activation
- confidence: sure

## The default ghost can receive keyboard focus
- where: packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:60 (defaultGhost)
- scenario: Drag a card that contains a link by pressing on the card's noninteractive title. Tab while the drag is held. The appended ghost contains a cloned tabbable link and remains eligible for focus despite pointer-events being disabled. Tab can land on the duplicate, which is removed on release, instead of continuing through the actual controls.
- evidence: read
- severity: low
- size: line
- cause: cloned interactive descendants remain keyboard-accessible
- confidence: sure

## Typed drag scratch can be absent at runtime
- where: packages/core/src/interactions/gestures/dragGesture/dragGesture.ts:40 (UseDragGestureOptions)
- scenario: Use the documented per-gesture scratch mechanism with a callback typed to receive scratch containing a required array, and omit the optional initializer. The call typechecks, but onStart calling scratch.points.push throws because the fallback is an empty object. The rectangle and radial hooks make the same promise through their own options.
- evidence: read
- severity: low
- fix: packages/core/src/interactions/gestures/dragRect/dragRect.ts, packages/core/src/interactions/gestures/dragRadial/dragRadial.ts
- size: design
- cause: a fallback empty object is asserted as arbitrary consumer scratch
- confidence: sure

## Unmount cleanup can start a drag that will never be cleaned up
- where: packages/core/src/interactions/gestures/dragGesture/dragGesture.ts:176 (useDragGesture)
- scenario: Use the supported cancel-and-restart pattern, for example to resume from a new anchor when a drag cancels while a pointer is still held. If the component unmounts while held, cleanup calls the same cancel callback with no way to distinguish teardown. Its start call installs a new live gesture after state was cleared. The retained controller is active after unmount, and the replacement gets no automatic cancel or gesture end.
- evidence: read
- severity: medium
- size: function
- cause: effect teardown leaves the start entry point open during callbacks
- confidence: sure

## Resize constraints can mutate the action's selection snapshot
- where: packages/core/src/interactions/gestures/contexts.ts:133 (ResizeGestureContext)
- scenario: A constraint sorts draggedIds in place to process selection IDs in a stable order. The type permits sort, but resize capture passes the exact array returned by selection.get(), advertised as immutable in the repository guide. Sorting changes the selection order outside the selection API, including for any other caller holding the snapshot. Move and clone similarly expose their action-owned arrays as mutable.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/resize/capture.ts, packages/editing/src/actions/move/capture.ts, packages/editing/src/actions/clone/behaviors.ts, packages/editing/src/actions/resize/resize.commit.test.ts
- size: design
- cause: public mutable array types over borrowed IDs
- confidence: sure

## Drag contexts declare writable properties that throw on assignment
- where: packages/core/src/interactions/gestures/dragGesture/dragGesture.ts:19 (DragGestureCtx)
- scenario: A rectangle drag callback re-anchors by assigning a fresh point to ctx.start. The declared property permits assignment, but rectCtx exposes a getter with no setter, so the handler throws in module code. The base drag context has the same mismatch for its live fields, including current and scratch. The types should direct rectangle callers to setStart and setCurrent and reject assignments to getter-only fields.
- evidence: read
- severity: low
- fix: packages/core/src/interactions/gestures/dragRect/dragRect.ts
- size: design
- cause: mutable public properties implemented as getter-only accessors
- confidence: sure

## The default ghost swaps dimensions in a 90-degree rotated portal host
- where: packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:70 (defaultGhost)
- scenario: Drag a 120-by-40 card in a portal host rotated 90 degrees. Its client bounding box is 40 by 120 and both seat axis lengths are 1. The clone is assigned those client extents as its local width and height, and the host rotates it again. It appears horizontal while the source appears vertical, with its intended dimensions interchanged.
- evidence: read
- severity: low
- size: function
- cause: axis-aligned client extents are divided by axis lengths without accounting for rotation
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

<!-- done: 12 findings, files read: 12 -->
