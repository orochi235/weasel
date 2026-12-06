## actSettled lets a frame queued before entry run during the async act
- where: packages/react/src/testing/renderSettled.tsx:49 (holdFrames)
- scenario: Start playback and let it queue a frame, then call actSettled with work that yields across that frame. The frame already registered with the native clock calls its original callback during the act and updates the playing tree. Only subsequent requests go through holdingRequest. The frame should wait until the helper releases frames, as the actSettled contract says.
- evidence: read
- severity: medium
- size: design
- cause: wrapping requests cannot intercept callbacks already registered
- confidence: sure

## A released frame cannot cancel a later frame in the same batch
- where: packages/react/src/testing/renderSettled.tsx:67 (holdFrames)
- scenario: Two frames become due while held. The first callback cancels the second, as when one callback stops another loop. Both callbacks were copied into runs before the first ran, and release restored native cancellation after the native callbacks were already consumed. The second runs anyway and can update the stopped loop.
- evidence: read
- severity: medium
- size: function
- cause: cancellation state is snapshotted before dispatch
- confidence: sure

## One media query can unsubscribe a listener still registered on another
- where: packages/react/src/testing/stubMatchMedia.ts:16 (stubMatchMedia)
- scenario: Attach one refresh callback to dark-mode and reduced-motion MediaQueryLists and remove it only from the dark-mode list. The stub deletes the callback from its single global set, so later setters no longer notify the reduced-motion subscription. Each list should own its own registrations.
- evidence: read
- severity: low
- size: function
- cause: listener identity is shared across MediaQueryLists
- confidence: sure

## Focus on a descendant is reported as focus on the canvas host
- where: packages/react/src/useCanvasFocus.ts:51 (useCanvasFocus)
- scenario: Spread focusProps onto a focusable host containing a button. Tab from the host into the button and React's bubbling focus handlers leave focused true even though the host itself lost DOM focus. Likewise, direct focus of the button activates canvas affordances. For the documented element-focus state, descendant events should be ignored.
- evidence: read
- severity: medium
- size: function
- cause: focus handlers do not distinguish target from currentTarget
- confidence: sure

## Tickets can still land after the owning component is removed
- where: packages/react/src/useLatestOnly.ts:7 (useLatestOnly)
- scenario: A request is pending when a commit removes its owner. A promise continuation that runs after DOM removal but before the passive cleanup still sees its ticket as current and can apply its result to a shared store. The unmount should invalidate it before that gap.
- evidence: read
- severity: medium
- size: line
- cause: invalidation is deferred to passive cleanup
- confidence: sure

## useNotified leaves a source listener installed with no mounted readers
- where: packages/react/src/useNotified.ts:13 (countOf)
- scenario: Render a reader for a long-lived source, then remove it. React removes its own subscription but the counter subscription stays active. An SSR-only or discarded render also installs that subscription without any cleanup. If the first subscription starts a DOM listener or timer, the source keeps doing work after the last consumer is gone.
- evidence: read
- severity: medium
- size: design
- cause: render-time subscription discards its unsubscribe
- confidence: sure

## A clipped element can cross the near-viewport boundary without an update
- where: packages/react/src/useNearViewport.ts:38 (observeNear)
- scenario: A fully clipped tile starts within the requested viewport margin. A sibling expands and pushes the entire clipped tile below that margin without scrolling or resizing the window. The observer still sees zero intersection and emits no new entry, so near remains true. The documented answer should follow the tile's box even when none of it shows.
- evidence: read
- severity: medium
- size: design
- cause: clipped geometry is resampled only on scroll or window resize
- confidence: sure

## The first frame can run for a target already outside the viewport
- where: packages/react/src/useVisibleRaf.ts:131 (syncObserver)
- scenario: Mount a below-the-fold canvas and request its first draw from a layout effect. The target starts with intersectingRef true, so a frame can run before the asynchronous first IntersectionObserver report marks it outside the viewport. The request should wait until the target is known to be visible.
- evidence: read
- severity: medium
- size: function
- cause: visibility is assumed before the first intersection report
- confidence: sure

## Removing a suspended target inside a shadow root can strand its pending frame
- where: packages/react/src/useVisibleRaf.ts:86 (watchRemoval)
- scenario: A target in a connected shadow root is out of view and has a pending frame. Remove the target inside the shadow root while keeping the loop owner and shadow host mounted. The document mutation observer cannot see the removal, and an already non-intersecting element need not generate a new intersection entry. The request remains held even though the removed target should stop gating it.
- evidence: read
- severity: low
- size: function
- cause: the removal observer does not cross shadow boundaries
- confidence: sure

## A window event can reach the handler for a different event type
- where: packages/react/src/useWindowEvent.ts:29 (useWindowEvent)
- scenario: Change a subscription from pointerdown to keydown with a handler that reads event.key. If a layout effect in that commit dispatches pointerdown, the old passive subscription is still installed but useLatest already points it at the keydown handler. The handler can throw when operating on the missing key. Listener configuration and handler should change together.
- evidence: read
- severity: medium
- size: function
- cause: handler updates in insertion phase while event binding updates in passive phase
- confidence: sure

## A child layout effect can read previous settings after its provider value changes
- where: packages/react/src/useKitSetting.ts:22 (KitSettingsProvider)
- scenario: Update a provider's overrides and a descendant prop together. A descendant layout effect triggered by that prop reads useKitSettings().get to configure an imperative operation. Child layout effects run before the provider's layout effect, so the operation is configured with the previous overrides even though it runs in the new commit.
- evidence: read
- severity: medium
- size: function
- cause: provider publishes its new overrides in a parent layout effect
- confidence: sure

## The identity shortcut can retain the wrong signed zero
- where: packages/react/src/useStableByContent.ts:11 (useStableByContent)
- scenario: Render with 0, then render with -0 and Object.is as the equality predicate. JavaScript's strict equality shortcut treats the zeros as equal and retains 0 even though the predicate distinguishes them. A reciprocal computed from the returned value stays positive infinity instead of becoming negative infinity.
- evidence: read
- severity: low
- size: line
- cause: strict equality bypasses the supplied equality for signed zeros
- confidence: sure

## Density changes are silently ignored by legacy MediaQueryList implementations
- where: packages/react/src/watchDevicePixelRatio.ts:29 (arm)
- scenario: Watch a window whose matchMedia returns a MediaQueryList with addListener and removeListener but no EventTarget methods, as in older WebKit. The query is created but no listener is registered, so zoom or a display change never reaches onChange despite matchMedia being available.
- evidence: read
- severity: low
- size: function
- cause: only EventTarget-style media query subscriptions are handled
- confidence: sure

## A scale-from-zero element can leave its move watcher permanently unarmed
- where: packages/react/src/watchElementMove.ts:96 (awaitSize)
- scenario: Start watching an element while its opening transition has transform scale(0), then let it scale to its normal size. Its visual box starts with zero area, so the watcher waits on ResizeObserver alone. The transform changes the visual box without resizing the observed layout box, so once the initial zero reading is past, neither the opening movement nor later movements are reported.
- evidence: read
- severity: medium
- size: function
- cause: zero visual area recovery waits only for layout size changes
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

<!-- done: 14 findings, files read: 15 -->
