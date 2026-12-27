## The first empty ref is reported as a change of element or roots
- where: packages/react/src/useElementTracking.ts:35 (useElementTracking)
- scenario: Mount the hook with a null ref, for example while a conditional child is absent. The tracker's initial sync changes its sentinel from undefined to null and sets rootsChanged to true even though the element and its containing roots are both absent. A caller using the flag to handle placement changes gets a false positive before any element arrives.
- evidence: read
- severity: low
- fix: packages/react/src/elementRoots.ts
- size: function
- cause: initial observer setup is reported as a placement change
- confidence: sure

## Media preference stubs match queries that negate the preference
- where: packages/react/src/testing/stubMatchMedia.ts:66 (asksFor)
- scenario: Call stubReducedMotion(true) and read matchMedia('not all and (prefers-reduced-motion: reduce)').matches. The stub reports true because the preference appears in the string, although the browser negates the matching condition and reports false. This also reverses change notifications for the query as the preference toggles.
- evidence: read
- severity: low
- size: design
- cause: substring matching ignores media query logic
- confidence: sure

## A suspended frame loop forgets the popout where its replacement target can mount
- where: packages/react/src/visibleRafTarget.ts:89 (syncRemoval)
- scenario: Keep the owner in a hidden main window and suspend its loop on an offscreen target in a visible popout. Unmount the target in a child-only commit, then mount its replacement in the same popout in a later child-only commit. The first mutation resolves the target to null and moves tracking to the main document. The second mutation is invisible to that tracker, so the held request never reaches the visible replacement until an owner commit, a request, or a main-document visibility change. The ruled limit concerns a document the loop has never been given. This popout was already observed, and trackElement replaces its roots instead of retaining it.
- evidence: read
- severity: medium
- fix: packages/react/src/elementRoots.ts
- size: design
- cause: target removal discards the last observed non-ambient document
- confidence: sure

## Removing a component that has always been Activity-hidden skips its removal callback
- where: packages/react/src/useOnRemoval.ts:25 (useOnRemoval)
- scenario: Render a component with useOnRemoval under an initially hidden React 19.2 Activity, let the hidden render commit, and delete the Activity without revealing it. The component never connects its layout or passive effects, so neither cleanup can run and both flags are still false in the insertion cleanup. The callback promised on removal is never queued.
- evidence: read
- severity: medium
- size: function
- cause: never-connected effects are treated as connected
- confidence: sure

## A window listener still receives events from the commit that hides its Activity
- where: packages/react/src/useWindowEvent.ts:52 (useWindowEvent)
- scenario: Render an enabled window listener under a visible Activity. Hide it in the same update that an ancestor layout effect dispatches the registered event. Hiding preserves the insertion effect and the listener is detached only in passive cleanup, so the already-hidden subscriber handles the event. The hook's Activity behavior is to suppress events while hidden.
- evidence: read
- severity: medium
- size: function
- cause: listener disconnection waits for passive cleanup
- confidence: sure

## Enabling a window listener on Activity reveal misses descendant layout events
- where: packages/react/src/useWindowEvent.ts:39 (useWindowEvent)
- scenario: Reveal a previously hidden Activity and enable its ancestor window listener in the same commit. Have a descendant layout effect dispatch the registered event on reveal. The insertion effect sees connected false and leaves the listener detached, then the descendant lays out before the listener owner's layout effect. The event is lost even though enabled changes are documented to take effect before the commit's layout effects.
- evidence: read
- severity: low
- size: design
- cause: attachment on reveal depends on the owner's layout effect
- confidence: sure

## A hidden settings provider updates get without notifying its store subscribers
- where: packages/react/src/useKitSetting.ts:43 (KitSettingsProvider)
- scenario: Save the provider's store using useKitSettings and subscribe from an external controller. Hide the provider in an Activity and commit a changed setting while it stays hidden. The insertion effect stages the new value, so get returns it, but the provider's disconnected layout effect cannot flush the notification. The controller can keep the old value indefinitely, or miss the change altogether if the setting changes back before reveal.
- evidence: read
- severity: medium
- size: function
- cause: staging stays active while the only notification effect is disconnected
- confidence: sure

## A clipped element stops getting immediate scroll checks after slot reassignment
- where: packages/react/src/useNearViewport.ts:38 (observeNear)
- scenario: Keep a light-DOM target clipped by a scrolling pane and change its slot so it is laid out in a pane inside a nested shadow root. The target stays nonintersecting and its DOM roots stay the same. Even after a slow recheck forces a new intersection report, watch(true) keeps the old scroll roots. A scroll in the new pane that moves the clipped box across the viewport margin is missed until the next periodic check, although the hook is meant to recheck on each scroll while clipped.
- evidence: read
- severity: low
- size: function
- cause: scroll roots are captured only when nonintersection begins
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

<!-- done: 8 findings, files read: 21 -->
