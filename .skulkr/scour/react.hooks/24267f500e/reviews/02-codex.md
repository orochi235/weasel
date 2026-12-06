## Replaying held animation frames ignores cancellation by an earlier frame
- where: packages/react/src/testing/renderSettled.tsx:67 (holdFrames)
- scenario: Two callbacks become due during actSettled and the first cancels the second when replayed. The release function has already filtered the whole batch and restored native cancellation, so the canceled callback still runs and can touch a component the first callback just tore down.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cancellation state is discarded before replay
- confidence: sure

## Media query subscriptions sharing a callback interfere with each other
- where: packages/react/src/testing/stubMatchMedia.ts:17 (stubMatchMedia)
- scenario: Subscribe the same callback to a light and a dark MediaQueryList, then unsubscribe only from the light list. The next setter call never calls the still-subscribed dark listener because both registrations occupied the same Set entry.
- evidence: read
- severity: low
- fix:
- size: function
- cause: listener identity is shared across media query lists
- confidence: sure

## Focusing a child marks its host as directly focused
- where: packages/react/src/useCanvasFocus.ts:51 (useCanvasFocus)
- scenario: Spread focusProps onto a focusable host containing a button, then tab directly to the button. React bubbles its focus event to the host and the hook sets focused and getFocused() to true even though the button has DOM focus. Chrome gated on host focus appears while the child is active.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: handlers treat descendant focus events as host events
- confidence: sure

## Reading a notifier in an abandoned render leaves a live subscription
- where: packages/react/src/useNotified.ts:13 (countOf)
- scenario: A component reads a notifier during a render that later suspends and is abandoned. The source retains a counter listener even though the component never committed. Committed consumers also leave that listener behind after the last one unmounts. For a long-lived notifier whose subscriptions keep a transport or upstream listener active, this prevents teardown.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: render-time subscription discards its unsubscribe
- confidence: sure

## Viewport proximity can stay stale after clipped content moves without scrolling
- where: packages/react/src/useNearViewport.ts:38 (observeNear)
- scenario: An overflow-hidden tile contains an item fully clipped by the tile. A sibling growing above the tile pushes the item from within the viewport margin to below it without a scroll or window resize. The item's intersection stays empty, so the observer need not deliver another entry and near stays true despite the new position.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: clipped targets are remeasured only on scroll and window resize
- confidence: sure

## A newly observed offscreen target can run a frame before its first intersection report
- where: packages/react/src/useVisibleRaf.ts:131 (syncObserver)
- scenario: Mount a loop with a connected target rendered well below the viewport and request a frame from a layout effect. The cached gate is true and schedules the callback immediately. On a rendering update that runs animation callbacks before computing and delivering intersections, the frame executes for the offscreen target. The same gap occurs when swapping to another target.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: new targets are assumed intersecting before observation
- confidence: sure

## A suspended loop cannot detect removal of a target inside a shadow tree
- where: packages/react/src/useVisibleRaf.ts:86 (watchRemoval)
- scenario: Request a continuous loop for an offscreen element in a web component's shadow root. Once suspended, remove only the element and leave the shadow host connected. The document MutationObserver cannot see into that shadow root and the already-nonintersecting target need not report another intersection. The pending frame remains stranded even though removal is supposed to release the gate.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: removal observer watches only the document tree
- confidence: sure

## Child layout effects can read the previous kit setting after a provider update
- where: packages/react/src/useKitSetting.ts:22 (KitSettingsProvider)
- scenario: Update a provider's value from 500 to 250 and have a descendant layout effect read that setting from useKitSettings(). React runs child layout effects before the provider's layout effect, so the store still returns 500. If that effect configures a non-React recognizer for this commit, it can leave the old value installed.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: provider publishes overrides after descendant layout effects
- confidence: sure

## Window events can reach a handler after its listener is disabled
- where: packages/react/src/useWindowEvent.ts:27 (useWindowEvent)
- scenario: Commit enabled=false and dispatch the subscribed event from a layout effect in that commit. The passive cleanup has yet to remove the old listener, which invokes the latest handler even though the committed options disable it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: event delivery uses current handler with previous subscription options
- confidence: sure

