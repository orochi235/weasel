## Canceling from onGestureStart throws in both spatial drag hooks
- where: packages/core/src/interactions/gestures/dragRect/dragRect.ts:172 (useDragRect)
- scenario: A consumer checks whether drawing is allowed in onGestureStart and calls cancel when it is disabled. With onCancel registered, the wrapper tries to read its uninitialized scratch ref and throws before delivering cancellation. The radial hook follows the same sequence. The base hook explicitly supports this callback canceling before onStart.
- evidence: read
- severity: medium
- fix: packages/core/src/interactions/gestures/dragRadial/dragRadial.ts
- size: function
- cause: wrapper scratch initialized after the public start notification
- confidence: sure

## Replacing a pending drag's options can leave it permanently pending
- where: packages/core/src/interactions/gestures/dragGesture/dragGesture.ts:130 (useDragGesture)
- scenario: A hook starts a press with a threshold predicate and rerenders with the predicate omitted after the user disables the drag threshold. Every subsequent move sees the new options, but none can activate the press. End still reports wasSubThreshold after a full drag. A drag started with the same current options activates immediately.
- evidence: read
- severity: low
- size: function
- cause: pending phase persists after removal of its transition predicate
- confidence: sure

## Ending from onGestureStart reports the origin instead of the press position
- where: packages/core/src/interactions/gestures/dragRect/dragRect.ts:146 (useDragRect)
- scenario: An adapter uses onGestureStart to immediately finish a one-point gesture, calling end from a press at world (120, 80) with Shift held. The base permits end at that point, but the rectangle end callback sees both corners at (0, 0) and Shift clear. The radial hook likewise reports a center at the origin and empty modifiers.
- evidence: read
- severity: low
- fix: packages/core/src/interactions/gestures/dragRadial/dragRadial.ts
- size: function
- cause: geometric scratch is populated only in onStart
- confidence: sure

## Controller reports an active drag during its own termination callback
- where: packages/core/src/interactions/gestures/dragGesture/dragGesture.ts:152 (useDragGesture)
- scenario: An onEnd or onCancel callback checks the controller to publish whether input is still held. isActive returns true and phase still reports the preceding phase, even though move already returns false and start would open a new gesture. The phase changes only after the callback returns.
- evidence: read
- severity: low
- size: function
- cause: controller phase reset deferred until after state is closed
- confidence: sure

## A canceled drag can leave document listeners behind indefinitely
- where: packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:164 (afterRelease)
- scenario: Start a touch drag, switch away and release outside the document, then return and tap with new touch pointer IDs. Blur invokes afterRelease, but the old pointer never produces a matching terminal event in the document. Each repetition can retain three document listeners, the old target and its click guard. While the target remains mounted its first later click can be swallowed.
- evidence: read
- severity: medium
- size: function
- cause: unbounded release wait tied to a retired pointer ID
- confidence: sure

## Nested drag handles both claim the same press
- where: packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:197 (useDragHandle)
- scenario: Put a draggable chip inside a draggable card and press on the chip. React invokes both handlers, each opens its own session for the same pointer, and each resolves its payload when the drag threshold is crossed. The parent then installs a click guard even though it cannot start a ghost. It also registered its Escape handler last, so Escape can cancel the parent's session while the chip continues dragging.
- evidence: read
- severity: medium
- size: function
- cause: per-hook session guard does not arbitrate shared pointer ownership
- confidence: sure

## Removing a hovered drop zone leaves its hover state latched
- where: packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:24 (dropZones)
- scenario: A consumer stores onOver in component state as GesturesDemo does, and conditionally detaches its zone element while keeping that state mounted. Deregistration clears lastZone without reporting false. Moving off or dropping can no longer clear the state, so the element reappears highlighted when reattached.
- evidence: read
- severity: medium
- size: function
- cause: deregistration discards hover ownership without delivering the exit
- confidence: sure

## Synchronous source removal during ghost creation strands the global drag
- where: packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:224 (useDragHandle)
- scenario: A custom createGhost snapshots the source and synchronously removes the source component using flushSync, for example to replace the dragged row with a placeholder. The hook cleanup cancels the session before the returned ghost is assigned to the local variable. beginPointerDrag then appends it and sets activeDrag after cancellation. The ended session cannot remove it, and subsequent drags are refused.
- evidence: read
- severity: medium
- size: function
- cause: activation continues after a consumer callback ends its pointer session
- confidence: sure

## An ineligible second drag suppresses a click without starting a ghost
- where: packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:223 (useDragHandle)
- scenario: While dragging one item with a finger, press a second handle with another finger and move past the threshold while staying over it. The second handle installs its click guard before beginPointerDrag rejects it because the first drag owns the singleton. Its release still swallows the click even though the handle performed no drag.
- evidence: read
- severity: low
- size: line
- cause: click suppression installed before successful drag acquisition
- confidence: sure

## A hit-testable ghost descendant intercepts drop-zone lookup
- where: packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:120 (beginPointerDrag)
- scenario: A custom ghost renders a badge or other descendant styled with pointer-events: auto. The hook sets pointer-events: none on the ghost root only. When the badge is under the pointer, elementFromPoint returns it and the real drop zone behind the ghost sees neither hover nor drop.
- evidence: read
- severity: medium
- size: function
- cause: root pointer-events can be overridden by descendants
- confidence: sure

## Default ghosts double-count border and padding on content-box handles
- where: packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:59 (defaultGhost)
- scenario: Drag a content-box tile with an 80px content width, 10px padding and 1px border on each side at unit scale. The clone keeps its padding and border, but its content width is set to the source's 102px border-box width. Its box becomes 124px wide before the intentional ghost scale, and its contents can reflow.
- evidence: read
- severity: low
- size: line
- cause: border-box measurement assigned as content-box dimensions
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

<!-- done: 11 findings, files read: 10 -->
