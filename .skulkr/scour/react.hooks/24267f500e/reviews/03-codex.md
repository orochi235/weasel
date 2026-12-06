## Focusing a child counts as focusing the host itself
- where: packages/react/src/useCanvasFocus.ts:51 (useCanvasFocus)
- scenario: Spread focusProps onto a focusable host containing a toolbar button and tab straight to that button. React bubbles onFocus to the host and both focused and getFocused() turn true even though the host itself never received DOM focus.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unfiltered bubbling focus events
- confidence: sure

## DPR watches are silent on embedders with legacy media-query listeners
- where: packages/react/src/watchDevicePixelRatio.ts:29 (watchDevicePixelRatio)
- scenario: An older WebKit web view has matchMedia and MediaQueryList.addListener/removeListener but lacks the EventTarget methods on MediaQueryList. Moving the window to another display never calls onChange because the watcher attaches no listener.
- evidence: read
- severity: low
- fix:
- size: function
- cause: missing legacy listener fallback
- confidence: sure

## A held animation frame still runs after an earlier frame cancels it
- where: packages/react/src/testing/renderSettled.tsx:65 (holdFrames)
- scenario: Two animation callbacks become due during actSettled. The first callback cancels the second when the batch is released. Release has already restored native cancellation and selected the entire batch, so the second callback still runs even though native animation-frame dispatch would skip it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cancellation ends before held callbacks are dispatched
- confidence: sure

## Media query lists cannot independently subscribe with the same callback
- where: packages/react/src/testing/stubMatchMedia.ts:17 (stubMatchMedia)
- scenario: Register one function on two matchMedia results and then unsubscribe it from just one. A subsequent setter call never notifies the second list's remaining listener because both lists share one Set keyed solely by function.
- evidence: read
- severity: low
- fix:
- size: function
- cause: listener identity lacks its media-query list
- confidence: sure

## Abandoned notifier readers leave subscriptions on long-lived emitters
- where: packages/react/src/useNotified.ts:13 (useNotified)
- scenario: A component wraps a long-lived event source in a new Notifier object for each selected ID, forwarding subscribe to the same emitter. Every new wrapper adds a counting listener during render. Unmount, a source switch, or a suspended render that never commits leaves that listener on the emitter, so repeated selections grow its listener set and dispatch work indefinitely.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: render-time subscription discards its cleanup
- confidence: sure

## A completely clipped item misses layout-only moves across the near boundary
- where: packages/react/src/useNearViewport.ts:38 (observeNear)
- scenario: A tile in an overflow-hidden container is completely clipped and begins beyond the margin. A sibling collapse shifts the container and tile into range without scrolling or resizing the window. Both samples remain non-intersecting with ratio zero, so the observer can deliver no new entry and near stays false despite the tile's box entering range.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: clipped position tracking only rechecks on scroll and window resize
- confidence: sure

## A child layout effect can get a null loop handle on a synchronous frame clock
- where: packages/react/src/useVisibleRaf.ts:215 (useVisibleRaf)
- scenario: A parent passes its loop to a child that requests a one-shot frame from a mount layout effect. With an injected clock that invokes the callback immediately, the child effect runs before the parent's handle assignment. The frame receives null as its loop and throws if it calls loop.isVisible().
- evidence: read
- severity: low
- fix:
- size: function
- cause: handle initialized after descendants can request frames
- confidence: sure

## A held frame stays suspended when its offscreen shadow-tree target is removed
- where: packages/react/src/useVisibleRaf.ts:86 (watchRemoval)
- scenario: Request a frame for an element inside a shadow root after the observer has marked it out of view. Remove the element within that shadow root while leaving its host connected. The document mutation observer does not see through the shadow boundary and the intersection state can remain false, so the held request never resumes under the hook's detached-target rule.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: removal observes the document but misses shadow-root mutations
- confidence: sure

