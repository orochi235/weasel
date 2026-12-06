## Canvas focus stays true after React removes the focused host
- where: packages/react/src/useCanvasFocus.ts:57 (useCanvasFocus)
- scenario: A component keeps the hook mounted while conditionally replacing its focused canvas. Removing a focused node need not produce a React blur on that host, so the new unfocused canvas inherits true from both focused and getFocused() until another handled focus transition.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: no focus reconciliation when the host detaches
- confidence: sure

## Changing a window event type can send the old event to the new handler
- where: packages/react/src/useWindowEvent.ts:29 (useWindowEvent)
- scenario: A caller switches from keydown to resize and dispatches a keydown in a layout effect during that commit. useLatest already exposes the new resize handler, but the old keydown listener remains installed until passive cleanup, so it delivers a KeyboardEvent to the callback for the new subscription. Disabling the hook has the same stale subscription window.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: handler and subscription updates take effect in different commit phases
- confidence: sure

## A discarded render leaves a permanent subscription on its notifier
- where: packages/react/src/useNotified.ts:13 (useNotified)
- scenario: Render a component against a long-lived notifier, then suspend and abandon the render. countOf registers an increment listener during render and discards its unsubscribe, so the notifier retains the listener even though the component never committed. A notifier that connects to a backing service on its first subscriber can stay connected indefinitely.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: render-time subscription with no release
- confidence: sure

## Near-viewport state can stay stale when a clipped element moves during layout
- where: packages/react/src/useNearViewport.ts:38 (observeNear)
- scenario: A tile is entirely clipped by an overflow ancestor and initially far below the viewport. Collapsing a sibling above moves its box inside the requested margin while it stays entirely clipped. Intersection stays false with ratio zero and there is no scroll or window resize, so setNear never gets the new box and the tile stays classified as far.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: geometry is refreshed only on intersection, scroll, or window resize
- confidence: sure

## A released animation frame cannot cancel a later held callback
- where: packages/react/src/testing/renderSettled.tsx:67 (holdFrames)
- scenario: During actSettled, two scheduled animation frames become due. The first callback cancels the second when released. release has already restored the platform canceller and prefiltered the batch, so the native cancellation cannot reach the callback already held in due and the second callback runs anyway.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cancellation filtering happens before running the entire batch
- confidence: sure

## Unsubscribing one media query removes the same listener from other queries
- where: packages/react/src/testing/stubMatchMedia.ts:17 (stubMatchMedia)
- scenario: Subscribe one function to a light query and a dark query, then remove it from the light query. The shared Set deletes that function outright, so the dark subscription also stops receiving notifications. The query lists should maintain independently removable registrations.
- evidence: read
- severity: low
- fix:
- size: function
- cause: listeners are keyed by callback alone across all lists
- confidence: sure

## Media-query callbacks receive no change event from the stub
- where: packages/react/src/testing/stubMatchMedia.ts:22 (stubMatchMedia)
- scenario: A component registers a native-style matchMedia change callback that reads event.matches. Calling the setter invokes it with zero arguments, causing a throw in tests even though the same handler works with a native MediaQueryListEvent.
- evidence: read
- severity: low
- fix:
- size: function
- cause: stub dispatches bare callbacks without an event
- confidence: sure

## actSettled lets previously scheduled animation frames run during async act
- where: packages/react/src/testing/renderSettled.tsx:60 (holdFrames)
- scenario: A mounted animation already has a native frame pending when the test calls actSettled to flush store updates. The frame fires during the wait and can change the tree or a test spy before settlement. The wrapper reaches only requests made after actSettled starts, although the helper promises to hold frames due during the wait.
- evidence: read
- severity: low
- fix:
- size: design
- cause: interception begins after existing callbacks were registered
- confidence: sure

## Newest-first notifiers can leave the rendered snapshot one notification behind
- where: packages/react/src/useNotified.ts:25 (useNotified)
- scenario: A Notifier calls its subscribers newest first. For its first change, React's later subscription runs before the counting subscriber and still reads zero, so it skips rendering. The counting subscriber increments afterward without alerting React, leaving the first update invisible until further work causes a read.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: snapshot advancement and React notification depend on independent listener ordering
- confidence: sure

## A descendant layout effect can apply an obsolete kit setting
- where: packages/react/src/useKitSetting.ts:21 (KitSettingsProvider)
- scenario: An update changes the provider's setting and a descendant runs a layout effect to configure an imperative interaction for the update. Its useKitSettings().get() still returns the old setting because the descendant layout effect precedes the provider's store.set(). A descendant that only reads the imperative store gets no rerender to replay that configuration.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: provider publishes updated overrides after descendant layout effects
- confidence: sure

