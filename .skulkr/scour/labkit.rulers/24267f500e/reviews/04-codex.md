## Overview layers can erase previously drawn layers
- where: packages/labkit/src/overview/TrialOverview.tsx:241 (LayersCanvas)
- scenario: A canvas stack has an opaque background layer and a transparent foreground layer whose renderer clears its own drawing area before painting. The stage keeps the background because each renderer gets its own canvas. The overview passes both renderers the same context, so the foreground clear erases the background there.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: shared backing store changes layer compositing
- confidence: sure

## Visible rectangle reads the previous camera on externally controlled view changes
- where: packages/labkit/src/overview/TrialOverview.tsx:271 (ChromeCanvas)
- scenario: The story's controlled Stage receives a new view from an external reset or a view prop change while the pointer is stationary. ChromeCanvas captures camera.view.get() during render, before useCameraView writes the new prop into its live ref in an insertion effect. It then paints the captured old view in its layout effect, leaving the visible rectangle stale until another render.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: camera snapshot read before commit
- confidence: sure

## Resizing a standalone stage leaves the overview's visible rectangle at its old size
- where: packages/labkit/src/overview/TrialOverview.tsx:272 (ChromeCanvas)
- scenario: Resize the window hosting the Default story without moving the pointer over the stage or changing device pixel ratio. Stage's resize observer has no onResize callback or surface to update in this harness. ChromeCanvas reads hostSize only during React renders, so the rectangle retains the old host width and height until a separate event causes a redraw.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missing viewport size subscription
- confidence: sure

## A Safari trackpad pinch over the overview reaches the stage
- where: packages/labkit/src/overview/TrialOverview.tsx:377 (OverviewDispatch)
- scenario: Pinch over the overview box on Safari with stage trackpad pinch enabled. The overview disables its own pinch channel and stops wheel events, but WebKit's gesturestart and gesturechange events bubble into the stage dispatcher and zoom the stage. This bypasses the box's input isolation and differs from the ctrl+wheel pinch path.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing WebKit pinch events in propagation guard
- confidence: sure

## Finite guides are drawn beyond their draggable extent
- where: packages/labkit/src/rulers/CameraRulers.tsx:35 (guideLine)
- scenario: Add a vertical guide at x=100 with span y=20 to y=60 through the guide store. CameraRulers paints it across the entire viewport, but the rulers hit layer only picks it within four screen pixels of its actual span. A drag far below the end pans the camera even though it starts on the displayed guide.
- evidence: read
- severity: low
- fix:
- size: function
- cause: guide span ignored in screen projection
- confidence: sure

## Camera snapping silently discards per-gesture source selection
- where: packages/labkit/src/rulers/guideSnap.ts:39 (createPointSnapDep)
- scenario: A camera contribution begins a point session with omit: ['guides'] while trial guide snapping is on, then samples one pixel from a guide. The guide still snaps the point because the dep only reads its installed source list. A source supplied through the same request's sources field is also ignored.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: per-request source overrides dropped
- confidence: sure

## Point sessions lose their direction constraint when guide snapping is enabled
- where: packages/labkit/src/rulers/guideSnap.ts:67 (createPointSnapDep)
- scenario: A camera action starts a span at (0,0) with an axis constraint and samples (40,5) while constrain is held. The guide snap dep solves in the full plane and can return a point off the horizontal axis, even with no guide in reach. Holding suspend also returns the raw point. The bare session preserves the input constraint in both cases.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: hardcoded unconstrained input plane
- confidence: sure

## Framing a subrectangle relocates the DOM preview's content
- where: packages/labkit/src/overview/TrialOverview.tsx:173 (Overview)
- scenario: Show a fixed 640×420 stage picture in the overview and set bounds to { x: 100, y: 50, width: 200, height: 100 } to frame part of it. The camera fits those world coordinates, but the DOM preview also moves its local origin to (100,50) and reports the crop size as the content size. A feature at (0,0) in the picture now appears inside the framed region, while the rectangle and recentering still use the stage's original world coordinates.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: framing bounds also used as DOM content placement
- confidence: sure

## Removing one overview can clear another overview's live pointer
- where: packages/labkit/src/overview/TrialOverview.tsx:369 (OverviewDispatch)
- scenario: Mount two overviews in one camera scope, move over the first and then the second, and unmount the first while the pointer remains over the second. Both publishers use the same view id. The first publisher's teardown sees that id in the shared store and clears the second publisher's position, so linked pointer feedback disappears until the next motion.
- evidence: read
- severity: low
- fix: packages/core/src/input/usePublishPointer.ts
- size: function
- cause: shared view id doubles as publisher ownership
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