## A popout loop uses the opener's document visibility and frame clock
- where: packages/react/src/useVisibleRaf.ts:67 (useVisibleRaf)
- scenario: Portal a surface into a visible popout while the opener tab is backgrounded and pass its element as the target. The hook suspends on the opener's document.hidden despite the target remaining visible. With the default clock it also schedules on the opener window, whose frame callbacks can be throttled while the popout is active.
- evidence: read
- severity: medium
- fix: packages/react/src/scheduledFrame.ts
- size: design
- cause: visibility events and default clock use the module globals
- confidence: sure

## A moving element can shrink entirely inside its old frame without reporting
- where: packages/react/src/watchElementMove.ts:156 (watchElementMove)
- scenario: In a full-width right-aligned flex row, a 200px element shrinks to 150px while keeping its right edge fixed. Its left edge moves 50px but it still fits entirely in the original observer frame. Intersection stays at one and the normal watch has no resize subscription, so a caller using onMove to update the element's origin never hears about the move.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: full intersection cannot distinguish smaller boxes in the same frame
- confidence: sure

## A transformed static clip is missed for fixed descendants
- where: packages/react/src/watchElementMove.ts:25 (clipRootOf)
- scenario: A 200px overflow-hidden container has transform: translateZ(0) and a 400px fixed child spanning from x=-100 to x=300 relative to it. Move the child left another 3px. The transform makes the container the child's containing block, but the fixed-position shortcut uses the document as root. The same 200px strip still intersects the old frame and the visible-area observer also sees the same fraction, so neither reports the move.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fixed-position shortcut ignores containing blocks established by transforms
- confidence: sure

## Child layout effects read previous kit settings after a provider update
- where: packages/react/src/useKitSetting.ts:21 (KitSettingsProvider)
- scenario: Update a provider override and a child prop in the same commit. The child's layout effect, keyed on that prop, uses useKitSettings().get(path) to configure an imperative control. It runs before the provider's layout effect writes the new overrides. The store then has the new value but the control remains configured with the old value until the child effect runs again.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: provider publishes new values after descendant layout effects
- confidence: sure

## Removing the focused node can leave its replacement marked focused
- where: packages/react/src/useCanvasFocus.ts:57 (useCanvasFocus)
- scenario: Keep the hook mounted while replacing a focused canvas with a new keyed canvas after a document change. When the browser removes the old element without firing blur, the replacement is unfocused but focused and getFocused() still return true because only a blur handler or a manual reset clears them.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: focus state relies on blur even when the focused node is removed
- confidence: sure

## A media-query change listener receives no event from the test stub
- where: packages/react/src/testing/stubMatchMedia.ts:22 (stubMatchMedia)
- scenario: Code registers a matchMedia change listener that reads event.matches. The browser passes a MediaQueryListEvent, but calling the setter in a test invokes the callback with no argument, causing a TypeError for code that works in the browser.
- evidence: read
- severity: low
- fix:
- size: function
- cause: change dispatch omits the event argument
- confidence: sure

## A retired event type can reach the new window handler during a commit
- where: packages/react/src/useWindowEvent.ts:28 (useWindowEvent)
- scenario: Change a hook instance from listening for resize to listening for message, then dispatch resize from that component's layout effect. The passive cleanup has yet to remove the resize listener, while useLatest already holds the message handler. That handler receives a resize Event as if it were a MessageEvent and can throw when it reads event.data.
- evidence: read
- severity: low
- fix:
- size: function
- cause: handler updates and event subscription changes use different commit phases
- confidence: sure

## Latest-only tickets still pass during layout teardown
- where: packages/react/src/useLatestOnly.ts:7 (useLatestOnly)
- scenario: A component subscribes to a worker adapter from a layout effect and hands its result handler a latest-only ticket. The adapter flushes a buffered result synchronously when the layout cleanup unsubscribes during unmount. The ticket still passes because drop is deferred to passive cleanup, so it can apply a result after the component has begun teardown.
- evidence: read
- severity: low
- fix:
- size: line
- cause: ticket retirement waits for passive cleanup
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
<!-- done: 16 findings, files read: 15 -->