## Async tickets can still pass after the component is removed
- where: packages/react/src/useLatestOnly.ts:7 (useLatestOnly)
- scenario: A ticket guards an async write to shared state. A normal-priority React commit deletes the owning component, and the result microtask runs before React flushes passive cleanup. The ticket still passes and applies the result after the owner is gone.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: ticket invalidation is deferred to passive cleanup
- confidence: sure

## Live replacement of the frame clock can jump elapsed time
- where: packages/react/src/useElapsed.ts:24 (useElapsedRaf)
- scenario: Start on a test clock supplying timestamps near 100 ms and replace it while visible with a clock starting at 100,000 ms. Both are valid frame clocks and the option is read live. The first new timestamp advances the same transport by their epoch difference, even if only one frame interval passed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: transport stays anchored to the previous frame clock
- confidence: sure

## The first synchronous frame can receive a null loop handle
- where: packages/react/src/useVisibleRaf.ts:215 (useVisibleRaf)
- scenario: A parent passes its loop to a child that requests a frame in its mount layout effect. With a requestFrame that invokes its callback synchronously, the child requests before the parent's layout effect assigns handleRef. A frame using its documented loop argument to call cancel() then throws.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: stable handle is published only after descendant layout effects
- confidence: sure

## A suspended frame loop can stay stuck when its target is removed inside a shadow root
- where: packages/react/src/useVisibleRaf.ts:86 (watchRemoval)
- scenario: A connected target in a web component's shadow tree is already offscreen and holds a frame suspended. The web component removes that target while keeping its shadow host connected. Document-level subtree mutation observation cannot see the shadow-tree removal, and intersection remains false, so the held frame never resumes until some unrelated gate check.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: detachment watcher does not observe the shadow tree
- confidence: sure

## A popout target is gated by the opener's document visibility
- where: packages/react/src/useVisibleRaf.ts:64 (documentHidden)
- scenario: React renders a target into a same-origin popout from an opener and the opener becomes hidden while the popout remains visible. Using the popout's frame clock still leaves requests suspended because the gate reads the opener's document.hidden and listens for visibility changes only there.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: document visibility is taken from the module realm instead of the target
- confidence: sure

## DPR watching silently does nothing on addListener-only media query lists
- where: packages/react/src/watchDevicePixelRatio.ts:29 (watchDevicePixelRatio)
- scenario: An older WebKit view exposes matchMedia and MediaQueryList.addListener but has no MediaQueryList.addEventListener. The helper returns an unsubscribe yet installs no listener, leaving a canvas at its old backing resolution after a density change.
- evidence: read
- severity: low
- fix:
- size: function
- cause: missing legacy media-query listener fallback
- confidence: sure

## Move watching never recovers when an initially scale-zero element is shown
- where: packages/react/src/watchElementMove.ts:95 (watchElementMove)
- scenario: Install the watch on a laid-out element with transform: scale(0). The initial resize callback still reads a zero bounding rect, leaving only ResizeObserver active. Removing the transform makes the box visible without changing its layout size, so the callback never fires and future position changes also go unwatched.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: zero visual area waits solely for a layout-size notification
- confidence: sure

## watchResize promises an initial report for targets that cannot produce one
- where: packages/react/src/watchResize.ts:8 (watchResize)
- scenario: Pass a non-replaced inline span as the only target and depend on the documented initial callback to measure it. ResizeObserver does not report its size even though getBoundingClientRect can measure it, so the caller never receives the promised initial reading.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unconditional initial callback guarantee delegates to a limited browser observer
- confidence: sure

## A false initial viewport state can cause a hydration mismatch
- where: packages/react/src/useNearViewport.ts:58 (useNearViewport)
- scenario: Server-render a tile that passes initial=false and renders its costly content only when near is true. The server lacks IntersectionObserver and renders the content, but the hydrating browser has it and omits the content on its first render. React must recover from the markup mismatch before the observer has reported.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: initial render branches on browser capability
- confidence: sure

## Files read

packages/react/src/testing/renderSettled.tsx
packages/react/src/testing/stubMatchMedia.ts
packages/react/src/useCanvasFocus.ts
packages/react/src/useElapsed.ts
packages/react/src/useKitSetting.ts
packages/react/src/useLatest.ts
packages/react/src/useLatestOnly.ts
packages/react/src/useNearViewport.ts
packages/react/src/useNotified.ts
packages/react/src/useStableByContent.ts
packages/react/src/useVisibleRaf.ts
packages/react/src/useWindowEvent.ts
packages/react/src/watchDevicePixelRatio.ts
packages/react/src/watchElementMove.ts
packages/react/src/watchResize.ts

<!-- done: 19 findings, files read: 15 -->
