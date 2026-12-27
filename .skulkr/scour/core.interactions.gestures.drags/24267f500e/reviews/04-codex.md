## Assigning a drag callback context field throws
- where: packages/core/src/interactions/gestures/dragGesture/dragGesture.ts:81 (ctxOf)
- scenario: An onStart callback assigns ctx.start to a replacement point to anchor a drag. The declared mutable field accepts the assignment, but the getter-only property throws in strict mode. The type should reject replacement if the controller owns the field.
- evidence: read
- severity: medium
- fix: same file
- size: design
- cause: mutable interface over getter-only properties
- confidence: sure

## Typed drag scratch can start as an empty object
- where: packages/core/src/interactions/gestures/dragGesture/dragGesture.ts:112 (useDragGesture)
- scenario: useDragGesture<{ samples: number[] }> accepts an onMove that pushes into ctx.scratch.samples with no initScratch. The gesture installs an empty object and the first push throws. The declared scratch shape should require a matching initializer when the default cannot supply it.
- evidence: read
- severity: medium
- fix: same file
- size: design
- cause: optional initializer with an unchecked generic fallback
- confidence: sure

## Rectangle callbacks also expose getter-only fields as writable
- where: packages/core/src/interactions/gestures/dragRect/dragRect.ts:75 (rectCtx)
- scenario: A rectangle tool assigns ctx.current to a snapped corner in onMove. The interface allows assignment, but the getter-only property throws. The type should direct callers to setCurrent and setStart.
- evidence: read
- severity: medium
- fix: same file
- size: design
- cause: mutable interface over getter-only properties
- confidence: sure

## Rectangle and radial hooks accept typed scratch with no matching initializer
- where: packages/core/src/interactions/gestures/dragRect/dragRect.ts:123 (useDragRect)
- scenario: A rectangle or radial drag declares scratch as { points: WorldPoint[] } and pushes to ctx.scratch.points in onMove. Both wrappers accept omission of initScratch and substitute an empty object, so the push throws. The wrappers' types should require an initializer for that shape.
- evidence: read
- severity: medium
- fix: packages/core/src/interactions/gestures/dragRadial/dragRadial.ts
- size: design
- cause: optional initializer with an unchecked generic fallback
- confidence: sure

## A second finger's tap is swallowed by the first finger's drag
- where: packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:267 (useDragHandle)
- scenario: Hold one finger past the drag threshold on a row and tap the same row with a second finger. The session only tracks the first finger, but the row's click guard suppresses the second finger's click. Routing's click guards accept pointerId, which the active and release paths should forward.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: pointer identity dropped when arming the click guard
- confidence: sure

## Unmounting a dragged row can leave document listeners indefinitely
- where: packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:283 (useDragHandle)
- scenario: A list removes the actively dragged row and unmounts its hook. Cleanup aborts the session and installs four document listeners closing over the removed row even though it can no longer receive the click. If release happens outside that document and the user never returns with that pointer type, the wait retains the row indefinitely.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: unbounded release wait armed for a detached source
- confidence: sure

## Drop zones inside a shadow root never receive drops
- where: packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:38 (findZone)
- scenario: Register an HTML drop zone inside an open shadow root and drag onto it. Document hit-testing returns the shadow host, which the internal zone does not contain. The registered zone receives neither hover nor drop, even when it is the innermost accepting zone at the pointer.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: hit-testing stops at the document boundary
- confidence: sure

## Ghost position uses the portal host's geometry from the first move
- where: packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:131 (beginPointerDrag)
- scenario: Start a drag inside a transformed portal host, then wheel-scroll the page while dragging. The transform makes the host a containing block for the fixed ghost. The next pointer move still converts through the old host origin, leaving the ghost displaced by the scroll distance.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: drag retains a stale client-to-host transform
- confidence: sure

## Rotated portal hosts inflate the default ghost's dimensions
- where: packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:72 (defaultGhost)
- scenario: Drag a 100 × 100 row under a portal host rotated 45 degrees with no scale. Its client bounding box measures about 141 × 141 and the fixed seat's axis lengths are both one, so the clone is sized to about 141 × 141 before the host rotates it again. The ghost should use the source's box dimensions in host coordinates.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: axis-aligned client extents treated as local edge lengths
- confidence: sure

## Unmount cancellation can leave a newly started drag active
- where: packages/core/src/interactions/gestures/dragGesture/dragGesture.ts:176 (useDragGesture)
- scenario: A consumer queues a follow-up drag from onCancel, a call order covered by dragGesture.abort.test.ts for explicit cancellation. When unmount invokes the same callback, start opens the follow-up and calls onGestureStart on the unmounted hook. No cleanup remains to close it or settle any resources acquired by that callback.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: unmount uses the restartable cancellation path
- confidence: sure

## In-place corner edits leave the rectangle overlay internally inconsistent
- where: packages/core/src/interactions/gestures/dragRect/dragRect.ts:75 (rectCtx)
- scenario: An onMove callback snaps ctx.current.x in place. The declared point permits the write and it reaches the gesture's scratch, but it bypasses setCurrent and leaves the published overlay's bounds computed from the unsnapped point. Its current and bounds disagree and an immediate end reads the snapped point.
- evidence: read
- severity: medium
- fix: same file
- size: design
- cause: mutable corner references bypass overlay recomputation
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

<!-- done: 11 findings, files read: 12 -->
