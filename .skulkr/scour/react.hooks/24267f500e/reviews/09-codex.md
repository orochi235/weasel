## Reaffirming canvas focus disables removal tracking
- where: packages/react/src/useCanvasFocus.ts:57 (useCanvasFocus)
- scenario: A focused canvas fires onFocus, then a caller uses setFocused(true) to reaffirm focus before conditionally removing the canvas while keeping the hook mounted. The setter disconnects the removal observer before checking that focus is unchanged. With no blur on removal, focused and getFocused() stay true.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: observer teardown on redundant focus update
- confidence: sure

## Removing a focused canvas inside a shadow root leaves it marked focused
- where: packages/react/src/useCanvasFocus.ts:107 (watchFocusLoss)
- scenario: Mount the hook and a conditional canvas inside a shadow root, focus the canvas, then remove the canvas while keeping its host and hook mounted. The document observer cannot see child-list mutations inside the shadow root, so removal without blur leaves the hook focused.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: observation does not cross shadow boundaries
- confidence: sure

## A descendant-only commit can leave the committed element permanently stale
- where: packages/react/src/useCommittedElement.ts:11 (useCommittedElement)
- scenario: A parent calls useCommittedElement and passes the ref to a child that reveals its host element after a local state update. React assigns ref.current in the child's commit without rendering the parent, so the parent's layout effect never runs and its result stays null until an unrelated parent render. The same sequence leaves the old element after a child-only replacement.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: ref changes sampled only on the owning component's commits
- confidence: sure

## Raising an updated claim publishes an intermediate stack to subscribers
- where: packages/react/src/useClaim.ts:34 (useClaim)
- scenario: Mount claim A with raise enabled and then claim B above it. Change A's value. A synchronous Claims subscriber reading all() first sees the new A value still below B and then sees A on top, although the option defines the new value as making A newest. The registry exposes both changes independently to observers outside React.
- evidence: read
- severity: low
- fix: packages/registry/src/claims.ts
- size: design
- cause: value replacement and promotion are separate publications
- confidence: sure

## A throwing held frame prevents the remaining held frames from running
- where: packages/react/src/testing/renderSettled.tsx:67 (holdFrames)
- scenario: Two animation callbacks become due while actSettled runs. If the first throws, forEach exits and the second is never run, although the browser has already delivered its wrapper and cannot deliver it again. Native frame delivery reports the first error and still runs the second callback.
- evidence: read
- severity: low
- fix:
- size: function
- cause: one callback throw aborts the held batch
- confidence: sure

## Removing a near element leaves the viewport hook reporting true
- where: packages/react/src/useNearViewport.ts:83 (useNearViewport)
- scenario: Start a lazy section with initial=false, let its host enter the viewport, then conditionally remove that host while keeping the component with the hook mounted. The observer stops and no element can provide a new answer, but the hook still returns true indefinitely instead of returning to its initial answer.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: previous target's answer survives observer replacement
- confidence: sure

## A display-none target can be reported near even when its host was far below the fold
- where: packages/react/src/useNearViewport.ts:43 (observeNear)
- scenario: A tile far below the fold hides the observed element with display:none while an expensive child is still lazy. Its empty bounding rect is reported at the viewport origin. With margin 0px, meets accepts the origin on the root boundary and mounts the child despite there being no target box near the viewport.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missing layout box treated as a rectangle at the origin
- confidence: sure

## A layout cleanup can dispatch to an already unmounted window listener
- where: packages/react/src/useWindowEvent.ts:30 (useWindowEvent)
- scenario: A component with useWindowEvent unmounts in a commit whose layout cleanup synchronously dispatches the subscribed window event after that component's removal. Passive cleanup has yet to remove its listener, and the committed handler still says enabled. The removed component handles the event despite the mounted-only contract.
- evidence: read
- severity: low
- fix:
- size: function
- cause: passive teardown with no commit-time lifetime guard
- confidence: sure

## A suspended RAF target adopted into a popout can remain on its former document
- where: packages/react/src/visibleRafTarget.ts:45 (watchRemoval)
- scenario: A pending loop names an offscreen element. Move that same node directly into a popout document before mutation delivery, retaining its ref. The old root's removal callback still resolves the same connected element and does nothing. The observer is still rooted in the prior browsing context and may stay nonintersecting, leaving the held request stalled despite the target being visible in the popout.
- evidence: read
- severity: medium
- fix: packages/react/src/useVisibleRaf.ts
- size: function
- cause: target tracking keys on node alone across documents
- confidence: likely

## Positive requests can skip resynchronizing visibility on the target's new document
- where: packages/react/src/useVisibleRaf.ts:141 (useVisibleRaf)
- scenario: A target getter that initially points to a visible main-document element switches to a visible popout element without a React render. Calling request schedules on the popout clock but leaves visibilitychange subscribed to the main document until an observer report. A visibility transition in this gap fails to reach onSuspend, and a frame paused by the browser can later run without an onResume rebase.
- evidence: read
- severity: low
- fix:
- size: function
- cause: open request path skips gate synchronization
- confidence: likely

## A same-ratio move can go unreported under an overflow clip
- where: packages/react/src/watchElementMove.ts:227 (frame)
- scenario: An overflow-hidden container shows the middle of an oversized child, clipping both ends. A sibling changes height, moving the child by several pixels while it still covers the entire clip. The framed ratio and the widened-document observer's shown ratio both remain constant, so neither observer reports and the overlay keeps the previous position. The clipping ancestor itself never moved.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: constant intersection ratios under translation
- confidence: sure

## Thin elements can resize inside their frame without a movement report
- where: packages/react/src/watchElementMove.ts:193 (watchInner)
- scenario: Watch a 2px-wide vertical rule and shorten it from 100px to 80px without changing its top-left position. The outer frame still contains the entire rule and reports ratio 1, and the inner watcher is skipped due to the width check. The callback never reports the changed bounding box.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: no size fallback for narrow boxes
- confidence: sure

## Files read

packages/react/src/testing/renderSettled.tsx
packages/react/src/testing/stubMatchMedia.ts
packages/react/src/useCanvasFocus.ts
packages/react/src/useClaim.ts
packages/react/src/useCommittedElement.ts
packages/react/src/useElapsed.ts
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

<!-- done: 12 findings, files read: 19 -->
