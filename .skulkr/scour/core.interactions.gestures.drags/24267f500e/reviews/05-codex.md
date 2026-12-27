## Typed scratch can start as an empty object in all three drag hooks
- where: packages/core/src/interactions/gestures/dragGesture/dragGesture.ts:112 (useDragGesture)
- scenario: Call `useDragGesture<{ points: DragGesturePoint[] }>({ onMove: c => c.scratch.points.push(c.current) })` to collect points. The call typechecks, but the first move throws because the optional initializer was omitted and the hook put an empty object in scratch. The rectangle and radial wrappers repeat the same unchecked default for their consumer scratch. Require an initializer when the declared scratch type cannot hold the default.
- evidence: read
- severity: medium
- fix: packages/core/src/interactions/gestures/dragRect/dragRect.ts, packages/core/src/interactions/gestures/dragRadial/dragRadial.ts
- size: design
- cause: optional initializer with unchecked generic default
- confidence: sure

## A drag restarted by a cancellation callback survives hook unmount
- where: packages/core/src/interactions/gestures/dragGesture/dragGesture.ts:176 (useDragGesture)
- scenario: A consumer uses the supported restart from `onCancel` to begin a replacement drag. When a component is removed mid-drag, effect cleanup calls the same public `cancel()`, which clears the old state before invoking the callback. The callback can start a new drag, fire `onGestureStart` and allocate new scratch or preview resources. Cleanup then returns with the retained controller still active, and no hook cleanup remains to close the new gesture. Starts should be blocked during teardown.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: unmount uses reentrant public cancellation without a teardown guard
- confidence: sure

## Drag contexts advertise writable fields backed by getter-only properties
- where: packages/core/src/interactions/gestures/dragGesture/dragGesture.ts:18 (DragGestureCtx)
- scenario: A typed base drag callback replaces `ctx.current` with a grid-rounded point, or assigns a new object to `ctx.scratch`. Both assignments typecheck but throw in strict mode because `ctxOf` supplies getters without setters. The rectangle context has the same mismatch even though it supplies explicit corner setters. Declare the getter-only fields readonly so typed consumers use the supported update paths.
- evidence: read
- severity: medium
- fix: packages/core/src/interactions/gestures/dragRect/dragRect.ts
- size: design
- cause: mutable context declarations for getter-only properties
- confidence: sure

## A second pointer's click on the drag source is swallowed
- where: packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:267 (useDragHandle)
- scenario: Start dragging a wide row with a mouse, then tap its exposed portion with a touchscreen finger before releasing the mouse. The handle ignores the second press, but the source's capture guard consumes that finger's click because no `pointerId` filter was supplied. The guards installed on release also omit the filter and can consume a second pointer's delayed click. The unrelated tap should reach the row.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: drag click guards omit pointer identity
- confidence: sure

## Canceled drags retain the source and document listeners after an unseen release
- where: packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:190 (afterRelease)
- scenario: Drag a row out of a window, switch focus, and release in another window. Blur cancels the session and opens this follow-up wait. If the user stays in the other window, even removing the original row leaves four capture listeners in the original document holding the guard and row indefinitely. The click guard needs a way to expire or be released when its source is gone, while still covering a late release on a surviving row.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unbounded follow-up wait with no disposal path
- confidence: sure

## The post-cancel guard misses a release while another mouse button remains down
- where: packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:196 (afterRelease)
- scenario: Start a primary-button drag, press the secondary button, cancel with Escape, then release the primary button while still holding the secondary button. Browsers report the chord change as a move, and the tracked button is gone. The regular pointer session treats that mask change as a release, but the follow-up guard stays attached because `buttons` is still 2, leaving click suppression armed beyond the tracked press.
- evidence: read
- severity: low
- fix:
- size: line
- cause: zero-buttons test instead of the tracked button mask
- confidence: sure

## Drag release can click the source and destination's common ancestor
- where: packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:275 (useDragHandle)
- scenario: Put a source and a sibling drop zone inside a clickable panel. Mouse-drag onto the sibling and release. With no capture, the browser targets the click at the nearest common ancestor of press and release. The guard on the source never sees the panel's click, so a successful drop can also trigger the panel's click action. The release guard must cover the click's possible ancestor target.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: release click suppression is scoped only to the source subtree
- confidence: sure

## Drop targets inside a shadow root are invisible to the drag
- where: packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:36 (findZone)
- scenario: Put a drop zone and its ref on an element inside an open shadow root, then drag onto it. Document hit testing returns the shadow host, which the registered inner element does not contain. The zone receives no hover, move, or drop. Hit testing needs to descend into the shadow root and use composed ancestry where it compares hits to registered zones.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: document-only hit testing and DOM-only containment
- confidence: sure

## Default drag ghosts can take keyboard focus
- where: packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:57 (defaultGhost)
- scenario: Drag a row by its label while the row also contains a button or link. Tab during the drag. The appended clone still contains focusable elements because only IDs and names were stripped and `pointer-events: none` only affects pointer hit testing. Tab can reach a duplicate control and focus is lost when the ghost is removed. A visual clone should be inert.
- evidence: read
- severity: low
- fix:
- size: line
- cause: cloned interactive subtree is not made inert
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
