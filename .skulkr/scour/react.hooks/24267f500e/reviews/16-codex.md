## A saved frame wrapper bypasses later actSettled holds
- where: packages/react/src/testing/renderSettled.tsx:70 (wrapFrames)
- scenario: A test saves requestAnimationFrame while the first actSettled is running and gives that function to a recurring useVisibleRaf loop as its requestFrame. During a later actSettled the saved function goes straight to the original clock because its phase is released. The later act cannot hold those frames and can hang on the same continuously updating loop that actSettled is meant to settle.
- evidence: read
- severity: medium
- size: function
- cause: saved wrappers bypass subsequent holds
- confidence: sure

## Focus stays true when a shadow root is attached to an already focused host
- where: packages/react/src/useCanvasFocus.ts:87 (useCanvasFocus)
- scenario: Focus a host using focusProps, then attach an open shadow root and focus its input. The initial watch installed no shadow listeners. Host-to-shadow focus is retargeted to the host on both sides, so the host gets no focus transition, and attaching the root and inserting its input do not mutate any watched root. The hook keeps reporting host focus while the input is focused.
- evidence: read
- severity: low
- size: function
- cause: shadow listeners only installed for the root present at initial focus
- confidence: likely

## Reusing a mutated settings object splits the React and imperative readings
- where: packages/react/src/useKitSetting.ts:39 (KitSettingsProvider)
- scenario: Render a provider with a settings object, change one scalar leaf in that object, then render the provider again with the same object. The render rebuilds the flattened context snapshot and useKitSetting returns the new value. The insertion effect skips staging because the object identity is unchanged, so useKitSettings().get still returns the old value and subscribers hear nothing.
- evidence: read
- severity: medium
- size: line
- cause: store staging keyed on object identity while context merging reads content
- confidence: sure

## Removing a hidden Suspense tree leaves its ticket live through layout effects on React 18
- where: packages/react/src/useLatestOnly.ts:17 (useLatestOnly)
- scenario: On React 18, a mounted component takes a ticket, suspends behind a fallback, and is then removed. A surviving sibling validates that ticket in its layout effect in the deletion commit, as in useLatestOnly.test.tsx's sibling scenario with a hidden owner. React skips the hidden owner's insertion cleanup, and the passive fallback runs later, so the sibling can still accept an answer whose owner has been removed.
- evidence: read
- severity: low
- size: design
- cause: passive fallback runs after layout on hidden deletion
- confidence: sure

## A slotted element misses scrolls in the shadow tree that lays it out
- where: packages/react/src/useNearViewport.ts:37 (observeNear)
- scenario: A light-DOM tile is assigned to a slot inside a shadow root's scrolling pane. While an inner overflow clip fully hides the tile, scrolling the pane can move its box across the preloading margin without changing the intersection state. rootsOf(tile) only returns its DOM document, so the shadow pane's non-composed scroll never triggers the immediate recheck. The near flag can lag until the slow poll.
- evidence: read
- severity: low
- fix: packages/react/src/elementRoots.ts, packages/react/src/useNearViewport.ts
- size: function
- cause: scroll listeners follow DOM ancestry and omit slot ancestry
- confidence: sure

## An observed display-none target can run before its first intersection report
- where: packages/react/src/visibleRafTarget.ts:77 (useRafTarget)
- scenario: Mount a loop with a connected target inside a display:none pane and request a frame in a layout effect. Its empty bounding rect is at the origin, so outsideViewport returns false and the initial gate accepts it. The browser can deliver the requested animation frame before the first intersection report, which would have kept the request suspended.
- evidence: read
- severity: low
- size: line
- cause: a boxless target's zero rect is treated as visible
- confidence: sure

## A four-pixel box can shrink a whole pixel without a move report
- where: packages/react/src/watchElementMove.ts:86 (watchRatio)
- scenario: Start with a fully visible, pixel-aligned 4×4 marker and shrink its width from 4px to 3px while keeping its top-left corner fixed. The outer frame still holds it whole. The inner frame still holds 4 square px, so the ratio moves from 0.25 to 0.333, both within the original 0.125–0.375 threshold band. framesFollow also disables the slow check for the initial dimensions, leaving the old size unreported indefinitely.
- evidence: read
- severity: medium
- size: function
- cause: inner ratio tolerance exceeds the resize signal
- confidence: sure

## useElapsed overflows the stack on a synchronous frame clock
- where: packages/react/src/useElapsed.ts:48 (useElapsed)
- scenario: Pass the synchronous requestFrame used by useVisibleRaf.test.tsx's immediate-clock test to useElapsed. The mount effect requests a frame, the clock calls it immediately, and the frame immediately requests again before publishing elapsed state. This repeats until the stack overflows. The shared options type accepts this clock and useVisibleRaf explicitly supports synchronous delivery.
- evidence: read
- severity: low
- size: design
- cause: unconditional inline rearming on a clock that can deliver inline
- confidence: sure

## The border-box fallback drops padding and borders
- where: packages/react/src/watchResize.ts:50 (borderBoxOf)
- scenario: A ResizeObserver implementation supplies contentRect without borderBoxSize for a padded FloatingPanel. floatingBoxes.ts calls borderBoxOf on the delivery and receives the content dimensions, so the measured size used for placement excludes padding and borders.
- evidence: read
- severity: low
- size: function
- cause: content-box fallback used for a border-box measurement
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
packages/react/src/useStableByContent.ts
packages/react/src/useVisibleRaf.ts
packages/react/src/useWindowEvent.ts
packages/react/src/visibleRafTarget.ts
packages/react/src/watchDevicePixelRatio.ts
packages/react/src/watchElementMove.ts
packages/react/src/watchResize.ts

<!-- done: 9 findings, files read: 20 -->
