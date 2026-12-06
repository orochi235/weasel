## A canceled (or motionless) anchor drag still writes the params, so it can leave an undo step that changes nothing
- where: apps/ui-lab/src/badge/compose/splineActions.ts:95 (splineEditorActions → move.onEnd)
- scenario: drag a dot, then press Escape (how !== 'commit'). onEnd calls `live.commit(idx, original)`, which SplineRow wires to `write(withAnchor(bag, idx, original))`. Nothing moved, but a write goes out. `withAnchor` also bakes readAnchors' normalized values (an end's pinned s, a quadrant far end's mirrored r/w, clamped w) into the slots, so the bag can differ from the one before even though the curve is the same. A cancel should restore the pre-drag bag (draft it back, or skip the write when nothing changed), not record a new step. The weigh action already guards with `next.w !== anchor.w`. The move action has no such guard.
- evidence: read (SplineRow.tsx:48 maps commit to write). I did not open labkit's undo to see whether it drops a write that changes nothing.
- severity: low
- fix: apps/ui-lab/src/badge/compose/splineActions.ts
- size: line
- cause: cancel path commits instead of reverting the draft
- confidence: likely

## The wheel remainder for a weight is keyed by anchor index, so it carries over to a different anchor after an insert or remove, and survives any pause
- where: apps/ui-lab/src/badge/compose/splineActions.ts:144 (splineEditorActions → weigh)
- scenario: on a trackpad, scroll 60 px over anchor 2, so the carry holds 60. Alt-click inserts an anchor before it, and a different anchor is now index 2. The next small scroll over the new index 2 starts from the old 60 and changes that anchor's weight a notch early. The same happens over the same dot minutes later. The carry should reset when the anchors change or the gesture ends. Right now it is only matched on `idx`.
- evidence: read
- severity: low
- fix: apps/ui-lab/src/badge/compose/splineActions.ts
- size: function
- cause: carry keyed by index with no reset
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

<!-- done: 2 findings, files read: 15 -->
