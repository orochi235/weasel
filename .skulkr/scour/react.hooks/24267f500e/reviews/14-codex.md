## The matchMedia stub lacks standard listener entry points
- where: packages/react/src/testing/stubMatchMedia.ts:18 (mediaList)
- scenario: A test uses matchMedia(query).addListener(fn) or assigns list.onchange to mirror a browser consumer → the former throws and the latter never receives the dispatched change.
- evidence: read
- severity: medium
- size: function
- cause: only EventTarget listener methods implemented
- confidence: sure

## A reentrant media change can suppress another list's event
- where: packages/react/src/testing/stubMatchMedia.ts:81 (stubMatchMedia)
- scenario: Two lists match dark. The first list's change callback switches the stub back to dark when told it is light. The nested setter delivers the first list's dark event. The outer setter then reads dark for the second list and skips its light event, even though both lists matched the same query for the original change.
- evidence: read
- severity: low
- size: function
- cause: recomputing answers against mutable state during dispatch
- confidence: sure

## Focus on a shadow descendant is counted as focus on the host
- where: packages/react/src/useCanvasFocus.ts:80 (useCanvasFocus)
- scenario: Spread focusProps onto a tabbable custom element and focus a button inside its shadow root → the composed focus event is retargeted to the host, so target equals currentTarget, and the outer root's activeElement is also the host. The hook reports focused although its props explicitly ignore descendant focus.
- evidence: read
- severity: medium
- size: function
- cause: shadow DOM focus retargeting
- confidence: sure

## Viewport tracking can apply an old report after switching back to the same element
- where: packages/react/src/visibleRafTarget.ts:75 (syncObserver)
- scenario: A previously observed target queues an out-of-view entry. Before that entry is delivered, switch the loop to a second element and then back to the first after moving it into view. The old entry still matches the first element by identity and can suspend the visible loop until a fresh report corrects it.
- evidence: read
- severity: low
- size: function
- cause: report identity does not distinguish observation lifetimes
- confidence: sure

## A scaled clipping root can hide multi-pixel movement
- where: packages/react/src/watchElementMove.ts:50 (marginAround)
- scenario: In an overflow-hidden panel scaled up 4×, an element starts with three quarters of a local pixel of rounding slack on its trailing side. Move it right by two viewport pixels, or half a local pixel, with no resize or scroll. The outer frame still contains the box and the inner frame remains entirely within it, so neither ratio changes. A full outer ratio and an active inner watcher also disable the slow check. The overlay can stay two pixels behind. The accepted sub-pixel blind zone does not cover a multi-pixel viewport move.
- evidence: read
- severity: low
- size: function
- cause: root-local rounding enlarged by transform scale
- confidence: sure

## A held frame error can hide the error that failed actSettled
- where: packages/react/src/testing/renderSettled.tsx:33 (actSettled)
- scenario: A test schedules a frame that throws, waits one task long enough for it to be held, then rejects with an assertion failure. The release in finally throws the frame error and replaces the assertion failure, so the caller cannot diagnose the original test failure from the rejection.
- evidence: read
- severity: low
- size: function
- cause: throwing cleanup replaces the primary rejection
- confidence: sure

## Hiding a mounted Suspense tree invalidates its in-flight tickets
- where: packages/react/src/useLatestOnly.ts:10 (useLatestOnly)
- scenario: A mounted component starts a request from an event and keeps a ticket. An urgent update makes its already revealed Suspense boundary show a fallback, so React cleans up layout effects while preserving component state. If the request completes after reveal with no newer ticket, it still cannot land because hiding retired it even though the owner stayed mounted.
- evidence: read
- severity: medium
- size: design
- cause: layout effect cleanup also runs on Suspense hide
- confidence: sure

## The visibility getter can combine the new target's document with the old target's intersection
- where: packages/react/src/useVisibleRaf.ts:102 (useVisibleRafOnClock)
- scenario: A stable target callback is switched from a visible element to an offscreen element in the same document. Calling isVisible immediately, before a request, commit, or observer report, returns true from the old target's intersection, even though a request at that point synchronizes the target and suspends.
- evidence: read
- severity: low
- fix: packages/react/src/visibleRafTarget.ts
- size: function
- cause: visibility getter does not reconcile the target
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

<!-- done: 8 findings, files read: 20 -->
