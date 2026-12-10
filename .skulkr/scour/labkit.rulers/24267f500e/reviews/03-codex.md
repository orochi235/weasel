## External camera changes leave the overview's viewport outline one update behind
- where: packages/labkit/src/overview/TrialOverview.tsx:271 (ChromeCanvas)
- scenario: Change a controlled Stage's pan through its React props while the pointer is stationary. The overview captures the previous camera during render, then draws that captured rectangle in its layout effect. The outline should show the newly committed position immediately.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: render-time read of a camera ref updated in an insertion effect
- confidence: sure

## A clearing layer erases earlier layers from the overview
- where: packages/labkit/src/overview/TrialOverview.tsx:243 (LayersCanvas)
- scenario: Put a full-viewport clearRect in a transparent foreground layer's render callback before drawing its foreground. The main stack clears only that layer's own canvas, while the overview clears the shared canvas and loses the background that it just painted.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: shared overview backing store for independently composited layers
- confidence: sure

## Resizing a Stage leaves the overview's viewport outline at the old size
- where: packages/labkit/src/overview/TrialOverview.tsx:272 (ChromeCanvas)
- scenario: Resize a standalone Stage by narrowing its parent while keeping its controlled view and overview props fixed. Stage's ResizeObserver can report the new size, but it does not drive a render and the overview has no host resize subscription. The rectangle retains the old width until something else renders the chrome.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: host measurements sampled only during React renders
- confidence: sure

## Two overviews treat each other's pointer as their own
- where: packages/labkit/src/overview/TrialOverview.tsx:369 (OverviewDispatch)
- scenario: Mount two overview panels in one Stage. Hover the second panel. The first panel suppresses the linked crosshair because their pointer publications use the same view ID. Unmounting a panel that previously published can also clear the other panel's current pointer because the publisher's cleanup compares view IDs.
- evidence: read
- severity: low
- fix:
- size: function
- cause: shared pointer publisher identity across overview instances
- confidence: sure

## Spanned guides appear draggable outside their actual span
- where: packages/labkit/src/rulers/CameraRulers.tsx:35 (guideLine)
- scenario: Supply a vertical Guide with offset 50 and span 10–60. The overlay draws a line down the entire viewport, but the installed ruler hit test will not select it at y=100. The guide should be drawn over the same span used for input.
- evidence: read
- severity: low
- fix:
- size: function
- cause: guide drawing ignores span
- confidence: sure

## Camera point snapping ignores request-specific source selection
- where: packages/labkit/src/rulers/guideSnap.ts:39 (createPointSnapDep)
- scenario: A camera contribution starts a point snap session with the installed guide source in omit. While snapping is enabled, a point near a guide still snaps to it. Passing a temporary point source in sources likewise has no effect. Both options are part of the SnapBegin contract.
- evidence: read
- severity: low
- fix:
- size: function
- cause: candidate sources chosen only from the dep's constructor arguments
- confidence: sure

## Enabling guide snapping removes point gesture axis constraints
- where: packages/labkit/src/rulers/guideSnap.ts:46 (createPointSnapDep)
- scenario: A camera action begins point snapping with press (0, 0) and constrain set to axis. At (30, 10) with the constrain modifier held and no guide in reach, this dep returns (30, 10). The bare snap session would keep the point at (30, 0). Holding suspend also bypasses the constraint even though suspend should disable targets only.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unconditional two-dimensional input plane and raw-point fallback
- confidence: sure

## Guide snapping in a gesture plane uses the camera world's coordinates
- where: packages/labkit/src/rulers/guideSnap.ts:55 (createPointSnapDep)
- scenario: At camera zoom 1, place a vertical guide at x=100 and begin a point snap session in a plane that adds 50 to camera-world x. At plane x=148 the guide should attract the point to 150 within the 8-pixel reach. The guide source receives no plane and tests against 100, so the point stays at 148.
- evidence: read
- severity: low
- fix:
- size: function
- cause: gesture plane omitted from collection and screen projection
- confidence: sure

## A nonfinite property-test run override produces an invalid run budget
- where: packages/labkit/src/pbt.fixture.ts:14 (runs)
- scenario: Set WEASEL_PBT_RUNS=1e309 in a deep-run job. Number parses it as Infinity, which passes the positive check. The helper gives fast-check an unlimited run count and timeoutFor also yields Infinity instead of a usable test timeout. The override should require a finite positive integer.
- evidence: read
- severity: low
- fix:
- size: line
- cause: run override checked only for positivity
- confidence: sure

## Files read

packages/labkit/src/overview/TrialOverview.less
packages/labkit/src/overview/TrialOverview.stories.tsx
packages/labkit/src/overview/TrialOverview.tsx
packages/labkit/src/overview/index.ts
packages/labkit/src/passthrough/weasel-canvas.ts
packages/labkit/src/pbt.fixture.ts
packages/labkit/src/rulers/CameraRulers.less
packages/labkit/src/rulers/CameraRulers.tsx
packages/labkit/src/rulers/guideSnap.ts
packages/labkit/src/rulers/rulersEntry.ts
packages/labkit/src/rulers/rulersPart.tsx

<!-- done: 9 findings, files read: 11 -->
