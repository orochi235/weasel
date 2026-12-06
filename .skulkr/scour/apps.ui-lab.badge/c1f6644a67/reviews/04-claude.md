## Pressing a spline dot without moving it commits the unchanged anchor, writing an empty edit
- where: apps/ui-lab/src/badge/compose/splineActions.ts:91 (splineEditorActions → move.onEnd)
- scenario: click a dot (press and release with no drag, or a drag canceled) → `onEnd` calls `live.commit(idx, original)`, which SplineRow turns into `setValue(withAnchor(bag, idx, original))`: a fresh curve object equal to the old one, so the panel records a step that changes nothing (an Undo that appears to do nothing). It also writes `s0 = 0` / `s{last} = 1` and clamped r/w slots that were never there. The weigh action already avoids this ("rather than writing an empty step"); move should commit only when `last !== original`, and on cancel only clear the drafts.
- evidence: read (SplineRow.tsx:48 wires commit to `write`); whether labkit's undo drops an equal-valued set was not traced
- severity: low
- fix: apps/ui-lab/src/badge/compose/splineActions.ts
- size: line
- cause: unconditional commit on end
- confidence: likely

## The editor reads anchors in slot order while the base sorts them by s, so out-of-order slots draw two different curves
- where: apps/ui-lab/src/badge/compose/splineAnchors.ts:32 (readAnchors)
- scenario: a curve whose `s` slots are not ascending, e.g. `{ count: 3, s0: 0.4, s1: 1, s2: 0.2 }` from saved or pasted params. `extractAnchorPairs` (packages/ui/src/components/Badge/bases/OctantSpline.tsx:80) sorts by `s` and then pins the smallest to 0 and the largest to 1, and in quadrant mode copies the *sorted* first's r/w to the far end. `readAnchors` pins slot 0 to 0 and the last slot to 1 and mirrors slot 0. So the editor draws and hit-tests a different curve from the one the badge renders, and `dragInterior` clamps between neighbors that aren't in order. The same rule is answered two ways. The editor's own edits keep the slots ordered, so only state from outside the editor reaches this.
- evidence: read
- severity: low
- fix: apps/ui-lab/src/badge/compose/splineAnchors.ts (sort as the base does, or reuse its extraction)
- size: function
- cause: duplicated anchor extraction without the sort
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
