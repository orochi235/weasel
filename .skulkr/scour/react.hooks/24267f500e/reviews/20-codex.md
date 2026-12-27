## Element tracking reports an outside-commit change during the owner's layout effect
- where: packages/react/src/useElementTracking.ts:27 (useElementTracking)
- scenario: on a commit that first populates or replaces a ref, trackElement.sync invokes reconcile(true) synchronously and the layout effect then invokes reconcile(false). A consumer that performs work on each reconciliation sees both calls on this one commit, including a roots-change callback documented as occurring outside owner commits.
- evidence: read
- severity: low
- fix:
- size: function
- cause: synchronous tracker notification during owner reconciliation
- confidence: sure

## Focus can stay true after the browser removes focus without a blur event
- where: packages/react/src/useCanvasFocus.ts:86 (useCanvasFocus)
- scenario: Focus a host and then hide it with a CSS class or the hidden attribute while leaving it mounted. In browsers that perform focus fixup without dispatching blur for the loss, the watcher never checks activeElement because watchRoots only observes child-list changes. The focused state and per-frame getter can stay true after focus goes to the body.
- evidence: read
- severity: low
- fix: packages/react/src/elementRoots.ts
- size: function
- cause: focus fixup detected only by child-list observation
- confidence: likely

## The settings hook and the imperative store can disagree on the same committed value
- where: packages/react/src/useKitSetting.ts:40 (KitSettingsProvider)
- scenario: Keep a settings overrides object in a ref, update its typeahead delay in an event, and trigger a render that passes the same object to the provider again. The provider recalculates its render snapshot and useKitSetting sees the new delay. The insertion effect's identity dependencies stay equal, so the store obtained through useKitSettings still serves the old delay to the recognizer and never announces the change.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: staging keyed on object identity while snapshotting keys on content
- confidence: sure

## The media stub can send an old transition to a newly subscribed list listener
- where: packages/react/src/testing/stubMatchMedia.ts:42 (stubMatchMedia)
- scenario: Subscribe to two lists whose answers both change. In the first list's handler remove the second list's only listener and add a replacement to that same list. The replacement subscribes with the new answer already current, but it receives the queued transition anyway because both subscriptions use the same list identity.
- evidence: read
- severity: low
- fix:
- size: function
- cause: queued reports check list identity without checking subscription lifetime
- confidence: sure

## Frame settling misses loops that captured the native clock before the helper ran
- where: packages/react/src/testing/renderSettled.tsx:74 (wrapFrames)
- scenario: Mount a continuous useVisibleRaf loop with its supported requestFrame option set to a native RAF function captured before renderSettled, or call actSettled around updates to that loop. The callback keeps requesting directly through the captured clock. The global wrapper holds none of those frames, so the helper can still hang when each render takes a frame or longer.
- evidence: read
- severity: low
- fix:
- size: design
- cause: holding applies only to requests through the patched global
- confidence: sure

## A loop can run its first frame for a target with no rendered box
- where: packages/react/src/visibleRafTarget.ts:77 (useRafTarget)
- scenario: Mount a canvas under a display:none ancestor and request a frame from a layout effect. The connected canvas has a zero rect at the origin, which outsideViewport treats as inside. An animation frame callback can run before the first intersection report, so drawing starts despite the canvas having no rendered box.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: initial visibility trusts a zero bounding rect without checking for a box
- confidence: sure

## A retargeted loop can deliver one frame from the previous window's clock
- where: packages/react/src/useVisibleRaf.ts:109 (useVisibleRafOnClock)
- scenario: A running loop names its canvas through a getter. Swap that canvas to a visible popout in a descendant commit while a frame is pending, without committing the loop owner. The old callback checks the new canvas through isVisible and can run on the opener's timestamp while the target now uses the popout's clock. The clock migration check runs in syncGate, which the visible callback skips.
- evidence: read
- severity: low
- fix: packages/react/src/scheduledFrame.ts
- size: function
- cause: delivery validates visibility without validating frame clock ownership
- confidence: sure

## Waiting for a zero-area anchor measures layout in hidden documents
- where: packages/react/src/watchElementMove.ts:125 (awaitArea)
- scenario: Watch a mounted anchor that stays collapsed with display:none or scale(0), then switch tabs. Its private timer continues reading getBoundingClientRect and rearming itself in the hidden document, with one timer per anchor. The regular slow checks use recheckSlowly to avoid these hidden layout reads.
- evidence: read
- severity: low
- fix:
- size: function
- cause: zero-area polling bypasses the visibility-aware shared timer
- confidence: sure

## The border-box helper returns content dimensions when the entry omits borderBoxSize
- where: packages/react/src/watchResize.ts:50 (borderBoxOf)
- scenario: A consumer reads an entry from an older ResizeObserver implementation that only provides contentRect. A box with a 100px content width, 10px padding on each side and 1px borders is returned as 100px wide where the helper promises a physical border-box width of 122px.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fallback omits padding and border
- confidence: sure

## Removing a hidden owner can leave its async ticket valid through the removal commit's layout effects
- where: packages/react/src/useLatestOnly.ts:17 (useLatestOnly)
- scenario: On supported React 18, start a request from a mounted child, hide the child behind Suspense, and later remove it in a commit whose surviving parent checks the saved ticket in a layout effect. The hidden deletion can skip insertion cleanup, and the passive fallback has not run when the parent checks. The ticket can still authorize applying the result past its owner's removal, despite the documented pre-layout cutoff.
- evidence: read
- severity: low
- fix:
- size: design
- cause: passive fallback runs after the promised invalidation point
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
