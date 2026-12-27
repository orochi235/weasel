## The media preference stubs answer negated queries as positive ones
- where: packages/react/src/testing/stubMatchMedia.ts:66 (asksFor)
- scenario: With `stubReducedMotion(true)` installed, `matchMedia('not all and (prefers-reduced-motion: reduce)').matches` is true because the feature text appears in the query. The negation should make it false. With `stubReducedMotion(false)`, the same query should be true, but the stub always answers false. Tests of the complementary motion preference can therefore exercise the wrong branch.
- evidence: read
- severity: low
- size: function
- cause: substring matching ignores the query operator
- confidence: sure

## A suspended frame loses track of its popout when its target is detached and reinserted
- where: packages/react/src/visibleRafTarget.ts:89 (syncRemoval)
- scenario: An owner in a hidden opener requests a frame for an offscreen element in a visible popout. The popout detaches that element and later reinserts it in view, with the target getter still returning the same element and no owner render. The detach resolves the element to null, so tracking drops the popout's document and the gate switches its visibility listener to the opener. Reinsertion then has no observer to wake the held frame. This is a previously watched document and the same target, so the ruled limit on discovering a first target in an unknown document does not apply.
- evidence: read
- severity: medium
- size: function
- cause: connectivity filtering discards the target's known document
- confidence: sure

## A window listener still fires during the commit that hides its Activity
- where: packages/react/src/useWindowEvent.ts:50 (useWindowEvent)
- scenario: A visible Activity contains a resize listener. Hide it in the same update that a visible sibling dispatches resize from a layout effect, such as a layout refresh after replacing a panel. The hidden listener receives the event because Activity has disconnected its layout effects and the hook waits until passive cleanup to disconnect the listener. The existing Activity test checks only after the commit and its passive effects have both finished.
- evidence: read
- severity: low
- size: function
- cause: disconnect is deferred to passive cleanup
- confidence: sure

## A hidden settings provider can change store reads without notifying subscribers
- where: packages/react/src/useKitSetting.ts:42 (KitSettingsProvider)
- scenario: A consumer subscribes to the store returned by `useKitSettings()` from outside the provider's Activity. Hide the Activity and update the provider's settings, then let React commit the hidden update. Insertion effects stage the new settings, so `get()` now returns the new value, but the hidden provider's layout effect does not flush. The external reader gets no notification unless the provider is revealed, and can keep displaying the old value indefinitely.
- evidence: read
- severity: low
- size: design
- cause: store publication is split across connected and disconnected effect phases
- confidence: likely

## The React 18 fallback drops live async tickets during Strict Mode replay
- where: packages/react/src/useLatestOnly.ts:15 (useLatestOnly)
- scenario: On React 18 under Strict Mode, a component starts one async request in an effect guarded by a ref so setup replay does not start it again. The request takes a ticket and resolves after replay. The simulated passive cleanup drops that ticket while the component is still mounted, so the only answer is rejected even though there was no newer request or unmount.
- evidence: read
- severity: low
- size: design
- cause: the legacy passive cleanup treats replay as removal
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

<!-- done: 5 findings, files read: 21 -->
