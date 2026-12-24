## Canceling from the rectangle gesture-start callback can crash or expose the previous drag
- where: packages/core/src/interactions/gestures/dragRect/dragRect.ts:169 (useDragRect)
- scenario: A rectangle consumer checks whether drawing is still allowed in onGestureStart and calls cancel when it is disabled. With onCancel installed, buildConsumerCtx receives null scratch because onStart has yet to initialize it. Reading ctx.bounds or ctx.scratch throws. A chained start canceled at the same point can instead expose the preceding drag's scratch.
- evidence: read
- severity: medium
- size: function
- cause: cancellation reads wrapper scratch before initialization
- confidence: sure

## Canceling from the radial gesture-start callback throws before delivering cancellation
- where: packages/core/src/interactions/gestures/dragRadial/dragRadial.ts:154 (useDragRadial)
- scenario: A radial consumer cancels from onGestureStart when drawing is disabled, with onCancel installed. buildCtx calls stateFrom with null scratch before onStart sets the ref, so onCancel never receives the cancellation. A chained start canceled at the same point can instead expose the preceding drag's geometry.
- evidence: read
- severity: medium
- size: function
- cause: cancellation reads wrapper scratch before initialization
- confidence: sure

## A pending drag reports a successful commit on release
- where: packages/core/src/interactions/gestures/dragGesture/dragGesture.ts:156 (useDragGesture)
- scenario: A press is released without reaching the threshold. A consumer uses onEnd for cleanup and returns void, or supplies only onGestureEnd. onGestureEnd receives true even though the gesture stayed pending and its documented contract says it commits nothing.
- evidence: read
- severity: medium
- size: line
- cause: commit flag ignores activation phase
- confidence: sure

## Canceling a drag after focus leaves can retain its source indefinitely
- where: packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:164 (afterRelease)
- scenario: Drag a row, switch windows, and release outside the original document. Blur cancels the session, but installs three document listeners retaining the source and click guard. With no matching pointer event in that document, for example after a canceled touch contact with a distinct ID on the next contact, the listeners survive indefinitely. Repeating the sequence can accumulate them.
- evidence: read
- severity: medium
- size: function
- cause: release guard has no fallback lifetime
- confidence: sure

## A drop zone loses its leave notification when its ref is detached
- where: packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:24 (dropZones)
- scenario: A zone sets a highlight in a parent using onOver. While hovered, a conditional render swaps the zone element and clears the old ref. The old registration clears lastZone without calling onOver(false). Releasing outside the replacement leaves the parent's highlight set.
- evidence: read
- severity: medium
- size: line
- cause: registration teardown discards hover state silently
- confidence: sure

## The threshold-crossing move never updates drop-zone hover
- where: packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:224 (useDragHandle)
- scenario: A move crosses the threshold and lands in a nearby accepting zone, then the pointer stays still. The ghost appears over the zone, but onOver and onMove never fire unless the pointer moves again. Releasing there still calls onDrop.
- evidence: read
- severity: medium
- size: line
- cause: first active move only positions the ghost
- confidence: sure

## A custom ghost factory can strand a ghost by unmounting its source
- where: packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:118 (beginPointerDrag)
- scenario: A consumer creates a ghost from a row and synchronously switches the row out using flushSync during createGhost. Source cleanup cancels the session while the local ghost is still null. The factory returns and beginPointerDrag appends the ghost and claims activeDrag after cancellation, leaving no session to remove it and blocking later drags.
- evidence: read
- severity: medium
- size: function
- cause: drag startup publishes state after synchronous cancellation
- confidence: sure

## A default ghost can intercept the drop point through its descendants
- where: packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:120 (beginPointerDrag)
- scenario: A draggable row has a child with explicit pointer-events:auto, such as a button in a row with selective hit testing. The cloned child remains eligible for elementFromPoint despite pointer-events:none on the ghost root. When it covers the cursor, findZone can miss the accepting zone underneath and release drops nowhere.
- evidence: read
- severity: medium
- size: function
- cause: hit-test suppression covers only the ghost root
- confidence: sure

## Files read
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
<!-- done: 8 findings, files read: 10 -->
