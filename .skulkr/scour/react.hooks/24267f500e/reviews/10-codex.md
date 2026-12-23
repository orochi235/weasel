## Removing a focused element inside a shadow root leaves focus state true
- where: packages/react/src/useCanvasFocus.ts:107 (watchFocusLoss)
- scenario: Spread focusProps on a focusable host inside a shadow root, focus it, and conditionally remove it while keeping the hook mounted. Removal can fire no blur, and the document observer cannot see the removal inside the shadow tree. getFocused() and focused stay true after the element goes away.
- evidence: read
- severity: medium
- size: function
- cause: observer watches only the document tree
- confidence: sure

## Reasserting focus disables removal detection
- where: packages/react/src/useCanvasFocus.ts:55 (useCanvasFocus)
- scenario: Focus the host through its DOM handler, then call setFocused(true) to keep the same state. The call stops the removal observer before checking whether anything changed, so subsequently removing the focused host without a blur leaves the hook focused.
- evidence: read
- severity: low
- size: function
- cause: idempotent setter tears down the focus watch
- confidence: sure

## A child-only commit can leave the committed element permanently stale
- where: packages/react/src/useCommittedElement.ts:12 (useCommittedElement)
- scenario: A parent calls the hook and passes its ref to a child that mounts or replaces the host in response to its own state. React updates ref.current in the child's commit, but the parent's layout effect does not run. The parent keeps returning null or the removed host until it happens to render again.
- evidence: read
- severity: medium
- size: design
- cause: object ref changes do not schedule the hook owner
- confidence: sure

## Element listeners stay on the old host after a child-only replacement
- where: packages/react/src/useListenOn.ts:11 (useListenOn)
- scenario: Pass the ref to a stateful child that swaps its scrollable element without re-rendering the component calling useListenOn. The child's commit changes ref.current, but the attach effect never runs. The new element misses the events and the old element retains its listener until an owner render or unmount.
- evidence: read
- severity: medium
- size: design
- cause: ref changes are sampled only on owner renders
- confidence: sure

## Elapsed time jumps when the default clock moves to another window
- where: packages/react/src/useElapsed.ts:23 (useElapsedRaf)
- scenario: Retarget a running loop from the main window to an already-open visible popout with a different animation timestamp origin. Both clocks have requestFrame undefined, so the transport syncs against the new origin without a rebase, even though the elapsed hook promises to exclude clock-origin jumps.
- evidence: read
- severity: medium
- fix: packages/react/src/useElapsed.ts, packages/react/src/useVisibleRaf.ts, packages/react/src/scheduledFrame.ts
- size: design
- cause: clock tracking uses the option instead of the effective clock
- confidence: sure

## A changed setting can reach a consumer layout effect one commit late
- where: packages/react/src/useKitSetting.ts:58 (useKitSetting)
- scenario: Update a provider setting and a descendant's own prop in the same render. A descendant layout effect keyed on the prop and the setting returned by useKitSetting runs with the old setting captured during render, while useKitSettings().get(path) in that same effect reads the new setting staged during insertion. A later store-driven render corrects the hook value after the first layout effect already ran.
- evidence: read
- severity: medium
- size: design
- cause: provider stages the new snapshot after descendants render
- confidence: sure

## Raising a changed claim publishes an intermediate stack
- where: packages/react/src/useClaim.ts:34 (useClaim)
- scenario: Two selection publishers share a slot. The older publisher changes its selection with raise enabled, as usePublishSelection does. A synchronous Claims.subscribe listener reading all() first sees the new selection in the older position with the other publisher on top, then sees it on top in a second notification. The one write should publish the new selection in its raised position.
- evidence: read
- severity: low
- fix: packages/react/src/useClaim.ts, packages/registry/src/claims.ts
- size: design
- cause: value update and reorder publish separately
- confidence: sure

## One held frame throwing discards the remaining held frames
- where: packages/react/src/testing/renderSettled.tsx:67 (holdFrames)
- scenario: Two frames become due inside actSettled and the first frame throws. The synchronous forEach exits before calling the second frame, whose browser callback already ran and queued it for release. A native animation frame throwing still leaves sibling frame callbacks able to run.
- evidence: read
- severity: low
- size: function
- cause: held callbacks lack per-frame error isolation
- confidence: sure

## A near-viewport observer misses a host replaced in a child-only commit
- where: packages/react/src/useNearViewport.ts:78 (useNearViewport)
- scenario: The hook owner passes the ref to a child that replaces a far host with a near one on its own state update. The effect never sees the new ref.current because the owner did not render. The old observer cannot report the new host's position, so lazy content can remain withheld.
- evidence: read
- severity: medium
- size: design
- cause: host identity is sampled only on owner renders
- confidence: sure

## Popout targets use the opener's intersection root
- where: packages/react/src/visibleRafTarget.ts:97 (useRafTarget)
- scenario: A component in the opener names a visible host portaled into a separate popout window. The initial geometry check uses the popout viewport, but the implicit-root IntersectionObserver belongs to the opener's browsing context. The target belongs to a different top-level context and cannot intersect that root. Its report closes the gate even while the host is visible in the popout.
- evidence: read
- severity: medium
- size: design
- cause: intersection observer is shared across target documents
- confidence: sure

## A request that retargets a visible loop leaves document and clock subscriptions behind
- where: packages/react/src/useVisibleRaf.ts:146 (useVisibleRaf)
- scenario: A target getter changes from a visible host in one window to one in another without an owner render. Call request while an old-clock frame is already queued. The request updates the intersection target, but its visible fast path skips syncGate, so it neither switches the visibility listener nor moves the pending frame to the new window's clock. It can wait on the old window even though the new one is ready to paint.
- evidence: read
- severity: medium
- size: function
- cause: request fast path omits document and clock synchronization
- confidence: sure

## A small box can shrink without any move report
- where: packages/react/src/watchElementMove.ts:193 (watchInner)
- scenario: A visible 3 by 20 CSS-pixel marker transitions to 2 by 20 while holding its top-left corner. It remains completely within the outer frame, with intersection ratio 1, and the inner frame was skipped because its original width was below 4. Its right edge moved a full pixel and the watcher never reports the change.
- evidence: read
- severity: low
- size: function
- cause: thin boxes have no inner size detection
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
