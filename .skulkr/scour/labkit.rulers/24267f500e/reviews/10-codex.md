## Overview redraws retain the previous canvas path
- where: packages/labkit/src/overview/overviewCanvases.tsx:65 (LayersCanvas)
- scenario: A timed layer adds a moving segment with moveTo and lineTo and strokes it. The main stack begins a fresh path on each paint, so it shows one segment. The overview clears the pixels but keeps the current path, so each tick strokes all previous segments again and grows the path for the duration of playback.
- evidence: read
- severity: medium
- fix: packages/labkit/src/canvas/useLayerScheduler.ts if sharing paintLayer
- size: line
- cause: overview bypasses the stack's per-paint path reset
- confidence: sure

## A failed overview layer interrupts painting and leaves canvas state saved
- where: packages/labkit/src/overview/overviewCanvases.tsx:65 (LayersCanvas)
- scenario: A layer's render callback throws while a resource it needs is temporarily unavailable. The main stack catches renderer failures, restores the context, and draws subsequent layers. The overview's initial layout effect can propagate the error through React, and a failure during a clock tick skips both restore and every subsequent layer in that draw.
- evidence: read
- severity: medium
- fix: packages/labkit/src/canvas/useLayerScheduler.ts if sharing paintLayer
- size: function
- cause: overview bypasses the stack's protected paint path
- confidence: sure

## A caller-owned layer disappears from the overview when its ID starts with __lk_
- where: packages/labkit/src/overview/overviewCanvases.tsx:39 (shownLayers)
- scenario: A canvas instrument supplies a visible layer with the ID `__lk_grid`. The stack draws that layer and the overview silently drops it as internal chrome. The layer ID is a string and the prefix is undocumented as reserved. Labkit's own feedback layer starts at `__lk_drag_feedback`.
- evidence: read
- severity: low
- fix: packages/labkit/src/dragdrop/feedbackLayer.ts, packages/labkit/src/canvas/useLayerScheduler.ts
- size: design
- cause: internal ownership inferred from a caller-controlled string
- confidence: sure

## The overview steals arrow and Home keys from focused descendants
- where: packages/labkit/src/overview/overviewKeys.ts:64 (useOverviewKeys)
- scenario: An overview render callback returns a labeled text input. Tab can focus it even under the picture's pointer-events rule. ArrowLeft and Home bubble to the box, which pans or centers the camera and cancels the input's caret movement. Overview shortcuts are documented to operate while the box has focus.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: bubbling key handler ignores the event target
- confidence: sure

## The schema fixture generates groups deeper than its documented limit
- where: packages/labkit/src/pbt.fixture.ts:204 (shapeSpec)
- scenario: The schema and section-tree property tests draw from shapeSpec. Its recursive group branch remains eligible at depth three because fast-check's depthSize biases choices and maxDepth defaults to Infinity. It can yield a fourth nested group despite the fixture's stated three-group bound.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: recursive depth bias used as a depth limit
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

<!-- done: 5 findings, files read: 11 -->
