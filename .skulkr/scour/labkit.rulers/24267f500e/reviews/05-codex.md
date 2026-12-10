## The overview viewport outline lags camera changes supplied through props
- where: packages/labkit/src/overview/TrialOverview.tsx:271 (ChromeCanvas)
- scenario: After the stage mounts, set its controlled view to a different pan from a button outside the stage. The outline paints the old pan because it reads the camera during render, before the camera's insertion effect publishes the new props. It stays there until another render, such as a pointer move, even though the stage has already moved.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: render-time read of commit-updated camera
- confidence: sure

## An overview layer can erase pixels belonging to lower layers
- where: packages/labkit/src/overview/TrialOverview.tsx:240 (LayersCanvas)
- scenario: Paint a background on one stack layer and use destination-out or clearRect to cut a hole in a foreground layer. The stage reveals the background through the hole because each layer has its own canvas. The overview uses one shared canvas, so the same cut erases the background as well. Saving and restoring the context does not restore its pixels.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: layers share a destination bitmap
- confidence: sure

## Resizing a fixed-view stage leaves the overview outline at the old size
- where: packages/labkit/src/overview/TrialOverview.tsx:272 (ChromeCanvas)
- scenario: Mount an overview on a Stage with fixed content dimensions and a controlled camera that keeps its view on resize. Narrow the stage's container without moving the pointer. The stage's observer calls onResize without updating its own state, and the overview has no subscription to the host's size. The outline stays at the old width until another render.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: host size sampled without resize subscription
- confidence: sure

## Safari trackpad pinches over the overview zoom the stage beneath it
- where: packages/labkit/src/overview/TrialOverview.tsx:377 (OverviewDispatch)
- scenario: With the stage's trackpad zoom enabled, pinch over the overview in Safari. The overview stops ctrl+wheel but lets WebKit's gesturestart and gesturechange bubble to the stage dispatcher, which handles them as zoom at the point beneath the overview. Both event forms should respect the overview's input isolation.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: WebKit pinch events omitted from propagation guard
- confidence: sure

## The camera snap dep ignores per-gesture source filters and additions
- where: packages/labkit/src/rulers/guideSnap.ts:39 (createPointSnapDep)
- scenario: With trial guide snapping enabled, a camera action starts a point session with omit set to ['guides'] to place a point independently of guides. At one pixel from a guide, the result still locks to it. A source supplied in the same request through sources is never considered either.
- evidence: read
- severity: low
- fix:
- size: function
- cause: source selection reads only the initial sources
- confidence: sure

## Turning on guide snapping removes point constraints
- where: packages/labkit/src/rulers/guideSnap.ts:46 (createPointSnapDep)
- scenario: A camera action draws from (0, 0) with a point snap session requesting constrain: 'axis'. While the constrain modifier is held, move to (100, 10) with no guide nearby. The guide-backed dep returns (100, 10) instead of projecting to (100, 0) as a bare session would. Holding suspend as well still has to preserve the constraint.
- evidence: read
- severity: low
- fix:
- size: function
- cause: hard-coded unconstrained input plane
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

<!-- done: 6 findings, files read: 11 -->
