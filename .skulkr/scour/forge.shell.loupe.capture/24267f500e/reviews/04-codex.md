## A stalled capture POST can hold a lens request open indefinitely
- where: packages/forge/src/shell/loupe/captureClient.ts:93 (take)
- scenario: Switch a lens to Pixels while the dev-server connection stalls after accepting the POST, or while its response body stops arriving. The capture promise stays pending and the lens cannot consume a result or an error from it. The deadline around the GET leaves both the POST and its body read pending.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: capture requests have no deadline
- confidence: sure

## Successful availability probes erase a Chromium launch failure
- where: packages/forge/src/shell/loupe/captureClient.ts:67 (ask)
- scenario: Playwright is installed but Chromium cannot launch, for example because a system library is missing. A capture POST sets the 503 reason correctly. Opening another lens triggers a new GET, whose installation check succeeds without launching Chromium. That answer overwrites the launch failure with available, and a Pixels lens tries the failing capture again. Availability should retain the launch failure until a check can establish recovery.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/capture/endpoint.ts
- size: function
- cause: GET checks a weaker capability than POST
- confidence: sure

## The DPR menu and comparison label disagree when Difference has no available browser
- where: packages/forge/src/shell/loupe/CompareMenu.tsx:137 (showsPixels)
- scenario: In a dev workshop without Chromium, pick Difference and open the compare menu. A Pixels source object exists, so all DPR choices are enabled. Picking one displays the unavailable Difference state and a comparison label that says “Pixels only,” because LensChrome resolves the unavailable source to null and ForgeLoupe uses that result. The menu and label should use the same criterion for whether the comparison can affect the displayed view.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/loupe/ForgeLoupe.tsx, packages/forge/src/shell/loupe/CompareMenu.test.ts
- size: function
- cause: menu tests source presence while chrome tests resolved availability
- confidence: sure

## A copy can lose the trial’s scroll position when its content grows after mount
- where: packages/forge/src/shell/loupe/LiveCopies.tsx:145 (LensCopy)
- scenario: Scroll a tall story and open a Live lens over it. If the second render initially shows a short loading state and its own child state later expands the content, the initial scroll assignment clamps to zero. That child update does not rerun the sibling AfterCommit effect, and the main scroller has not moved. The lens stays at the wrong scroll offset until another relevant commit or a main scroll.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: scroll sync misses content updates committed below the copy
- confidence: sure

## Files read

packages/forge/src/shell/loupe/CaptureInputs.tsx
packages/forge/src/shell/loupe/CompareMenu.tsx
packages/forge/src/shell/loupe/ForgeLoupe.tsx
packages/forge/src/shell/loupe/LiveCopies.tsx
packages/forge/src/shell/loupe/captureClient.ts
packages/forge/src/shell/loupe/captureContext.ts

<!-- done: 4 findings, files read: 6 -->
