## A reentrant media setter can fire the same change twice
- where: packages/react/src/testing/stubMatchMedia.ts:81 (stubMatchMedia)
- scenario: Two lists match the same breakpoint. The first list's change listener reapplies the new test viewport through the setter. The inner pass updates and dispatches the second list. The outer pass still holds that list's pre-change answer in its copied entries and dispatches the second list again. Each list should report the transition once.
- evidence: read
- severity: low
- size: line
- cause: stale answers captured before synchronous callbacks
- confidence: sure

## Media lists returned by the stub omit the legacy listener API
- where: packages/react/src/testing/stubMatchMedia.ts:24 (mediaList)
- scenario: A compatibility test uses the stub and registers an ordinary MediaQueryList listener with addListener. This method is still on the browser's declared MediaQueryList and is supported by helpers such as watchDevicePixelRatio. The stub throws when the test calls it and likewise lacks removeListener.
- evidence: read
- severity: low
- size: function
- cause: incomplete MediaQueryList interface
- confidence: sure

## A held frame failure replaces the original test failure
- where: packages/react/src/testing/renderSettled.tsx:33 (actSettled)
- scenario: An async test schedules a frame, waits long enough for the helper to capture it, then fails an assertion. If the captured frame also throws, release throws from finally and the caller only receives the frame error. The assertion failure should survive cleanup.
- evidence: read
- severity: low
- size: function
- cause: throwing cleanup overrides the original rejection
- confidence: sure

## A Suspense hide invalidates tickets for a component that stays mounted
- where: packages/react/src/useLatestOnly.ts:10 (useLatestOnly)
- scenario: A consumer starts an async request using take(), and a Suspense boundary temporarily hides its already-mounted content during an urgent update. React disconnects layout effects for that hide. The cleanup drops the outstanding ticket, so its answer is discarded even after reveal, although the component still owns the request. PatternPicker and useAsyncOptions use the hook to guard async answers.
- evidence: read
- severity: medium
- size: line
- cause: layout effect teardown conflates hiding with unmounting
- confidence: sure

## A pending frame can run after its target is replaced by an offscreen element
- where: packages/react/src/useVisibleRaf.ts:102 (useVisibleRafOnClock)
- scenario: A parent loop requests one frame while its target ref points at a visible host. Before delivery, a child-only commit replaces that host with one below the viewport under the same ref, with no owner commit or additional request. The loop only tracks mutations while suspended. Its frame-time gate reads the new document but the old host's intersection bit, so it runs against the offscreen replacement.
- evidence: read
- severity: medium
- fix: packages/react/src/scheduledFrame.ts, packages/react/src/visibleRafTarget.ts
- size: function
- cause: frame-time gate uses intersection state for the previous target
- confidence: sure

## A queued intersection report can suspend a newly reobserved target
- where: packages/react/src/visibleRafTarget.ts:75 (useRafTarget)
- scenario: A loop observes A, the observer queues an offscreen report for A, and requests or commits retarget the loop to B and then back to A before delivery. A is now onscreen. The same observer survives both switches and the queued report matches by element, overwriting the new observation's visible state with the old offscreen answer until another report arrives.
- evidence: read
- severity: low
- size: function
- cause: queued entries identify the element without identifying its observation
- confidence: sure

## A thin element can shrink without a movement report
- where: packages/react/src/watchElementMove.ts:242 (watchElementMove)
- scenario: Watch a fully visible vertical rule measuring 3 by 100 pixels, then shrink its width to 2 pixels at the same position. The outer observer still holds the entire rule. The inner frame only insets the height, so its overlap as a fraction of the rule is unchanged too. Slow checking is disabled because the inner observer exists. The callback never hears about the box change.
- evidence: read
- severity: medium
- size: line
- cause: any inner observation is assumed to cover both dimensions
- confidence: sure

## A scaled clipping root enlarges the movement blind zone beyond a viewport pixel
- where: packages/react/src/watchElementMove.ts:47 (marginAround)
- scenario: Put a 40 by 40 CSS-pixel target at a fractional local offset inside a 4x-scaled overflow container. A half-CSS-pixel translation can fit inside the rounded outer margin and keep the inner frame fully covered, leaving both ratios unchanged and slow checking disabled. The overlay then misses a two-viewport-pixel move. The accepted subpixel blind zone does not cover this case because the rounding is in the clipping root's local coordinates.
- evidence: read
- severity: medium
- size: function
- cause: local-pixel rounding scales with the clipping root
- confidence: sure

## A Suspense hide can permanently stop an elapsed clock
- where: packages/react/src/useVisibleRaf.ts:158 (useVisibleRafOnClock)
- scenario: A mounted useElapsed clock requests its next frame, then an urgent Suspense fallback hides the already-shown content and disconnects its layout effects. The RAF cleanup cancels the schedule and clears pendingRef. When the content is shown again, layout setup runs but finds no request to re-arm. The existing passive effect in useElapsed can remain connected through the hide, so it never issues its initial request again and the displayed time stays frozen.
- evidence: read
- severity: medium
- fix: packages/react/src/useElapsed.ts
- size: function
- cause: layout cleanup discards a live component's request
- confidence: sure

## A clip outside a shadow root is skipped when watching element movement
- where: packages/react/src/watchElementMove.ts:27 (clipRootOf)
- scenario: A shadow host sits inside an overflow-hidden scroller, and the watched anchor inside the shadow root is fully clipped. The search stops at the shadow root because its top-level child has a null parentElement. The document-root observer still sees the scroller's clip and the ratio can stay zero across a scroll, so an anchored overlay only hears about the movement at the slow layout check. Finding the scroller would frame the anchor in that root and watch the scroller independently.
- evidence: read
- severity: medium
- size: function
- cause: ancestor search stops at the shadow boundary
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

<!-- done: 10 findings, files read: 20 -->
