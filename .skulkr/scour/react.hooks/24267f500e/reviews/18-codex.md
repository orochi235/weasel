## An element replacement on an owner commit invokes reconciliation twice
- where: packages/react/src/useElementTracking.ts:27 (useElementTracking)
- scenario: A component uses the public hook to install an observer in reconcile, then swaps the element under its ref on an owner commit. tracker.sync() calls reconcile(true) for the replacement and the next line calls reconcile(false). The hook promises one commit reconciliation and reserves the true report for changes outside owner commits. Even the initial commit with a populated ref gets both reports.
- evidence: read
- severity: low
- fix: packages/react/src/elementRoots.ts
- size: function
- cause: explicit sync dispatches the observer callback
- confidence: sure

## Mutating and passing a settings override object again splits the two settings readers
- where: packages/react/src/useKitSetting.ts:33 (KitSettingsProvider)
- scenario: A provider receives an override object with tree.typeaheadMs set to 500. The owner changes that leaf to 100 on the same object and re-renders the provider. useKitSetting reads 100 because the render recalculates the merged snapshot, while useKitSettings().get still reads 500 because the insertion effect is keyed on the unchanged object identity.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: staging keys differ from snapshot inputs
- confidence: sure

## Focus tracking misses an open shadow root attached after the host first gains focus
- where: packages/react/src/useCanvasFocus.ts:141 (watchShadowFocus)
- scenario: A focusable host acquires focus, then its custom-element upgrade attaches an open shadow root and focuses an input inside it. The existing watch has no shadow listeners. The host-to-input transition is retargeted to the host on both sides and delivers no host focus event. The document mutation observer cannot see into the newly attached root, so focused and getFocused can stay true while the input has focus.
- evidence: read
- severity: low
- fix:
- size: design
- cause: shadow listeners bind only when host focus starts
- confidence: likely

## A frame scheduled in the old window can run after its target switches windows
- where: packages/react/src/useVisibleRaf.ts:109 (useVisibleRafOnClock)
- scenario: An outstanding frame is scheduled for a visible element in the main window. A descendant commit replaces that element with a visible iframe target before the scheduled callback, with no owner commit or new request. At delivery, isVisible observes the replacement and allows the old callback through. The callback gets the main window's timestamp even though the target now belongs to the iframe and the loop's default clock is supposed to follow it.
- evidence: read
- severity: medium
- fix: packages/react/src/scheduledFrame.ts
- size: function
- cause: stale clock check is absent at delivery
- confidence: sure

## isVisible reports that a suspended component could run a frame
- where: packages/react/src/useVisibleRaf.ts:109 (useVisibleRafOnClock)
- scenario: A consumer retains the handle from a loop without a target. A Suspense boundary hides the loop while the document stays visible. isVisible still returns true, but request is held until reveal because the layout cleanup set aliveRef to false.
- evidence: read
- severity: low
- fix:
- size: line
- cause: visibility query ignores layout teardown
- confidence: sure

## Window events dispatched in layout after an option change can be lost
- where: packages/react/src/useWindowEvent.ts:33 (useWindowEvent)
- scenario: An update changes a mounted listener from hashchange to popstate. A subsequent layout effect dispatches popstate in that commit. The old listener is still installed and the new listener has not been added, so the mounted caller misses the event. The same gap exists when enabling a listener.
- evidence: read
- severity: low
- fix:
- size: line
- cause: listener replacement waits for passive effects
- confidence: sure

## A hidden Suspense owner loses its claim and takes it back as the newest on reveal
- where: packages/react/src/useClaim.ts:20 (useClaim)
- scenario: An older mounted owner and a newer mounted owner hold one registry slot with default options. Suspense hides the older owner and later reveals it. Its layout cleanup releases the claim while it is still mounted, then layout setup makes a new claim and takes the slot from the newer owner without any value change or raise.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: layout effect lifetime replaces claim order
- confidence: sure

## On supported older React versions a hidden owner's ticket can survive into a later layout effect
- where: packages/react/src/useLatestOnly.ts:17 (useLatestOnly)
- scenario: On React 18, an owner takes a ticket, becomes hidden under Suspense, and is then deleted. A surviving sibling checks the ticket in the deletion commit's layout effect, as in the visible-owner test. The insertion cleanup skipped for the hidden removal leaves the ticket valid until the passive fallback runs. The hook promises retirement before layout effects of the removal commit.
- evidence: read
- severity: low
- fix:
- size: design
- cause: hidden removal relies on passive cleanup
- confidence: likely

## A box can change both dimensions without changing either watched ratio
- where: packages/react/src/watchElementMove.ts:263 (watchElementMove)
- scenario: A fully visible box starts at x and y 100.9 with width and height 99.2. Its outer frame spans 100 to 201 and its inner frame 102 to 199 on both axes. A centered resize to width 100.8 and height about 97.625 keeps the box inside the outer frame, fully contains the inner frame, and preserves the box's area. Both ratio readings stay unchanged within their thresholds, although the width and height moved by more than a pixel. The fully visible, wide box has no slow check, so onMove can miss this resize indefinitely.
- evidence: read
- severity: low
- fix:
- size: function
- cause: paired intersection ratios cannot determine box size
- confidence: likely

## Legacy resize entries return content dimensions as the border box
- where: packages/react/src/watchResize.ts:50 (borderBoxOf)
- scenario: A ResizeObserver implementation that provides contentRect without borderBoxSize reports a padded HTML floating panel. borderBoxOf returns the content width and height, so the panel measurement in packages/ui/src/components/FloatingPanel/floatingBoxes.ts underestimates its size by the padding and borders.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fallback reads the wrong CSS box
- confidence: sure

## Preference stubs reject valid queries without a space after the colon
- where: packages/react/src/testing/stubMatchMedia.ts:63 (stubColorScheme, stubReducedMotion)
- scenario: With stubColorScheme('dark'), matchMedia('(prefers-color-scheme:dark)').matches returns false even though the equivalent spaced query returns true. stubReducedMotion(true) has the same problem with '(prefers-reduced-motion:reduce)'. CSS allows both spellings, so tests exercise different preference behavior from the browser.
- evidence: read
- severity: low
- fix:
- size: function
- cause: literal substring matching of CSS syntax
- confidence: sure

## Restoring a frame stub installed during actSettled can leave its wrapper global
- where: packages/react/src/testing/renderSettled.tsx:101 (wrapFrames)
- scenario: A test calls vi.stubGlobal('requestAnimationFrame', fake) inside actSettled. Vitest captures the temporary wrapper as the property to restore. Release sees fake installed and leaves it alone. The documented Vitest teardown via vi.unstubAllGlobals later restores the released wrapper, so subsequent tests read a different global clock function from the one present before actSettled.
- evidence: read
- severity: low
- fix:
- size: design
- cause: another global override captures the temporary wrapper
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

<!-- done: 12 findings, files read: 20 -->
