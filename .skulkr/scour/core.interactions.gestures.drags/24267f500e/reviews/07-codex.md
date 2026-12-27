## The drag hooks promise typed scratch even when no initializer supplies it
- where: packages/core/src/interactions/gestures/dragGesture/dragGesture.ts:112 (useDragGesture)
- scenario: Call useDragGesture<{ points: DragGesturePoint[] }> with an onMove that pushes into ctx.scratch.points and omit initScratch. This typechecks, but the first move throws because scratch is an empty object. The rectangle and radial hooks also accept a typed callback without requiring an initializer and each creates its own empty object.
- evidence: read
- severity: low
- fix: packages/core/src/interactions/gestures/dragRect/dragRect.ts, packages/core/src/interactions/gestures/dragRadial/dragRadial.ts
- size: design
- cause: Optional initializer paired with an unconditional scratch type
- confidence: sure

## Assigning to drag context fields accepted by TypeScript throws
- where: packages/core/src/interactions/gestures/dragGesture/dragGesture.ts:19 (DragGestureCtx)
- scenario: A consumer re-anchors a pending drag by assigning ctx.start in onStart, or replaces scratch with an updated value. The assignment typechecks, but ctxOf exposes getter-only properties, so the assignment throws in module code. DragRectCtx has the same mismatch, even though it already provides setStart and setCurrent for coordinate changes.
- evidence: read
- severity: low
- fix: packages/core/src/interactions/gestures/dragRect/dragRect.ts
- size: design
- cause: Writable interface fields backed by getter-only properties
- confidence: sure

## A drag can reopen during its own unmount cleanup
- where: packages/core/src/interactions/gestures/dragGesture/dragGesture.ts:176 (useDragGesture)
- scenario: A consumer's onCancel starts another drag, as it can after an ordinary cancel. Unmount with a live drag. The effect cleanup calls cancel and clears the old state, then onCancel opens another gesture and fires onGestureStart. The unmounted hook still reports an active gesture through any retained controller and has no remaining cleanup to close it.
- evidence: read
- severity: low
- size: function
- cause: Unmount invokes the same restartable cancellation path
- confidence: sure

## Moving from onGestureStart leaves the rectangle and radial overlays at the press
- where: packages/core/src/interactions/gestures/dragRect/dragRect.ts:132 (useDragRect)
- scenario: A consumer opens a drag and immediately seeds its endpoint by calling move from onGestureStart. The base already considers the drag live, so onMove receives the nonzero rectangle and publishes it. The ensuing onStart hardcodes a zero-size overlay even though the endpoint remains advanced and onEnd sees the nonzero rectangle. The radial wrapper similarly replaces the advanced overlay with radius zero.
- evidence: read
- severity: low
- fix: packages/core/src/interactions/gestures/dragRadial/dragRadial.ts
- size: function
- cause: Initial overlay publication assumes no move has run
- confidence: sure

## Drop zones inside shadow roots never receive hover or drops
- where: packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:36 (findZone)
- scenario: Register useDropZone on a div inside an open shadow root and drag onto the div. Document.elementFromPoint returns the host, which the registered div does not contain. The gesture misses the zone on both move and release. The routing package already has deepElementAt and composed containment for finding elements across this boundary.
- evidence: read
- severity: medium
- size: function
- cause: Document-level hit testing and light-DOM containment
- confidence: sure

## Canceling an active drag can strand click guards and document listeners after unmount
- where: packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:190 (afterRelease)
- scenario: Unmount a source row while dragging, then release outside the document. The effect calls cancel, which installs four capture listeners on the document and retains the detached row through the click guard. There is no cleanup owner or expiry if matching input never returns. If the user releases the initiating mouse button while another remains down, a move can report the release with nonzero buttons, which this wait ignores even though openPointerSession recognizes it.
- evidence: read
- severity: medium
- size: function
- cause: Unowned post-cancel wait with incomplete release recovery
- confidence: sure

## A dropped drag can trigger a click on the source and drop target's common ancestor
- where: packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:275 (useDragHandle)
- scenario: Drag between sibling elements under a clickable card and release over the sibling. With an uncaptured mouse pointer the browser can dispatch the release click to the common ancestor. Both guards listen on the handle itself, which is outside that click's event path, so the card's click action runs along with the drop.
- evidence: read
- severity: medium
- size: function
- cause: Click suppression scoped to the press element
- confidence: sure

## A second pointer's click can be swallowed by the active drag
- where: packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:267 (useDragHandle)
- scenario: Keep a touch drag active on a row while another finger taps a control inside that row on a browser that emits a click for it, or click the control with a mouse during a pen drag. The row's capture guard consumes the unrelated click even though the pointer session tracks only the initiating pointer. The release guards also omit the pointer identity.
- evidence: read
- severity: medium
- size: line
- cause: Missing pointer filter on click guards
- confidence: sure

## A detached winning drop zone can hide an eligible enclosing zone
- where: packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:44 (findZone)
- scenario: The accepting inner zone is registered first. While evaluating another accepting zone on that same element, its accepts callback synchronously unregisters the inner zone and itself, for instance by flushing a React update that removes both registrations. The saved best is now stale, but its containment check still skips the registered enclosing zone. The final registration check returns null, losing the enclosing zone's hover or drop.
- evidence: read
- severity: low
- size: function
- cause: Candidate ranking uses a removed provisional winner
- confidence: sure

## The public current-pose contract disagrees across move, clone, and rotate
- where: packages/core/src/interactions/gestures/contexts.ts:91 (GestureContext.current)
- scenario: A consumer adds two rotation behaviors. The first snaps the angle and the second reads ctx.current to compare the pre-behavior pose against proposed.pose as the field documentation describes. Rotate calls syncGestureCurrent after the first behavior and so both values already show the snapped pose. Clone similarly rewrites current after a transform, while move keeps the documented pre-behavior snapshot.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/rotate/frame.ts, packages/editing/src/actions/clone/behaviors.ts
- size: design
- cause: Shared context promises snapshot semantics that two producers implement as live proposals
- confidence: sure

## A custom ghost starts from its normal layout position instead of the pointer coordinate origin
- where: packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:134 (beginPointerDrag)
- scenario: Return an ordinary div from createGhost, as the pointerDrag tests do. The hook appends it in normal flow and applies a transform calculated relative to a fixed box at the host's origin. The div's layout offset is added to that transform, so the ghost can be far from the pointer and can alter the host's layout. Only defaultGhost supplies fixed positioning and the zero inset assumed by positionGhost.
- evidence: read
- severity: medium
- size: function
- cause: Shared positioning code assumes styles applied only by the default factory
- confidence: sure

## A default drag ghost adds duplicate controls to keyboard navigation
- where: packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:60 (defaultGhost)
- scenario: Start a drag from the non-control area of a card containing a button or link, then Tab through the document while the drag is held. The deep clone retains its focusable descendants and appends them to the portal host. Pointer-events none leaves them in the tab order, so users can reach or activate a duplicate and then lose focus when the ghost is removed.
- evidence: read
- severity: medium
- size: line
- cause: Visual clone is not inert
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
