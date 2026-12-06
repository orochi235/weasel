## The curve editor reads anchors differently from the base it edits, so it can show a curve the badge doesn't draw
- where: apps/ui-lab/src/badge/compose/splineAnchors.ts:32 (readAnchors)
- scenario: the base's `extractAnchorPairs` (packages/ui/src/components/Badge/bases/OctantSpline.tsx:66) sorts the anchors by `s`, then pins the lowest to 0 and the highest to 1. It clamps `w` to `[minWeight, ∞)` and falls back to the default when a value is not finite. `readAnchors` keeps slot order and pins slot 0 and slot `count-1` whatever their `s`. It clamps `w` to `[0, 3]` and passes NaN through. Take params `{ count: 3, s0: 0.4, s1: 1.5, s2: 0.2, w1: 9 }`, which are pinned this way in splineAnchors.test.ts:18. The badge draws the curve through the sorted anchors with w=9. The editor draws and edits slot-ordered anchors with w=3, so its dots and preview curve don't match the badge, and a drag commits against the wrong neighbors. Such params reach the editor when they don't come from the editor itself: a pasted or loaded config, or the base defaults. There should be one reading that both use.
- evidence: read
- severity: low
- fix: apps/ui-lab/src/badge/compose/splineAnchors.ts, packages/ui/src/components/Badge/bases/OctantSpline.tsx
- size: function
- cause: same decision answered in two places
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

<!-- done: 1 findings, files read: 15 -->
