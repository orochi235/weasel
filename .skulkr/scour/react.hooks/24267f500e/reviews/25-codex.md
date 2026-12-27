## Setting canvas focus programmatically can make the state and getter disagree
- where: packages/react/src/useCanvasFocus.ts:117 (useCanvasFocus)
- scenario: Mount a focusable host with an open shadow root, focus an input in that root, then call the returned setFocused(true). The state becomes true but getFocused() is still false because a tracked shadow descendant owns focus. The next slow check also resets the state, so state-gated chrome and a layer reading the getter can disagree in the meantime.
- evidence: read
- severity: medium
- size: function
- cause: the imperative setter bypasses DOM validation without replacing the tracked focus source
- confidence: sure

## The color-scheme and reduced-motion stubs treat negated queries as positive ones
- where: packages/react/src/testing/stubMatchMedia.ts:66 (asksFor)
- scenario: Install stubColorScheme('dark') and call matchMedia('not all and (prefers-color-scheme: dark)'). The stub returns true, although the query is false in dark mode. Switching to light fires a change to false, the reverse of the browser's change. The same substring test is used in the reduced-motion stub.
- evidence: read
- severity: low
- size: function
- cause: query evaluation uses a substring match
- confidence: sure

## A hidden settings provider updates imperative reads without notifying its subscribers
- where: packages/react/src/useKitSetting.ts:37 (KitSettingsProvider)
- scenario: A descendant hands its useKitSettings() store to an imperative reader outside an Activity boundary. Hide the Activity, then commit a different provider value while hidden. The insertion effect stages the value and store.get returns it, but the provider's disconnected layout effect cannot flush, so the active subscriber keeps its previous value until reveal. If the Activity is removed while hidden, that notification never arrives.
- evidence: read
- severity: medium
- size: design
- cause: staging runs in hidden commits while publication depends on a connected layout effect
- confidence: likely

## Hiding a window listener in Activity leaves it active during the hide commit's layout effects
- where: packages/react/src/useWindowEvent.ts:49 (useWindowEvent)
- scenario: Hide a visible Activity containing the listener and have a surviving component dispatch a resize event in a layout effect of that commit. The listener still handles the event from the hidden subtree because hiding disconnects its layout effects without running the insertion cleanup, and the only remaining detach runs in passive cleanup.
- evidence: read
- severity: medium
- size: design
- cause: the subscription disconnects in a different commit phase than the Activity's layout effects
- confidence: sure

## A suspended popout frame loop misses a new target in the ambient document
- where: packages/react/src/visibleRafTarget.ts:88 (useRafTarget)
- scenario: Suspend a loop on a popout element that is offscreen. In a child-only commit, mount a replacement in the opener's document and repoint the getter there while leaving the popout element in place. The pending frame still waits for the popout, though its current target is in view. The prior ruling assumes the ambient document is always watched, but trackElement watches only the current element's owner document and roots when the getter has a target, as shown in elementRoots.ts:73.
- evidence: read
- severity: medium
- fix: packages/react/src/elementRoots.ts
- size: function
- cause: tracking substitutes the popout document for the ambient document
- confidence: sure

## A hidden claim continues winning after its owner commits a null slot
- where: packages/react/src/useClaim.ts:28 (useClaim)
- scenario: Let a claim win, hide its owner with Activity, then update its claims argument to null while hidden. The old slot still publishes that claim to visible readers until the owner reveals or unmounts, although null is documented to claim nothing. Hiding alone preserves ownership by design. The stale claim here survives an explicit withdrawal.
- evidence: read
- severity: medium
- size: design
- cause: switching or releasing slots depends on a layout effect disconnected while hidden
- confidence: sure

## A synchronous frame clock makes useElapsed overflow the stack on mount
- where: packages/react/src/useElapsed.ts:49 (useElapsed)
- scenario: Pass the synchronous requestFrame clock used in useVisibleRaf.test.tsx:409, which calls the callback with an advancing timestamp before returning the handle. In useElapsed the mount requests a frame, and every callback requests another before returning. Each is delivered on the current stack, so the mount throws a stack overflow before it can publish an elapsed value.
- evidence: read
- severity: medium
- fix: packages/react/src/scheduledFrame.ts
- size: design
- cause: a self-request on a synchronous clock recursively delivers another frame
- confidence: sure

## A host already focused when focusProps attach stays reported as blurred
- where: packages/react/src/useCanvasFocus.ts:118 (useCanvasFocus)
- scenario: Focus a focusable host in server markup before the client starts hydration, then hydrate it with the hook's default options and spread focusProps. Focus stays on the existing DOM node without a new focus event. The mount watcher has no element to check, so focused and getFocused() both stay false until another focus transition.
- evidence: read
- severity: medium
- size: design
- cause: the host identity is discovered only through a focus event
- confidence: sure

## React 18 StrictMode invalidates a mount ref callback's async ticket while its owner stays mounted
- where: packages/react/src/useLatestOnly.ts:15 (useLatestOnly)
- scenario: A component using React 18 StrictMode starts a promise from a DOM callback ref and takes a useLatestOnly ticket before starting it. StrictMode replays passive effects without replaying callback refs in React 18. The fallback cleanup drops the ticket, the request is never restarted, and the answer is ignored by the still-mounted owner.
- evidence: read
- severity: low
- size: design
- cause: the older React fallback treats every passive cleanup as removal
- confidence: sure

## Files read

packages/react/src/testing/renderSettled.tsx
packages/react/src/testing/stubMatchMedia.ts
packages/react/src/useCanvasFocus.ts
packages/react/src/useClaim.ts
packages/react/src/useCommittedElement.ts
packages/react/src/useElapsed.ts
packages/react/src/useElementTracking.ts
packages/react/src/useKitSetting.ts
packages/react/src/useLatest.ts
packages/react/src/useLatestOnly.ts
packages/react/src/useListenOn.ts
packages/react/src/useNearViewport.ts
packages/react/src/useNotified.ts
packages/react/src/useOnRemoval.ts
packages/react/src/useStableByContent.ts
packages/react/src/useVisibleRaf.ts
packages/react/src/useWindowEvent.ts
packages/react/src/visibleRafTarget.ts
packages/react/src/watchDevicePixelRatio.ts
packages/react/src/watchElementMove.ts
packages/react/src/watchResize.ts

<!-- done: 9 findings, files read: 21 -->
