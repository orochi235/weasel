## Removing the focused canvas inside a shadow root leaves focus chrome enabled
- where: packages/react/src/useCanvasFocus.ts:107 (watchFocusLoss)
- scenario: Mount the focus hook in a component that keeps running while its focused canvas is conditionally removed from a shadow root. Removing the canvas can skip blur, and the document observer sees no mutation inside that root. The focus getter stays true after the canvas is gone.
- evidence: read
- severity: medium
- size: function
- cause: observes only the document tree
- confidence: sure

## A ref attached by a descendant commit never reaches the owning hook
- where: packages/react/src/useCommittedElement.ts:11 (useCommittedElement)
- scenario: Pass the ref through a child that renders its host when its own data is ready, or through a Suspense boundary whose content reveals after the owning component commits. The reveal sets ref.current without running the owning component's layout effect. The hook keeps returning null and element-keyed effects stay detached until an unrelated owner render.
- evidence: read
- severity: medium
- size: design
- cause: element identity is sampled only by owner effects
- confidence: sure

## Late or replaced descendants can leave listeners on a detached host
- where: packages/react/src/useListenOn.ts:11 (useListenOn)
- scenario: A parent passes its ref to a child that mounts its host after its own loading state changes, or swaps hosts in a child-only update. The ref changes without the parent's effects running. The new host gets no listeners, and on replacement the old host keeps its listeners until the parent commits or unmounts.
- evidence: read
- severity: medium
- size: design
- cause: ref changes are sampled only on owner commits
- confidence: sure

## A viewport result survives removal of the observed element
- where: packages/react/src/useNearViewport.ts:79 (useNearViewport)
- scenario: Start with initial=false, let a visible host report true, then conditionally remove it while keeping the hook mounted. Its observer stops but the hook keeps answering true indefinitely. A replacement also inherits that true answer until its first report, even when it mounts far outside the margin.
- evidence: read
- severity: medium
- size: function
- cause: cached intersection answer is retained across observation identities
- confidence: sure

## A suspended frame can stay bound to the visibility of the target's former window
- where: packages/react/src/visibleRafTarget.ts:46 (watchRemoval)
- scenario: Move the same offscreen element from one document into a popout via DOM adoption and insertion before mutation delivery. The old root reports the removal, but the element is connected again and current() still returns the identical object. If both positions are out of view, the intersection observer need not report a threshold or intersection change. The suspended loop can miss the move and its next retarget inside the popout because its mutation watch stayed in the original document.
- evidence: read
- severity: medium
- fix: packages/react/src/useVisibleRaf.ts
- size: function
- cause: target identity ignores changes to observing roots
- confidence: likely

## A loop suspended only by document visibility misses a target arriving in another document
- where: packages/react/src/visibleRafTarget.ts:88 (syncRemoval)
- scenario: Request a one-shot frame while the document is hidden and the target getter returns null. Then the getter starts naming a host inserted into a visible popout by a child-only commit. There is no observed element, hence no intersection report or mutation watch. The frame remains pending until the original document changes visibility or the owner happens to render or request again.
- evidence: read
- severity: medium
- fix: packages/react/src/useVisibleRaf.ts
- size: design
- cause: suspended target tracking requires an existing offscreen target
- confidence: sure

## Elapsed time can jump or stall when a visible target moves between window clocks
- where: packages/react/src/useElapsed.ts:22 (useElapsedRaf)
- scenario: Keep an elapsed loop running and retarget it from a visible host in the opener to a visible host in a popout. The scheduler follows the new window's animation clock, but requestFrame remains undefined and the gate stays open, so the transport receives a different time origin without rebasing.
- evidence: read
- severity: medium
- fix: packages/react/src/scheduledFrame.ts, packages/react/src/useVisibleRaf.ts
- size: design
- cause: elapsed clock identity tracks only the injected option
- confidence: sure

## Fractional layout moves can change the pixel anchor without notifying its watchers
- where: packages/react/src/watchElementMove.ts:39 (marginAround)
- scenario: Watch an unclipped box 100px wide at left 9.125px, then let a sibling layout change move it to 10px while its width stays fixed. The outer frame spans 9 through 110 and still holds it whole. The inner frame spans 11 through 108 and stays wholly inside it. Both ratios remain constant, so the watcher misses the move even though the floored left edge changes from 9 to 10.
- evidence: read
- severity: medium
- size: design
- cause: rounded inner and outer frames share a movement blind spot
- confidence: sure

## Resize listeners can miss border-box changes under the default options
- where: packages/react/src/watchResize.ts:23 (watchResize)
- scenario: Watch an element with a fixed content width and height, then change its padding or border. The rendered element grows, but the default ResizeObserver watches the content box and never calls onResize for that change. The hook's documentation promises a callback whenever the element resizes without specifying this limit.
- evidence: read
- severity: low
- size: line
- cause: undocumented content-box default
- confidence: sure

## A synchronous first frame can run before the offscreen gate is initialized
- where: packages/react/src/useVisibleRaf.ts:141 (request)
- scenario: Give a loop a connected offscreen target and an injected clock that invokes its callback synchronously. Have a child request its first frame in a layout effect. The child runs before the owner attaches the observer, so syncObserver returns without measuring the box and isVisible reads the initial true. The frame runs even though the offscreen target should hold it.
- evidence: read
- severity: medium
- fix: packages/react/src/visibleRafTarget.ts
- size: function
- cause: first target measurement depends on layout effect ordering
- confidence: sure

## A media listener registered with once keeps firing in tests
- where: packages/react/src/testing/stubMatchMedia.ts:25 (stubMatchMedia)
- scenario: Register a one-shot change listener on a stubbed color-scheme query via matchMedia, using { once: true }, then switch dark and back to light. The listener runs twice and remains in the exposed subscription set. A browser removes it at the first delivery.
- evidence: read
- severity: low
- size: function
- cause: listener registration ignores event options
- confidence: sure

## A canceled frame can still run after the settling helper returns
- where: packages/react/src/testing/renderSettled.tsx:53 (holdFrames)
- scenario: Use the timer-backed requestAnimationFrame stub from renderSettled.test.tsx, schedule a frame during actSettled, and cancel it immediately. If its timer callback arrives after release, the wrapper invokes it without consulting the recorded cancellation. The original cancelAnimationFrame cannot cancel the stub's timeout.
- evidence: read
- severity: low
- size: line
- cause: cancellation check applies only to the drained queue
- confidence: sure

## A viewport watcher keeps its old document after the host is adopted
- where: packages/react/src/useNearViewport.ts:79 (useNearViewport)
- scenario: Keep the host element and move it into a same-origin popout with DOM adoption, then render the hook again. The identity and margin match its cached pair, leaving an observer rooted in the old document and scroll and resize listeners tied to that document. The hook should measure against the popout viewport.
- evidence: read
- severity: medium
- size: function
- cause: observation identity omits ownerDocument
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

<!-- done: 13 findings, files read: 19 -->
