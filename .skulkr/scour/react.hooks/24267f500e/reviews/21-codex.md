## Reduced-motion stub never matches the no-preference query
- where: packages/react/src/testing/stubMatchMedia.ts:75 (stubReducedMotion)
- scenario: Install `stubReducedMotion(false)` and subscribe to `matchMedia('(prefers-reduced-motion: no-preference)')`. Its initial answer is false and it never reports a change when motion reduction is enabled or disabled. The browser's complementary query starts true and changes in both directions.
- evidence: read
- severity: low
- fix:
- size: function
- cause: matcher only handles the reduce value
- confidence: sure

## Media preference stubs ignore query negation
- where: packages/react/src/testing/stubMatchMedia.ts:66 (asksFor)
- scenario: With `stubColorScheme('dark')`, query `not all and (prefers-color-scheme: dark)`. The stub returns true, then false on switching to light, reversing the expected results. The same substring matcher also treats an AND with an unsatisfied viewport constraint as a match.
- evidence: read
- severity: low
- fix:
- size: design
- cause: substring match in place of query evaluation
- confidence: sure

## Programmatic focus can make the state and getter disagree
- where: packages/react/src/useCanvasFocus.ts:117 (useCanvasFocus)
- scenario: Move focus from the focusable host into an input in its open shadow root, leaving the hook watching the host with both answers false. Call the documented `setFocused(true)`. It sets `focused` true without clearing the tracked element or moving DOM focus, so `getFocused()` still reads false and the next check sets `focused` back to false. The imperative toggle should produce a consistent answer for state and per-frame readers.
- evidence: read
- severity: low
- fix:
- size: function
- cause: imperative setter and getter consult different focus sources
- confidence: sure

## Removal callback is skipped for an Activity that was never visible
- where: packages/react/src/useOnRemoval.ts:25 (useOnRemoval)
- scenario: Let a child commit inside an initially hidden React 19.2 Activity, then remove the Activity without revealing it. Its insertion effect ran, but its layout and passive effects never connected. The insertion cleanup sets `removed` with both `hidden` and `passiveOff` still false, so none of the cleanup paths invokes the registered callback on removal.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: never-connected effects are treated as connected
- confidence: sure

## An Activity's window listener can still fire in the commit that hides it
- where: packages/react/src/useWindowEvent.ts:49 (useWindowEvent)
- scenario: Mount a window resize listener in a visible Activity. Hide it in the same commit that a surviving parent's layout effect dispatches a synthetic resize, as layout effects do in the hook tests. The Activity has disconnected its layout effects by then, but the listener is only switched off in passive cleanup. The hidden handler consumes the resize before that cleanup runs.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: listener disconnect waits for the passive phase
- confidence: sure

## Hidden settings provider updates change reads without notifying subscribers
- where: packages/react/src/useKitSetting.ts:43 (KitSettingsProvider)
- scenario: Subscribe outside React to the store exposed by `useKitSettings()` in a visible Activity. Hide the Activity and let a new override commit in it. The insertion effect stages the new value, so the external reader's `get()` changes immediately, while the disconnected layout effect never flushes it. The subscriber can remain stale until reveal, including indefinitely if the provider stays hidden.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: publication depends on a visibility-scoped effect
- confidence: sure

## A detached popout target can strand a suspended frame after reattachment
- where: packages/react/src/visibleRafTarget.ts:89 (useRafTarget)
- scenario: Keep the opener tab hidden and request a frame for an offscreen element in its visible popout. Detach the element temporarily without changing the target ref, then reinsert it into view in a later task in that popout. At detachment the target tracker receives null, falls back to the opener document, and stops watching the popout; the intersection observer is also disconnected. Reinsertion in the previously known popout never wakes the held frame, unless a request, owner commit, or opener visibility change intervenes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: detached element loses its document for mutation tracking
- confidence: sure

## React 18 Strict Mode drops async work started in a mount ref callback
- where: packages/react/src/useLatestOnly.ts:15 (useLatestOnly)
- scenario: On supported React 18, mount a StrictMode component whose callback ref takes a ticket and starts an asynchronous load when its node attaches. Strict Mode replays the passive effects without reattaching the ref. The fallback passive cleanup drops the ticket even though the node remains attached and no replacement request starts, so the load's result is discarded during a successful mount.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fallback treats passive effect replay as removal
- confidence: sure

## Media query changes use a plain event even where the native event class is available
- where: packages/react/src/testing/stubMatchMedia.ts:46 (stubMatchMedia)
- scenario: In a browser test, register a normal typed media-query change listener that guards a shared callback with `event instanceof MediaQueryListEvent`. Changing the stub's answer reaches the listener with a plain `Event` and the guard drops it, while a native media query change passes the guard.
- evidence: read
- severity: low
- fix:
- size: line
- cause: event properties are assigned without using the native event constructor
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
