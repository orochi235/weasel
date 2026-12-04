## Shift-drag on an `octant-bspline` anchor jumps the dot onto the curve's normal line, off its own position
- where: apps/ui-lab/src/badge/compose/splineActions.ts:83 (splineEditorActions → move.start), apps/ui-lab/src/badge/compose/splineGeometry.ts:83 (normalAxisAt)
- scenario: a spline row for base `octant-bspline` (an approximating NURBS that "passes through none" of its anchors, `packages/ui/src/components/Badge/bases/OctantBSpline.tsx:138`). Shift-press an interior anchor sitting, say, 8 units off the curve. `normalAxisAt` returns an axis whose origin `(ox, oy)` is the nearest curve *sample*, not the anchor, and every `onMove` passes `projectOntoAxis(axis, step.world)` to `dragInterior`. On the first pointer move the dot snaps sideways onto the normal line through that sample (and along it, keeping only the along-normal offset), so it moves along the curve too — the opposite of what the help text promises ("slides toward or away from the curve without moving along it"). Should be: the lock line runs through the anchor's own position in the normal's direction (origin = `polarPoint(original)`), so the dot only moves along that direction. On `octant-spline` the same offset exists but is at most half a sample's spacing.
- evidence: read
- severity: medium
- fix: apps/ui-lab/src/badge/compose/splineGeometry.ts, apps/ui-lab/src/badge/compose/splineActions.ts
- size: line
- cause: axis origin taken from the curve sample instead of the anchor
- confidence: likely

## The wheel's leftover turn carries over to a later scroll, including onto a different anchor at the same index
- where: apps/ui-lab/src/badge/compose/splineActions.ts:145 (splineEditorActions → weigh.run)
- scenario: scroll 60 px over dot 2 (no step; `wheel = { idx: 2, carry: 60 }`), move off and scroll elsewhere (each event `'pass'`es and leaves `wheel` alone), or Alt-click to insert an anchor before it, so index 2 is now a different anchor. Minutes later a 40 px scroll over whatever is at index 2 changes its weight by a tenth at once, from 40 px of turn. The carry is only reset when a different index is weighed; it never lapses with time, when the pointer leaves the dot, or when the anchor list changes. Should be: the carry belongs to one continuous scroll over one anchor — reset when an event passes (off a dot) and when the anchor list changes under it (or after a short gap).
- evidence: read
- severity: low
- size: function
- cause: carry state keyed only by index, never cleared
- confidence: sure

## A mouse-wheel notch in line mode moves a weight by a tenth only every other notch
- where: apps/ui-lab/src/badge/compose/splineGeometry.ts:99 (WHEEL_NOTCH, wheelWeight)
- scenario: the dispatcher hands `deltaY` in CSS px, converting line-mode wheels at 16 px a line (`packages/routing/src/interactions/dispatcher/channels/wheel.ts:40`, `wheelPixels`). Firefox's default mouse notch is 3 lines = 48 px, so with `WHEEL_NOTCH = 100` one notch leaves a 48 px carry and only the third notch's total (144) crosses a step: two-to-three notches per tenth, not the "a tenth per notch" the docstring states. Chromium on Windows reports 100 px per notch and works as described. Should be: a notch's size taken from the event's own unit (or a threshold that a line-mode notch meets).
- evidence: read
- severity: low
- size: line
- cause: notch size assumes Chromium's 100 px per notch
- confidence: likely

## Files read
apps/ui-lab/src/badge/compose/splineActions.ts
apps/ui-lab/src/badge/compose/splineAnchors.ts
apps/ui-lab/src/badge/compose/splineGeometry.ts
apps/ui-lab/src/badge/effectParams.ts
apps/ui-lab/src/badge/effects.ts
apps/ui-lab/src/badge/octants/Octants.module.css
apps/ui-lab/src/badge/octants/OctantsInstrument.tsx
apps/ui-lab/src/badge/params.ts
apps/ui-lab/src/badge/shapeParams.ts
apps/ui-lab/src/badge/shapes/Shapes.module.css
apps/ui-lab/src/badge/shapes/ShapesInstrument.tsx
apps/ui-lab/src/badge/shapes/shapesConfig.ts
apps/ui-lab/src/labTestSetup.ts
apps/ui-lab/src/main.tsx
apps/ui-lab/vite.config.ts

<!-- done: 3 findings, files read: 15 -->
