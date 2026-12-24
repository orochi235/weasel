## A held frame can hang actSettled when the test awaits it
- where: packages/react/src/testing/renderSettled.tsx:27 (actSettled)
- scenario: A test passes an async callback that awaits a promise resolved by requestAnimationFrame to step a frame before asserting. The wrapper queues the resolver until release, but release waits for act and act waits for the promise. The test times out instead of stepping the frame.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: release depends on completion of code whose frames are held
- confidence: sure

## A reentrant media change can swallow the notification for a second list
- where: packages/react/src/testing/stubMatchMedia.ts:79 (stubMatchMedia)
- scenario: Two lists for the same reduced-motion query start false. In the first list's true listener, a test immediately restores false. The second list's active entry still says false during the nested call, and the outer iteration then reads the restored false too. The second subscriber sees neither event even though both lists' matches changed.
- evidence: read
- severity: low
- fix:
- size: function
- cause: dispatch interleaved with evaluation of one media update
- confidence: sure

## Held-frame wrappers can retain every callback and cancellation from a settled render
- where: packages/react/src/testing/renderSettled.tsx:48 (holdFrames)
- scenario: A mounted useVisibleRaf loop schedules a frame while renderSettled holds frames. Its scheduler retains the overridden cancel function in cancelRef, including after the frame has run. Restoring the globals leaves the captured wrapper and its closed-over queues live. The due array can keep callbacks for other loops from the same render reachable even after those loops unmount.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: release restores globals without clearing the retained batch
- confidence: sure

## Raising a changed claim publishes the previous winner first
- where: packages/react/src/useClaim.ts:34 (useClaim)
- scenario: Two canvases claim the ambient selection slot and the older canvas writes a new selection with raise enabled. A synchronous Claims subscriber receives the set notification while the other canvas is still current, then another notification with the updated canvas current. A subscriber reflecting the active selection sees a separate state transition for an update that is supposed to make the writer newest.
- evidence: read
- severity: low
- fix: packages/registry/src/claims.ts
- size: design
- cause: value change and promotion run in separate transactions
- confidence: sure

## A focused shadow descendant marks its host as directly focused
- where: packages/react/src/useCanvasFocus.ts:81 (useCanvasFocus)
- scenario: Spread focusProps onto a focusable host with a shadow-root input and tab into that input from outside. The focus event seen at the host retargets to the host, and the outer document's activeElement is also the host. The hook reports focused and shows canvas chrome even though the focused node is the input. The focusProps contract says to ignore focus on a child.
- evidence: read
- severity: low
- fix:
- size: function
- cause: DOM shadow retargeting treated as direct focus
- confidence: sure

## A frame uses the visibility of an element the loop no longer targets
- where: packages/react/src/useVisibleRaf.ts:102 (useVisibleRafOnClock)
- scenario: A running loop targets a visible child and has a frame pending. A child-only commit replaces the ref with an offscreen child without rendering the hook owner. There is no mutation tracker while the loop is running, so the scheduled frame reads the previous child's true intersection flag and runs before its request for the next frame synchronizes the observer. The opposite stale answer can also make isVisible report false for a replacement already in view.
- evidence: read
- severity: medium
- fix: packages/react/src/visibleRafTarget.ts
- size: function
- cause: visibility check does not synchronize target identity
- confidence: sure

## A queued intersection for an earlier observation can suspend a newly selected target
- where: packages/react/src/visibleRafTarget.ts:77 (useRafTarget)
- scenario: Reuse one observer while switching a target from A to B and back to A in the same document before delivery. A queued report from A's first observation says it is offscreen, but layout has since moved A onscreen and the last sync provisionally sees it in view. The old report still matches the current node and closes the gate until a fresh report arrives.
- evidence: read
- severity: low
- fix:
- size: function
- cause: queued entries checked by node identity alone
- confidence: sure

## A fully clipped element can keep an obsolete viewport answer after the root changes size
- where: packages/react/src/useNearViewport.ts:20 (observeNear)
- scenario: A browser with classic scrollbars gains a vertical document scrollbar after content grows, without a window resize or a scroll. A box inside an overflow clip sits entirely inside the old right edge but outside the new right edge with a 0px margin. The intersection stays zero, so there need be no new entry, and the slow check still compares against the old root bounds. The hook keeps reporting near.
- evidence: read
- severity: low
- fix:
- size: function
- cause: slow check reuses an unrefreshed root rectangle
- confidence: likely

## A scaled clipping root can hide a multi-pixel move
- where: packages/react/src/watchElementMove.ts:44 (marginAround)
- scenario: Inside an overflow container scaled 4x, start with a fully visible box from x=10.25 to x=30.25 in the container's local coordinates. Move it right by half a local pixel. The outer frame still contains the box between x=10 and x=31, and the inside frame remains wholly inside the box. Neither ratio changes, so there is no report or slow check even though the box moved two screen pixels. The accepted blind zone is under one screen pixel, whereas the rounding here happens before applying the root's transform.
- evidence: read
- severity: low
- fix:
- size: function
- cause: rounding blind zone grows with the clipping root's scale
- confidence: sure

## An error in a released frame can replace the test's original failure
- where: packages/react/src/testing/renderSettled.tsx:33 (actSettled)
- scenario: An async test schedules a frame that throws, waits long enough for its callback to enter the held queue, then fails an assertion. The finally block releases the frame and throws its error, replacing the rejected assertion with the frame error. Vitest loses the original failure and its location.
- evidence: read
- severity: low
- fix:
- size: function
- cause: throwing cleanup overrides the original rejection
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
packages/react/src/useStableByContent.ts
packages/react/src/useVisibleRaf.ts
packages/react/src/useWindowEvent.ts
packages/react/src/visibleRafTarget.ts
packages/react/src/watchDevicePixelRatio.ts
packages/react/src/watchElementMove.ts
packages/react/src/watchResize.ts

<!-- done: 10 findings, files read: 20 -->
