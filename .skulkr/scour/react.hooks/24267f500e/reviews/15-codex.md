## A reentrant media change can notify one list twice and skip another entirely
- where: packages/react/src/testing/stubMatchMedia.ts:79 (stubMatchMedia)
- scenario: Two active lists match dark mode. The first list's listener switches back to light when dark is reported. The nested setter compares the second list against the original light answer and skips it. The outer setter then also sees light and skips it, even though the dark answer was already observable through both lists when the first event fired. If the listener switches to a third value instead, a later list whose answer changed can receive the same final answer twice because the outer iteration uses its stale snapshot.
- evidence: read
- severity: low
- size: function
- cause: per-list snapshots updated during synchronous dispatch
- confidence: sure

## The media stub silently omits the legacy change listener API
- where: packages/react/src/testing/stubMatchMedia.ts:26 (mediaList)
- scenario: A component using the still-declared MediaQueryList.addListener API mounts under stubColorScheme. Calling matchMedia(...).addListener(callback) throws in the test because the stub supplies only addEventListener and removeEventListener. The same component can subscribe in a browser.
- evidence: read
- severity: low
- size: function
- cause: incomplete MediaQueryList stub
- confidence: sure

## Settled act stops holding frames if the outer call finishes before an overlapping call
- where: packages/react/src/testing/renderSettled.tsx:45 (holdFrames)
- scenario: A test starts two async actSettled calls while waiting on independent deferred work. The second receives a no-op release. Once the first completes, frame requests during the still-running second call bypass the hold and can keep queuing React updates during its async act. The hold should cover the full in-flight interval or the helper should reject unsupported overlapping calls.
- evidence: read
- severity: low
- size: design
- cause: single global hold with no overlapping ownership
- confidence: likely

## A focusable shadow host reports focus when only its internal control has focus
- where: packages/react/src/useCanvasFocus.ts:80 (useCanvasFocus)
- scenario: Spread focusProps on a focusable custom element whose open shadow root contains an input. Tab straight into that input from outside. The focus event is retargeted to the host and the document's activeElement is also the host, so the hook reports focus and shows host affordances for focus on a child.
- evidence: read
- severity: low
- size: function
- cause: focus retargeting treated as direct focus
- confidence: sure

## A queued frame uses the old target's intersection after a child-only replacement
- where: packages/react/src/useVisibleRaf.ts:102 (useVisibleRafOnClock)
- scenario: A continuous loop is tracking a visible child and has a frame queued. The child swaps the ref to a connected element below the fold in its own commit, without rendering the hook owner. While the loop is open, removal tracking is off. At delivery the gate uses the new target's document but the old target's true intersection, so the frame runs once for the below-fold target. Calling request from that frame finally detects the replacement. A one-shot frame can likewise run for the wrong target.
- evidence: read
- severity: medium
- size: function
- cause: frame gate reads cached intersection before reconciling target
- confidence: sure

## A queued intersection from the first observation of an element can suspend its second observation
- where: packages/react/src/visibleRafTarget.ts:76 (useRafTarget)
- scenario: An offscreen report for A is queued. Two commits before delivery change the loop to B and then back to A, moving A into view in the process. The same observer is reused and the old queued A entry matches the current target by identity. It overwrites the freshly measured visible answer and suspends the pending frame until the new observation reports.
- evidence: read
- severity: low
- size: function
- cause: queued entries have no observation generation check
- confidence: sure

## A clipped viewport watcher ignores the observer available in its target window
- where: packages/react/src/useNearViewport.ts:91 (useNearViewport)
- scenario: A same-origin preview window provides IntersectionObserver, while the window hosting the React hook lacks it, as when a preview supplies its own polyfill. A target far below the preview's viewport always reads true. The constructor selection already supports the target window, but the ambient-only guard prevents it from running and the ambient-only fallback overrides the result.
- evidence: read
- severity: low
- size: function
- cause: capability detection uses a different window from observation
- confidence: sure

## A scaled clipping root can hide a move larger than one viewport pixel
- where: packages/react/src/watchElementMove.ts:55 (marginAround)
- scenario: In an overflow-hidden pane at scale(2), put a fully visible absolute child at local left 40.125px with a 12px width. Let both frames settle, then move the child right by 0.75 local px. Its right edge still fits in the outer frame rounded out to local 53px, and it still covers the inset frame. Both ratios stay unchanged and the fully framed box has no slow check. The accepted subpixel blind zone here spans a 1.5px viewport move, so the overlay remains more than a pixel behind.
- evidence: read
- severity: low
- size: function
- cause: local-pixel rounding expands the blind zone under scaling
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

<!-- done: 8 findings, files read: 20 -->
