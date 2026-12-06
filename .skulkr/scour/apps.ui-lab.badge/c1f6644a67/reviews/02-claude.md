# Findings: apps.ui-lab_2

## A Shift-drag locks the anchor to a normal through the nearest curve sample, not through the anchor, so on the B-spline base the dot jumps sideways on the first move
- where: apps/ui-lab/src/badge/compose/splineActions.ts:78 (splineEditorActions, move.start); apps/ui-lab/src/badge/compose/splineGeometry.ts:83 (normalAxisAt)
- scenario: on the `octant-bspline` base, Shift-drag an interior anchor. `normalAxisAt(now.samples, anchorPoint)` returns an axis whose origin is `samples[closest]`, the curve point nearest the dot. That base's curve "passes through none" of its anchors (`packages/ui/src/components/Badge/bases/OctantBSpline.tsx:139`), so the dot sits off the curve and is not on that line. `projectOntoAxis(axis, step.world)` maps the first pointer move, even one that barely leaves the press point, onto the line through the curve sample. The anchor snaps from where it was drawn onto that line instead of sliding along its own normal from where it is. What should happen: the axis passes through the anchor's own point, so the projection starts where the dot is (origin = `polarPoint(original)`, with the direction taken from the nearest sample's tangent). On the interpolating `octant-spline` base the offset is at most one sample step, which is negligible.
- evidence: read
- severity: medium
- fix: apps/ui-lab/src/badge/compose/splineGeometry.ts
- size: line
- cause: axis origin is the curve sample, not the anchor
- confidence: sure

## The wheel's leftover scroll toward a notch never expires, and it follows an index rather than an anchor
- where: apps/ui-lab/src/badge/compose/splineActions.ts:144 (splineEditorActions, weigh)
- scenario: scroll a trackpad 60 px over anchor 2, which changes nothing and stores `carry = 60`. Minutes later, a separate 45 px scroll over the same dot steps the weight a tenth, though that gesture alone fell short of a notch. Likewise, after an anchor is inserted or removed, `wheel.idx` names a different anchor, and that anchor inherits the old carry. What should happen: the carry belongs to one continuous scroll over one anchor. It resets after a pause, or once the anchors change.
- evidence: read
- severity: low
- size: function
- cause: carry keyed by index only, with no time or identity reset
- confidence: sure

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

<!-- done: 2 findings, files read: 15 -->
