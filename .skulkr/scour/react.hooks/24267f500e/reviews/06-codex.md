## Moving focus out of a removed shadow-tree canvas leaves the focus flag set
- where: packages/react/src/useCanvasFocus.ts:107 (watchFocusLoss)
- scenario: A canvas inside a web component's shadow root receives focus, then React removes just the canvas while keeping the host mounted. Removal can omit blur and the document observer never sees the shadow-tree mutation, leaving focus-gated affordances enabled until another qualifying event or mutation.
- evidence: read
- severity: medium
- size: function
- cause: observing only the document tree
- confidence: sure

## Reasserting focus disables focus-loss tracking
- where: packages/react/src/useCanvasFocus.ts:55 (useCanvasFocus)
- scenario: After a canvas receives DOM focus, call the exposed setFocused(true) to reaffirm its state. The watcher is removed before the identical-value check and is never reattached. Removing the focused canvas without blur then leaves getFocused() true.
- evidence: read
- severity: low
- size: function
- cause: same-value imperative update tears down the DOM watcher
- confidence: sure

## A child-only commit can leave the committed element pointing to a detached node
- where: packages/react/src/useCommittedElement.ts:11 (useCommittedElement)
- scenario: A parent passes the object ref to a child that alternates keyed host elements using its own local state. The ref gets the new element, but the parent's layout effect does not run for that child-only update, so effects keyed on the returned element keep the previous node until the parent happens to render.
- evidence: read
- severity: medium
- size: design
- cause: object ref changes do not notify the hook owner
- confidence: sure

## A throwing held frame prevents later held frames from running
- where: packages/react/src/testing/renderSettled.tsx:67 (holdFrames)
- scenario: Two components schedule frames during renderSettled and the first callback throws. In a browser the second callback still runs. Here forEach exits on the throw and the second callback has already been consumed from the native queue, so it is lost.
- evidence: read
- severity: low
- size: function
- cause: shared callback dispatch aborts at the first exception
- confidence: sure

## An oversized element can move inside a clip without reporting the move
- where: packages/react/src/watchElementMove.ts:225 (watchElementMove)
- scenario: Inside a stationary 200px-wide positioned overflow-hidden panel, a 400px-wide child spans the panel at left -100px. A layout update moves it to -80px. It still covers the full clip, so the framed observer and the wide-root observer both keep the same intersection ratio and the clip-root watcher sees no move. The nonzero-ratio branch has no retry, so onMove never sees the new box.
- evidence: read
- severity: medium
- size: design
- cause: position inferred from overlap ratios that can both stay constant
- confidence: sure

## Retargeting to a visible element in another window leaves visibility events on the old document
- where: packages/react/src/useVisibleRaf.ts:141 (useVisibleRaf)
- scenario: A running loop uses a target getter, which now points to an in-view element in a popout without a React render. request() switches the observed element, but its visible branch never moves the visibility listener. If the old and new targets share an observer delivery or the new report has yet to arrive when the popout hides, its visibilitychange is missed. A suspended native clock can then resume without the loop's onSuspend and onResume pair.
- evidence: read
- severity: medium
- size: function
- cause: visible request path skips document synchronization
- confidence: likely

## A descendant's layout-effect request can be lost on Strict Mode replay
- where: packages/react/src/useVisibleRaf.ts:142 (useVisibleRaf)
- scenario: A parent creates the loop and a child starts it with loop.request() in its layout effect. The first mount works. Strict Mode cleanup cancels the frame and marks the loop dead, then the child's layout effect runs again before the parent's layout setup marks it alive. The replay request is ignored and the loop never starts.
- evidence: read
- severity: medium
- size: design
- cause: request liveness relies on parent layout setup preceding child setup
- confidence: sure

## Elapsed time can jump when the default frame clock changes windows
- where: packages/react/src/useElapsed.ts:23 (useElapsedRaf)
- scenario: Keep the hook mounted and switch its visible target from the main window to a newly opened same-origin popout. useVisibleRaf moves to the popout's clock. Both options.requestFrame values are undefined, so the transport syncs a timestamp from the new time origin without rebasing and can jump instead of preserving accumulated elapsed time.
- evidence: read
- severity: medium
- fix: packages/react/src/useElapsed.ts, packages/react/src/useVisibleRaf.ts, packages/react/src/scheduledFrame.ts
- size: design
- cause: compares the injected option instead of the effective clock
- confidence: sure

## Changing a settings override gives descendant render and layout different values
- where: packages/react/src/useKitSetting.ts:33 (KitSettingsProvider)
- scenario: Update a provider's override and a descendant prop in one commit. The descendant renders with the previous useKitSetting value because the store is staged only during commit. Its layout effect for the changed prop can act on that stale rendered value while store.get already returns the new one. The later subscription-driven render cannot undo an imperative action the layout effect already took.
- evidence: read
- severity: medium
- size: design
- cause: render snapshot updates after the consumers have rendered
- confidence: sure

## Abandoned renders can permanently subscribe to a live source
- where: packages/react/src/useNotified.ts:17 (notifiedOf)
- scenario: Open a component reading useNotified with a long-lived clock or timeline handle in a transition that suspends, then navigate away before the component commits. The render already subscribed and discarded the unsubscribe, so the source retains and calls the counter listener even though no consumer ever mounted. The same subscription also survives the last real consumer's unmount.
- evidence: read
- severity: low
- size: design
- cause: render-time subscription has no release path
- confidence: sure

## A listener stays on the old node after a child-only replacement
- where: packages/react/src/useListenOn.ts:11 (useListenOn)
- scenario: A parent passes its ref into a child that replaces a keyed host element in response to the child's own state update. The child commits and changes ref.current without running the parent's effects. The old element keeps its listener and events on the new one are missed until the owner renders.
- evidence: read
- severity: medium
- size: design
- cause: observes owner renders instead of ref attachment changes
- confidence: sure

## A near-viewport observer stays on the old node after a child-only replacement
- where: packages/react/src/useNearViewport.ts:76 (useNearViewport)
- scenario: A child with its parent's element ref swaps a near node for a far one using local state. The parent hook's effect does not run. The old observer can report the detached node, but only a later owner render causes the actual replacement to be watched, and if the old answer stays false there may be no such render when a replacement comes into view.
- evidence: read
- severity: medium
- size: design
- cause: target synchronization depends on the hook owner's commit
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

<!-- done: 12 findings, files read: 19 -->
