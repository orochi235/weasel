## Restoring a frame stub installed inside actSettled reinstalls its expired wrapper
- where: packages/react/src/testing/renderSettled.tsx:100 (wrapFrames)
- scenario: With native frame functions installed, use the supported pattern of calling `vi.stubGlobal('requestAnimationFrame', stub)` inside `actSettled`, then call `vi.unstubAllGlobals()` in cleanup. Vitest saved the wrapper as the original, and release leaves the stub in place, so cleanup restores the expired wrapper and changes the global clock identity for subsequent tests.
- evidence: read
- severity: low
- size: function
- cause: temporary wrapper becomes the stub's restore value
- confidence: sure

## Media query stubs miss equivalent queries written without a space after the colon
- where: packages/react/src/testing/stubMatchMedia.ts:62 (stubColorScheme and stubReducedMotion)
- scenario: Start the stub in dark mode or with reduced motion enabled, then call `matchMedia('(prefers-color-scheme:dark)')` or `matchMedia('(prefers-reduced-motion:reduce)')`. Both valid CSS queries answer false, and changes to the mocked preference never produce their expected events.
- evidence: read
- severity: low
- size: function
- cause: literal whitespace-sensitive substring matching
- confidence: sure

## Settings hook and imperative store disagree when a provider receives the same edited overrides again
- where: packages/react/src/useKitSetting.ts:40 (KitSettingsProvider)
- scenario: Keep a mutable settings object in a ref, update its tree typeahead delay, then rerender its provider with that object. The snapshot merges its current leaves and the hook returns the new delay, but the insertion effect never stages it, so `useKitSettings().get()` keeps returning the old delay and subscribers hear nothing. The underlying settings store explicitly supports installing an edited overrides object again.
- evidence: read
- severity: medium
- size: line
- cause: snapshot compares leaves while staging compares object identity
- confidence: sure

## An elapsed loop loses intervals when an inline frame wrapper is recreated
- where: packages/react/src/useElapsed.ts:24 (useElapsedRaf)
- scenario: Call `useElapsed({ requestFrame: cb => requestAnimationFrame(cb), cancelFrame: cancelAnimationFrame })`. Each elapsed update rerenders the caller and creates another wrapper over the same native clock. The next frame rebases and fails to count its interval. When rebasing yields the same state, React can skip the next commit, so the loop alternates between counting intervals and dropping them.
- evidence: read
- severity: medium
- size: design
- cause: scheduler callback identity is treated as timestamp origin identity
- confidence: sure

## A one-shot frame can run on the old window after its target changes windows
- where: packages/react/src/useVisibleRaf.ts:109 (useVisibleRafOnClock)
- scenario: Request a frame for a target in the main window, then repoint its ref to an onscreen element in a same-origin popout before delivery, without rerendering the owner. When the old frame arrives, the visibility check observes the new element and accepts the frame. The callback consumes the one-shot request using the old window's timestamp and phase group. A one-shot frame for the new target should run on its window's clock.
- evidence: read
- severity: medium
- fix: packages/react/src/scheduledFrame.ts
- size: function
- cause: frame delivery checks the live visibility gate without validating the live clock
- confidence: sure

## A removed Suspense child can still handle window events on supported older React versions
- where: packages/react/src/useWindowEvent.ts:29 (useWindowEvent)
- scenario: On React 18 or 19.1, hide a mounted subscriber with Suspense, then delete the hidden tree. Have a surviving sibling dispatch a resize in its layout effect for that deletion. React skips the deleted hidden tree's insertion cleanup, so the mounted flag is still true and the old passive listener invokes the removed child's handler.
- evidence: read
- severity: medium
- size: design
- cause: unmount guard relies on insertion cleanup React can skip
- confidence: likely

## Simultaneous width and height changes can leave both movement observers silent
- where: packages/react/src/watchElementMove.ts:260 (watchElementMove)
- scenario: Start with a visible box from x=0 to 1000 and y=0 to 100.2, then resize it with CSS to x=1 through 999 and y=0 through 100.4. The outer frame still contains the whole box because its bottom is rounded to 101. The inner frame remains contained by the box and its intersection ratio barely changes because the box area barely changes. With neither threshold crossed and no slow check for this fully framed box, the watcher never reports either the 1px movement or the 2px resize.
- evidence: read
- severity: low
- size: design
- cause: both observations reduce independent geometry changes to area ratios
- confidence: sure

## Border-box measurements fall back to content-box dimensions
- where: packages/react/src/watchResize.ts:50 (borderBoxOf)
- scenario: In an older browser that delivers ResizeObserver entries with `contentRect` and without `borderBoxSize`, measure a padded or bordered panel. The helper returns its content-box dimensions as physical border-box dimensions. The FloatingPanel consumer reads those values directly, so its measurements omit the padding and border.
- evidence: read
- severity: low
- size: function
- cause: the legacy fallback reads a different box
- confidence: sure

## Attaching an open shadow root after the host gains focus leaves focus state stale
- where: packages/react/src/useCanvasFocus.ts:139 (watchShadowFocus)
- scenario: Focus a spread-props host, then lazily attach its open shadow root and focus a button inside it. The hook found no shadow root when it started watching. Creating and populating that root does not produce a child-list mutation in the observed document, and the host sees no focus event for the host-to-shadow transfer. Both `focused` and `getFocused()` stay true until some later observed change.
- evidence: read
- severity: medium
- size: design
- cause: shadow focus listeners only attach to the root present at initial focus
- confidence: likely

## Latest tickets can still pass during the commit that removes a hidden owner
- where: packages/react/src/useLatestOnly.ts:16 (useLatestOnly)
- scenario: On React 18 or 19.1, take a ticket, hide its owner behind Suspense, then remove that boundary while updating a surviving sibling. Have the sibling read the ticket from its layout effect in that commit, as in the existing visible-owner removal test. The skipped insertion cleanup leaves the ticket live until the passive fallback runs, so the sibling incorrectly sees it as current.
- evidence: read
- severity: low
- size: design
- cause: the fallback invalidates tickets after layout effects
- confidence: sure

## Canceling a frame after actSettled restores the globals can retain its callback
- where: packages/react/src/testing/renderSettled.tsx:82 (wrapFrames)
- scenario: Capture the wrapped request function as a frame clock during `actSettled` and leave a frame due for a later browser frame. After the helper returns, cancel that frame through the restored global `cancelAnimationFrame`. The host cancels delivery, but only the wrapper's canceller or the delivery callback deletes the pending entry. Keeping the captured clock alive also keeps the canceled callback and its captures alive.
- evidence: read
- severity: low
- size: function
- cause: native cancellation after release bypasses wrapper bookkeeping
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

<!-- done: 11 findings, files read: 20 -->