## Content comparison conflates positive and negative zero
- where: packages/react/src/useStableByContent.ts:11 (useStableByContent)
- scenario: Pass Object.is as the comparator and change value from 0 to -0. The strict-equality fast path retains 0 even though the supplied comparator distinguishes them. A caller using the returned sign to pick a direction sees the wrong one.
- evidence: read
- severity: low
- fix:
- size: line
- cause: strict-equality shortcut overrides comparator for signed zero
- confidence: sure

## A watched box can move entirely inside its previous frame without a report
- where: packages/react/src/watchElementMove.ts:143 (watchElementMove)
- scenario: Watch a fully visible 200px-wide box centered in its parent. Shrink it to 160px so its left edge moves 20px inward. Its intersection ratio stays 1 because the resized box fits wholly inside the old frame. The watcher never sees the new bounding rect, so consumers positioning against that edge keep the old position.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: full intersection is treated as an unchanged bounding box
- confidence: sure

## Rounding the frame outwards hides fractional translations beyond the movement tolerance
- where: packages/react/src/watchElementMove.ts:44 (marginAround)
- scenario: Start with an unobstructed box spanning x=10.125 to x=110.125 and let the observer establish ratio 1. Translate it right by 0.75px. The new right edge is 110.875, still inside the frame rounded out to x=111, so no intersection report occurs even though movedTo would report that displacement.
- evidence: read
- severity: low
- fix:
- size: design
- cause: frame rounding leaves a blind zone up to one pixel
- confidence: sure

## A frame requested before actSettled can still run during the async act
- where: packages/react/src/testing/renderSettled.tsx:43 (holdFrames)
- scenario: A mounted transport has already requested a native animation frame when the test enters actSettled for an asynchronous update. If the frame comes due before the update completes, its callback runs immediately. Only requests made after holdFrames patches the globals are wrapped, so the transport can advance during a block that promises to hold every due frame.
- evidence: read
- severity: low
- fix:
- size: design
- cause: patch intercepts new requests only
- confidence: sure

## A descendant can request a synchronous frame before the loop handle is initialized
- where: packages/react/src/useVisibleRaf.ts:215 (useVisibleRaf)
- scenario: A parent creates a loop with an injected requestFrame that calls back before returning, then passes the loop to a child that calls request() in a mount layout effect. The child effect runs before the parent's effect assigns handleRef. The frame receives null as its loop, so using loop.request() throws.
- evidence: read
- severity: low
- fix:
- size: function
- cause: requests can run before the handle is published
- confidence: sure

## A suspended loop can miss a ref retargeted by a descendant commit
- where: packages/react/src/useVisibleRaf.ts:210 (useVisibleRaf)
- scenario: A parent starts a loop targeting a ref that a child assigns. After the original target suspends the loop offscreen, the child independently reassigns the ref to an onscreen sibling while leaving the old element connected and offscreen. The parent layout effect does not run and the old target generates neither an intersection change nor a removal signal. The pending request remains suspended on the old target.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: suspension has no signal for a descendant-only target change
- confidence: sure

## Density changes are ignored by media query lists with the legacy listener API
- where: packages/react/src/watchDevicePixelRatio.ts:29 (arm)
- scenario: Use a window whose matchMedia returns lists with addListener and removeListener but no addEventListener. The initial query is created, but no listener is registered. Moving that window to a display with a different density leaves its canvas backing store using the previous density.
- evidence: read
- severity: low
- fix:
- size: function
- cause: legacy media query listener methods are skipped
- confidence: sure

## A retired intersection observer can report another move after reframing
- where: packages/react/src/watchElementMove.ts:115 (watchShown)
- scenario: A partly clipped box moves and both the frame observer and the shown-ratio observer queue reports. The first callback reports and rebuilds the watchers, but the second callback can still receive a queued entry from its disconnected observer. It reports the same move again and tears down the newly armed watchers.
- evidence: read
- severity: low
- fix:
- size: function
- cause: observer callbacks check global teardown but lack an observer identity check
- confidence: sure

## A ticket can still deliver after its owner has been removed
- where: packages/react/src/useLatestOnly.ts:7 (useLatestOnly)
- scenario: A child takes a ticket before starting a worker job. In a commit that removes the child, a surviving sibling's layout effect drains a queued completion from the worker. The child's passive cleanup has yet to retire the ticket, so its check still passes and the completion can write to shared state after the owner has been removed.
- evidence: read
- severity: low
- fix:
- size: line
- cause: ticket invalidation waits for passive teardown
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

<!-- done: 18 findings, files read: 15 -->
