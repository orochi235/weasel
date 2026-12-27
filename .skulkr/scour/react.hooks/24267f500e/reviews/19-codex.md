## Canceling a held animation frame through a previously saved canceller still runs it
- where: packages/react/src/testing/renderSettled.tsx:79 (wrapFrames)
- scenario: A component or test utility saves the native canceller during setup, then requests a frame through the global during an actSettled-driven commit. After the wrapper receives the native callback during the hold, a later task in the same act cancels the handle through the saved function. The native callback already ran, so cancellation cannot reach the held callback, which still runs on release.
- evidence: read
- severity: low
- fix:
- size: design
- cause: holding a callback after its native handle has been consumed
- confidence: sure

## Nested renderSettled can yield before the requested component mounts
- where: packages/react/src/testing/renderSettled.tsx:12 (renderSettled)
- scenario: Inside an actSettled callback, await renderSettled(<Widget />) and immediately query the returned container for the widget. The nested React acts share the outer queue, whose render work is flushed when the outer callback finishes. The supposedly settled result can therefore have an empty container, and awaiting a signal from the widget's mount inside the outer callback can deadlock.
- evidence: read
- severity: low
- fix:
- size: design
- cause: nested async act shares the outer queue
- confidence: likely

## The settling helper splits loops on the same native frame clock
- where: packages/react/src/testing/renderSettled.tsx:77 (wrapFrames)
- scenario: A paint loop is already scheduled on the native clock when actSettled starts. An update loop requests during the callback, which keeps waiting across the next animation frame. The paint callback runs first and cannot drain the pending update because the update is associated with wrappedRequest. Paint shows the old state even though both callbacks received the same native frame timestamp. A useElapsedRaf loop also sees a temporary wrapper as a clock replacement and can rebase away an ordinary frame interval.
- evidence: read
- severity: low
- fix: packages/react/src/scheduledFrame.ts
- size: design
- cause: temporary wrapper changes the scheduler's clock identity
- confidence: sure

## Media query events run in subscription order instead of query creation order
- where: packages/react/src/testing/stubMatchMedia.ts:35 (stubMatchMedia)
- scenario: Create two lists for the same query, subscribe to the second list first, and have each listener record its list's name. Toggle the shared answer. The stub dispatches the second list first because it entered active first, while browsers report matching changes in matchMedia creation order. Removing and re-adding a list's last listener can likewise change the stub's order without changing query creation order.
- evidence: read
- severity: low
- fix:
- size: function
- cause: active-list insertion order tracks listener registration
- confidence: sure

## A reused settings object can produce different values for React and imperative readers
- where: packages/react/src/useKitSetting.ts:38 (KitSettingsProvider)
- scenario: Keep a KitSettingsOverrides object in an editable model, change a leaf in place, and re-render the provider with that same object. The provider rebuilds its snapshot and useKitSetting reads the edit. The insertion effect sees the same value identity and skips stage, so a gesture reading useKitSettings().get still gets the previous value and its store listeners hear nothing.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: snapshot compares leaves while store staging compares object identity
- confidence: sure

## One-shot elapsed loops count time spent hidden by Suspense between requests
- where: packages/react/src/useElapsed.ts:30 (useElapsedRaf)
- scenario: Request one frame, let it finish without requesting another, hide the component with Suspense, reveal it much later, and request another frame after the reveal. No outstanding frame survived the hide, so useVisibleRaf does not call onResume. The transport syncs against its old timestamp and adds the entire hidden interval, even though useElapsedRaf promises to exclude suspension and supports one-shot requests.
- evidence: read
- severity: medium
- fix: packages/react/src/useVisibleRaf.ts
- size: function
- cause: elapsed rebasing only sees Suspense reveals with a retained request
- confidence: sure

## The visibility handle reports runnable while Suspense has torn down the loop
- where: packages/react/src/useVisibleRaf.ts:109 (useVisibleRafOnClock)
- scenario: Keep the returned handle in a controller outside the boundary, then hide the loop component with Suspense while its document is visible. Cleanup detaches the observer and resets the intersection flag to true. The controller's isVisible() therefore answers true although request() cannot schedule a frame until the boundary reveals the component.
- evidence: read
- severity: low
- fix:
- size: function
- cause: visibility excludes the loop's layout lifecycle
- confidence: sure

## A border-box measurement can replace the correct panel size with its smaller content size
- where: packages/react/src/watchResize.ts:50 (borderBoxOf)
- scenario: Open a padded FloatingPanel in an engine with ResizeObserver but without borderBoxSize entries. floatingBoxes.ts initializes the panel size from offsetWidth and offsetHeight, then unconditionally replaces it with borderBoxOf(entry). The fallback drops the panel's padding and borders, so right and bottom alignment use a smaller panel footprint than the one on screen.
- evidence: read
- severity: low
- fix: packages/ui/src/components/FloatingPanel/floatingBoxes.ts
- size: function
- cause: content-box fallback for a border-box helper
- confidence: sure

## A pending frame can run on the previous window's clock after its target moves
- where: packages/react/src/useVisibleRaf.ts:115 (useVisibleRafOnClock)
- scenario: Request a frame for a visible element, then repoint a target resolver at a visible element in a same-origin popout before that frame runs, without an owner commit or a second request. At delivery isVisible resolves the new target and returns true. The frame runs with the original window's timestamp because the delivery path never checks hasStaleSchedule before calling it. Only a later gate sync migrates the schedule.
- evidence: read
- severity: low
- fix: packages/react/src/scheduledFrame.ts
- size: function
- cause: delivery rechecks visibility without checking the scheduled clock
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
