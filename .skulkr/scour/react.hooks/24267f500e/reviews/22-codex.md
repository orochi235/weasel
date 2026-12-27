## Reduced-motion stub never matches the no-preference query
- where: packages/react/src/testing/stubMatchMedia.ts:75 (stubReducedMotion)
- scenario: Install stubReducedMotion(false) and query '(prefers-reduced-motion: no-preference)'. The result is false and stays false through a false-to-true reversal. A browser with reduced motion disabled matches this query and reports its change when reduced motion becomes enabled.
- evidence: read
- severity: low
- fix:
- size: line
- cause: predicate recognizes only the reduce value
- confidence: sure

## Media stubs match negated queries as though they were positive
- where: packages/react/src/testing/stubMatchMedia.ts:66 (asksFor)
- scenario: With stubColorScheme('dark'), matchMedia('not all and (prefers-color-scheme: dark)').matches is true and becomes false when the setter switches to light. The browser answers false, then true, for this query.
- evidence: read
- severity: low
- fix:
- size: design
- cause: substring matching ignores query syntax
- confidence: sure

## A suspended popout loop misses a replacement mounted in the ambient document
- where: packages/react/src/visibleRafTarget.ts:87 (syncRemoval)
- scenario: A persistent loop is suspended on an offscreen element in a same-origin popout. A child-only commit mounts a visible replacement in the ambient document and points the loop's ref or getter at it, leaving the old element connected. The loop keeps its pending request suspended. The earlier ruling assumes trackElement always observes the ambient document, but trackElement chooses next.ownerDocument when next is non-null, so this watch sees only the popout's roots. The old offscreen element need not produce another intersection report.
- evidence: read
- severity: medium
- fix: packages/react/src/elementRoots.ts
- size: function
- cause: suspended tracking omits the ambient document when the current target is abroad
- confidence: sure

## A window listener misses events sent by a mounting descendant's layout effect
- where: packages/react/src/useWindowEvent.ts:39 (useWindowEvent)
- scenario: A parent calls useWindowEvent('resize', handler) with the default enabled state and its child dispatches a resize event on window from its mount layout effect. The insertion effect has created the subscription but connected is false, and the parent's layout effect runs after the child's, so the event is lost. On an already connected listener, enabling the same subscription during an update catches the corresponding child layout event.
- evidence: read
- severity: low
- fix:
- size: function
- cause: initial subscription waits for the owning layout effect
- confidence: sure

## An Activity-hidden settings provider can change store reads without notifying subscribers
- where: packages/react/src/useKitSetting.ts:40 (KitSettingsProvider)
- scenario: A visible Activity contains a settings provider and a descendant that retains its useKitSettings store with an external subscriber. Hide the Activity and let the hidden provider commit a changed override. The insertion effect stages the new value so get returns it, while the disconnected layout effect cannot flush the change. An external subscriber can retain the old value until the Activity is shown again.
- evidence: read
- severity: low
- fix:
- size: design
- cause: staging and publication run in effects with different visibility lifetimes
- confidence: likely

## A scaled clipping root can hide movement larger than a viewport pixel
- where: packages/react/src/watchElementMove.ts:49 (marginAround)
- scenario: Watch a 20px-wide box inside an overflow-hidden ancestor with transform: scale(2), far from the clip edges. Start its right edge at a local coordinate ending in .2px, then move the box right by .75 local pixels. The outward-rounded frame can give the right edge .8 local pixels of room, and the inset frame can remain fully inside the box. Neither overlap ratio changes. The overlay can trail by 1.5 viewport pixels until the slow check. The ruled blind zone assumes under one viewport pixel, but the insets are rounded in the scaled root's local pixels.
- evidence: read
- severity: low
- fix:
- size: function
- cause: local-pixel rounding amplifies the accepted blind zone under scale
- confidence: likely

## Border-box dimensions can be swapped for an SVG graphic in vertical writing mode
- where: packages/react/src/watchResize.ts:66 (borderBoxOf)
- scenario: Observe a 30×90 SVG graphics element with no CSS layout box inside vertical-writing content. ResizeObserver's SVG bounding-box path supplies the physical width and height as inlineSize and blockSize. borderBoxOf sees the inherited vertical writing mode and swaps them to 90×30. SVG measurement consumers such as useSvgBox need physical extents.
- evidence: read
- severity: low
- fix:
- size: function
- cause: logical-axis conversion is applied to SVG bounding-box measurements
- confidence: likely

## Removing an initially hidden Activity can skip its removal callback
- where: packages/react/src/useOnRemoval.ts:25 (useOnRemoval)
- scenario: Mount an Activity in hidden mode, let React commit its children, and remove it without ever revealing it. The hook's insertion cleanup marks the removal, but hidden and passiveOff are both still false because the layout and passive effects never connected. There are no other cleanups to run the removal callback.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fallback requires cleanup flags from effects that never mounted
- confidence: sure

## A later media list misses a change when an earlier listener subscribes it
- where: packages/react/src/testing/stubMatchMedia.ts:36 (stubMatchMedia)
- scenario: Create lists A and B for the same query, in that order. Subscribe A only, with a callback that subscribes B. When the query flips, a browser dispatches A first and then reaches the already-created B, whose newly added listener hears the change. The stub builds its dispatch queue from the lists subscribed before any callback and seeds B with the new answer, so B misses the event.
- evidence: read
- severity: low
- fix:
- size: design
- cause: dispatch candidates are frozen from active subscriptions before delivery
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
packages/react/src/useOnRemoval.ts
packages/react/src/useStableByContent.ts
packages/react/src/useVisibleRaf.ts
packages/react/src/useWindowEvent.ts
packages/react/src/visibleRafTarget.ts
packages/react/src/watchDevicePixelRatio.ts
packages/react/src/watchElementMove.ts
packages/react/src/watchResize.ts
<!-- done: 9 findings, files read: 21 -->
