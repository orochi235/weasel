## A failing layer renderer breaks the overview
- where: packages/labkit/src/overview/overviewCanvases.tsx:68 (LayersCanvas)
- scenario: A layer renderer throws during initial painting or a timed repaint. The stack's paintLayer catches the exception and continues painting its other layers. The overview lets it escape, skipping subsequent layers and leaving the failing canvas's saved state on the stack.
- evidence: read
- severity: medium
- fix: packages/labkit/src/overview/overviewCanvases.tsx
- size: function
- cause: bypassed layer paint lifecycle
- confidence: sure

## Overview repaints retain the layer's previous canvas path
- where: packages/labkit/src/overview/overviewCanvases.tsx:68 (LayersCanvas)
- scenario: A timed layer appends a segment and strokes the current path each frame, relying on CanvasStack's paintLayer to start a fresh path. In the overview, clearRect and restore leave the old path intact, so old segments reappear and the path grows on each tick.
- evidence: read
- severity: medium
- fix: packages/labkit/src/overview/overviewCanvases.tsx
- size: function
- cause: missing path reset between paints
- confidence: sure

## A stable overview element can show a stale stage viewport after a view change
- where: packages/labkit/src/overview/overviewCanvases.tsx:120 (ChromeCanvas)
- scenario: Reuse a JSX overview as the overlay prop of a controlled Stage and update the Stage's pan or zoom from outside it. Stage updates the stable camera API's live view in an insertion effect and retains the same camera context value. The overview can bail out of rendering, so its layout effect never reads the new view and the visible rectangle stays stale until another event redraws it.
- evidence: read
- severity: medium
- fix: packages/labkit/src/canvas/Stage.tsx, packages/labkit/src/canvas/CameraInput.tsx
- size: design
- cause: camera view changes do not invalidate overview chrome
- confidence: sure

## Overview navigation takes arrow keys and Home from focused descendants
- where: packages/labkit/src/overview/overviewKeys.ts:64 (useOverviewKeys)
- scenario: Supply an overview render callback containing a text input and tab into it. The overview's content styling leaves the input keyboard-focusable. ArrowLeft and Home bubble to the box, which pans the camera and prevents the input's caret movement even though keyboard navigation is scoped to focus on the box.
- evidence: read
- severity: low
- fix: packages/labkit/src/overview/overviewKeys.ts
- size: line
- cause: missing check for focus on the box itself
- confidence: sure

## Files read
packages/labkit/src/overview/TrialOverview.tsx
packages/labkit/src/overview/index.ts
packages/labkit/src/overview/overviewCanvases.tsx
packages/labkit/src/overview/overviewKeys.ts
packages/labkit/src/passthrough/weasel-canvas.ts
packages/labkit/src/pbt.fixture.ts
packages/labkit/src/rulers/CameraRulers.less
packages/labkit/src/rulers/CameraRulers.tsx
packages/labkit/src/rulers/guideSnap.ts
packages/labkit/src/rulers/rulersEntry.ts
packages/labkit/src/rulers/rulersPart.tsx

<!-- done: 4 findings, files read: 11 -->
