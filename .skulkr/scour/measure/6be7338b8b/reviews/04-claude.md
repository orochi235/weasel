# Findings: measure

## A press on the picked measurement's end hits a newer measurement sharing that point, so the end can't be dragged
- where: packages/measure/src/measureLayer.ts:61 (createMeasureLayer hitTest), packages/measure/src/measureActions.ts:150 (measureDragAction start)
- scenario: measure A→B, then B→C with the start snapped to B (`measureEndSource` offers measurement ends, so chained measuring lands on the shared point). Pick the first measurement and drag its end at B. `measureHitAt` checks ends newest first and returns `{ id: second, part: 'start' }`. Under the measure tool `onPickedEnd` is false, so the layer returns null and the drag starts a new measurement. Under any other tool the drag routes to `measure.drag` with the second measurement, `end` is null (it isn't picked), and the whole second measurement moves and becomes the pick. Either way the picked measurement's end, the one with the handle drawn on it, can't be moved. The picked measurement's ends should win a tie among end hits.
- evidence: read
- severity: medium
- fix: packages/measure/src/measureHit.ts
- size: function
- cause: the hit test doesn't rank the picked measurement first
- confidence: sure

## Shift on a measurement end drag doesn't hold the angle the way it does when drawing one
- where: packages/measure/src/measureActions.ts:153 (measureDragAction start)
- scenario: draw a measurement with Shift held and it locks to 15° steps through the start (`createSpanSnap` with `angleStep`). Drag an end of the picked measurement with Shift and the end goes through a plain `point` session (`deps.snap.begin({ gesture: 'point', … })`), with no span from the other end and no `angleStep`. The action still declares `modifierRoles: SNAP_ROLES`, so Shift is claimed but doesn't lock the angle. The same end placed by two gestures gets two different answers for Shift.
- evidence: read
- severity: low
- size: function
- cause: end drag uses a point session, not a span session anchored at the fixed end
- confidence: likely

## A picked measurement that is locked still shows edit handles that no drag can use
- where: packages/measure/src/measureLayer.ts:46 (createMeasureLayer draw)
- scenario: pick a measurement, then lock it or its layer. `draw` checks only `scene.isHidden(picked)`, so the white end handles stay. `measureHitAt` skips locked measurements (`gates.locked`), so a press on a handle does nothing (or starts a new measurement under the measure tool). The handles promise an edit that can't happen. Draw should use the same `nodeGates` hidden/locked answer the hit test uses.
- evidence: read
- severity: low
- size: line
- cause: draw and hit test gate on different questions
- confidence: sure

## An end or move drag that ends where it started still commits an undo step
- where: packages/measure/src/measureActions.ts:170 (measureDragAction onEnd)
- scenario: drag a picked end away and back, or let it snap back onto its original point, then release. `moveEndOps` / `moveMeasureOps` build setPose/setData with `to` equal to `from`, and `commitOps` records a "Move Measurement End" step that changes nothing. `measureCreateAction` guards the zero-length case (`end.x === start.x && end.y === start.y`); the drag has no matching guard.
- evidence: read
- severity: low
- size: line
- cause: no no-op guard before commit
- confidence: likely

## Files read
packages/measure/src/MeasureReadout/MeasureReadout.module.css
packages/measure/src/MeasureReadout/MeasureReadout.stories.module.css
packages/measure/src/MeasureReadout/MeasureReadout.stories.tsx
packages/measure/src/MeasureReadout/MeasureReadout.tsx
packages/measure/src/MeasureReadout/index.ts
packages/measure/src/actionIds.ts
packages/measure/src/actionParamSchema.ts
packages/measure/src/icons.gen.ts
packages/measure/src/index.ts
packages/measure/src/measureActions.ts
packages/measure/src/measureCommands.ts
packages/measure/src/measureContribution.ts
packages/measure/src/measureEdits.ts
packages/measure/src/measureHit.ts
packages/measure/src/measureLayer.ts
packages/measure/src/measurePainter.ts
packages/measure/src/measurement.ts
packages/measure/src/measurements.ts
packages/measure/src/testing/snapDep.ts
packages/measure/src/toolSets.ts
packages/measure/src/useMeasureTool.ts

<!-- done: 4 findings, files read: 21 -->
