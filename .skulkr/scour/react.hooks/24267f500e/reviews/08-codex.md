## Raising a changed claim publishes an intermediate winner
- where: packages/react/src/useClaim.ts:34 (useClaim)
- scenario: A selection publisher in SelectionContext changes its value with raise enabled while a newer publisher holds the slot. A synchronous Claims.subscribe listener sees the lower claim change while current() still returns the previous winner, then gets a second notification with the new winner. The changed value and its promotion are one update to the slot.
- evidence: read
- severity: medium
- fix: packages/react/src/useClaim.ts, packages/registry/src/claims.ts
- size: design
- cause: separate notifying transactions for replacement and promotion
- confidence: sure

## Removing a focused canvas inside a shadow tree leaves focus set
- where: packages/react/src/useCanvasFocus.ts:107 (watchFocusLoss)
- scenario: A persistent host spreads focusProps on a focusable element inside a shadow root, focuses it, then conditionally removes it while keeping the hook mounted. Removal does not deliver blur, and mutations inside that shadow root never reach the document observer, so getFocused() stays true until another event or unrelated document mutation.
- evidence: read
- severity: medium
- size: function
- cause: observation stops at the document boundary
- confidence: sure

## Strict Mode drops the removal watch for a canvas focused on mount
- where: packages/react/src/useCanvasFocus.ts:74 (useCanvasFocus)
- scenario: A React autoFocus host fires onFocus in the mount commit. Strict Mode runs the effect cleanup and then setup again without focusing the already focused element again. Cleanup disconnects the observer and setup only returns a cleanup function. Later removal of that host while the hook stays mounted leaves focused true.
- evidence: read
- severity: medium
- size: function
- cause: effect cleanup has no matching setup
- confidence: likely

## Window handlers can run after their owner has unmounted
- where: packages/react/src/useWindowEvent.ts:32 (useWindowEvent)
- scenario: A component listening for resize unmounts and a surviving component dispatches a resize from its layout effect in the same commit. The removed component's passive cleanup has yet to run and its last committed options still say enabled, so its handler runs after removal.
- evidence: read
- severity: medium
- size: function
- cause: unmount is invisible to the committed listener guard
- confidence: sure

## A pending frame retains its old phase when the phase option changes
- where: packages/react/src/useVisibleRaf.ts:103 (syncClock)
- scenario: A paint loop has requested a frame. Before delivery, its owner changes phase to update while keeping the same requestFrame. An earlier paint loop on that clock can paint before the changed loop runs, since syncing leaves the old callback outside the update queue.
- evidence: read
- severity: medium
- fix: packages/react/src/useVisibleRaf.ts, packages/react/src/scheduledFrame.ts
- size: function
- cause: schedule reconciliation compares only the clock
- confidence: sure

## A suspended loop can miss removal after its target moves into another shadow root
- where: packages/react/src/visibleRafTarget.ts:45 (watchRemoval)
- scenario: A loop is suspended on an offscreen element in one shadow root. DOM code moves that same element to another shadow root where it remains offscreen. The old root's mutation callback sees the same connected element and keeps watching the old roots. If the new root later removes it with no owner render, the removal goes unnoticed and the pending frame stays suspended even though the disconnected element should stop gating.
- evidence: read
- severity: medium
- size: function
- cause: removal watch keys on element identity alone
- confidence: sure

## One throwing held frame prevents the rest of the batch from running
- where: packages/react/src/testing/renderSettled.tsx:68 (holdFrames)
- scenario: Two callbacks have become due during actSettled. The first throws. The forEach aborts, so the second callback is lost even though the browser already delivered its native wrapper and would have run it independently of the first error. A loop waiting on that second callback can remain stuck.
- evidence: read
- severity: low
- size: function
- cause: no error isolation between frame callbacks
- confidence: sure

## A scaled clipping root produces a mispositioned movement frame
- where: packages/react/src/watchElementMove.ts:43 (marginAround)
- scenario: An overlay anchor sits in an overflow-hidden panel scaled to half size. The code adds the panel's unscaled clientWidth to its transformed viewport edge. For a 200px panel rendered at 100px, the right inset is overestimated by 100px, which can collapse the intersection frame for a small, fully visible anchor. A layout shift then waits for the one-second zero-ratio retry before the overlay can follow.
- evidence: read
- severity: medium
- size: function
- cause: mixing layout and viewport coordinates
- confidence: likely

## Reasserting true focus disables removal tracking
- where: packages/react/src/useCanvasFocus.ts:55 (change)
- scenario: Focus a canvas through the DOM, then call the public setFocused(true) while it is already focused. The call disconnects the removal observer before checking equality. Removing the canvas while the hook remains mounted now leaves getFocused() true.
- evidence: read
- severity: low
- size: function
- cause: imperative update clears the observer before a no-op
- confidence: sure

## Committed layout code can read two different values for one kit setting
- where: packages/react/src/useKitSetting.ts:57 (useKitSetting)
- scenario: Change a provider's tree.typeaheadMs and a child prop in the same update. A child layout effect triggered by the prop sees the old useKitSetting value captured during render, while useKitSettings().get already reads the new value staged by insertion effects. If the layout effect uses the value to start a timer for that prop change, the subsequent store-driven render does not correct the timer.
- evidence: read
- severity: medium
- size: design
- cause: changing the render snapshot after render and before layout
- confidence: sure

## Media stubs emit change even when a query's match is unchanged
- where: packages/react/src/testing/stubMatchMedia.ts:44 (stubMatchMedia)
- scenario: Register a change callback on the reduced-motion list from stubReducedMotion(false), then set false again. The listener runs even though the browser would have no change to report, so a test can pass on a notification production never receives.
- evidence: read
- severity: low
- size: function
- cause: dispatch does not compare previous and next match results
- confidence: sure

## Files read

packages/react/src/testing/renderSettled.tsx
packages/react/src/testing/stubMatchMedia.ts
packages/react/src/useCanvasFocus.ts
packages/react/src/useClaim.ts
packages/react/src/useCommittedElement.ts
packages/react/src/useElapsed.ts
packages/react/src/useKitSetting.ts
packages/react/src/useLatest.ts
packages/react/src/useLatestOnly.ts
packages/react/src/useListenOn.ts
packages/react/src/useNearViewport.ts
packages/react/src/useNotified.ts
packages/react/src/useStableByContent.ts
packages/react/src/useVisibleRaf.ts
packages/react/src/useWindowEvent.ts
packages/react/src/visibleRafTarget.ts
packages/react/src/watchDevicePixelRatio.ts
packages/react/src/watchElementMove.ts
packages/react/src/watchResize.ts

<!-- done: 11 findings, files read: 19 -->
