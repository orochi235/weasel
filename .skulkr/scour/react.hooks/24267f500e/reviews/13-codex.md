## A reentrant media update can deliver the same change twice
- where: packages/react/src/testing/stubMatchMedia.ts:79 (stubMatchMedia)
- scenario: Two lists match the same query and start false. Set the stub to true, and have the first list's change handler set it to true again. The inner setter dispatches to the second list, then the outer setter uses its saved false answer and dispatches to that list again. Its answer changed once.
- evidence: read
- severity: low
- fix:
- size: line
- cause: snapshot of previous answers survives listener dispatch
- confidence: sure

## A held frame failure masks the original test failure
- where: packages/react/src/testing/renderSettled.tsx:33 (actSettled)
- scenario: An async act body schedules a frame that becomes due while it awaits, then throws an assertion error. If that held callback also throws, release throws from the finally block and the caller receives only the frame error. The original assertion should remain observable.
- evidence: read
- severity: low
- fix:
- size: function
- cause: throwing cleanup replaces the pending rejection
- confidence: sure

## The media stub throws for a legacy change listener
- where: packages/react/src/testing/stubMatchMedia.ts:24 (mediaList)
- scenario: Code calls matchMedia(query).addListener(callback), as the repository's leak-probe test does with its own stub. The public browser type accepts the call, but this stub's EventTarget has no addListener method, so testing that code with stubMatchMedia throws before registering a listener.
- evidence: read
- severity: low
- fix:
- size: function
- cause: missing MediaQueryList listener aliases
- confidence: sure

## An update can suspend a paint loop and still cause it to paint
- where: packages/react/src/useVisibleRaf.ts:127 (syncGate)
- scenario: A pending paint frame on the shared clock first passes its visibility check and then drains due updates. An update uses flushSync to point that paint loop at an offscreen element. The paint loop's layout effect suspends it and cancels its frame, deliberately keeping the request pending. The in-flight paint callback then consumes that request and paints anyway because it only checks pending after updates. It also has no request left to service on resume.
- evidence: read
- severity: medium
- fix: packages/react/src/scheduledFrame.ts
- size: function
- cause: frame eligibility checked before update callbacks that can invalidate it
- confidence: sure

## A running frame can use the previous target's visibility
- where: packages/react/src/useVisibleRaf.ts:102 (isVisible)
- scenario: An onscreen element has reported intersection and a frame is scheduled. A child-only commit swaps the shared ref to an element below the viewport in the same document. The loop owner does not commit, and only suspended loops have mutation tracking. When the already scheduled frame fires it sees the old element's intersection and can paint the new offscreen target. The frame gate should reconcile the live target before deciding.
- evidence: read
- severity: medium
- fix: packages/react/src/scheduledFrame.ts, packages/react/src/visibleRafTarget.ts
- size: function
- cause: live document combined with an intersection cached for another element
- confidence: sure

## A clipped shadow-tree target misses the scroll recheck
- where: packages/react/src/useNearViewport.ts:31 (observeNear)
- scenario: An element sits inside an overflow-hidden scroller in a shadow root and starts below the viewport margin. Programmatically scroll that scroller enough to put the element's box inside the margin while it remains fully clipped. It can retain a zero intersection, and the shadow scroller's non-composed scroll event never reaches the document listener. The hook can keep reporting false until its slow poll even though this scroll should trigger a fresh observation.
- evidence: read
- severity: low
- fix:
- size: function
- cause: scroll capture only installed outside the shadow root
- confidence: likely

## Zoomed clipping roots amplify rounding into a missed multi-pixel move
- where: packages/react/src/watchElementMove.ts:49 (marginAround)
- scenario: In an overflow-clipping ancestor scaled by 4, a fully visible child starts on half-local-pixel edges. Rounding out the outer frame leaves 2 viewport pixels of slack on each side. Translate the child 1.5 viewport pixels after both observers settle. The outer ratio stays at one and the inset frame remains entirely inside the child, so its ratio stays unchanged too. The slow check is disabled for this full-size visible box and an anchored overlay stays behind. The ruled subpixel blind spot does not cover this move because the rounding is in local pixels.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: local-pixel margin rounding with viewport-pixel movement tolerance
- confidence: likely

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

<!-- done: 7 findings, files read: 20 -->
